/**
 * Build Cache Guardian — stale cache detection and cleanup.
 */

export { detectStalesCaches, checkStaleness, getLocationsForFrameworks } from './detector';
export { cleanCache, cleanAllStale, buildReport, formatBytes } from './cleaner';
export type {
  CacheLocation,
  CleanupResult,
  Framework,
  GuardianConfig,
  GuardianReport,
  StalenessCheck,
} from './types';
