#!/usr/bin/env python3
"""The twenty working-group queries of docs/cookbook/sparql-cookbook.md (§7),
exactly as verified against production on 2026-12-05.

    python3 cookbook/sparql-cookbook-queries.py        # re-run all twenty, print row counts

Each query is sent with the shared prefixes below. The endpoint is read-only
and cost-limited: a whole-store scan is refused with a Problem Details
report (`sparql_cost`), never run into a timeout. Send a normal User-Agent —
the edge's browser-integrity check answers scripted default agents with 403.
"""
PREFIX = """PREFIX gloss: <https://www.glossarist.org/ontologies/>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
PREFIX skosxl: <http://www.w3.org/2008/05/skos-xl#>
PREFIX dcterms: <http://purl.org/dc/terms/>
PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
"""
VIML = 'FILTER(regex(STR(?c), "viml-2022/concept"))'
Q = [
("1", "One entry by identifier: its English preferred term", """SELECT ?term WHERE {
  ?c gloss:identifier "1.01" ; gloss:hasLocalization ?eng .
  ?eng dcterms:language "eng" ; skos:prefLabel ?term .
  FILTER(regex(STR(?c), "viml-2022/concept"))
}"""),
("2", "One entry, every language: the preferred term in each", """SELECT ?lang ?term WHERE {
  ?c gloss:identifier "1.01" ; gloss:hasLocalization ?lc .
  ?lc dcterms:language ?lang ; skos:prefLabel ?term .
  FILTER(regex(STR(?c), "viml-2022/concept"))
} ORDER BY ?lang"""),
("3", "Entries whose English preferred term contains a word", """SELECT ?id ?term WHERE {
  ?c gloss:identifier ?id ; gloss:hasLocalization ?eng .
  ?eng dcterms:language "eng" ; skos:prefLabel ?term .
  FILTER(regex(STR(?c), "viml-2022/concept") && regex(?term, "instrument", "i"))
} ORDER BY ?id"""),
("4", "From a non-preferred term to the entry's preferred term", """SELECT ?alt ?pref WHERE {
  ?c gloss:identifier ?id ; gloss:hasLocalization ?eng .
  ?eng skos:altLabel ?alt ; skos:prefLabel ?pref .
  FILTER(regex(STR(?c), "vim-2012/concept"))
} ORDER BY ?alt LIMIT 25"""),
("5", "Status values in a register, with counts", """SELECT ?status (COUNT(DISTINCT ?c) AS ?n) WHERE {
  ?c a gloss:Concept ; gloss:hasStatus ?status .
  FILTER(regex(STR(?c), "viml-2022/concept"))
} GROUP BY ?status"""),
("6", "English–French preferred term pairs for a register (a termbase export)", """SELECT ?id ?en ?fr WHERE {
  ?c gloss:identifier ?id ; gloss:hasLocalization ?e, ?f .
  ?e dcterms:language "eng" ; skos:prefLabel ?en .
  ?f dcterms:language "fra" ; skos:prefLabel ?fr .
  FILTER(regex(STR(?c), "viml-2022/concept"))
} ORDER BY ?id LIMIT 30"""),
("7", "Entries in a register that have no French localization", """SELECT ?id ?en WHERE {
  ?c gloss:identifier ?id ; gloss:hasLocalization ?e .
  ?e dcterms:language "eng" ; skos:prefLabel ?en .
  FILTER NOT EXISTS { ?c gloss:hasLocalization ?f . ?f dcterms:language "fra" }
  FILTER(regex(STR(?c), "viml-2022/concept"))
} ORDER BY ?id"""),
("8", "Entries whose English and French preferred terms are the same string", """SELECT ?id ?en WHERE {
  ?c gloss:identifier ?id ; gloss:hasLocalization ?e, ?f .
  ?e dcterms:language "eng" ; skos:prefLabel ?en .
  ?f dcterms:language "fra" ; skos:prefLabel ?fr .
  FILTER(regex(STR(?c), "oiml-complete/concept") && ?en = ?fr)
} ORDER BY ?id LIMIT 20"""),
("9", "One entry's definitions, in every language", """SELECT ?lang ?def WHERE {
  ?c gloss:identifier "1.01" ; gloss:hasLocalization ?lc .
  ?lc dcterms:language ?lang ; skos:definition ?def .
  FILTER(regex(STR(?c), "viml-2022/concept"))
} ORDER BY ?lang"""),
("10", "One identifier across every edition of a vocabulary (the edition is in the entry's IRI)", """SELECT ?c ?def WHERE {
  ?c gloss:identifier "1.1" ; gloss:hasLocalization ?eng .
  ?eng dcterms:language "eng" ; skos:definition ?def .
  FILTER(regex(STR(?c), "vim-[0-9]{4}/concept"))
} ORDER BY ?c"""),
("11", "The same, for the legal-metrology vocabulary (1968 → 2022)", """SELECT ?c ?term WHERE {
  ?c gloss:identifier "1.01" ; gloss:hasLocalization ?eng .
  ?eng dcterms:language "eng" ; skos:prefLabel ?term .
  FILTER(regex(STR(?c), "viml-"))
} ORDER BY ?c"""),
("12", "The first and the current edition of one entry, side by side (UNION)", """SELECT ?c ?def WHERE {
  { ?c gloss:identifier "1.01" ; gloss:hasLocalization ?eng . FILTER(regex(STR(?c), "viml-1968/concept")) }
  UNION
  { ?c gloss:identifier "1.01" ; gloss:hasLocalization ?eng . FILTER(regex(STR(?c), "viml-2022/concept")) }
  ?eng dcterms:language "eng" ; skos:definition ?def .
} ORDER BY ?c"""),
("13", "Preferred, admitted and deprecated: normative status across a register", """SELECT ?norm (COUNT(?x) AS ?n) WHERE {
  ?c gloss:hasLocalization ?lc .
  ?lc skosxl:prefLabel ?x .
  ?x gloss:normativeStatus ?norm .
  FILTER(regex(STR(?c), "vim-2012/concept"))
} GROUP BY ?norm ORDER BY DESC(?n)"""),
("14", "Entries that are not in the valid status", """SELECT ?c ?status WHERE {
  ?c a gloss:Concept ; gloss:hasStatus ?status .
  FILTER NOT EXISTS { ?c gloss:hasStatus <https://www.glossarist.org/ontologies/status/valid> }
} ORDER BY ?c LIMIT 20"""),
("15", "Localizations that carry no definition (a data-quality worklist)", """SELECT ?c ?lang WHERE {
  ?c gloss:hasLocalization ?lc .
  ?lc dcterms:language ?lang .
  FILTER NOT EXISTS { ?lc skos:definition ?d }
  FILTER(regex(STR(?c), "oiml-complete/concept"))
} ORDER BY ?c LIMIT 20"""),
("16", "Definitions of one entry that come from more than one source", """SELECT ?id (COUNT(DISTINCT ?src) AS ?n) WHERE {
  ?c gloss:identifier ?id ; gloss:hasSource ?s .
  ?s gloss:sourceOrigin ?o .
  ?o gloss:citationRefSource ?src .
  FILTER(regex(STR(?c), "oiml-complete/concept"))
} GROUP BY ?c ?id HAVING (COUNT(DISTINCT ?src) > 1) ORDER BY DESC(?n) LIMIT 15"""),
("17", "Every entry that cites a given document", """SELECT DISTINCT ?id ?src WHERE {
  ?c gloss:identifier ?id ; gloss:hasSource ?s .
  ?s gloss:sourceOrigin ?o .
  ?o gloss:citationRefSource ?src .
  FILTER(regex(STR(?c), "oiml-complete/concept") && regex(?src, "OIML B 10-1"))
} ORDER BY ?id LIMIT 25"""),
("18", "The sources a register cites, with how many entries cite each", """SELECT ?src (COUNT(DISTINCT ?c) AS ?entries) WHERE {
  ?c gloss:hasSource ?s .
  ?s gloss:sourceOrigin ?o .
  ?o gloss:citationRefSource ?src .
  FILTER(regex(STR(?c), "cie-2020/concept"))
} GROUP BY ?src ORDER BY DESC(?entries) LIMIT 15"""),
("19", "Authoritative versus other sources, across the whole register", """SELECT ?type (COUNT(DISTINCT ?c) AS ?entries) WHERE {
  ?c gloss:hasSource ?s .
  ?s gloss:sourceType ?type .
} GROUP BY ?type ORDER BY DESC(?entries)"""),
("20", "One term across registers and editions: \"calibration\"", """SELECT ?c ?def WHERE {
  ?c gloss:hasLocalization ?eng .
  ?eng dcterms:language "eng" ; skos:prefLabel "calibration"@eng ; skos:definition ?def .
  FILTER(regex(STR(?c), "viml-"))
} ORDER BY ?c"""),
]

def verify(base="https://vocab.oimlsmart.org/sparql"):
    """Run every query against the endpoint and print the row counts."""
    import json, subprocess, urllib.parse
    for n, title, q in Q:
        url = base + "?" + urllib.parse.urlencode({"query": PREFIX + q})
        raw = subprocess.run(["curl", "-s", "-m", "120", "-A", "glossarist-cookbook/1.0", url], capture_output=True, text=True).stdout
        try:
            d = json.loads(raw)
        except json.JSONDecodeError:
            print(f"{n:>2}  non-JSON reply: {raw[:60]!r}   {title[:60]}")
            continue
        b = d.get("results", {}).get("bindings")
        count = len(b) if b is not None else "ERROR " + str(d.get("title", ""))[:50]
        print(f"{n:>2}  rows={count!s:<6} {title[:72]}")


if __name__ == "__main__":
    verify()
