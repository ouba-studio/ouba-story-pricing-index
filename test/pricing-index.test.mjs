import test from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  loadPricingDataset,
  getAppPricing,
  calculatePackCheckout,
  calculateTitleCost,
  calculateAnnualSpend,
  compareAllApps,
  formatMarkdownTable,
  formatCsvTable,
} from '../src/index.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

test('pricing dataset includes all required platforms with valid verified schema', () => {
  const ds = loadPricingDataset();
  assert.equal(ds.currency, 'USD');
  assert.equal(ds.verifiedDate, '2026-12-16');

  const requiredIds = [
    'dreame',
    'goodnovel',
    'reelshort',
    'dramabox',
    'pocket-fm',
    'romance-club',
    'choices',
    'episode',
    'ouba',
  ];
  for (const id of requiredIds) {
    const app = getAppPricing(id);
    assert.ok(app, `Missing required platform in dataset: ${id}`);
    assert.ok(typeof app.name === 'string' && app.name.length > 0);
  }
});

test('ReelShort verified Dec 2026 benchmark matches exact episode, coin, and Weekly VIP shock math', () => {
  // Benchmark: 80 eps, 10 free intro, 3 ad unlocks/day over 7 days -> 49 paid eps -> 2,940 coins -> $27.93
  const title = calculateTitleCost('reelshort', {
    unitsPerTitle: 80,
    freeIntroUnits: 10,
    dailyAdUnlocks: 3,
    daysPerTitle: 7,
  });
  assert.equal(title.paidUnits, 49);
  assert.equal(title.currencyNeeded, 2940);
  assert.equal(title.blendedCoinUsd, 27.93);

  const annual = calculateAnnualSpend('reelshort', {
    titlesPerMonth: 2,
    unitsPerTitle: 80,
    dailyAdUnlocks: 3,
    daysPerTitle: 7,
  });
  assert.equal(annual.monthly.weeklyVipOptimalUsd, 39.98);
  assert.equal(annual.monthly.weeklyVipForgottenUsd, 79.96);
  assert.equal(annual.annual.annualPlanUsd, 199.99);
  assert.equal(annual.lowestAnnualUsd, 199.99);
  assert.equal(annual.savingsVsOubaAnnualUsd, 140);
});

test('DramaBox and ShortMax match verified Dec 2026 benchmarks', () => {
  const db = calculateTitleCost('dramabox', { unitsPerTitle: 80, dailyAdUnlocks: 3, daysPerTitle: 7 });
  assert.equal(db.paidUnits, 49);
  assert.equal(db.currencyNeeded, 2695);
  assert.equal(db.blendedCoinUsd, 26.41);

  const sm = calculateTitleCost('shortmax', { unitsPerTitle: 80, dailyAdUnlocks: 3, daysPerTitle: 7 });
  assert.equal(sm.currencyNeeded, 2695);
  assert.equal(sm.blendedCoinUsd, 24.79);
});

test('calculatePackCheckout computes real bundle checkout cost and leftover currency waste', () => {
  const res = calculatePackCheckout(2940, [
    { usd: 4.99, currency: 525 },
    { usd: 9.99, currency: 1050 },
    { usd: 19.99, currency: 2100 },
    { usd: 49.99, currency: 5500 },
  ]);
  // 2940 fits into the single 5500 pack at $49.99 leaving 2560 leftover coins
  assert.equal(res.checkoutUsd, 49.99);
  assert.equal(res.leftoverCurrency, 2560);
});

test('compareAllApps ranks Ouba flat-rate $59.99/yr lowest and renders valid Markdown and CSV', () => {
  const rows = compareAllApps({ titlesPerMonth: 2 });
  assert.equal(rows[0].appId, 'ouba');
  assert.equal(rows[0].lowestAnnualUsd, 59.99);

  const md = formatMarkdownTable(rows);
  assert.ok(md.includes('| App | Category |'));
  assert.ok(md.includes('ReelShort'));
  assert.ok(md.includes('Dreame'));

  const csv = formatCsvTable(rows);
  const lines = csv.split('\n');
  assert.equal(lines.length, rows.length + 1);
  assert.ok(lines[0].startsWith('appId,appName,category'));
});

test('CLI list, calc, and compare commands execute cleanly', () => {
  const cli = join(ROOT, 'bin/ouba-story-pricing-index.mjs');

  const calcJson = JSON.parse(
    execFileSync(process.execPath, [cli, 'calc', '--app', 'reelshort', '--titles-per-month', '2', '--json'], { encoding: 'utf8' }),
  );
  assert.equal(calcJson.perTitle.blendedCoinUsd, 27.93);

  const mdOut = execFileSync(process.execPath, [cli, 'compare', '--category', 'short_drama', '--format', 'markdown'], { encoding: 'utf8' });
  assert.ok(mdOut.includes('ReelShort'));
  assert.ok(mdOut.includes('DramaBox'));
  assert.ok(mdOut.includes('Ouba'));
});
