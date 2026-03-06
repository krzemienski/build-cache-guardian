/**
 * Stale cache detector — scans known cache locations for staleness.
 */

import * as fs from 'fs';
import * as path from 'path';
import { CacheLocation, Framework, GuardianConfig, StalenessCheck } from './types';

const CACHE_LOCATIONS: CacheLocation[] = [
  {
    name: 'Next.js Cache',
    path: '.next/cache',
    framework: 'nextjs',
    patterns: ['.next/cache/**'],
    description: 'Next.js build cache and compiled routes',
  },
  {
    name: 'Next.js Build Output',
    path: '.next',
    framework: 'nextjs',
    patterns: ['.next/**'],
    description: 'Full Next.js build output directory',
  },
  {
    name: 'Vite Cache',
    path: 'node_modules/.vite',
    framework: 'vite',
    patterns: ['node_modules/.vite/**'],
    description: 'Vite dependency pre-bundling cache',
  },
  {
    name: 'Webpack Cache',
    path: 'node_modules/.cache/webpack',
    framework: 'webpack',
    patterns: ['node_modules/.cache/webpack/**'],
    description: 'Webpack persistent build cache',
  },
  {
    name: 'Turbopack Cache',
    path: '.next/cache/turbopack',
    framework: 'turbopack',
    patterns: ['.next/cache/turbopack/**'],
    description: 'Turbopack incremental compilation cache',
  },
  {
    name: 'Xcode DerivedData',
    path: '~/Library/Developer/Xcode/DerivedData',
    framework: 'xcode',
    patterns: ['DerivedData/**'],
    description: 'Xcode build artifacts and indexes',
  },
  {
    name: 'Gradle Cache',
    path: '.gradle',
    framework: 'gradle',
    patterns: ['.gradle/**'],
    description: 'Gradle build cache and daemon files',
  },
  {
    name: 'Cargo Target',
    path: 'target',
    framework: 'cargo',
    patterns: ['target/**'],
    description: 'Rust/Cargo build artifacts',
  },
  {
    name: 'TypeScript Cache',
    path: 'tsconfig.tsbuildinfo',
    framework: 'generic',
    patterns: ['*.tsbuildinfo'],
    description: 'TypeScript incremental build info',
  },
];

export function getLocationsForFrameworks(frameworks: Framework[]): CacheLocation[] {
  if (frameworks.length === 0) {
    return CACHE_LOCATIONS;
  }
  return CACHE_LOCATIONS.filter(
    (loc) => frameworks.includes(loc.framework) || loc.framework === 'generic',
  );
}

function getDirectorySize(dirPath: string): number {
  let totalSize = 0;
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isFile()) {
        totalSize += fs.statSync(fullPath).size;
      } else if (entry.isDirectory()) {
        totalSize += getDirectorySize(fullPath);
      }
    }
  } catch {
    // Permission denied or other error
  }
  return totalSize;
}

function getLastModified(targetPath: string): Date | null {
  try {
    const stat = fs.statSync(targetPath);
    return stat.mtime;
  } catch {
    return null;
  }
}

export function checkStaleness(
  location: CacheLocation,
  projectRoot: string,
  maxAgeMinutes: number,
): StalenessCheck {
  const fullPath = location.path.startsWith('~')
    ? location.path.replace('~', process.env.HOME || '')
    : path.resolve(projectRoot, location.path);

  const exists = fs.existsSync(fullPath);
  if (!exists) {
    return {
      location,
      exists: false,
      sizeBytes: 0,
      lastModified: null,
      staleSince: null,
      isStale: false,
      reason: 'Cache directory does not exist',
    };
  }

  const stat = fs.statSync(fullPath);
  const sizeBytes = stat.isDirectory() ? getDirectorySize(fullPath) : stat.size;
  const lastModified = stat.mtime;
  const now = new Date();
  const ageMinutes = (now.getTime() - lastModified.getTime()) / (1000 * 60);
  const isStale = ageMinutes > maxAgeMinutes;

  return {
    location,
    exists: true,
    sizeBytes,
    lastModified,
    staleSince: isStale ? lastModified : null,
    isStale,
    reason: isStale
      ? `Cache is ${Math.round(ageMinutes)} minutes old (max: ${maxAgeMinutes})`
      : `Cache is fresh (${Math.round(ageMinutes)} min old)`,
  };
}

export function detectStalesCaches(config: GuardianConfig): StalenessCheck[] {
  const locations = getLocationsForFrameworks(config.frameworks);
  return locations.map((loc) =>
    checkStaleness(loc, config.projectRoot, config.maxAgeMinutes),
  );
}
