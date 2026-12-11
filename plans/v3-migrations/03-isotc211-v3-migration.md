# 03 - Migrate isotc211-glossary to complete v3

**Status: DONE**

## Dataset summary
- 1,507 concepts in grouped YAML format
- Multi-language (eng, ara, zho, dan, nld, fin, fra, deu, jpn, kor, msa, pol, rus, spa, swe)
- Already has: `schema_version: '3'`, `status`, `date_accepted`, proper sources with links
- Missing: `domains` at managed level, `related` at managed level

## Source pipeline
1. Excel spreadsheets → tc211-termbase gem → v1 YAML (`concepts/concept-*.yaml`)
2. v1 YAML → glossarist `SchemaMigration` → v2 format (grouped)
3. v2 format → `upgrade_dataset_to_v3.rb` → v3 (added schema_version only)

## Missing fields

### 1. `domains` at managed concept level
Each concept comes from a specific ISO standard (visible in authoritative source). Should map to domain ConceptReferences.

**Strategy:** Extract the ISO standard from the authoritative source ref (e.g., "ISO 19136-1:2020" → domain reference). Each source standard acts as a domain.

```yaml
domains:
- concept_id: iso-19136-1
  source: urn:iso:std:iso:19136-1
  ref_type: domain
```

### 2. `related` at managed concept level
Superseded and retired concepts should have related entries.

**Strategy:** For concepts with `status: superseded`, check if a replacement exists in the collection and add `superseded_by` relation. For `status: retired`, mark as deprecated.

### 3. URN concept mentions in definitions
Unlike isotc204 which uses `{{urn:iso:std:iso:14812:3.1.1.2,entity}}`, isotc211 definitions are plain text with no cross-references.

**Strategy:** Extract concept mentions from definitions by matching known term designations to other concepts in the collection. Use `{{term, urn:iso:std:iso:termid}}` format.

This is a large task — potentially needs manual review or NLP assistance. Could be deferred.

## Results (2026-05-21)
- 1,633 concepts total (1,507 original + 126 domain concepts)
- 1,401 concepts got domains from authoritative source ref (93%)
- 104 concepts without parseable ISO ref (non-ISO sources, adapted from, etc.)
- Domain concepts created per ISO standard with narrower relations
- Script: `scripts/migrate_isotc211_to_v3.rb` on branch `chore/v3-migration-scripts`
- PR: glossarist/glossarist-ruby#165

Write a Ruby script (`scripts/migrate_isotc211_to_v3.rb`) that:
1. Loads all concepts via `ConceptManager`
2. For each concept:
   a. Extract ISO standard ref from authoritative source → add as domain
   b. If status is superseded/retired, check for replacement → add related
   c. Ensure `status` is set
   d. Ensure `date_accepted` is at managed level (already done)
3. Save all concepts back

## Implementation

```ruby
# scripts/migrate_isotc211_to_v3.rb
require "glossarist"

DIR = "/Users/mulgogi/src/geolexica/isotc211-glossary/concepts"

collection = Glossarist::ManagedConceptCollection.new
collection.load_from_files(DIR)

collection.each do |concept|
  # Add domains from authoritative source
  eng = concept.localization("eng")
  auth_source = eng&.data&.authoritative_source&.first
  if auth_source&.origin&.text.present?
    std_ref = auth_source.origin.text.sub(/:\d{4}$/, "")
    concept.data.domains ||= []
    concept.data.domains << Glossarist::ConceptReference.new(
      concept_id: std_ref.downcase.gsub(/[\s\/]/, "-"),
      source: "urn:iso:std:iso",
      ref_type: "domain",
    )
  end

  # Promote supersession relations
  # TODO: determine replacement concept for superseded/retired concepts
end

collection.save_to_files(DIR)
```
