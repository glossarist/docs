# FAIR self-assessment — the OIML terminology register

Self-assessment of `https://vocab.oimlsmart.org` against the FAIR principles
(Wilkinson et al., 2016), one section per principle. Every claim below was
checked against the live service on **2026-12-05** (serving build
`b2026-12-05-v2`); where a principle is only partly met, the gap and its
owner are stated. This is a self-assessment, not a certification.

Summary: **10 met · 3 partial · 0 not met** (A1 is assessed as its two sub-principles).

| Principle | Status | One-line evidence |
|---|---|---|
| F1 unique, persistent identifiers | met (caveat) | `/id/{register}/concept/{uuid}` → 303 → JSON-LD on `vocab.oimlsmart.org` |
| F2 rich metadata | met | DCAT: 1 catalog, 16 datasets, 48 distributions; PROV-O at `/prov` |
| F3 metadata name the data | met | dataset `@id` = register IRI; entry IRIs in every export |
| F4 registered or indexed | **partial** | sitemap (7,535 URLs) and `/dcat`; no w3id / LOV / DataCite yet |
| A1.1 open protocol | met | HTTPS, no login for reads; REST, SPARQL, MCP |
| A1.2 protocol for metadata | met | content negotiation, ETag/304, SPARQL JSON, OpenAPI 3.1 |
| A2 metadata outlives data | met | data and metadata share one immutable build in R2 |
| I1 formal representation | met | JSON-LD / Turtle against the GLOSS ontology, SHACL-validated |
| I2 FAIR vocabularies | met | SKOS, SKOS-XL, DCAT, PROV-O, dcterms, ISO 25964 |
| I3 references to other metadata | **partial** | sources and cross-register IRIs; no external vocabulary links yet |
| R1.1 clear license | **partial** | `dct:rights` on every dataset; software MIT; no open license on vocabulary text |
| R1.2 detailed provenance | met | `/prov`, build id in every API response, git as the source of truth |
| R1.3 domain standards | met | ISO 10241-1 model, ISO 19135-style procedure, TBX, W3C VC |

## Findable

