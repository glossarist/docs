# OIML identifier policy (baseline)

Status: draft baseline, 2026-12-20. Owner-gated decisions remain marked
`owner` and are not implied by this document.

## Scope

The policy covers every public OIML machine-readable object class:

| Class | Examples |
|---|---|
| Vocabulary concept and term | VIM, VIML, OIML Complete, CIE, SI registers; G18 term-usage rows |
| Dataset and register | `viml-2022`, `oiml-complete`, `g18-2020` |
| Publication, edition and clause | OIML Recommendations, Bulletins, Guides, Vocabularies |
| Recommendation, edition and clause | SMART Recommendation packages and conformance clauses |
| Certificate | OIML-CS certificate and its CNML document |
| Resolution and meeting | CIML and Conference resolutions; meetings |
| Bulletin issue and article | Bulletin issues 1960 to current; individual articles |
| Entity and attestation | Issuing Authorities, signers, member bodies, verifiable credentials |

## Rules

1. **Canonical forms.** Each class has an official URN, an HTTPS
   persistent URL and, where policy allows, a DOI. The mapping table
   `URN <-> DOI <-> URL` is published and machine-readable.
2. **Immutability.** Published identifiers are never reused or renumbered.
   Version and edition suffixes are explicit. A moved resource answers a
   permanent redirect (301); a concept URI may answer 303 to its
   representation.
3. **Resolution and negotiation.** Resolver URLs return the canonical
   representation. Content negotiation defaults to JSON-LD and supports
   Turtle, JSON Schema and HTML. Unknown identifiers return an honest
   404, never a redirect to a different concept.
4. **Registration.** Crossref and DataCite submissions use the OIML
   accounts (`owner`). Any `w3id.org/oiml` namespace contribution is
   `owner`-gated. ORCID and ROR identifiers are used for people and
   organisations where available.
5. **Linking.** Records carry `dcterms:identifier`, source and provenance
   fields, and cross-links to their authoring publication or register.
   DCAT 3 catalogs expose the dataset distributions; PROV-O records the
   build.
6. **Legacy URLs.** Migrated legacy URLs get redirect entries before a
   site is retired. A tombstone page explains a retired identifier.

## Baseline (2026-12-20)

| Class | Baseline | Gap |
|---|---|---|
| Vocabulary concepts | `https://vocab.oimlsmart.org/id/{register}/concept/{uuid}` answers 303 to JSON-LD; base aligned 2026-12-04 | w3id permalink `owner` |
| Datasets and registers | DCAT 3 catalog and dataset IRIs; `/dcat`, `/prov` | DOI `owner` |
| Publications | OIML PubID and Relaton records; per-publication JSON-LD | DOI issuance `owner`; resolver coverage |
| Resolutions | proposed `urn:oiml:resolution:<identifier>`; Edoxen data | live resolver; pre-2004 coverage |
| Bulletin | proposed `urn:oiml:bulletin:YYYY-II`; issue registry | DOI and URN authority `owner` |
| Certificates | CNML certificate identifiers and passport URLs | persistent certificate identifier policy |
| Recommendations | edition and clause package identifiers | public resolver coverage |
| Attestations and entities | W3C VC support and status list in the vocab server | ORCID/ROR linking |

## Acceptance

- Every class has a published identifier form, resolver rule and
  content-negotiation example.
- 100% of catalog records carry identifiers, rights and provenance.
- No dead canonical links; redirects and tombstones are tested.
- The mapping table and FAIR evidence are versioned with the build.
