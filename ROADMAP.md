# GLOSSARIST ROADMAP — Repo Split, 1-Week Agent Sprint, Terminology Register Positioning

Written 2026-11-27. Successor to `GLOSSARIST-SERVER-PLAN.md` (v1, shipped) and `REGISTER-EDITOR-SPEC.md` (editor floor).
Strategic goal: as OIML, present the Ribose-run Glossarist platform to the JSI roundtable (BIPM, CIE, IEC, ISO, DCC) as the **already-live state-of-the-art system** for terminology registers — the multilingual, ISO 10241-1-style concept entries that standards bodies, terminology committees, and vocabulary publishers build, review, publish, and maintain — and make Ribose the hosting home for every party's vocabulary. ("State of the art" here means: the best register platform that exists and runs today, with every claim backed by a live URL — not a plan.)

> **STATUS 2026-11-30 — Waves 1-3 CLOSED.** Lived on master [glossarist/glossarist-server#32](https://github.com/glossarist/glossarist-server/issues/32) (22/23 boxes ticked; every unticked box is an owner gate with exact steps filed). Shipped since this doc was written: editorial workflow through slice 5 (FERIN config, DO review queues, sweeps, proposal API, **PR round-trip proven on GitHub** — OAuth role binding + Email Service are the owner-gated remainders); generic-items core with unit + quantity classes (#46); **the web editor floor** (#47, 6 slices — CR skeleton, concept edit form, real dataset-file PR writes, review diff, translate + outdated detection, collections/batch, i18n 20 locales per the LANG_CODES SSOT with ara→RTL + math previews via Plurimath→MathML + in-app help); #97 complete (core/gloss/units/agents module split, units model with EULA findings filed, **#99 fully closed — all 6 OWL-vs-SHACL divergences resolved at the shared source**); units + IEV + SIDF tenants; sparql 85% + aggregates; MCP 2026-07-28 + registry card; multi-tenant runbook + first-tenant dry run on paper. Two factual corrections to earlier drafts: the editor locale matrix is **20** (LANG_CODES SSOT), and the SPA math stack is **Plurimath→MathML** (KaTeX is not a dependency).

---

## 0. The conviction argument (why this wins)

The field is a wall of differently-typed registers with no shared infrastructure; the JSI community's own agenda documents the same picture:

| Party | Their register | What they lack today |
|---|---|---|
| BIPM | SI Reference Point / SIDF (units, constants; Turtle + PIDs) | No API, no SPARQL, no MCP, no editing procedure surface |
| CIE | e-ILV (lighting vocabulary) | Static PDF/website; **their data is already a Glossarist dataset (cie-eilv)** |
| IEC | IEV / Electropedia, IEC CDD | Nascent Open Data API; CDD closed at cdd.iec.ch (OpenCDD is the open engine) |
| ISO | OBP, ISO/IEC SMART info model, ISO 80000 (isq-smart is ours) | OBP closed/paywalled; no dereferenceable concept IRIs |
| DCC parties | refType register (calibration references) | No register backend at all |
| Part 2 | VC / Recognized Entities / UNTP | **No register engine with verifiable-credential binding exists anywhere** |

The same assessment questions recur at every register — and our live production deployment answers them **today**:

1. *Do the identifiers fulfil FAIR?* → dereferenceable `/id` IRIs with 303 conneg, w3id permalinks (Phase 0), DCAT catalog, PROV-O provenance, honest coverage reporting.
2. *How are physical units represented?* → units/quantities as item classes with IEC 62720 IRDI + QUDT/OM typing (plugin #2 — sibling data already modeled in unitsdb/isq-smart).
3. *How are the vocabularies linked?* → typed cross-register relations, one SPARQL endpoint joining concepts ↔ units ↔ sources across tenants, OWL imports (GLOSS ⊃ SKOS/SKOS-XL/ISO 25964/PROV-O).

Positioning line: **complementary, not competitive** — parties keep data ownership and governance (git repos as SSOT, FERIN procedure); we provide the serving, querying, and procedure layer at edge cost none of their JVM stacks can match. OIML is the reference tenant; every other party gets their own vocabulary live in days, not quarters.

Evidence pack: NLnet/NGI0 funding (breviter, 2021–22, public page), Ribose's ISO/TC 12 & IEC/TC 25 service (isq-smart), production OIML deployment, npm-published provenance-signed packages.

---

## 1. Current state (what's live, 2026-11-27)

- **glossarist-server** `vocab.oimlsmart.org` + workers.dev: `/v1` REST (registers/editions/concepts/designations/relations/lineage/citations/exports), conneg everywhere (JSON-LD default, Turtle, TBX, CSV, JSON), ETag/304/Vary/CORS/Problem-Details, HEAD-correct; `/sparql` (roll-our-own engine, 69% of defined read surface, cost-limited); `/mcp` (6 tools, protocol 2025-06-18); `/id/*` 303s; `/dcat`, `/prov`, `/ontologies` (+ GLOSS OWL served, SHACL publish pending); 45k-file static browser streamed from R2 per build id; 25-case golden suite (incl. French + refusals + 304); 11 registers / 8,177 concepts ingested (OIML VIM/VIML all editions).
- **glossarist-sparql** 0.1.2 + **glossarist-mcp** 0.1.2 on npm (trusted publishing, provenance-signed, release via `v*` tags).
- Ship state: 45k-object upload completing; final golden + evidence closeout on master issue #17 pending.

---

## 2. Repo-by-repo roadmap

### 2.1 glossarist-server — the platform
Now: single-tenant API + engine + site. Target: multi-tenant base register engine (generic items) + editorial workflow + conformance surface.
- [x] **P0** SHACL publish (`/ontologies/gloss-shacl`, conneg) + build-time validation gate — shipped (#33; pipeline #98)
- [x] **P0** observability (Workers Logs/Traces; Issues→webhook) — shipped (#34)
- [ ] **P0** canonical IRI (owner decision) + 301s + w3id permalink
- [x] **P1** `/v1/search?semantic=true` — live (#36; cross-lingual verified)
- [ ] **P1** AI Search trial ("ask the register" endpoint over R2)
- [x] **P2** editorial workflow — slices 0-5 live: FERIN config, DO review queues, sweeps, proposal API, **PR round-trip proven on GitHub**. Remainders are owner-gated: OAuth role binding (id.oimlsmart.org) + Email Service binding (#45)
- [x] **P2** editor UI (#47 floor, 6 slices — CR → edit form → real PR writes → review diff → translate → collections/batch → i18n/RTL/math/help; identities owner-gated)
- [x] **P3** generic-items core (#46: registry + flag-gated data plane; unit/quantity classes; flags 0 until owner flip)
- [x] **P3** plugin #2: units/quantities tenant live (#41; qudt typing); SIDF crosswalk built (#42)
- [x] **P3** `/conformance` — 12 honest classes live (#38)
- [ ] **P4** federation: DCAT harvest endpoint hardening, cross-tenant SPARQL, per-tenant domains via Workers for Platforms + DO Facets (at SDO #2)
- [ ] **P4** plugin #4 (2027): recognized entities + verifiable credentials (ML-DSA proof suites; VC as source type)

### 2.2 glossarist-sparql — the engine
- [x] **P1** read-surface closed: subqueries/BIND/MINUS/EXISTS → 85% (#17/#19-#21)
- [x] **P2** aggregates + GROUP BY/HAVING + property-paths stretch (#22; 22/26 = 85%, bench 10 queries)
- [x] **P1** perf bench suite (10 queries, warm totals published)
- [x] release via tag (trusted publishing active; 0.1.3 shipped)

### 2.3 glossarist-mcp — agent surface
- [x] **P1** protocol 2026-07-28 shipped (#43; v0.2.0 released)
- [x] **P1** `search_concepts_semantic` live
- [x] **P2** server-card/metadata live (`/mcp-server-card.json`, #81); OAuth issuer config remains owner-gated
- [ ] **P4** WriteGuard-style governance when write tools appear (recognized entities)

### 2.4 glossarist-js — SDK
- [ ] **P0** owner decision: language-tag form (#157) then implement
- [x] **P1** semantic-search client (glossarist-js#162: `glossarist/search` subpath, keyword+semantic typing with score/provenance, live-captured fixtures, problem+json error normalization)
- [x] **P3** emitOutputSet for new item classes (glossarist-js#160: units/quantities jsonld/turtle/csv projections, additive dispatch, glossary byte-identical)

### 2.5 glossarist-ruby — authoring gem/CLI
- [x] **P2** proposal→PR bridge CLI (glossarist-ruby#286 — green, merge pending)
- [ ] **P3** units/quantities ingest helpers (reuse unitsdb gem patterns)
- [ ] (TBX/GCR exports already here — server reuses)

### 2.6 concept-model — SSOT
- [x] **P0** SHACL publishing pipeline (#98: SSOT-driven generator + packaging + validation harness)
- [x] **P3** core/gloss/units/agents module split (#102/#103/#104/#105 — combined artifact graph-identical; one-way dependency + union enforcement)
- [x] **P3** units/quantity model (#104; EULA findings filed — license-clean determination owner-lane)
- [ ] **P4** VC binding model extension (credential as source/attestation type)

### 2.7 concept-browser — the read layer
- [x] **P1** relation graph view (#262)
- [x] **P1** curation queues (#263)
- [x] **P1** edition-diff view (concept-browser#279: `/dataset/:r/diff/:from/:to`, per-language field diffs via the shared review engine, honest-empty until lineage data lands; real diffs gated on #39 + the lineage.json emitter/key-space follow-ups noted on #261)
- [x] **P2** `<glossarist-term>` widget (glossarist/glossarist-term; publish = owner tag)
- [x] **P2** tree/facet navigation (#267; live in 0.7.143); multilingual UX partially via the editor i18n floor
- [ ] keep output-tree parity checklist as the gate

### 2.8 glossarist/docs — specs
- [x] **P0** GLOSS 1.0 spec + SKOS profile (docs#10, closed)
- [x] **P1** cookbook live-verified (#13 + aggregates update)
- [x] **P2** whitepaper shipped (docs#11; owner review pending)
- [x] **P3** conformance doc shipped (docs#13; owner review pending)

### 2.9 glossarist.org — positioning
- [x] **P1** platform page shipped (glossarist.github.io#120; owner review pending)
- [x] **P2** "host with us" shipped (#120; owner review pending)

### 2.10 oimlsmart/vocab — tenant #1
- [ ] **P0** canonical IRI re-ingest + 301s
- [ ] **P1** populate edition supersession/lineage for VIM (turns lineage coverage from honest-0 into demonstrated)
- [x] **P1** re-build → re-ingest → golden (0.7.143 live; golden 39/39 both origins)

### 2.11 Target tenants (new seeds, same pattern as cie-eilv)
- [ ] **P1** CIE ILV tenant (we hold cie-eilv) — live demo URL for Peter/Diana
- [ ] **P1** units demo tenant (unitsdb seed through plugin #2)
- [ ] **P2** IEV subset tenant (iev-data in hand)
- [ ] **P2** SIDF crosswalk demo: BIPM units served with their PIDs preserved (outreach artifact, not a mirror claim)

### 2.12 Reference-only (no work, cited): paneron (architecture precedent), ferin.org (procedure model + schema), opencdd (federation target: CDDAL→JSON-LD bridges), glossarist-desktop (parity floor evidence), e-ILV demonstrator (community UX signals).

---

## 3. The 1-week agent sprint (parallel tracks)

Ten tracks, each agent-assignable, each with acceptance criteria. One human gate per track (merge + deploy).

| Track | Repos | Days 1–2 | Days 3–5 | Days 6–7 | Acceptance |
|---|---|---|---|---|---|
| **A Platform** | glossarist-server | SHACL publish + gate; observability; canonical IRI prep | w3id + 301s; `/conformance` skeleton; federation DCAT hardening | generic-items groundwork behind flags | golden green; shapes served; w3id resolves |
| **B Search** | server, glossarist-js | Vectorize namespaces + build-time embeddings (eng/fra) | all 5 languages; `/v1/search?semantic=true`; AI Search trial | cross-lingual demo + evidence | semantic hits ≥ keyword baseline; cross-lingual demo recorded |
| **C MCP** | glossarist-mcp, server | protocol 2026-07-28 support | `search_concepts_semantic`; server card | OAuth-ready config | MCP golden cases green on new protocol |
| **D Engine** | glossarist-sparql | subqueries + BIND | EXISTS/NOT EXISTS + MINUS | bench suite + release | coverage ≥85%; bench published |
| **E Browser** | concept-browser | graph view | curation queues | edition-diff + `<glossarist-term>` | features demonstrable on production data |
| **F SSOT** | concept-model | SHACL pipeline | core-ontology module split | units/quantity model draft | shapes published; core module importable |
| **G Editor** | server (UI), REGISTER-EDITOR-SPEC | spec refresh (36-floor + FERIN config schema) | CR model + designation/definition editing MVP | review diff + proposal PR round-trip skeleton | CR open→merge on a scratch dataset repo |
| **H Docs** | glossarist/docs, glossarist.org | GLOSS spec + SKOS profile | whitepaper draft | platform page + one-pager | spec builds; whitepaper reviewed by owner |
| **I Tenants** | oimlsmart/vocab, tenant seeds | canonical IRI + lineage populate | CIE ILV tenant live | units demo tenant | three tenant URLs live with API+IRIs |
| **J Positioning** | presentations, docs | JSI one-pager | demo script (hands-on session answers) | BIPM SIDF crosswalk outreach draft | owner-approved drafts |

**Parallelization rules** (per standing process): branch → PR → CI green → merge; explicit paths; no AI attribution; tests before features; blocked → file + move on. Tracks are file-disjoint by repo, so agents don't collide; A and B touch glossarist-server in disjoint routes (`/ontologies/*`, `/conformance` vs `/v1/search`) — sequence their server-side PRs.

**What deliberately does NOT fit week 1** (and is scheduled, not dropped): full editor parity (weeks 3–8 per plan §2.1 P2 — G delivers the CR skeleton only), plugin #4 VC (2027), multi-tenant onboarding (at SDO #2), SPARQL property paths/aggregates (D delivers the read-surface core).

## 4. Incremental strategy — glossary users first, always shippable

**Wave 1 (days 1–2) — pure user value, zero schema change:** semantic search (eng/fra first), graph view, SHACL publication, observability, canonical IRI prep. Current users get a visibly better product every day; nothing breaks; golden suite grows after each merge.

**Wave 2 (days 3–5) — additive surfaces:** MCP v2 protocol, `/conformance`, federation DCAT hardening, curation queues, all-language semantic search, w3id cut-over, tenant #2 (CIE) live. All new routes/namespaces; the v1 API untouched.

**Wave 3 (days 6–7) — generalization groundwork behind flags:** generic-items core scaffold, units tenant seed, editor CR skeleton against a scratch repo. No production exposure until Wave 4.

**Wave 4 (weeks 2+):** editorial workflow full build (FERIN config → DO review queues → PR round-trip → editor parity sprints), plugin #3 federation, multi-tenant runbook, VC spike. Every wave ends with: golden green on both origins + evidence update + (when packages change) tag release.

Rule inherited from v1: **every deploy is gated by the golden suite; every feature lands with tests first; every claim in the positioning material is backed by a live URL.**

## 5. Deployment playbook (how the conviction actually happens)

1. **Never argue capability — hand over live URLs.** "Your vocabulary, as a tenant: [CIE ILV demo] — API, SPARQL, dereferenceable IRIs, working today." We already hold the data for CIE (cie-eilv), IEC IEV (iev-data), ISO 80000 (isq-smart family), OIML (production).
2. **Answer the agenda's own hands-on questions with our tenants** (identifiers FAIR / units representation / cross-vocabulary links) — the roundtable format literally hands us the demo slot.
3. **The cross-tenant SPARQL moment**: one query joining OIML VIM and CIE ILV concept entries across registers — live today — extending, as the plugin item classes land, to units typed with IEC 62720 IRDIs and SIDF crosswalks — this is the sentence-ender for "why host with Ribose".
4. **BIPM specifically**: complementary posture. SIDF keeps its PIDs, governance, and repo (git SSOT); we serve it: conneg, SPARQL, MCP, `/id`, editorial procedure, browser — the layer BIPM has not built. Offer the crosswalk tenant first (Track J), hosting second.
5. **Governance credibility**: FERIN-conformant procedure (schema-checked config), ISO 19135 cc/rc self-checks, honest coverage reporting — the "already state of the art" claim is evidenced, not asserted.
6. **Ops credibility**: edge Workers vs JVM farms; production OIML precedent; NLnet/NGI0 + Ribose ISO/TC 12 & IEC/TC 25 track record.
7. **Artifacts**: whitepaper (Track H), JSI one-pager + demo script (Track J), refreshed WG deck (presentations/ pattern), live tenant URLs.

## 6. Decision ledger (owner gates)

| Decision | Needed by |
|---|---|
| Canonical IRI base (github.io vs www.oimlsmart.org vs vocab.oimlsmart.org) | Wave 1 |
| Base-platform naming (glossarist-server vs paneron-server brand) | before editor/public positioning |
| Language-tag form (glossarist-js#157) | Wave 1 |
| NLnet follow-up submission (deadline 2027-01-03) | Week 2 |
| VC / recognized-entities commitment | Q1 2027 |
| OpenCDD federation MOU | Q1 2027 |
| First external SDO tenant | after tenant demo |
