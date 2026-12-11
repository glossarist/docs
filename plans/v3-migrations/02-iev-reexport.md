# 02 - Re-export IEV dataset with v3 model

**Status: DONE**

After fixing the IEV exporter, re-export the full IEV dataset from Excel source.

## Source data
- Excel: `/Users/mulgogi/src/glossarist/iev-data/termbase.xlsx` (14MB)
- Subject areas: `/Users/mulgogi/src/glossarist/iev/data/subject_areas.yaml`

## Actual output (2026-05-21)
- 23,079 managed concepts (22,228 regular + 99 areas + 752 sections)
- 268,284 localized concepts
- Each managed concept has: schema_version: '3', domains, related (broader), status
- Area/section hierarchy concepts with narrower relations
- Supersedes promoted to managed level
- Re-export took 27m 28s

## Re-export command
```bash
cd /Users/mulgogi/src/glossarist/iev
bundle exec exe/iev export /Users/mulgogi/src/glossarist/iev-data/termbase.xlsx \
  -o /Users/mulgogi/src/glossarist/glossarist-data-iev/concepts \
  --include-areas
```

## Post-export steps
1. Update `register.yaml` with `schema_version: '3'`
2. Update `glossarist-data-iev` git repo
3. Rebuild geolexica.org site via vocabulary-browser

## Verification
```bash
# Check domains present
find concepts/concept -name "*.yaml" -print0 | xargs -0 grep -l "domains:" | wc -l
# Expected: ~22,328 (concepts + area/section concepts)

# Check related present
find concepts/concept -name "*.yaml" -print0 | xargs -0 grep -l "^related:" | wc -l
# Expected: ~22,328 (all have broader) + area/section with narrower

# Check status present
find concepts/concept -name "*.yaml" -print0 | xargs -0 grep -l "^status:" | wc -l
# Expected: ~22,328

# Validate
cd /Users/mulgogi/src/glossarist/glossarist-ruby
bundle exec exe/glossarist validate /Users/mulgogi/src/glossarist/glossarist-data-iev
```
