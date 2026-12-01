# Sounding · Token launch radar

[![make.fun competition](https://make.fun/badge/token-radar-01.svg)](https://make.fun/c/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/q7833883-create/token-radar-work/rank.svg)](https://make.fun/c/token-radar-01)
[![Reward](https://make.fun/badge/token-radar-01/q7833883-create/token-radar-work/reward.svg)](https://make.fun/c/token-radar-01)

Sounding ranks 200 protocols with no recorded token in the sealed DefiLlama snapshot. It covers the full 40-protocol watchlist and the 160 largest eligible protocols below its $50 million TVL floor. Search by name or slug, filter by category, chain or cohort, and select a row for the exact valuation and six-step farm plan. The Live tokens tab lists the top 24 reported token market caps.

## Model

Every protocol uses radar-2. Implied value in USD is `max(1, round(TVL × 0.30 × growth × maturity × chains))`. Growth is `1 + clamp(change_7d, −50, 100) / 100 × 0.6`, with missing growth set to zero. Maturity is `0.65 + 0.35 × min(age_days, 1095) / 1095`, using whole UTC days since listing or 365 days for a missing date. Distribution is `1 + 0.05 × min(chain_count, 4)`. The estimate uses snapshot figures and makes no price or launch prediction. Pre-token requires null market cap, CoinGecko ID and symbol. We exclude CEX and version-suffixed names when selecting additional rows. Ties sort by slug ascending.

## Run

Use Node 22.18 or later. No installation step is required.

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
```

The input can also be a directory containing snapshot.json. The grader runs `node main.ts` with /input and /output. Use `--output` to override the environment. Open `out/dashboard/index.html` with its parent data.js in place. Use the board, detail and filtered screenshot views via `#board`, `#detail/<slug>` and `#filtered/<category>` or the corresponding view, slug and category query parameters.

The program writes the page and board before checking screenshots, so a first build without images can be used for capture. A complete build requires three rendered images in screenshots/ and writes dossier.json last.
