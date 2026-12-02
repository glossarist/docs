# Hands-on guide — operating the OIML vocabulary register

For OIML staff who want to *work* with the platform — look concepts up, propose changes,
run queries, and understand how data flows from the working repositories to the live
site. No engineering background assumed; every command is copy-pasteable and was
executed against production (`https://vocab.oimlsmart.org`) on **2026-12-02**.

Companions: [demo-script.md](demo-script.md) (presenting) ·
[talking-points.md](talking-points.md) (per-party arguments).

---

## 1. Find a concept

### In the browser

| You want | Open |
|---|---|
| The vocabulary home | `https://vocab.oimlsmart.org/vocab/` |
| Search all editions for a term | `https://vocab.oimlsmart.org/vocab/search?q=quantity` |
| One edition (VIM 2012), browsable by clause tree with language/status filters | `https://vocab.oimlsmart.org/vocab/dataset/vim-2012/browse` |
| One concept's page (stable, citable) | `https://www.oimlsmart.org/vocab/dataset/vim-2012/concept/2.26/` |
| Data-quality worklist for an edition | `https://vocab.oimlsmart.org/vocab/dataset/vim-2012/curation` |
| Sources of an edition | `https://vocab.oimlsmart.org/vocab/dataset/vim-2012/sources` |

The clause tree in `/browse` preserves the VIM's own numbering — concept 2.26 is found
under clause 2. Concept pages carry all languages, the definition with its
cross-reference markup (`{{2.3,measurand}}`), notes, and status.

### In the API (for scripts and documents)

```sh
# Keyword search (exact substring, all editions)
curl -s 'https://vocab.oimlsmart.org/v1/search?q=incertitude&lang=fra&limit=3'

# Autocomplete — as-you-type suggestions (works across languages)
curl -s 'https://vocab.oimlsmart.org/v1/suggest?q=incerti'

# One concept, both languages
curl -s 'https://vocab.oimlsmart.org/v1/concepts/2.26?register=vim-2012'
```

The suggest call returns, live:

```json
{"suggestions":["Incertitude d'un seul mesurage d'une série",
 "Incertitude de mesure","Incertitude de mesurage", …]}
```

### Bulk download (for committees and toolchains)

```sh
curl -s 'https://vocab.oimlsmart.org/v1/registers/vim-2012/exports/csv'
```

Real header of that CSV:

```
termid,uri,status,section,language,term,alt_terms,definition,notes,examples,sources,source_links
1.1,https://oimlsmart.github.io/vocab/dataset/vim-2012/concept/1.1,valid,section-1,eng,quantity,,"property of a phenomenon, body, or substance, …"
```

Formats: `json`, `jsonld`, `turtle`, `tbx`, `csv`, `gcr` — TBX feeds terminology
toolchains directly.

---

## 2. Propose a change to the vocabulary

The platform does not have a parallel edit track: **every change is a proposal, and
every accepted proposal is a pull request merged into the dataset repository** — the git
repo stays the source of truth, the website is a projection of it.

### The lifecycle (FERIN register procedure)

```
draft → submitted → under-review → accepted (= PR merged to the dataset repo)
```

Roles are configured per register and published as data — for vim-2012 (live output,
trimmed): register owner **OIML/BIML**, register manager **OIML Technical Secretariat**,
control body **JCGM WG 2 control body**, proposer **WG member**; the process description
reads *"Proposals are pull requests against the VIM dataset repository."* Check it any
time:

```sh
curl -s 'https://vocab.oimlsmart.org/v1/registers/vim-2012/workflow'
```

### Three ways to propose

1. **The proposal API** — `POST /v1/proposals`, then `POST /v1/proposals/{id}/{transition}`
   through the lifecycle stages. Creation and transitions are **identity-gated**: without
   a recognized identity the API refuses (this is a feature — show it to auditors):

   ```json
   {"type":"https://glossarist.org/problems/unauthorized",
    "title":"Proposer identity required","status":401}
   ```

   Identities today: an admin token. The OIDC role binding is shipped (the register
   config declares who may hold which role) and activates when the production issuer
   switch is turned on — until then it is admin-token-only.

2. **The command line** — the `glossarist` gem carries the proposal bridge:
   `glossarist proposal open` and `glossarist proposal status` do the local-git
   round-trip and can open a GitHub pull request with the procedure's trailers attached.

3. **The web editor** — shipped in concept-browser 0.7.144: concept edit form (grammar
   fields, unknown-field preservation), review diffs, translation with outdated-translation
   detection, collections/batch edits, interface in 20 locales (right-to-left support
   included), math previews. **Status: the production tenant site is still on 0.7.143 —
   the editor routes are not served there yet; the redeploy is queued.** Until it lands,
   use the API or the CLI.

### The proof it works end-to-end

