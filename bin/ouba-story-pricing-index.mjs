#!/usr/bin/env node
import {
  loadPricingDataset,
  calculateAnnualSpend,
  compareAllApps,
  formatMarkdownTable,
  formatCsvTable,
} from '../src/index.mjs';

const VERSION = '1.0.0';

function printHelp() {
  console.log(`ouba-story-pricing-index v${VERSION}
Open MIT JSON pricing dataset & annual USD cost calculator for serialized romance, short-drama, and choice-story apps.
Online interactive receipt calculator: https://www.ouba.art/tools/reading-app-coin-cost-calculator

Usage:
  ouba-story-pricing-index list [--json]
  ouba-story-pricing-index calc --app <id> [--titles-per-month 2] [--units N] [--ad-unlocks N] [--days 7] [--forgotten-vip] [--json]
  ouba-story-pricing-index compare [--category all|webnovel|short_drama|choice_vn|audio_serial] [--titles-per-month 2] [--forgotten-vip] [--format markdown|json|csv]
  ouba-story-pricing-index --help | --version
`);
}

function parseFlags(args) {
  const flags = {};
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (['--app', '--category', '--format'].includes(a)) {
      flags[a.slice(2)] = args[++i];
    } else if (['--titles-per-month', '--units', '--free-units', '--ad-unlocks', '--days'].includes(a)) {
      flags[a.slice(2)] = Number(args[++i]);
    } else if (a.startsWith('--')) {
      flags[a.slice(2)] = true;
    }
  }
  return flags;
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    printHelp();
    process.exit(0);
  }
  if (args.includes('--version') || args.includes('-v')) {
    console.log(VERSION);
    process.exit(0);
  }

  const [cmd, ...rest] = args;
  const flags = parseFlags(rest);

  try {
    if (cmd === 'list') {
      const ds = loadPricingDataset();
      if (flags.json) {
        console.log(JSON.stringify(ds, null, 2));
      } else {
        console.log(`Ouba Story Pricing Index (verified ${ds.verifiedDate}, ${ds.apps.length} platforms):`);
        for (const app of ds.apps) {
          console.log(`  ${app.id.padEnd(14)} ${app.name.padEnd(28)} [${app.category}] ${app.pricingModel}`);
        }
      }
      process.exit(0);
    }

    if (cmd === 'calc') {
      if (!flags.app) throw new Error('Missing --app <id> (run "list" to view valid app IDs)');
      const usage = {
        titlesPerMonth: flags['titles-per-month'] ?? 2,
        ...(flags.units !== undefined ? { unitsPerTitle: flags.units } : {}),
        ...(flags['free-units'] !== undefined ? { freeIntroUnits: flags['free-units'] } : {}),
        ...(flags['ad-unlocks'] !== undefined ? { dailyAdUnlocks: flags['ad-unlocks'] } : {}),
        ...(flags.days !== undefined ? { daysPerTitle: flags.days } : {}),
        forgottenWeeklyVip: Boolean(flags['forgotten-vip']),
      };
      const result = calculateAnnualSpend(flags.app, usage);

      if (flags.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(`${result.appName} (${result.category}) - ${result.titlesPerMonth} title(s)/mo`);
        console.log(`Per Title: ${result.perTitle.paidUnits} paid ${result.perTitle.unitName}(s) | ${result.perTitle.currencyNeeded} ${result.perTitle.currencyName || ''} | Blended $${result.perTitle.blendedCoinUsd.toFixed(2)} (Pack Checkout $${result.perTitle.packCheckoutUsd.toFixed(2)})`);
        console.log(`Best Strategy: ${result.bestStrategy} -> $${result.lowestMonthlyUsd.toFixed(2)}/mo ($${result.lowestAnnualUsd.toFixed(2)}/yr)`);
        if (result.monthly.weeklyVipForgottenUsd !== null) {
          console.log(`Forgotten Weekly VIP Renewal Shock: $${result.monthly.weeklyVipForgottenUsd.toFixed(2)}/mo ($${result.annual.weeklyVipForgottenUsd.toFixed(2)}/yr)`);
        }
        console.log(`Annual Savings vs Ouba+ ($59.99/yr): $${result.savingsVsOubaAnnualUsd.toFixed(2)}/yr`);
      }
      process.exit(0);
    }

    if (cmd === 'compare') {
      const usage = {
        titlesPerMonth: flags['titles-per-month'] ?? 2,
        forgottenWeeklyVip: Boolean(flags['forgotten-vip']),
      };
      const rows = compareAllApps(usage, { category: flags.category || 'all' });
      const fmt = (flags.format || 'markdown').toLowerCase();

      if (fmt === 'json') console.log(JSON.stringify(rows, null, 2));
      else if (fmt === 'csv') console.log(formatCsvTable(rows));
      else console.log(formatMarkdownTable(rows));
      process.exit(0);
    }

    throw new Error(`Unknown command "${cmd}". Run with --help to see usage.`);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

main();
