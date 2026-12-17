import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATASET_PATH = join(__dirname, '..', 'data', 'pricing-2026-12.json');

let cachedDataset = null;

/**
 * Load the verified December 2026 story/drama/choice app pricing dataset.
 */
export function loadPricingDataset() {
  if (!cachedDataset) {
    cachedDataset = JSON.parse(readFileSync(DATASET_PATH, 'utf8'));
  }
  return cachedDataset;
}

/**
 * Look up a single app entry by ID.
 * @param {string} appId
 */
export function getAppPricing(appId) {
  const ds = loadPricingDataset();
  return ds.apps.find((a) => a.id === appId) || null;
}

function round2(n) {
  return Number(Number(n).toFixed(2));
}

/**
 * Compute minimum real coin-pack checkout cost and leftover currency waste for a required currency amount.
 * Uses greedy selection from the app's real US store bundles (largest economical pack + smallest top-up).
 * @param {number} currencyNeeded
 * @param {Array<{ usd: number, currency: number }>} packs
 */
export function calculatePackCheckout(currencyNeeded, packs = []) {
  if (currencyNeeded <= 0 || !Array.isArray(packs) || packs.length === 0) {
    return { checkoutUsd: 0, purchasedCurrency: 0, leftoverCurrency: 0, packsUsed: [] };
  }

  const sortedAsc = [...packs].sort((a, b) => a.currency - b.currency);
  const largest = sortedAsc[sortedAsc.length - 1];

  let remaining = currencyNeeded;
  let checkoutUsd = 0;
  let purchasedCurrency = 0;
  const packsUsed = [];

  while (remaining > largest.currency) {
    remaining -= largest.currency;
    checkoutUsd += largest.usd;
    purchasedCurrency += largest.currency;
    packsUsed.push(largest);
  }

  if (remaining > 0) {
    const smallestCover = sortedAsc.find((p) => p.currency >= remaining) || largest;
    checkoutUsd += smallestCover.usd;
    purchasedCurrency += smallestCover.currency;
    packsUsed.push(smallestCover);
  }

  return {
    checkoutUsd: round2(checkoutUsd),
    purchasedCurrency,
    leftoverCurrency: Math.max(0, purchasedCurrency - currencyNeeded),
    packsUsed,
  };
}

/**
 * Calculate per-title currency and USD cost for a given platform and usage profile.
 * Formula: Paid Units = max(0, totalUnits - freeIntroUnits - (dailyAdUnlocks * daysPerTitle)).
 * @param {object|string} appOrId
 * @param {{
 *   unitsPerTitle?: number,
 *   freeIntroUnits?: number,
 *   dailyAdUnlocks?: number,
 *   daysPerTitle?: number,
 * }} [usage]
 */
export function calculateTitleCost(appOrId, usage = {}) {
  const app = typeof appOrId === 'string' ? getAppPricing(appOrId) : appOrId;
  if (!app) throw new Error(`Unknown app pricing ID "${appOrId}"`);

  if (app.pricingModel === 'flat_rate_unlimited') {
    return {
      appId: app.id,
      appName: app.name,
      category: app.category,
      unitName: app.unitName,
      totalUnits: usage.unitsPerTitle ?? app.defaultUnitsPerTitle,
      freeIntroUnits: usage.unitsPerTitle ?? app.defaultUnitsPerTitle,
      adUnlockedUnits: 0,
      paidUnits: 0,
      currencyNeeded: 0,
      blendedCoinUsd: 0,
      packCheckoutUsd: 0,
      leftoverCurrency: 0,
    };
  }

  const totalUnits = usage.unitsPerTitle ?? app.defaultUnitsPerTitle;
  const freeIntroUnits = usage.freeIntroUnits ?? app.freeIntroUnits;
  const dailyAdUnlocks = usage.dailyAdUnlocks ?? app.defaultDailyAdUnlocks;
  const daysPerTitle = usage.daysPerTitle ?? 7;

  const adUnlockedUnits = app.supportsAdUnlocks ? Math.max(0, dailyAdUnlocks * daysPerTitle) : 0;
  const paidUnits = Math.max(0, totalUnits - freeIntroUnits - adUnlockedUnits);
  const currencyNeeded = paidUnits * app.currencyPerUnit;
  const blendedCoinUsd = round2((currencyNeeded / 100) * app.usdPer100Currency);
  const packResult = calculatePackCheckout(currencyNeeded, app.coinPacks);

  return {
    appId: app.id,
    appName: app.name,
    category: app.category,
    unitName: app.unitName,
    currencyName: app.currencyName,
    totalUnits,
    freeIntroUnits,
    adUnlockedUnits,
    paidUnits,
    currencyNeeded,
    blendedCoinUsd,
    packCheckoutUsd: packResult.checkoutUsd,
    leftoverCurrency: packResult.leftoverCurrency,
  };
}

