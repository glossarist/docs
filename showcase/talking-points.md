# Talking points — presenting the register platform for terminology

For OIML staff preparing meetings with BIPM, CIE, IEC, ISO, and DCC. Pair this with
[demo-script.md](demo-script.md) (the live walkthrough) and
[hands-on.md](hands-on.md) (operating the register day-to-day).

Every URL and quote below was executed against the production service
`https://vocab.oimlsmart.org` on **2026-12-02**. Claims carry their evidence; where a
capability is not yet live, that is stated in the entry itself — never gloss over it,
it is the strongest credibility asset we have.

**Positioning line (memorize this one sentence):**

> Complementary, not competitive — parties keep data ownership and governance (git
> repositories as the source of truth, their own register procedure); we provide the
> serving, querying, and procedure layer — your vocabulary live in days, not quarters.

---

## The wall, and what we run today

The field is a wall of differently-typed registers with no shared infrastructure; the JSI
community's own agenda documents the same picture. Our production deployment answers it:

| Party | Their register | What they lack today | Our live answer |
|---|---|---|---|
| BIPM | SI Reference Point / SIDF (units, constants; Turtle + PIDs) | No API, no SPARQL, no MCP, no editing-procedure surface | SIDF crosswalk tenant + their PIDs preserved in our store |
| CIE | e-ILV (lighting vocabulary) | Static PDF/website | **Their data already runs as a Glossarist dataset** — cie-2011 + cie-2020 live |
| IEC | IEV / Electropedia, IEC CDD | Nascent Open Data API; CDD closed (OpenCDD is the open engine) | Pattern proven on SI tenants; IEV subset tenant built and staged (licensing-gated) |
| ISO | OBP, ISO/IEC SMART info model | OBP closed/paywalled; no dereferenceable concept IRIs | Dereferenceable `/id` IRIs + content negotiation + bulk exports, live |
| DCC parties | refType register (calibration references) | No register backend at all | The register engine + procedure + written tenant onboarding |
| Part 2 | VC / Recognized Entities / UNTP | No register engine with verifiable-credential binding anywhere | Designed for 2027 (roadmap gate — do not present as live) |

Scale today: **16 registers, 10,624 concepts, four tenants** — OIML VIM/VIML (11
registers), CIE ILV (2), SI units/quantities/SIDF-crosswalk (3). One API (32 routes,
OpenAPI 1.2.0), one SPARQL endpoint (24/26 = 92% of the defined read surface), one MCP
surface (7 tools), 12 honest conformance classes, and a 39-case test suite run against
production on every deploy — green on both origins.

---

## BIPM — the layer SIDF has not built

**Their pain.** The SI Digital Framework publishes units and defining constants as
Turtle with PIDs — but there is no API to query it, no SPARQL endpoint, no agent
surface, and no editorial-procedure layer around it.

**Our answer.** We do not mirror the SI Brochure. We *link* to SIDF and serve the layer
around it. The `si-reference` register in our own catalogue declares exactly what it is:

> `"id": "si-reference", "title": "SI Reference — units and defining constants (demo
> crosswalk — BIPM data © BIPM, all rights reserved)"`

and our units and quantity kinds carry `skos:exactMatch` links **to** BIPM's PIDs — in
both registers, one query (live output):

```
ampere   →  http://si-digital-framework.org/SI/units/ampere
becquerel →  http://si-digital-framework.org/SI/units/becquerel
electric current (ISQ) →  http://si-digital-framework.org/quantities/ELCU
```

**Live proof:** `https://vocab.oimlsmart.org/sparql` (the exactMatch join —
demo-script.md stop 4c), `https://vocab.oimlsmart.org/v1/registers` (si-reference entry),
and on top of it: content negotiation, SPARQL, MCP, `/id` IRIs, DCAT/PROV, and the FERIN
register procedure (roles and review windows as machine-readable config).

**The question to leave in the room:** "Your PIDs are already resolving inside a live
queryable store — what three questions would you want an SIDF API layer to answer?"

## CIE — your data is already a Glossarist dataset

**Their pain.** The e-ILV is a static website/PDF: no API, no dereferenceable term IRIs,
no queries, and edition 2011 vs 2020 are separate documents to reconcile by hand.

