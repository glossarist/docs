# 04 - Migrate isotc204-glossary to complete v3

**Status: DONE**

## Dataset summary
- 312 concepts in grouped YAML format
- Single language (eng only)
- Already has: `schema_version: '3'`, proper sources with links, URN references in definitions
- Missing: `domains` at managed level, `related` at managed level, `status`, `date_accepted`

## Source pipeline
Manually curated from ISO/TS 14812:2022. Originally created via Glossarist desktop app.

## Missing fields

### 1. `status` at managed concept level
All concepts should have `status: valid`.

### 2. `date_accepted` at managed concept level
ISO/TS 14812:2022 was published 2022. All concepts accepted on that date.
Set `date_accepted: '2022-01-01T00:00:00+00:00'` (or actual publication date).

### 3. `domains` at managed concept level
ISO/TS 14812 uses a structured clause numbering: `3.X.Y.Z` where:
- `3.1` = General concepts
- `3.2` = Transport information
- `3.3` = ITS station
- `3.4` = Communications
- `3.5` = ITS services
- `3.6` = Geospatial
- `3.7` = Driving automation

Each subsection (3.X) should be a domain ConceptReference.

**Strategy:**
```yaml
domains:
- concept_id: section-3-1
  source: urn:iso:std:iso:14812
  ref_type: domain
```

Also: 53 concepts already have `domain:` at the localized level (string values like "driving automation", "ITS-S", etc.). These should be kept but also mapped to proper ConceptReferences at managed level.

### 4. `related` at managed concept level
Cross-references exist in definitions as URN mentions:
```
{{urn:iso:std:iso:14812:3.1.1.1,entity}}
{{urn:iso:std:iso:14812:3.1.3.7,architecture view,architecture views}}
```

These are already inline references, not formal related concepts. For v3 completeness, we could extract `compare` or `see` relationships from these mentions, but this is optional — the URN mentions already serve as cross-references.

### 5. Section hierarchy concepts
Similar to IEV area/section concepts, create section concepts for each 3.X subsection:
- `section-3-1` = "General concepts"
- `section-3-2` = "Transport information"
- etc.

Each regular concept gets `broader` relation to its section. Each section gets `narrower` to its concepts.

## Results (2026-05-21)
- 319 concepts total (312 original + 7 section concepts)
- All 312 original concepts: status=valid, date_accepted, domains, related (broader)
- 7 section hierarchy concepts with narrower relations
- Script: `scripts/migrate_isotc204_to_v3.rb` on branch `chore/v3-migration-scripts`
- PR: glossarist/glossarist-ruby#165

Write a Ruby script (`scripts/migrate_isotc204_to_v3.rb`) that:
1. Loads all concepts
2. For each concept:
   a. Set `status: 'valid'`
   b. Set `date_accepted` to ISO/TS 14812 publication date
   c. Extract section from identifier (3.X.Y.Z → section-3-X)
   d. Add domain ConceptReference for section
   e. Add `broader` relation to section concept
3. Create section hierarchy concepts
4. Save all

## Section title mapping
From ISO/TS 14812:2022 Table of Contents:
```
3.1 General concepts
3.2 Transport information and control
3.3 ITS station
3.4 Communications
3.5 ITS services
3.6 Geospatial
3.7 Driving automation
```
