# 06 - Rebuild geolexica sites after dataset updates

**Status: UNBLOCKED, awaiting tooling decision** — references glossarist-vocabulary-browser (deleted); rebuilds should go through concept-browser (cie-eilv pattern) instead

After all datasets are re-exported/migrated, rebuild all Geolexica sites.

## Sites to rebuild
1. `isotc204.geolexica.org` — from `isotc204-glossary`
2. `isotc211.geolexica.org` — from `isotc211-glossary`
3. `osgeo.geolexica.org` — from `osgeo-glossary`
4. `geolexica.org` — from `glossarist-data-iev`

## Build command
```bash
cd /Users/mulgogi/src/glossarist/glossarist-vocabulary-browser
node scripts/generate-data.mjs --dataset /path/to/glossary
node_modules/.bin/vite build --config vite.config.sites.mjs
```

## Verification
- Each site should load without JS errors
- Concept count should match dataset:
  - isotc204: 312
  - isotc211: 1,507
  - osgeo: 444
  - geolexica.org: ~24,491 (IEV + other datasets)