**Our answer.** We already hold and serve CIE's data. The cie-eilv dataset — built on
the same Glossarist model — is live as two registers in the same store as OIML:

```json
{"id":"cie-2011","title":"CIE S 017:2011 ILV","concept_count":1448}
{"id":"cie-2020","title":"CIE S 017:2020 ILV","concept_count":1347}
```

And because both tenants share one store, cross-party vocabulary linking runs in one
query — CIE lighting terms joined to OIML metrology terms by shared designations (live
output, trimmed):

```
CIE 17-25-035 "detector"      ↔  OIML r112-1994-7, r113-1994-7, r116-1995-10, r116-2006-10
CIE 17-24-009 "emissivity"    ↔  OIML r147-2016-16
```

**Live proof:** `https://vocab.oimlsmart.org/v1/registers/cie-2020/concepts`, the SPARQL
join above, and the browser at `https://vocab.oimlsmart.org/vocab/`.

**The question to leave in the room:** "Your two editions are queryable in one store,
today, on our reference deployment — what would you want your own tenant URL to serve
first?"

## IEC — the open pattern, proven on siblings

**Their pain.** The IEV/Electropedia Open Data API is nascent; the IEC CDD is closed at
cdd.iec.ch (OpenCDD is the open engine). Term-level machine access is the gap.

**Our answer.** The same pattern demonstrated on this platform applies directly: ingest
→ registers → API/SPARQL/IRIs → browser. An **IEV subset tenant is already built and
staged** — state plainly that it is gated on IEC licensing clearance and is therefore
*not* claimed live. What is live and relevant: every unit in `si-units` carries its
UCUM code and QUDT identifier (the coding infrastructure IEC 62720-style IRDI work
plugs into), and the federation target is published (OpenCDD bridges, roadmap-gated
Q1 2027).

**Live proof:** `https://vocab.oimlsmart.org/v1/items?register=si-units&class=unit` and
the SPARQL DESCRIBE of the ampere (UCUM notation `ucum:unit:si:code:A`, QUDT exactMatch).

**The question to leave in the room:** "If Electropedia opened an IEV subset under a
license both sides can live with, your vocabulary could be live here in days — what is
the licensing conversation we need to start?"

## ISO — identifiers that resolve, editions that stay citable

**Their pain.** OBP is closed and paywalled; ISO concepts have no dereferenceable IRIs —
machines cannot cite an ISO term, only extract text from PDFs.

**Our answer.** Every concept here has an IRI that resolves with content negotiation —
and each edition keeps its own stable identifiers, so a citation to VIM 2.26:2012 keeps
resolving *as the 2012 text*. The same team operates the ISQ information service for
ISO/TC 12 & IEC/TC 25 (isq-smart) — this platform is that work generalized.

**Live proof** (demo-script.md stop 5):

```
GET https://vocab.oimlsmart.org/id/vim-2012/concept/2.26   Accept: text/turtle
→ 303  Location: …/concepts/2.26.ttl
```

plus bulk exports (`/v1/registers/{id}/exports/{format}` — JSON-LD, Turtle, TBX, CSV,
GCR) for toolchains that prefer files over APIs.

**The question to leave in the room:** "Would ISO cite concepts by IRI in SMART
deliverables if the IRIs resolved? They do here."

## DCC — the register backend that does not exist yet

**Their pain.** The DCC refType register (calibration reference types) has no register
backend at all — no procedure, no service, no identifiers.

**Our answer.** The engine is register-generic: glossary, **unit**, and **quantity**
item classes are all live on production (that generality is demonstrated, not
promised), and the editorial procedure ships as machine-readable config with named
roles. Tenant onboarding is written down — the multi-tenant runbook with a worked
first-tenant dry run — so "days, not quarters" is a checklist, not a slogan.

**Live proof:** `https://vocab.oimlsmart.org/v1/item-classes` (glossary + unit +
quantity, all `enabled: true`), `https://vocab.oimlsmart.org/v1/registers/vim-2012/workflow`
(the FERIN roles config), and the runbook in the server repository
(`docs/multi-tenant-runbook.md`, with the GATE-marked onboarding checklist).