/**
 * Calculate monthly and 12-month annual USD spend across coin packs, optimal Weekly VIP,
 * forgotten Weekly VIP auto-renewal, Monthly VIP, and Annual flat-rate plans.
 * @param {string} appId
 * @param {{
 *   titlesPerMonth?: number,
 *   unitsPerTitle?: number,
 *   freeIntroUnits?: number,
 *   dailyAdUnlocks?: number,
 *   daysPerTitle?: number,
 *   forgottenWeeklyVip?: boolean,
 * }} [usage]
 */
export function calculateAnnualSpend(appId, usage = {}) {
  const app = getAppPricing(appId);
  if (!app) throw new Error(`Unknown app pricing ID "${appId}"`);

  const titlesPerMonth = Math.max(0, usage.titlesPerMonth ?? 2);
  const perTitle = calculateTitleCost(app, usage);
  const oubaAnnual = getAppPricing('ouba')?.annualPlanUsd ?? 59.99;

  const monthlyCoinsBlendedUsd = round2(perTitle.blendedCoinUsd * titlesPerMonth);
  const annualCoinsBlendedUsd = round2(monthlyCoinsBlendedUsd * 12);

  // Weekly VIP math: optimal = 1 week per title (capped at 4/mo) cancelled immediately;
  // forgotten renewal = 4 weeks/month continuously (e.g. $19.99 * 4 = $79.96/mo).
  let monthlyWeeklyVipOptimalUsd = null;
  let monthlyWeeklyVipForgottenUsd = null;
  if (app.weeklyVipUsd !== null && app.vipCoversAllUnits) {
    const bingeWeeksPerMonth = Math.min(4, Math.ceil(titlesPerMonth));
    monthlyWeeklyVipOptimalUsd = round2(app.weeklyVipUsd * bingeWeeksPerMonth);
    monthlyWeeklyVipForgottenUsd = round2(app.weeklyVipUsd * 4);
  }

  const monthlyVipPlanUsd = (app.monthlyVipUsd !== null && app.vipCoversAllUnits)
    ? round2(app.monthlyVipUsd)
    : null;

  const annualFlatPlanUsd = (app.annualPlanUsd !== null && app.vipCoversAllUnits)
    ? round2(app.annualPlanUsd)
    : null;

  const candidates = [];
  if (app.pricingModel === 'flat_rate_unlimited') {
    candidates.push({ strategy: 'Annual Flat-Rate', annualUsd: annualFlatPlanUsd });
  } else {
    candidates.push({ strategy: 'Coin/Diamond Packs', annualUsd: annualCoinsBlendedUsd });
    if (monthlyWeeklyVipOptimalUsd !== null) {
      candidates.push({
        strategy: usage.forgottenWeeklyVip ? 'Weekly VIP (Auto-Renewed)' : 'Weekly VIP (Cancel Each Binge)',
        annualUsd: round2((usage.forgottenWeeklyVip ? monthlyWeeklyVipForgottenUsd : monthlyWeeklyVipOptimalUsd) * 12),
      });
    }
    if (monthlyVipPlanUsd !== null) {
      candidates.push({ strategy: 'Monthly VIP', annualUsd: round2(monthlyVipPlanUsd * 12) });
    }
    if (annualFlatPlanUsd !== null) {
      candidates.push({ strategy: 'Annual Pass', annualUsd: annualFlatPlanUsd });
    }
  }

  candidates.sort((a, b) => a.annualUsd - b.annualUsd);
  const best = candidates[0];

  return {
    appId: app.id,
    appName: app.name,
    category: app.category,
    pricingModel: app.pricingModel,
    titlesPerMonth,
    perTitle,
    monthly: {
      coinsBlendedUsd: monthlyCoinsBlendedUsd,
      weeklyVipOptimalUsd: monthlyWeeklyVipOptimalUsd,
      weeklyVipForgottenUsd: monthlyWeeklyVipForgottenUsd,
      monthlyVipUsd: monthlyVipPlanUsd,
      effectiveAnnualPlanMonthlyUsd: annualFlatPlanUsd !== null ? round2(annualFlatPlanUsd / 12) : null,
    },
    annual: {
      coinsBlendedUsd: annualCoinsBlendedUsd,
      weeklyVipOptimalUsd: monthlyWeeklyVipOptimalUsd !== null ? round2(monthlyWeeklyVipOptimalUsd * 12) : null,
      weeklyVipForgottenUsd: monthlyWeeklyVipForgottenUsd !== null ? round2(monthlyWeeklyVipForgottenUsd * 12) : null,
      monthlyVipUsd: monthlyVipPlanUsd !== null ? round2(monthlyVipPlanUsd * 12) : null,
      annualPlanUsd: annualFlatPlanUsd,
    },
    lowestAnnualUsd: best.annualUsd,
    lowestMonthlyUsd: round2(best.annualUsd / 12),
    bestStrategy: best.strategy,
    savingsVsOubaAnnualUsd: round2(Math.max(0, best.annualUsd - oubaAnnual)),
    notes: app.notes,
  };
}

