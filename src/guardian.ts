/**
 * Cache Guardian — orchestrates detection, analysis, and cleanup.
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import {
  GuardianConfig,
  Recommendation,
  StalenessLevel,
  StalenessReport,
} from './types';
import { CacheDetector } from './detector';

export class CacheGuardian {
  private config: GuardianConfig;
  private detector: CacheDetector;

  constructor(config: GuardianConfig) {
    this.config = config;
    this.detector = new CacheDetector(config.projectPath, config.frameworks);
  }

  async analyze(): Promise<StalenessReport> {
    const cacheEntries = this.detector.findCacheEntries();
    if (cacheEntries.length === 0) {
      return {
        projectPath: this.config.projectPath,
        timestamp: Date.now(),
        cacheEntries: [],
        sourceChanges: [],
        staleCaches: [],
        recommendations: [],
        overallStatus: 'fresh',
        requiresRestart: false,
      };
    }

    // Find the oldest cache timestamp
    const oldestCache = Math.min(...cacheEntries.map((c) => c.lastModified));
    const sourceChanges = await this.detector.findSourceChanges(oldestCache);

    // Find the latest source change
    const latestSourceChange =
      sourceChanges.length > 0
        ? Math.max(...sourceChanges.map((s) => s.modifiedAt))
        : 0;

    // Assess staleness for each cache
    const assessed = cacheEntries.map((cache) => {
      const profile = this.detector.getProfile(cache.framework);
      return this.detector.assessStaleness(
        cache,
        latestSourceChange,
        profile.stalenessThresholdMs,
      );
    });

    const staleCaches = assessed.filter(
      (c) => c.stalenessLevel === 'stale' || c.stalenessLevel === 'critical',
    );

    // Generate recommendations
    const recommendations = this.generateRecommendations(staleCaches, sourceChanges);

    // Determine overall status
    let overallStatus: StalenessLevel = 'fresh';
    if (assessed.some((c) => c.stalenessLevel === 'critical')) {
      overallStatus = 'critical';
    } else if (assessed.some((c) => c.stalenessLevel === 'stale')) {
      overallStatus = 'stale';
    } else if (assessed.some((c) => c.stalenessLevel === 'warm')) {
      overallStatus = 'warm';
    }

    const requiresRestart = sourceChanges.some(
      (s) => s.isConfigFile || s.isRouteFile || s.isSchemaFile,
    );

    return {
      projectPath: this.config.projectPath,
      timestamp: Date.now(),
      cacheEntries: assessed,
      sourceChanges,
      staleCaches,
      recommendations,
      overallStatus,
      requiresRestart,
    };
  }

  async clean(report?: StalenessReport): Promise<string[]> {
    const analysisReport = report || (await this.analyze());
    const cleaned: string[] = [];

    for (const rec of analysisReport.recommendations) {
      if (rec.action === 'clean' || rec.action === 'rebuild') {
        try {
          if (this.config.verbose) {
            console.log(`  Cleaning: ${rec.target}`);
          }
          const targetPath = path.join(this.config.projectPath, rec.target);
          if (fs.existsSync(targetPath)) {
            fs.rmSync(targetPath, { recursive: true, force: true });
            cleaned.push(rec.target);
          }
        } catch (err) {
          console.error(`  Failed to clean ${rec.target}: ${err}`);
        }
      }
    }

    return cleaned;
  }

  private generateRecommendations(
    staleCaches: typeof this.detector extends CacheDetector ? ReturnType<CacheDetector['findCacheEntries']> : never[],
    sourceChanges: Awaited<ReturnType<CacheDetector['findSourceChanges']>>,
  ): Recommendation[] {
    const recommendations: Recommendation[] = [];
    const hasConfigChange = sourceChanges.some((s) => s.isConfigFile);
    const hasRouteChange = sourceChanges.some((s) => s.isRouteFile);
    const hasSchemaChange = sourceChanges.some((s) => s.isSchemaFile);

    for (const cache of staleCaches) {
      const profile = this.detector.getProfile(cache.framework);

      if (cache.stalenessLevel === 'critical') {
        recommendations.push({
          action: 'clean',
          target: cache.path,
          reason: `Cache is critically stale (${formatDelta(Date.now() - (cache.staleSince || 0))} behind source)`,
          command: profile.cleanCommand,
          priority: 'high',
        });
      } else if (cache.stalenessLevel === 'stale') {
        recommendations.push({
          action: 'clean',
          target: cache.path,
          reason: `Cache is stale — source files changed after last build`,
          command: profile.cleanCommand,
          priority: 'medium',
        });
      }
    }

    if (hasConfigChange) {
      const profiles = this.detector.getProfiles();
      for (const profile of profiles) {
        recommendations.push({
          action: 'restart',
          target: 'dev-server',
          reason: 'Config file changed — dev server restart required',
          command: profile.restartCommand,
          priority: 'high',
        });
      }
    }

    if (hasRouteChange) {
      recommendations.push({
        action: 'restart',
        target: 'dev-server',
        reason: 'Route file changed — dev server may need restart for new routes',
        command: 'Ctrl+C && npm run dev',
        priority: 'high',
      });
    }

    if (hasSchemaChange) {
      recommendations.push({
        action: 'rebuild',
        target: 'schema',
        reason: 'Schema file changed — regeneration required',
        command: 'npx prisma generate',
        priority: 'high',
      });
    }

    return recommendations;
  }
}

function formatDelta(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3_600_000) return `${(ms / 60_000).toFixed(1)}min`;
  return `${(ms / 3_600_000).toFixed(1)}h`;
}
