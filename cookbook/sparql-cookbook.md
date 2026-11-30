# SPARQL cookbook for glossarist registers

Endpoint: `/sparql` (read-only, cost-limited: wall-clock deadline 4 s, solution ceiling 200 000).
Results: SPARQL 1.1 JSON results for SELECT/ASK; Turtle for CONSTRUCT.
Prefixes are **not** predeclared — declare them in each query.
RDF 1.1 normalization applies: language tags are lowercased, simple literals are `xsd:string`.

Engine: glossarist-sparql (roll-our-own; no third-party engine). Every query below was
executed against `https://vocab.oimlsmart.org/sparql` — Wave-1 queries verified 2026-11-27,
aggregates/grouping verified 2026-11-28, re-verified 2026-11-30 after engine main advanced
(see §6).

Concepts in the ingested OIML corpora are typed `skos:Concept` and carry
`skos:prefLabel`, `skos:altLabel`, `skos:definition`, `skos:scopeNote`, `skos:notation`.

## 1. Core lookups

All English preferred labels, alphabetical:

```sparql
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
SELECT ?c ?label WHERE {
  ?c a skos:Concept .
  ?c skos:prefLabel ?label . FILTER (lang(?label) = "eng")
} ORDER BY ?label LIMIT 20
```

Lookup by notation (e.g. an OIML clause key), with its type:

```sparql
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
SELECT ?n ?t WHERE {
  ?c skos:notation ?n .
  ?c a ?t .
} LIMIT 5
```

French labels (golden-suite case):

```sparql
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
SELECT ?l WHERE {
  ?c skos:prefLabel ?l .
  FILTER (lang(?l) = "fra")
} LIMIT 3
```

## 2. Combining patterns

Union across label types and languages:

```sparql
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
SELECT ?l WHERE {
  { ?c skos:prefLabel ?l . FILTER (lang(?l) = "fra") }
  UNION
  { ?c skos:altLabel ?l . FILTER (lang(?l) = "eng") }
} LIMIT 10
```

Definitions and notations that may be absent — `OPTIONAL` keeps the label row:

```sparql
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
SELECT ?c ?d ?n WHERE {
  ?c skos:prefLabel ?l . FILTER (lang(?l) = "eng")
  OPTIONAL { ?c skos:definition ?d }
  OPTIONAL { ?c skos:notation ?n }
} LIMIT 10
```

Parameterize a language with `VALUES`:

```sparql
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
SELECT ?c ?l WHERE {
  VALUES ?lang { "fra" }
  ?c skos:prefLabel ?l .
  FILTER (lang(?l) = ?lang)
} LIMIT 10
```

## 3. Filtering

Substring/anchored matching with `regex` (case-insensitive flag):

```sparql
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
SELECT ?c ?l WHERE {
  ?c skos:prefLabel ?l .
  FILTER (regex(?l, "^quantity", "i"))
} LIMIT 10
```

Range comparisons on notation strings **[≥ 0.1.1]**:

```sparql
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
SELECT ?c ?n WHERE {
  ?c skos:notation ?n .
  FILTER (?n >= "b3-1991-3")
} LIMIT 10
```

Concepts without a scope note **[≥ 0.1.1]**:

```sparql
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
SELECT ?c ?l WHERE {
  ?c skos:prefLabel ?l . FILTER (lang(?l) = "eng")
  OPTIONAL { ?c skos:scopeNote ?s }
  FILTER (!bound(?s))
} LIMIT 10
```

## 4. Query forms

Existence check (SPARQL 1.1 JSON: `{"head":{},"boolean":true}`):

```sparql
ASK { ?c a skos:Concept }
```

Template projection to Turtle **[≥ 0.1.1]**:

```sparql
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
CONSTRUCT { ?c skos:prefLabel ?l }
WHERE {
  ?c skos:notation ?n .
  ?c skos:prefLabel ?l . FILTER (lang(?l) = "eng")
} LIMIT 10
```

## 5. Aggregates and grouping (live-verified 2026-11-28, engine ≥ 0.1.x main)

Group and count French labels per term <span aria-hidden="true"></span>— aggregates, GROUP BY, HAVING and ORDER BY on aggregate aliases are live:

```sparql
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
SELECT ?l (COUNT(?c) AS ?n) WHERE {
  ?c skos:prefLabel ?l .
  FILTER (lang(?l) = "fra")
} GROUP BY ?l ORDER BY DESC(?n) LIMIT 3
```

Verified result: `grandeur d'influence` ×31, `défaut` ×… (full corpus, ~20 ms).

Count all concepts without GROUP BY (implicit single group):

```sparql
SELECT (COUNT(*) AS ?n) WHERE { ?c a skos:Concept }
```

## 6. Engine roadmap (honest non-coverage)

Newly implemented on glossarist-sparql **main** (glossarist-sparql#24/#25, merged
2026-11-30) — **not yet runnable at the endpoint**: the live endpoint still runs
released 0.1.3, which predates both. Verified 2026-11-30 the endpoint rejects the
new forms with a Problem Details syntax error — `DESCRIBE`:
`"unsupported form: DESCRIBE"`, `elt+`: `"unexpected token in pattern: +"`.

- Property paths per the SPARQL 1.1 Path grammar (glossarist-sparql#24):
  OneOrMorePath `elt+`, ZeroOrOnePath `elt?`, inverse `^elt`, nested
  compositions `(...)`, and alternatives `|` (set-union, distinct per §18.4).
  (`elt*` and bare `|` already run on the endpoint — they shipped in 0.1.3.)
- `DESCRIBE` (glossarist-sparql#25): simple DESCRIBE (§16.2) — the symmetric
  closure of each described term over the single default graph, returned as
  Turtle like CONSTRUCT. (Trailing solution modifiers such as LIMIT are
  ignored, as with CONSTRUCT.)

Until the owner cuts 0.1.4 and the server bumps, recipes for these forms carry
the annotation **engine ≥ post-#24/#25; endpoint pending release** — they get
no live-verified claims in this cookbook.

Still not implemented in v0.x — do not use yet (the endpoint returns a Problem
Details syntax error):

`FROM`/`FROM NAMED`/`GRAPH` (single-graph store by design) · sequence paths
(`p/q`) and negated paths (`!…`) · `SERVICE` · `IF`/`COALESCE` · blank-node
syntax (`[]`, `(...)`) · string functions beyond `str` · SPARQL UPDATE (the
endpoint is read-only by design).

Writes belong to the register procedure (FERIN proposals), not the query endpoint.
