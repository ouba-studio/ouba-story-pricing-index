# `ouba-story-pricing-index`

Open MIT JSON pricing dataset (`data/pricing-2026-12.json`) and zero-dependency annual USD cost calculator for **serialized romance webnovels, vertical short-drama apps, audio serials, and interactive choice-story apps** (Dreame, GoodNovel, Galatea, ReelShort, DramaBox, ShortMax, GoodShort, Pocket FM, Romance Club, Choices, Episode, and Ouba).

- **100%-Local Browser Coin & Short-Drama Cost Calculator:** [ouba.art/tools/reading-app-coin-cost-calculator](https://www.ouba.art/tools/reading-app-coin-cost-calculator)
- **Sister Ouba Tool - Choice App Diamond & Gem Cost Calculator:** [ouba.art/tools/choice-app-diamond-cost-calculator](https://www.ouba.art/tools/choice-app-diamond-cost-calculator)

[![License: MIT](https://img.shields.io/badge/license-MIT-22c55e?style=flat-square)](./LICENSE)
[![dependencies: 0](https://img.shields.io/badge/dependencies-0-22c55e?style=flat-square)](./package.json)
[![Dataset: Dec 2026](https://img.shields.io/badge/dataset-2026--12-3b82f6?style=flat-square)](./data/pricing-2026-12.json)
[![Ouba Tools](https://img.shields.io/badge/Ouba-Free%20Browser%20Tools-c084fc?style=flat-square)](https://www.ouba.art/tools/reading-app-coin-cost-calculator)

---

## Features

- **Verified December 2026 US Storefront JSON dataset**: Structured currency rates, coin/diamond bundle ladders, Weekly/Monthly/Annual VIP passes, and free intro/ad-unlock caps across 12 platforms.
- **True per-title & annual USD math**: Strips away virtual-currency fog (`Paid Units = max(0, Total Units - Free Intro - Daily Ad Unlocks * Days)`), models coin-pack checkout leftover waste, and flags the **forgotten Weekly VIP auto-renewal trap** (e.g., `$19.99/wk` renewing into `$79.96/mo`).
- **One-command Markdown & CSV table generator**: Export clean comparison tables for consumer-finance articles, BookTok/Reddit threads, or data analysis notebooks.

---

## Quick Start (CLI)

```bash
git clone https://github.com/ouba-studio/ouba-story-pricing-index.git
cd ouba-story-pricing-index

# Run built-in test suite
npm test

# List all 12 platforms in the December 2026 dataset
node bin/ouba-story-pricing-index.mjs list

# Calculate true per-show & annual spend for ReelShort (2 shows/mo, 80 eps, 3 daily ad unlocks)
node bin/ouba-story-pricing-index.mjs calc --app reelshort --titles-per-month 2 --units 80 --ad-unlocks 3 --days 7

# Generate a Markdown annual cost comparison across all platforms
node bin/ouba-story-pricing-index.mjs compare --titles-per-month 2 --format markdown

# Compare short-drama apps assuming a forgotten Weekly VIP auto-renewal
node bin/ouba-story-pricing-index.mjs compare --category short_drama --forgotten-vip --format markdown

# Export comparison as CSV
node bin/ouba-story-pricing-index.mjs compare --format csv
```

---

## Programmatic ESM API

```js
import {
  loadPricingDataset,
  calculateTitleCost,
  calculateAnnualSpend,
  compareAllApps,
  formatMarkdownTable,
} from './src/index.mjs';

const dataset = loadPricingDataset();
console.log(`Loaded ${dataset.apps.length} platforms (verified ${dataset.verifiedDate})`);

const reelshort = calculateAnnualSpend('reelshort', {
  titlesPerMonth: 2,
  unitsPerTitle: 80,
  dailyAdUnlocks: 3,
  daysPerTitle: 7,
});
console.log(reelshort.perTitle.blendedCoinUsd, reelshort.monthly.weeklyVipForgottenUsd, reelshort.lowestAnnualUsd);

const rows = compareAllApps({ titlesPerMonth: 2 });
console.log(formatMarkdownTable(rows));
```

---

## Methodology & Estimate Notice

Dollar figures combine published December 2026 US subscription tiers (Apple App Store, Google Play, official web storefronts) with modeled blended mid-tier currency-pack rates. Platforms frequently run account-specific A/B promos and expiring bonus-coin packs; check in-app checkout before purchasing. Pull requests updating verified store prices in `data/pricing-2026-12.json` are welcome.

## License

[MIT](./LICENSE) Copyright (c) 2026 Ouba Studio.

## Ouba Open Tools

- **Reading & Short-Drama True Cost Calculator (Browser):** https://www.ouba.art/tools/reading-app-coin-cost-calculator
- **Choice App Diamond & Gem Cost Calculator:** https://www.ouba.art/tools/choice-app-diamond-cost-calculator
- **Otome Gacha Pity & Banner USD Cost Calculator:** https://www.ouba.art/tools/otome-gacha-pity-cost-calculator
- **Read interactive romance without coins or gems on Ouba:** https://www.ouba.art/
- **Contact:** team@ouba.art
