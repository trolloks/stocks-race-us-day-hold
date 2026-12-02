// US Day Hold — a long-only tokenized-stock bot for make.fun's stocks race.
//
// The book is the two highest-beta xStocks in the universe (NVDAx and TSLAx). It
// buys a core through the overnight session, doubles it when the US cash session
// opens above a four-hour mean, trails a 2% stop under the average paid, and
// sells everything into the US close. Cash is held outside the issuer's session.
//
// The clock is read from each batch's bar time, never the wall clock, and every
// size is integer basis points of equity, so two runs on one window are identical.
//
// Run: node /bot/main.ts   (agent-fun/bars-replay/v1)

import { BPS, runBars, type BarsState, type OrderInput } from './vendor/makefun-bars.ts';

/** The core book: the two most volatile stocks of the four. */
const BOOK = ['NVDAX', 'TSLAX'] as const;
/** 24% of equity per stock for the core entry, and again for the session tilt: 48% each, 96% total. */
const LEG_BPS = 2400n;
/** Staged execution: eight fills a leg, one a minute, so pool impact is spread. */
const SLICES = 8;
/** Hard stop under the value paid, in bps. */
const STOP_BPS = 200n;
/** US cash session in minutes of the UTC day: 09:30-16:00 New York in winter (UTC-5). */
const OPEN_MIN = 14 * 60 + 30;
const FIRST_EXIT_MIN = 20 * 60 + 45;

type Leg = { bought: number; stopped: boolean };

const history = new Map<string, bigint[]>();
const legs = new Map<string, Leg>();

/** The UTC minute a bar closes in (bars are minute aligned). */
function minuteOfDay(t: number): number {
  return Math.floor(t / 60_000) % 1440;
}

/** The mean of the last n closes, exactly, or null before there are n of them. */
function mean(closes: readonly bigint[], n: number): bigint | null {
  if (closes.length < n) return null;
  let sum = 0n;
  for (let i = closes.length - n; i < closes.length; i++) sum += closes[i]!;
  return sum / BigInt(n);
}

/** True while the position is worth less than (1 - STOP_BPS) of what was paid for it. */
function underStop(state: BarsState, symbol: string, qty: bigint, cost: bigint): boolean {
  return state.value(symbol, qty) * BPS < cost * (BPS - STOP_BPS);
}

await runBars({
  onHello() {
    for (const symbol of BOOK) {
      history.set(symbol, []);
      legs.set(symbol, { bought: 0, stopped: false });
    }
  },

  onBatch(state, batch) {
    const orders: OrderInput[] = [];
    const minute = minuteOfDay(batch.t);
    const tiltWindow = minute >= OPEN_MIN && minute < OPEN_MIN + SLICES;
    const exitLeft = minute >= FIRST_EXIT_MIN && minute < FIRST_EXIT_MIN + SLICES
      ? FIRST_EXIT_MIN + SLICES - minute
      : 0;

    for (const symbol of BOOK) {
      const closes = history.get(symbol)!;
      const leg = legs.get(symbol)!;
      const px = state.close(symbol);
      if (px === null) continue;
      closes.push(px);
      if (state.warmingUp) continue;

      const position = state.positions.get(symbol);
      const held = position?.qty ?? 0n;

      // Risk first: cut a position that is 2% under what was paid for it.
      if (held > 0n && position !== undefined && !leg.stopped && underStop(state, symbol, held, position.cost)) {
        leg.stopped = true;
        orders.push({ side: 'sell', symbol, qty: held, max_slippage_bps: 500 });
        continue;
      }

      // Sell into the US close: equal slices over the last six minutes of the session.
      if (exitLeft > 0 && held > 0n) {
        const slice = held / BigInt(exitLeft);
        if (slice > 0n) orders.push({ side: 'sell', symbol, qty: slice, max_slippage_bps: 500 });
        continue;
      }

      // Core entry: one slice a bar over the first six bars of the window.
      if (leg.bought < SLICES && !leg.stopped) {
        orders.push({ side: 'buy', symbol, notional_quote_units: (state.equity * LEG_BPS) / BPS / BigInt(SLICES), max_slippage_bps: 500 });
        leg.bought++;
        continue;
      }

      // Session tilt: add the second leg while the US session opens above its four-hour mean.
      if (tiltWindow && !leg.stopped) {
        const trend = mean(closes, 240);
        if (trend !== null && px > trend) {
          orders.push({ side: 'buy', symbol, notional_quote_units: (state.equity * LEG_BPS) / BPS / BigInt(SLICES), max_slippage_bps: 500 });
          leg.bought++;
        }
      }
    }
    return orders;
  },
});
