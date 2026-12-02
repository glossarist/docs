# The 15-minute live demo — showing the OIML vocabulary platform to JSI parties

Audience: OIML staff who will present `vocab.oimlsmart.org` to JSI parties (BIPM, CIE, IEC,
ISO, DCC). You need a laptop, a browser, and a terminal. Nothing in this script is a slide:
every URL is opened or run in front of the audience, and every output below is real —
captured from the production service on **2026-12-02**. If a stop changes its output, that
is a finding, not a failure — show it and say so.

Timing: 9 stops, ~15 minutes. Rehearse once against the live site the same day you present.
A rehearsal checklist and fallbacks are at the end.

The one rule of the demo: **never argue capability — hand over live URLs.**

---

## Stop 1 — The vocabulary as a website (2 min)

**Open:**

```
https://vocab.oimlsmart.org/vocab/
```

Then the search page, and look for *quantity*:

```
https://vocab.oimlsmart.org/vocab/search?q=quantity
```

Then the VIM 2012 edition, and click into concept 2.26 — or open its page directly:

```
https://www.oimlsmart.org/vocab/dataset/vim-2012/concept/2.26/
```

**What the audience sees** — the concept page is a stable, print-quality page per concept,
title and definition rendered straight from the data (real page text):

> **measurement uncertainty — Concept**
> measurement uncertainty
> *non-negative parameter characterizing the dispersion of the {{1.19,quantity values}}
> being attributed to a {{2.3,measurand}}, based on the information used*

The `{{…}}` braces are the VIM's own cross-reference markup — 1.19 *quantity value*, 2.3
*measurand* — preserved verbatim in the data rather than flattened to plain text. The
clause numbering (VIM 2.26) is the identifier.

**Talking point:** one page per concept, one URL per concept, print-quality — a vocabulary
site built from data, not from PDF layout.

*Honest note if asked:* deep concept URLs are served from the `www.oimlsmart.org/vocab/…`
static home (trailing slash); under `vocab.oimlsmart.org/vocab/…` the two-level pages
(dataset, search, browse) work and deeper concept pages are reached by clicking. The site
alias situation is published in the hosting proposal deck.

## Stop 2 — Two languages, one record (1 min)

Still on the concept page, switch the language tab to **français**. The French designation
comes from the same record — here it is via the API:

```sh
curl -s 'https://vocab.oimlsmart.org/v1/concepts/2.26?register=vim-2012'
```

```json
{"register":"vim-2012","uuid":"2.26","identifier":"measurement uncertainty","status":"valid",
 "designations":{"eng":"measurement uncertainty","fra":"incertitude de mesure"}, …
 "lineage":{"entries":[{"from_uuid":"2.26","to_uuid":"2.26","kind":"supersededBy"}],
 "coverage_note":"edition supersession is recorded only where the dataset models it"}}
```

**Talking point:** the French VIM is not a separate website — it is the same register
record, both languages side by side, in every machine interface too.

## Stop 3 — Search that understands meaning (2 min)

First the ordinary keyword search (alphabetical, exact substring):

```sh
curl -s 'https://vocab.oimlsmart.org/v1/search?q=quantity&lang=eng&limit=4'
```

```json
{"query":"quantity","hits":[
  {"register":"vim-1984","uuid":"1.01","lang":"eng","designation":"(measurable) quantity"},
  {"register":"vim-1984-cor-1987","uuid":"1.01","lang":"eng","designation":"(measurable) quantity"},
  …]}
```

(Trimmed — each hit also carries a `normative_status` field.)

Every hit contains "quantity" literally. Now the semantic search — an **English** query
returning **French** designations, no keyword overlap:

```sh
curl -s 'https://vocab.oimlsmart.org/v1/search?q=measurement%20uncertainty&semantic=true&lang=fra&limit=4'
```

```json
{"query":"measurement uncertainty","semantic":true,"lang":"fra","hits":[
  {"register":"vim-1993","uuid":"3.9","lang":"fra","designation":"incertitude de mesure",
   "identifier":"uncertainty of measurement","score":0.6175},
  {"register":"viml-1968","uuid":"8.1.8","lang":"fra","designation":"Incertitude de mesurage",
   "score":0.6036},
  {"register":"vim-1984","uuid":"3.09","lang":"fra","designation":"incertitude de mesure",
   "score":0.6033},
  {"register":"vim-2010","uuid":"2.26","lang":"fra","designation":"incertitude de mesure",
   "score":0.5982}]}
```