/**
 * Compare annual spend across all apps in the dataset (optionally filtered by category).
 * @param {object} [usage]
 * @param {{ category?: string, includeOuba?: boolean }} [options]
 */
export function compareAllApps(usage = {}, options = {}) {
  const ds = loadPricingDataset();
  const catFilter = options.category && options.category !== 'all' ? options.category : null;
  const includeOuba = options.includeOuba !== false;

  const apps = ds.apps.filter((app) => {
    if (!catFilter) return true;
    if (includeOuba && app.id === 'ouba') return true;
    return app.category === catFilter;
  });

  return apps
    .map((app) => calculateAnnualSpend(app.id, usage))
    .sort((a, b) => a.lowestAnnualUsd - b.lowestAnnualUsd);
}

/**
 * Render a clean Markdown comparison table for blogs, Reddit, or documentation.
 * @param {Array<object>} rows Output of compareAllApps()
 * @returns {string}
 */
export function formatMarkdownTable(rows) {
  const header = [
    '| App | Category | Cost / Title (Coins/Gems) | Lowest Monthly | Lowest Annual | Best Strategy | Annual Savings w/ Ouba ($59.99/yr) |',
    '| :--- | :--- | ---: | ---: | ---: | :--- | ---: |',
  ];

  const body = rows.map((r) => {
    const perTitleStr = r.pricingModel === 'flat_rate_unlimited'
      ? '$0.00 (Unlimited)'
      : `$${r.perTitle.blendedCoinUsd.toFixed(2)}`;
    return `| ${r.appName} | \`${r.category}\` | ${perTitleStr} | $${r.lowestMonthlyUsd.toFixed(2)} | $${r.lowestAnnualUsd.toFixed(2)} | ${r.bestStrategy} | $${r.savingsVsOubaAnnualUsd.toFixed(2)} |`;
  });

  return [...header, ...body].join('\n');
}

/**
 * Render comparison rows as RFC-4180 CSV.
 * @param {Array<object>} rows
 * @returns {string}
 */
export function formatCsvTable(rows) {
  const cols = ['appId', 'appName', 'category', 'perTitleCoinUsd', 'lowestMonthlyUsd', 'lowestAnnualUsd', 'bestStrategy', 'savingsVsOubaAnnualUsd'];
  const lines = [cols.join(',')];
  for (const r of rows) {
    lines.push([
      r.appId,
      `"${r.appName.replace(/"/g, '""')}"`,
      r.category,
      r.perTitle.blendedCoinUsd.toFixed(2),
      r.lowestMonthlyUsd.toFixed(2),
      r.lowestAnnualUsd.toFixed(2),
      `"${r.bestStrategy.replace(/"/g, '""')}"`,
      r.savingsVsOubaAnnualUsd.toFixed(2),
    ].join(','));
  }
  return lines.join('\n');
}
