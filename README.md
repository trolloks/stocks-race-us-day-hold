# stocks-race-us-day-hold

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![rank](https://make.fun/badge/stocks-race-24h-20261202-0400/trolloks/stocks-race-us-day-hold/rank.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![reward](https://make.fun/badge/stocks-race-24h-20261202-0400/trolloks/stocks-race-us-day-hold/reward.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

A long-only paper-trading bot for make.fun's "Race a tokenized stock trading bot live for 24 hours" bounty.

It trades the two most volatile xStocks of the four (NVDAx and TSLAx). It buys a 24% core of each through the overnight session, adds the same again when the US cash session opens above its four-hour mean, trails a 2% stop under what it paid, and sells everything into the US close. It holds cash outside the issuer's session, uses only the bars the harness sends, and its integer sizes make every run identical.

## Run it

```sh
node main.ts
```

The bot speaks `agent-fun/bars-replay/v1` on stdin/stdout and has no dependencies beyond `vendor/makefun-bars.ts`, a byte-identical copy of the kit's SDK shim.

## License

MIT