"incertitude" appears in none of the query words — this is meaning-based retrieval
(multilingual embeddings, one index per language), and it pulls hits from across the
edition series in one result.

**Talking point:** describe the meaning, get the term — in any of the corpus languages;
cross-lingual lookup that no shipped terminology service of the JSI parties offers today.

*Honest note if asked:* scores are raw ranking similarities, not calibrated confidence;
embeddings are designation-level (definitions are future work). The research behind it was
NLnet/NGI0-funded, 2021–22.

## Stop 4 — SPARQL: ask the vocabulary anything (3 min)

The query endpoint is `https://vocab.oimlsmart.org/sparql` — read-only, cost-limited.
Each command below is also a plain URL; pasting it into a browser tab shows the raw result.

**4a. A simple query** — French preferred labels:

```sh
curl -s -G 'https://vocab.oimlsmart.org/sparql' --data-urlencode 'query=PREFIX skos: <http://www.w3.org/2004/02/skos/core#> SELECT ?l WHERE { ?c skos:prefLabel ?l . FILTER (lang(?l) = "fra") } LIMIT 3'
```

```json
{"head":{"vars":["l"]},"results":{"bindings":[
  {"l":{"type":"literal","value":"Instrument de mesure","xml:lang":"fra"}},
  {"l":{"type":"literal","value":"Catégorie d'instruments","xml:lang":"fra"}},
  {"l":{"type":"literal","value":"Famille d'instruments de mesure","xml:lang":"fra"}}]}}
```

**4b. Two tenants in ONE query** — VIM concepts and SI units in a single result set:

```sh
curl -s -G 'https://vocab.oimlsmart.org/sparql' --data-urlencode 'query=PREFIX skos: <http://www.w3.org/2004/02/skos/core#> SELECT DISTINCT ?term WHERE { { ?c skos:prefLabel ?term . FILTER (regex(str(?c), "dataset/vim-2012/")) . FILTER (regex(?term, "unit$|units$", "i")) . FILTER (lang(?term) = "eng") } UNION { ?u skos:prefLabel ?term . FILTER (regex(str(?u), "vocab/si-units/")) . FILTER (lang(?term) = "eng") } } ORDER BY ?term LIMIT 12'
```

```json
{"head":{"vars":["term"]},"results":{"bindings":[
  {"term":{"value":"International System of Units"}},
  {"term":{"value":"ampere"}},
  {"term":{"value":"ampere hour"}},
  {"term":{"value":"arcminute"}},
  …
  {"term":{"value":"base unit"}}]}}
```

One query, one store, OIML metrology and SI units mixed — "International System of Units"
and "base unit" come from vim-2012, "ampere", "ampere hour", "arcminute" from the SI
units tenant — because every tenant lives in the same queryable graph. (Outputs above are
trimmed; each binding also carries its `type` and `xml:lang` fields.)

**4c. The BIPM moment** — our SI-units register joined, in the same query, to BIPM's
own SIDF identifiers:

```sh
curl -s -G 'https://vocab.oimlsmart.org/sparql' --data-urlencode 'query=PREFIX skos: <http://www.w3.org/2004/02/skos/core#> SELECT ?unit ?sidf WHERE { ?u skos:inScheme <https://vocab.oimlsmart.org/vocab/si-units> ; skos:prefLabel ?unit ; skos:exactMatch ?sidf . FILTER (regex(str(?sidf), "si-digital-framework")) FILTER (lang(?unit) = "eng") } ORDER BY ?unit LIMIT 6'
```