A proposal was walked through the full lifecycle against a scratch dataset repository:
branch created → PR opened ([glossarist/vocab-scratch#1](https://github.com/glossarist/vocab-scratch/pull/1))
→ accepted → squash-merged → the proposed content verified on the repo's main branch.
The same machinery runs against the real OIML dataset repositories.

---

## 3. Run queries yourself

### SPARQL (`https://vocab.oimlsmart.org/sparql`)

Read-only, cost-limited, no login. Each query below is live-verified. Declare prefixes
in every query (none are predeclared).

```sparql
# All concepts in the store (every tenant, one number)
SELECT (COUNT(*) AS ?n) WHERE { ?c a <http://www.w3.org/2004/02/skos/core#Concept> }
# → 13421 concept nodes (store nodes; the register catalogue reports 10,624 —
#   store nodes include per-language/per-edition variants, e.g. CIE IRIs end in /eng)

# French labels
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
SELECT ?l WHERE { ?c skos:prefLabel ?l . FILTER (lang(?l) = "fra") } LIMIT 3

# Does the store contain SI units at all?
ASK { ?c a <http://qudt.org/schema/qudt/Unit> }
# → {"head":{},"boolean":true}

# Everything a concept "knows" — one line
DESCRIBE <https://vocab.oimlsmart.org/vocab/si-units/concept/ampere>
```

Most concepts live under these IRI shapes (useful for `FILTER (regex(str(?c), …))`):

| Tenant | Concept IRI prefix |
|---|---|
| OIML editions (vim/viml/oiml-complete) | `https://oimlsmart.github.io/vocab/dataset/{register}/concept/` |
| SI tenants (si-units, si-quantities, si-reference) | `https://vocab.oimlsmart.org/vocab/{register}/concept/` |
| CIE ILV | `https://www.glossarist.org/cie-eilv/{register}/concept/…/{lang}` |

The full live-verified recipe book — including aggregates, property paths, and the
combinations that do **not** work — is
[cookbook/sparql-cookbook.md](../cookbook/sparql-cookbook.md). Honest limits in one
glance: no `FROM`/`FROM NAMED` (single-graph store, honest error returned), no sequence
paths (`p/q`), no `IN`, no SPARQL UPDATE (endpoint is read-only by design — writes are
proposals). Coverage of the defined read surface: 24/26 = 92%, published with the
denominator.

### Semantic search (meaning-based, cross-lingual)

```sh
# English query → French designations
curl -s 'https://vocab.oimlsmart.org/v1/search?q=measurement%20uncertainty&semantic=true&lang=fra&limit=4'

# No lang = sweep all language indexes at once
curl -s 'https://vocab.oimlsmart.org/v1/search?q=r%C3%A9plicabilit%C3%A9%20des%20mesures&semantic=true&limit=4'
```

Recipes and the scoring caveats (raw ranking scores, designation-level embeddings):
[cookbook/semantic-cookbook.md](../cookbook/semantic-cookbook.md).

---

## 4. How data flows — from working repo to live site

You never edit the website. The pipeline is one-directional, so the site can never
disagree with the source of truth:

```
dataset repository (git, OIML-controlled)
      │  every concept is a file; changes arrive as merged PRs (the proposal lifecycle)
      ▼
build  (concept-browser renders the human site + per-concept data files)
      ▼
ingest (registers land in the serving store: catalog DB + object store + vector indexes)
      ▼
golden gate  (the 39-case end-to-end suite runs against the result — no green, no deploy)
      ▼
deploy  (the live site + API + SPARQL + MCP switch over atomically)
```

What each stage means for you:

- **After a proposal is accepted**, the merged PR *is* the publication act — the next
  build/ingest/deploy cycle carries it to the site. You can always see which build is
  live via `/prov` (it names the build and its generation time).
- **Data quality is public.** Each edition's `/curation` page lists what the data still
  lacks — e.g. vim-2012 currently shows 8 validation findings (ISO 704
  delimiting-characteristic checks) and oiml-complete shows 6,031 concepts missing
  translations. These worklists are the editorial to-do list.
- **New tenants** (a new vocabulary, e.g. an IEV subset or a DCC refType register) go
  through the same path with their own repository and store partition. The procedure is
  written down with a GATE-marked checklist and a worked paper example:
  `glossarist-server/docs/multi-tenant-runbook.md` and
  `glossarist-server/docs/first-tenant-dry-run.md` (five owner decisions, worked for the
  IEV example). Item classes beyond glossary already exist — `unit` and `quantity` are
  live on production (see `/v1/item-classes`).

---

## 5. Where the documentation lives

| You want | Go to |
|---|---|
| SPARQL recipes (live-verified) | `cookbook/sparql-cookbook.md` (this repo) |
| Semantic-search recipes | `cookbook/semantic-cookbook.md` (this repo) |
| Presenting to a party | `showcase/demo-script.md`, `showcase/talking-points.md` (this repo) |
| The data model (GLOSS ontology, SKOS profile) | `spec/gloss-1.0.adoc`, `spec/skos-profile-skeleton.md` |
| Conformance self-assessment (ISO 19135) | `spec/conformance-19135.adoc` |
| The strategic roadmap | `ROADMAP.md` |
| Every measured number (test suite, latency, engine coverage) | `glossarist-server/docs/EVIDENCE.md` |
| The editorial workflow design | `glossarist-server/docs/design-editorial-workflow.md` |
| Onboarding a new tenant | `glossarist-server/docs/multi-tenant-runbook.md`, `docs/first-tenant-dry-run.md` |
| Machine-readable everything | `/openapi.json` (API), `/llms.txt` (AI index), `/mcp-server-card.json` (agents), `/dcat`, `/prov`, `/conformance` |

---

## First-week checklist for a new register editor

- [ ] Bookmark the browser and your edition's `/browse` and `/curation` pages.
- [ ] Run the three look-up commands from §1 against a concept you know well.
- [ ] Read your register's workflow config (§2) — know who the control body is.
- [ ] Run one SPARQL query and one semantic search from §3.
- [ ] Skim `cookbook/sparql-cookbook.md` §6 (honest non-coverage) — it is the list of
      what not to attempt in a query.
- [ ] Skim `glossarist-server/docs/EVIDENCE.md` — every public claim about this platform
      traces to a line in that file.