**The question to leave in the room:** "Bring one refType list — we will walk it through
ingest to live URLs in one session."

---

## The three hands-on questions every register faces — answered live

The same assessment questions recur at every register. The reference deployment
answers all three today, on real data:

**1. Do the identifiers fulfil FAIR?**

Dereferenceable `/id/{register}/concept/{uuid}` IRIs with 303 content negotiation
(Turtle, JSON-LD, TBX, CSV on the same identifier), a DCAT catalogue
(`/dcat` — 16 `dcat:Dataset` entries with per-format distributions and rights
statements), PROV-O build provenance (`/prov`), and coverage reported honestly — the
provenance record itself states "Edition lineage coverage recorded for this build: 0".
The honest gap is part of the FAIR answer.

**2. How are physical units represented?**

As first-class register items: the `unit` and `quantity` item classes are enabled and
served (`/v1/items?register=si-units&class=unit` → ampere, …), each unit dual-typed
`skos:Concept` + `qudt:Unit` with symbol, UCUM/NIST notations, and `skos:exactMatch`
links to QUDT and BIPM SIDF PIDs. Quantity kinds are dual-typed `qudt:QuantityKind` the
same way (200 ISQ kinds in `si-quantities`). (IEC 62720 IRDI codes live in the sibling
isq-smart service; the store today carries the QUDT/UCUM/NIST/SIDF identifier set.)

**3. How are the vocabularies linked?**

One store, one query language across tenants: VIM concepts and SI units in a single
query (demo-script.md stop 4b), CIE terms joined to OIML terms by shared designations,
SI units joined to BIPM PIDs by `skos:exactMatch` — plus a published ontology (GLOSS,
superset-aligned with SKOS/SKOS-XL; concepts dual-typed `skos:Concept` so standard SKOS
tooling works unchanged).

---

## The honest-answers crib sheet

If the room asks a hard question, the answer is one sentence and a tracker. Never
improvise a capability.

| Hard question | The honest answer |
|---|---|
| "Is everything you showed actually live?" | Yes — 39-case test suite against production on every deploy, green on both origins; conformance self-report published with 12 classes. |
| "Two conformance statuses look stale" | They are — the SPARQL engine is at 24/26 = 92% (report says 0.69), the proposal API and semantic search are shipped and tested (report says not-implemented/untested); the refresh is queued and documented. |
| "What about edition supersession?" | Edition series are live as data; modeled supersession coverage is 0 and reported as 0; derived clause-presence edges are loaded and labeled `[derived, unconfirmed — staged proposal]` awaiting the register owner's editorial confirmation. |
| "Is the SPARQL endpoint complete?" | 24/26 = 92% of the defined read surface, published with the denominator; no `FROM`/`FROM NAMED` (single-graph store by design — it returns an honest error), no updates (read-only; writes go through the register procedure). |
| "Can we edit in the browser?" | The editor shipped (concept-browser 0.7.144); the production tenant redeploy is pending — today the write path is the proposal API and the `glossarist proposal` CLI. |
| "The MCP keyword tool errored" | Known — `search_concepts` is broken in production and tracked; the semantic tool and every REST surface work. We demo what works and say what doesn't. |
| "Where is IEV?" | Tenant built and staged; live only after IEC licensing clearance. Not claimed. |
| "Who owns the data?" | The party — git repositories are the source of truth, proposals are pull requests, rights statements travel with every artifact (see the si-reference register's BIPM copyright notice — we apply the same discipline to everyone's data). |

## The evidence pack (when credibility is questioned)

- Production OIML deployment at `vocab.oimlsmart.org` — the reference tenant.
- NLnet/NGI0 funding for the semantic-search research (2021–22, public page).
- Ribose's ISO/TC 12 & IEC/TC 25 service (the ISQ information service, isq-smart).
- Published evidence with numbers and dates: `glossarist-server/docs/EVIDENCE.md`
  (golden suite, latency, engine coverage), live-verified cookbooks in this repo
  (`cookbook/sparql-cookbook.md`, `cookbook/semantic-cookbook.md`), the GLOSS 1.0 spec
  and the conformance document in `spec/`.
- Warm query latency 15–33 ms over the full corpus (measured, published).