```json
{"head":{"vars":["unit","sidf"]},"results":{"bindings":[
  {"unit":{"value":"ampere"},"sidf":{"value":"http://si-digital-framework.org/SI/units/ampere"}},
  {"unit":{"value":"arcminute"},"sidf":{"value":"http://si-digital-framework.org/SI/units/arcminute"}},
  {"unit":{"value":"arcsecond"},"sidf":{"value":"http://si-digital-framework.org/SI/units/arcsecond"}},
  {"unit":{"value":"astronomical unit"},"sidf":{"value":"http://si-digital-framework.org/SI/units/astronomicalunit"}},
  {"unit":{"value":"becquerel"},"sidf":{"value":"http://si-digital-framework.org/SI/units/becquerel"}},
  {"unit":{"value":"bel"},"sidf":{"value":"http://si-digital-framework.org/SI/units/bel"}}]}}
```

(Trimmed as above — full bindings carry `type`/`xml:lang`.)

**Talking point:** one query joins vocabularies across tenants — and keeps BIPM's own
identifiers intact: we link to the SI Digital Framework, we do not replace it.

*Honest note if asked:* the engine implements a published SPARQL 1.1 read subset —
24/26 = 92% of the defined read surface (SELECT/ASK/CONSTRUCT/DESCRIBE, property paths,
aggregates). Deliberately not supported: `FROM`/`FROM NAMED` (single-graph store by
design — the honest error is shown if you try), sequence paths, updates (the endpoint is
read-only; writes go through the register procedure, stop 8). The engine coverage table
and the live-verified query cookbook are published in the open docs.

## Stop 5 — Identifiers that outlive the server (1.5 min)

Every concept has a dereferenceable IRI. Ask it for Turtle:

```sh
curl -s -D- -o /dev/null -H 'Accept: text/turtle' \
  'https://vocab.oimlsmart.org/id/vim-2012/concept/2.26'
```

```
HTTP/2 303
location: https://oimlsmart.github.io/vocab/data/vim-2012/concepts/2.26.ttl
```

Ask the same IRI for JSON-LD — it answers with the other format:

```
location: https://oimlsmart.github.io/vocab/data/vim-2012/concepts/2.26.jsonld
```

Follow the Turtle pointer and you get real data, in the vocabulary's own ontology
(GLOSS) with SKOS and SKOS-XL compatibility (first lines, verbatim):

```turtle
<_:b11664f5449fc> a skosxl:Label, gloss:Expression ;
  skosxl:literalForm "uncertainty of measurement"@eng ;
  gloss:normativeStatus gloss:norm\/admitted .

<_:b126650e75a1c> a skosxl:Label, gloss:Expression ;
  skosxl:literalForm "measurement uncertainty"@eng ;
  gloss:normativeStatus gloss:norm\/preferred .
```

**Talking point:** documents and software can cite *measurement uncertainty* by IRI and
stay correct for decades regardless of servers or formats — this is the FAIR-identifier
answer, and it is what closed platforms (OBP, Electropedia) do not offer.

## Stop 6 — The AI surface: MCP (1.5 min)

Assistants and agents query the vocabulary natively over the Model Context Protocol.
List what an agent sees:

```sh
curl -s -X POST https://vocab.oimlsmart.org/mcp -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2026-07-28","capabilities":{},"clientInfo":{"name":"demo","version":"1.0"}}}'
```

```json
{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2026-07-28","capabilities":{"tools":{}},
 "serverInfo":{"name":"glossarist-mcp","version":"0.2.0"}}}
```

Then let the agent fetch the concept:

```sh
curl -s -X POST https://vocab.oimlsmart.org/mcp -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"get_concept","arguments":{"register":"vim-2012","uuid":"2.26"}}}'
```

```json
{"result":{"content":[{"type":"text","text":"{
  \"register\": \"vim-2012\",
  \"identifier\": \"measurement uncertainty\",
  \"designations\": {
    \"eng\": \"measurement uncertainty\",
    \"fra\": \"incertitude de mesure\"
  }, …
}"}],"isError":false}}
```

(The tool result arrives as a JSON text payload; pretty-printed above, trimmed at `…`.)

Seven tools are served (`list_registers`, `search_concepts`, `search_concepts_semantic`,
`get_concept`, `get_lineage`, `list_editions`, `resolve_citation`); a public server card
sits at `https://vocab.oimlsmart.org/mcp-server-card.json`, and `/llms.txt` gives AI
crawlers a curated index.

**Talking point:** the fastest-growing consumer of terminology is no longer a browser —
when a model answers "what does *measurand* mean per VIM?", the citation resolves to the
authoritative record, not to training-data guesses.

