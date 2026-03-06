#!/usr/bin/env bash
# Example: Scan a Next.js project for stale caches

# Scan with default settings (30 min max age)
npx cache-guardian scan --dir ./my-nextjs-app --framework nextjs

# Scan all frameworks with verbose output
npx cache-guardian scan --dir . --verbose

# Clean stale caches (dry run first)
npx cache-guardian clean --dir ./my-nextjs-app --dry-run

# Actually clean
npx cache-guardian clean --dir ./my-nextjs-app
