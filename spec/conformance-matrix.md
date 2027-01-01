# OIML SMART conformance matrix (2026-12-21)

Machine-readable matrix in `conformance-matrix.json`. Evidence links point to
the live endpoints, policies or merged pull requests that implement each row.

## Register and vocabulary

- **ISO 19135:2025** (metanorma/iso-19135; supersedes ISO 19135-1:2015; the workflow config also accepts the Paneron proposal-register standard): vocab conformance report (`https://vocab.oimlsmart.org/conformance`) and `spec/conformance-19135.adoc`.
- **ISO 10241-1 / GLOSS 1.0:** `spec/gloss-1.0.adoc`, GLOSS ontology and 59 SHACL NodeShapes at `https://vocab.oimlsmart.org/ontologies/gloss-shacl`.
- **FAIR principles:** `fair-self-assessment.md` (refresh pending); identifiers and preservation rules in `spec/identifier-policy.md` and `spec/preservation-policy.md`.
- **DCAT 3 / PROV-O:** `https://vocab.oimlsmart.org/dcat` and `https://vocab.oimlsmart.org/prov`.

## APIs and machine-readable outputs

- **OpenAPI 3.1 / AsyncAPI 3.0:** vocab `/openapi.json` and `/asyncapi.json`.
- **Federated search gateway:** `https://github.com/glossarist/glossarist-server/pull/236` (`GET /v1/search/all`, MCP `search_all`).
- **Publications API:** `https://github.com/oimlsmart/publications/pull/19` (D1/FTS, `/v1/publications`, sections JSON-LD/Turtle/BibTeX/RIS, MCP) and URN/DOI API fields in PR #18.
- **Certificates API:** `https://github.com/oimlsmart/certificates/pull/8` (D1/FTS, `/v1/certificates`, JSON-LD, MCP) and static endpoint PR #7.
- **G 18 API:** `https://github.com/oimlsmart/concepts-management/pull/186` (D1/ingest, `/v1/terms`, JSON-LD, MCP) and PR #185.
- **Resolutions API:** `https://github.com/oimlsmart/resolutions/pull/94` (`/api/resolutions.json`, `/api/meetings.json`).
- **CNML PQC profile:** `https://github.com/oimlsmart/cnml/pull/88` and PR #90 (ADR-0008, FIPS 204 ML-DSA-65/87, FIPS 205 SLH-DSA option, FIPS 203 ML-KEM transport boundary, capability report and CycloneDX 1.6 CBOM).

## Operations, evidence and accessibility

- **Latency receipt:** `benchmarks/2026-12-20-production.md` / `.json`.
- **Accessibility baseline:** `notes/accessibility-audit-2026-12-21.md` / `.json` (9 sites, 20 pages; findings tracked).
- **Estate front door:** `https://github.com/oimlsmart/oimlsmart.github.io/pull/161` and ADR-0009 (`https://github.com/oimlsmart/cnml/pull/89`).
- **API catalogue:** `https://github.com/oimlsmart/oimlsmart.github.io/pull/162`.