*Honest note if asked:* the keyword MCP tool `search_concepts` currently errors in
production (`D1_ERROR: ambiguous column name: register`) — keyword lookup works on the
REST surface and the semantic MCP tool works; the fix is tracked.

## Stop 7 — Units and quantities as first-class tenants (1.5 min)

Units are not PDFs here — they are register items, served as data:

```sh
curl -s 'https://vocab.oimlsmart.org/v1/items?register=si-units&class=unit&limit=3'
```

```json
{"register":"si-units","class":"unit","items":[
  {"uuid":"ampere","identifier":"ampere","status":"valid"},
  {"uuid":"ampere_hour","identifier":"ampere hour","status":"valid"},
  {"uuid":"ampere_per_meter","identifier":"ampere per meter","status":"valid"}]}
```

And each unit carries its machine-readable typing — QUDT class, UCUM code, symbol, and
its BIPM SIDF identifier:

```sh
curl -s -G 'https://vocab.oimlsmart.org/sparql' --data-urlencode 'query=DESCRIBE <https://vocab.oimlsmart.org/vocab/si-units/concept/ampere>'
```

```turtle
<https://vocab.oimlsmart.org/vocab/si-units/concept/ampere>
    <http://qudt.org/schema/qudt/symbol> "A" ;
    <http://www.w3.org/1999/02/22-rdf-syntax-ns#type>
        <http://www.w3.org/2004/02/skos/core#Concept>,
        <https://www.glossarist.org/ontologies/Concept>,
        <http://qudt.org/schema/qudt/Unit> ;
    <http://www.w3.org/2004/02/skos/core#exactMatch>
        <http://si-digital-framework.org/SI/units/ampere>,
        <http://qudt.org/vocab/unit/A> ;
    <http://www.w3.org/2004/02/skos/core#notation> "NISTu4", "u:ampere", "ucum:unit:si:code:A" ;
    <http://www.w3.org/2004/02/skos/core#prefLabel> "ampere"@eng, "ampère"@fra .
```

(In the endpoint's own output the predicates are written as full IRIs on single lines;
re-flowed here for readability.)

Three SI registers are live: **si-units** (126 units), **si-quantities** (200 ISQ quantity
kinds), and **si-reference** (52 concepts — a read-only BIPM SIDF demo crosswalk, carrying
the notice "BIPM data © BIPM, all rights reserved" in its own metadata).

**Talking point:** the roundtable's units question answered in production — units and
quantity kinds as queryable register items, typed QUDT/UCUM, BIPM PIDs preserved.

## Stop 8 — The register describes itself: FAIR and conformance (1 min)

The machine-readable catalogue and provenance:

```sh
curl -s 'https://vocab.oimlsmart.org/dcat'   # 16 dcat:Dataset entries, per-format
                                             # distributions, 2 dcat:DataService entries
                                             # (API + SPARQL), rights statements:
```

> `"dct:rights": "© OIML/BIML. Vocabulary content © OIML/BIML; VIM/VIML vocabulary text
> © JCGM/BIPM/ISO as applicable …"` — rights statements ride on the catalogue, every
> dataset, and every distribution.

```sh
curl -s 'https://vocab.oimlsmart.org/prov'
```

```json
{"@id":"…prov#build/b2026-11-27-v1","@type":"prov:Entity",
 "dct:description":{"@value":"Edition lineage coverage recorded for this build: 0"}}…
```

Note the provenance record states its own gap — lineage coverage 0 — in public. Then the
conformance self-report, 12 ISO-19135-style classes with honest statuses:

```sh
curl -s 'https://vocab.oimlsmart.org/conformance'
```

| Class | Status (as served) |
|---|---|
| register-catalog (DCAT) | pass |
| concept-retrieval | pass |
| conneg | pass |
| identifiers (303 /id IRIs) | pass |
| ontology-publication (GLOSS + SHACL) | pass |
| agent-interface (MCP) | pass |
| build-provenance (PROV-O) | pass |
| bulk-export | pass |
| sparql-subset | partial |
| lineage-supersession | partial |
| proposal-workflow | not-implemented (stale — see below) |
| semantic-search | untested (stale — see below) |