**F1 — globally unique and persistent identifiers.** *Met, with one caveat.*
Every entry has an HTTP URI: `https://vocab.oimlsmart.org/id/{register}/concept/{uuid}`
answers `303` to the entry's JSON-LD on the same origin (checked:
`/id/viml-2022/concept/1.01` → `/vocab/data/viml-2022/concepts/1.01.jsonld`).
Identifiers inside the data use the same canonical base, `vocab.oimlsmart.org/vocab`,
since 2026-12-04 (one base for the site, the data and the API). *Caveat:* the
base is an operational domain, not a permanent one — a `w3id.org` permalink
and DOI options are tracked (glossarist-server#35) and need the owner.

**F2 — rich metadata.** *Met.* `GET /dcat` returns a DCAT 3 catalog: 1
catalog, 16 datasets, 48 distributions and 2 data services, with titles,
issue dates, languages, rights and landing pages. `GET /prov` returns
PROV-O for each build. Each entry carries its status, its localizations and
its sources; supersession is stated where datasets model it (coverage 0.2897,
reported by `/conformance`).

**F3 — metadata clearly and explicitly include the identifier of the data.**
*Met.* A dataset's `@id` is its register IRI; every distribution names the
export URL it serves; entry IRIs appear verbatim in the JSON-LD and Turtle.

**F4 — registered or indexed in a searchable resource.** *Partial.* The
service publishes its own catalog (`/dcat`) and a sitemap (7,535 URLs on the
canonical base), and is described for agents in `llms.txt` and `openapi.json`.
It is not yet registered in a third-party registry (w3id, LOV, DataCite) —
owner action.

## Accessible

**A1.1 — retrievable by an open, free protocol.** *Met.* Reads need neither
login nor payment: REST (`/v1`), SPARQL (`/sparql`), MCP (`/mcp`), plain
downloads. Limits are stated, not hidden: SPARQL is read-only and
cost-limited (a whole-store scan is refused with a problem report); the
question-answering service has a daily budget.

**A1.2 — an interoperable protocol for the metadata.** *Met.* Content
negotiation on every entry (JSON-LD by default; Turtle, TBX, CSV, JSON),
`ETag`/`304`, RFC 9457 problem details, SPARQL 1.1 JSON results, and an
OpenAPI 3.1 description of all 41 paths.

**A2 — accessible even when the data is no longer available.** *Met, by
construction.* Data and metadata are published as one immutable build in
object storage, keyed by build id; `/dcat` and `/prov` describe the build
independently of any dataset's availability, and earlier builds are not
overwritten. (If the service itself is down, so is its catalog — the GitHub
Pages mirror carries the same static data and metadata files.)

## Interoperable

**I1 — a formal, accessible, shared language for knowledge representation.**
*Met.* JSON-LD and Turtle against the GLOSS ontology (SKOS-aligned), with the
SHACL shapes published at `/ontologies/gloss-shacl` and validated in the
build.

**I2 — FAIR-compliant vocabularies.** *Met.* Reuses SKOS, SKOS-XL, DCAT,
PROV-O, dcterms and the ISO 25964 thesaurus namespace; the GLOSS extension is
documented and shape-constrained.

**I3 — references to other metadata.** *Met.* Entries cite their sources
(document and clause), registers cite each other by IRI (cross-tenant SPARQL),
and credentials reference their issuer keys. The units tenant maps its 126
`qudt:Unit` and 200 `qudt:QuantityKind` instances to QUDT and SIDF by
`skos:exactMatch` (450 links; 195 dimension vectors) — QUDT stays external,
mapped, never restated; the interlinking policy is in the SPARQL cookbook §8.

## Reusable

**R1.1 — a clear license.** *Partial.* Every dataset in the catalog carries a
rights statement (`dct:rights`: “© OIML/BIML. Vocabulary content © OIML/BIML;
VIM/VIML vocabulary text © JCGM/BIPM/ISO as applicable.”). The software is
MIT (LICENSE files in glossarist-server, -mcp, -sparql, -js; MIT declared in
the concept-browser and glossarist-js packages). *Gaps:* the vocabulary text
is copyrighted, not openly licensed — a licensing decision for OIML and JCGM,
not for the engineering side (glossarist/docs#5); and the license metadata was
inconsistent — three packages shipped an MIT LICENSE file without a
`license` field in `package.json` (fields added 2026-12-05: glossarist-server#144,
glossarist-mcp#17, glossarist-sparql#30); concept-browser declares MIT in its
manifest but ships no LICENSE file, which is the owner's statement to make.

**R1.2 — detailed provenance.** *Met.* Each build has PROV-O activity, entity
and agent records (`/prov`); every API response names the build it came from;
the datasets live in git repositories, so content history is reviewable; the
register can issue cryptographically verifiable credentials for its own facts.

**R1.3 — data meet domain-relevant community standards.** *Met.* The concept
model is ISO 10241-1 (glossarist), the register procedure follows the
ISO 19135 style (proposal → review → acceptance), TBX and CSV exports serve
the terminology-tooling community, and credentials follow W3C Verifiable
Credentials.

## Moving the partials to met

| Gap | What it takes | Whose |
|---|---|---|
| F4 registration | a `w3id.org` redirect and registry entries (LOV / DataCite) | owner |
| I3 external links | **Met** — QUDT/SIDF `skos:exactMatch` links live; policy in the SPARQL cookbook §8 | — |
| R1.1 vocabulary license | a licensing statement for VIM/VIML text | OIML / JCGM |
| R1.1 metadata consistency | `license` fields added 2026-12-05; a LICENSE file in concept-browser remains | owner (statement) |

Persistence basis: the dataset repositories under `glossarist/*` and
`oimlsmart/*` (git history), the immutable builds in object storage, and the
evidence log (`glossarist-server/docs/EVIDENCE.md`). The identifier and
preservation rules are in `spec/identifier-policy.md` and
`spec/preservation-policy.md` (baseline 2026-12-20).
