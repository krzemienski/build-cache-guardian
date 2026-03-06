/**
 * Cache cleaner — removes stale caches with size reporting.
 */

import * as fs from 'fs';
import * as path from 'path';
import { CleanupResult, GuardianReport, StalenessCheck } from './types';

export function cleanCache(
  check: StalenessCheck,
  projectRoot: string,
  dryRun: boolean = false,
): CleanupResult {
  const fullPath = check.location.path.startsWith('~')
    ? check.location.path.replace('~', process.env.HOME || '')
    : path.resolve(projectRoot, check.location.path);

  if (!check.exists || !check.isStale) {
    return {
      location: check.location,
      freedBytes: 0,
      success: true,
    };
  }

  if (dryRun) {
    return {
      location: check.location,
      freedBytes: check.sizeBytes,
      success: true,
    };
  }

  try {
    fs.rmSync(fullPath, { recursive: true, force: true });
    return {
      location: check.location,
      freedBytes: check.sizeBytes,
      success: true,
    };
  } catch (err) {
    return {
      location: check.location,
      freedBytes: 0,
      success: false,
      error: String(err),
    };
  }
}

export function cleanAllStale(
  checks: StalenessCheck[],
  projectRoot: string,
  dryRun: boolean = false,
): CleanupResult[] {
  const stale = checks.filter((c) => c.isStale);
  return stale.map((check) => cleanCache(check, projectRoot, dryRun));
}

export function buildReport(
  projectRoot: string,
  checks: StalenessCheck[],
  cleanupResults: CleanupResult[],
): GuardianReport {
  const staleCount = checks.filter((c) => c.isStale).length;
  const totalCacheSize = checks.reduce((sum, c) => sum + c.sizeBytes, 0);
  const freedBytes = cleanupResults.reduce((sum, r) => sum + r.freedBytes, 0);

  let recommendation = '';
  if (staleCount === 0) {
    recommendation = 'All caches are fresh. No action needed.';
  } else if (staleCount <= 2) {
    recommendation = `${staleCount} stale cache(s) found. Consider cleaning to avoid phantom build errors.`;
  } else {
    recommendation = `${staleCount} stale caches detected. Restart your dev server after cleaning.`;
  }

  return {
    projectRoot,
    checkedAt: new Date(),
    cacheLocations: checks,
    staleCount,
    totalCacheSize,
    cleanupResults,
    freedBytes,
    recommendation,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}