**Talking point:** a register that claims 100% and hides gaps cannot be trusted; one that
measures and publishes can — even the provenance record admits its lineage coverage is 0.

*Honest note if asked:* two self-report statuses lag the shipped state — the SPARQL
engine is at 24/26 = 92% (the report still says 0.69), the proposal API is live (see stop
9), and semantic search passes the production test suite while still marked "untested";
the self-report refresh is queued. Both facts are documented, with evidence links, in the
open repository.

## Stop 9 — The register procedure, as data (1.5 min)

The editorial governance is published, machine-readable, and uses OIML's real roles:

```sh
curl -s 'https://vocab.oimlsmart.org/v1/registers/vim-2012/workflow'
```

```json
{"rolesAndResponsibilities":{
  "registerOwner":{"name":"OIML/BIML","responsibilities":"owns the VIM register content"},
  "registerManager":{"name":"OIML Technical Secretariat"},
  "systemManager":{"name":"Ribose (glossarist-server)","responsibilities":"operates the service"},
  "controlBody":{"name":"JCGM WG 2 control body","responsibilities":"reviews and accepts proposals"},
  "proposer":{"name":"WG member"},
  "user":{"name":"public","responsibilities":"consumes the published register"}},
 "governanceProcesses":{"proposalProcess":{"description":
  "Proposals are pull requests against the VIM dataset repository."}}}
```

A proposal is a change request with a lifecycle — draft → submitted → under-review →
accepted, and "accepted" means a **pull request merged into the dataset repository**
(round-trip proven on GitHub: proposal branch → PR glossarist/vocab-scratch#1 →
squash-merged → content verified on main). Writes without an identity are refused:

```sh
curl -s -X POST 'https://vocab.oimlsmart.org/v1/proposals' \
  -H 'Content-Type: application/json' -d '{"register":"vim-2012","title":"test"}'
```

```json
{"type":"https://glossarist.org/problems/unauthorized",
 "title":"Proposer identity required","status":401}
```

**Talking point:** the WG keeps editorial authority — git repositories stay the source of
truth, proposals are pull requests, and the platform provides the procedure machinery,
not a shadow copy.

*Honest note if asked:* the browser editor UI has shipped (concept-browser 0.7.144) and
is awaiting the production tenant redeploy — today's write path is the proposal API and
the `glossarist proposal` CLI; identity binding runs admin-token today with OIDC role
binding shipped but not yet switched on in production.

---

## The closing (30 seconds)

> What you have seen is not a prototype: 16 registers, 10,624 concepts across four
> tenants — OIML VIM/VIML (11 registers), CIE ILV (2), and the SI units, quantities and
> SIDF crosswalk (3) — one API, one SPARQL
> endpoint, dereferenceable identifiers, an agent surface, and a register procedure,
> tested on every deploy (39-case golden suite, both origins, green).
>
> Our position is **complementary, not competitive**. Parties keep data ownership and
> governance — git repositories as the source of truth, your own register procedure.
> We provide the serving, querying, and procedure layer. OIML is the reference tenant;
> every other party gets their own vocabulary live in **days, not quarters**.

---

## Rehearsal checklist (same day as the demo)

- [ ] Warm the endpoints once (`/v1/search?q=…`, one SPARQL query) — first hits after a
      cold start take seconds; warm queries run in 15–33 ms over the full corpus
      (measured, published in glossarist-server/docs/EVIDENCE.md).
- [ ] Confirm the stop-4 queries still return the shapes shown (SPARQL `elt+`, DESCRIBE).
- [ ] Do **not** demo the MCP `search_concepts` keyword tool (broken in production — use
      `search_concepts_semantic` or REST keyword).
- [ ] Fallback origin if the branded domain misbehaves:
      `https://glossarist-server-staging.oimlsmart-06c.workers.dev` (same API; golden
      suite green there too — note it serves 13 registers today vs production's 16).
- [ ] Keep the honest-notes above at hand — each known gap has a one-sentence answer and
      a tracker. Showing a gap on purpose is the strongest credibility move in the deck.

Every output in this script was captured live on 2026-12-02. When the platform moves,
re-run the script — it doubles as the regression check.
