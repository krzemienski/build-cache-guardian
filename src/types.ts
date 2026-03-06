/**
 * Type definitions for Build Cache Guardian.
 */

export interface CacheLocation {
  name: string;
  path: string;
  framework: Framework;
  patterns: string[];
  description: string;
}

export type Framework =
  | 'nextjs'
  | 'vite'
  | 'webpack'
  | 'turbopack'
  | 'xcode'
  | 'gradle'
  | 'cargo'
  | 'generic';

export interface StalenessCheck {
  location: CacheLocation;
  exists: boolean;
  sizeBytes: number;
  lastModified: Date | null;
  staleSince: Date | null;
  isStale: boolean;
  reason: string;
}

export interface GuardianConfig {
  projectRoot: string;
  frameworks: Framework[];
  maxAgeMinutes: number;
  watchMode: boolean;
  autoClean: boolean;
  dryRun: boolean;
  verbose: boolean;
}

export interface CleanupResult {
  location: CacheLocation;
  freedBytes: number;
  success: boolean;
  error?: string;
}

export interface GuardianReport {
  projectRoot: string;
  checkedAt: Date;
  cacheLocations: StalenessCheck[];
  staleCount: number;
  totalCacheSize: number;
  cleanupResults: CleanupResult[];
  freedBytes: number;
  recommendation: string;
}
