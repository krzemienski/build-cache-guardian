/**
 * CLI entry point for Build Cache Guardian.
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { detectStalesCaches } from './detector';
import { buildReport, cleanAllStale, formatBytes } from './cleaner';
import { Framework, GuardianConfig } from './types';

const program = new Command();

program
  .name('cache-guardian')
  .description('Detect and clean stale build caches')
  .version('0.1.0');

program
  .command('scan')
  .description('Scan for stale build caches')
  .option('-d, --dir <path>', 'Project root directory', '.')
  .option('-f, --framework <frameworks...>', 'Frameworks to check')
  .option('--max-age <minutes>', 'Maximum cache age in minutes', '30')
  .option('-v, --verbose', 'Show detailed output')
  .action((opts) => {
    const config: GuardianConfig = {
      projectRoot: opts.dir,
      frameworks: (opts.framework || []) as Framework[],
      maxAgeMinutes: parseInt(opts.maxAge, 10),
      watchMode: false,
      autoClean: false,
      dryRun: true,
      verbose: opts.verbose || false,
    };

    const checks = detectStalesCaches(config);
    const existing = checks.filter((c) => c.exists);
    const stale = checks.filter((c) => c.isStale);

    console.log(chalk.bold('\nBuild Cache Guardian - Scan Results\n'));
    console.log(`  Project: ${config.projectRoot}`);
    console.log(`  Max age: ${config.maxAgeMinutes} minutes`);
    console.log(`  Locations checked: ${checks.length}`);
    console.log(`  Caches found: ${existing.length}`);
    console.log(`  Stale caches: ${stale.length}\n`);

    for (const check of checks) {
      if (!check.exists) {
        if (config.verbose) {
          console.log(chalk.dim(`  [ ] ${check.location.name} — not found`));
        }
        continue;
      }

      const icon = check.isStale ? chalk.red('STALE') : chalk.green('FRESH');
      const size = formatBytes(check.sizeBytes);
      console.log(`  [${icon}] ${check.location.name} (${size})`);
      console.log(chalk.dim(`         ${check.reason}`));
    }

    if (stale.length > 0) {
      console.log(chalk.yellow(`\n  Run 'cache-guardian clean' to remove stale caches.\n`));
    } else {
      console.log(chalk.green('\n  All caches are fresh.\n'));
    }
  });

program
  .command('clean')
  .description('Remove stale build caches')
  .option('-d, --dir <path>', 'Project root directory', '.')
  .option('-f, --framework <frameworks...>', 'Frameworks to check')
  .option('--max-age <minutes>', 'Maximum cache age in minutes', '30')
  .option('--dry-run', 'Show what would be cleaned without deleting')
  .action((opts) => {
    const config: GuardianConfig = {
      projectRoot: opts.dir,
      frameworks: (opts.framework || []) as Framework[],
      maxAgeMinutes: parseInt(opts.maxAge, 10),
      watchMode: false,
      autoClean: true,
      dryRun: opts.dryRun || false,
      verbose: false,
    };

    const checks = detectStalesCaches(config);
    const results = cleanAllStale(checks, config.projectRoot, config.dryRun);
    const report = buildReport(config.projectRoot, checks, results);

    const prefix = config.dryRun ? '[DRY RUN] ' : '';
    console.log(chalk.bold(`\n${prefix}Build Cache Guardian - Cleanup\n`));

    for (const result of results) {
      const status = result.success ? chalk.green('CLEANED') : chalk.red('FAILED');
      console.log(`  [${status}] ${result.location.name} — freed ${formatBytes(result.freedBytes)}`);
      if (result.error) {
        console.log(chalk.red(`           ${result.error}`));
      }
    }

    console.log(`\n  Total freed: ${formatBytes(report.freedBytes)}`);
    console.log(`  ${report.recommendation}\n`);

    if (!config.dryRun && report.freedBytes > 0) {
      console.log(chalk.yellow('  Remember to restart your dev server!\n'));
    }
  });

program.parse();
