# Build Cache Guardian

> The ghost bug that wasn't a bug at all — and the cache staleness detector that stopped us from chasing stale builds for hours

Detect and clean stale build caches across multiple frameworks. When your Next.js hot reload shows yesterday's code, when Vite serves a deleted component, or when webpack bundles a phantom module — Build Cache Guardian tells you why and cleans it up.

## Architecture

```mermaid
flowchart LR
    A[Project Root<br/>scan] --> B[Framework<br/>Detection]
    B --> C[Cache Location<br/>Discovery]
    C --> D[Staleness Check<br/>mtime + size]
    D --> E{Stale?}
    E -->|yes| F[Report + Clean<br/>rm -rf cache/]
    E -->|no| G[Fresh]
    F --> H[Guardian Report<br/>freed bytes]

    style D fill:#6366f1,color:#fff
    style E fill:#22d3ee,color:#000
```

## Quick Start

```bash
git clone https://github.com/krzemienski/build-cache-guardian.git
cd build-cache-guardian
npm install
npm run build
```

## Usage

```bash
# Scan for stale caches in current directory
cache-guardian scan

# Scan a specific project with custom max age
cache-guardian scan --dir ./my-project --max-age 60

# Scan specific frameworks only
cache-guardian scan --framework nextjs vite

# Verbose output (show fresh caches too)
cache-guardian scan --verbose

# Clean stale caches
cache-guardian clean --dir ./my-project

# Dry run (show what would be cleaned)
cache-guardian clean --dry-run
```

### TypeScript API

```typescript
import { detectStalesCaches, cleanAllStale, buildReport } from 'build-cache-guardian';
import type { GuardianConfig } from 'build-cache-guardian';

const config: GuardianConfig = {
  projectRoot: './my-project',
  frameworks: ['nextjs', 'vite'],
  maxAgeMinutes: 30,
  watchMode: false,
  autoClean: false,
  dryRun: false,
  verbose: true,
};

const checks = detectStalesCaches(config);
const stale = checks.filter(c => c.isStale);

console.log(`Found ${stale.length} stale caches`);

const results = cleanAllStale(stale, config.projectRoot, false);
const report = buildReport(config.projectRoot, checks, results);
console.log(`Freed ${report.freedBytes} bytes`);
```

### Supported Frameworks

| Framework | Cache Locations | Config Files |
|-----------|----------------|--------------|
| Next.js | `.next/cache`, `.next/static` | `next.config.*` |
| Vite | `node_modules/.vite` | `vite.config.*` |
| webpack | `node_modules/.cache/webpack` | `webpack.config.*` |
| Turbopack | `.next/cache/turbopack` | `next.config.*` |
| Xcode | `DerivedData/`, `Build/` | `*.xcodeproj` |
| Gradle | `.gradle/`, `build/` | `build.gradle*` |
| Cargo | `target/` | `Cargo.toml` |
| Generic | `dist/`, `build/`, `.cache/` | `tsconfig.json` |

### Staleness Detection

A cache is considered **stale** when:
- Its last modification time exceeds `maxAgeMinutes`
- Source files have been modified more recently than the cache
- The framework's config files changed after the last cache write

## From the Blog

This is the companion repo for [Agentic Development #31: Build Cache Guardian: When "It Works on My Machine" Is a Lie](https://agenticdevelopment.com/posts/post-31-build-cache-guardian).

Key findings from the post:
- 40% of "strange behavior" bugs during development traced back to stale caches
- Next.js `.next/cache` was the most frequent offender — hot reload doesn't always invalidate
- Config file changes (next.config.js, vite.config.ts) almost always require a full cache clear
- Automated detection saved an average of 23 minutes per debugging session

## License

MIT
