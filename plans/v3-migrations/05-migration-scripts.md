# 05 - Write migration scripts for isotc204 and isotc211

**Status: DONE** — scripts live in glossarist-ruby/scripts/ (migrate_isotc204_to_v3.rb, migrate_isotc211_to_v3.rb); datasets migrated per 03/04

## Scripts to write

### 1. `scripts/migrate_isotc204_to_v3.rb`

```ruby
require "glossarist"

DIR = "/Users/mulgogi/src/geolexica/isotc204-glossary/concepts"

ISO_TS_14812_SECTIONS = {
  "3.1" => "General concepts",
  "3.2" => "Transport information and control",
  "3.3" => "ITS station",
  "3.4" => "Communications",
  "3.5" => "ITS services",
  "3.6" => "Geospatial",
  "3.7" => "Driving automation",
}.freeze

ISO_TS_14812_DATE = "2022-01-01T00:00:00+00:00"
ISO_TS_14812_SOURCE = "urn:iso:std:iso:ts:14812"

collection = Glossarist::ManagedConceptCollection.new
collection.load_from_files(DIR)

collection.each do |concept|
  # Set status and date_accepted
  concept.status = "valid"
  concept.date_accepted = Glossarist::ConceptDate.new(type: "accepted", date: ISO_TS_14812_DATE)

  # Extract section from identifier (e.g., "3.1.3.6" -> "3.1")
  identifier = concept.data.id.to_s
  section_code = identifier.split(".")[0..1].join(".")
  section_uri = "section-#{section_code.gsub('.', '-')}"

  # Add domain ConceptReference
  concept.data.domains ||= []
  concept.data.domains << Glossarist::ConceptReference.new(
    concept_id: section_uri,
    source: ISO_TS_14812_SOURCE,
    ref_type: "domain",
  )

  # Add broader relation to section
  concept.related ||= []
  concept.related << Glossarist::RelatedConcept.new(
    type: "broader",
    content: section_uri,
    ref: Glossarist::Citation.new(source: "ISO/TS 14812", id: section_uri),
  )
end

# Create section hierarchy concepts
ISO_TS_14812_SECTIONS.each do |code, title|
  section_uri = "section-#{code.gsub('.', '-')}"
  mc = Glossarist::ManagedConcept.new(
    data: Glossarist::ManagedConceptData.new(
      id: section_uri,
      domains: [Glossarist::ConceptReference.new(
        concept_id: section_uri,
        source: ISO_TS_14812_SOURCE,
        ref_type: "domain",
      )],
    ),
  )
  mc.status = "valid"
  l10n = Glossarist::LocalizedConcept.new
  l10n.data = Glossarist::ConceptData.new(
    id: section_uri,
    language_code: "eng",
    terms: [Glossarist::Designation::Expression.new(
      type: "expression",
      designation: title,
      normative_status: "preferred",
    )],
  )
  l10n.entry_status = "valid"
  mc.add_l10n(l10n)

  # Add narrower to child concepts
  narrower = collection.select { |c| c.data.id.to_s.start_with?("#{code}.") }
  narrower.each do |child|
    mc.related ||= []
    mc.related << Glossarist::RelatedConcept.new(
      type: "narrower",
      content: child.data.id.to_s,
      ref: Glossarist::Citation.new(source: "ISO/TS 14812", id: child.data.id.to_s),
    )
  end
  mc.related = nil if mc.related&.empty?

  collection.store(mc)
end

collection.save_to_files(DIR)
```

### 2. `scripts/migrate_isotc211_to_v3.rb`

```ruby
require "glossarist"

DIR = "/Users/mulgogi/src/geolexica/isotc211-glossary/concepts"

collection = Glossarist::ManagedConceptCollection.new
collection.load_from_files(DIR)

# Build index: ISO standard ref -> concept IDs for domain mapping
std_domains = {}

collection.each do |concept|
  eng = concept.localization("eng")
  next unless eng

  auth_source = eng.data.authoritative_source.first
  next unless auth_source&.origin

  ref_text = auth_source.origin.text || auth_source.origin.ref
  next unless ref_text

  # Extract ISO standard ref (e.g., "ISO 19136-1:2020" -> "iso-19136-1")
  std_ref = ref_text.match(/(ISO[/\s\w]+?)[\s,]/)&.[](1)
  next unless std_ref

  std_id = std_ref.downcase.gsub(/[\s\/]/, "-").gsub(/:$/, "")
  (std_domains[std_id] ||= []) << concept.data.id

  # Add domain at managed level
  concept.data.domains ||= []
  concept.data.domains << Glossarist::ConceptReference.new(
    concept_id: std_id,
    source: "urn:iso:std:iso",
    ref_type: "domain",
  )

  # For superseded/retired concepts, the status is already set
  # but we should add related entries if a replacement is identifiable
  # (This requires manual analysis or additional heuristics)
end

collection.save_to_files(DIR)
```

### Implementation notes

Both scripts should:
1. Be idempotent (safe to run multiple times)
2. Not duplicate existing domains/related entries
3. Preserve all existing fields
4. Log what was added
