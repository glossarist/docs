# OIML digital preservation and persistence policy (baseline)

Status: draft baseline, 2026-12-20. Storage budget, archival copies and
registration decisions remain `owner`-gated.

## Principles

The policy follows the OAIS reference model (ISO 14721) and treats each
public corpus as a set of source artifacts, metadata and immutable
builds. Preservation is a property of the publication pipeline, not a
manual backup step.

## Artifact classes

| Class | Preserved forms | Notes |
|---|---|---|
| Vocabulary datasets | Glossarist YAML/JSON source, register metadata, SHACL shapes, JSON-LD and Turtle exports | Immutable build id per publication |
| Publications | Source PDF, NISO STS/Metanorma XML, HTML, JSON-LD, checksum manifest | PDF/A where the source permits |
| Recommendations | Primmel model packages, JSON Schema, conformance tests, test report form schemas | Versioned per edition |
| Certificates | Signed CNML XML, X.509 chain, CRL/status list, transparency-log inclusion proof | Signed artifacts kept as issued |
| Bulletin | Issues and articles in source and rendered forms, OCR text, issue metadata | Issue-level manifest |
| Resolutions | Edoxen YAML, source page images/text, meeting metadata | Pre-2004 extracted from Bulletin |
| Services | API contracts, OpenAPI/AsyncAPI documents, capability reports, CBOM | Versioned with each release |

## Rules

1. **Archival copies.** Each accepted build is stored as an immutable
   object-store version with a SHA-256 manifest. A second archival copy
   (independent object storage or offline media) is maintained once the
   owner approves its scope and budget. Source repositories remain the
   canonical history.
2. **Fixity.** Checksums are recorded at build time and checked on
   retrieval and on a scheduled fixity audit. A mismatch quarantines the
   copy and triggers the restore runbook.
3. **Format migration.** Source formats are preserved unchanged. Render
   formats use open standards (PDF/A, XML, UTF-8 JSON/JSON-LD, Turtle).
   Migration is a versioned operation that retains both the original
   representation and the migrated representation.
4. **Identifier persistence.** DOI, URN and HTTPS URLs are permanent.
   A retired identifier resolves to a tombstone page; it never becomes a
   silent 404 or points to a different concept. The identifier policy is
   in `spec/identifier-policy.md`.
5. **Metadata outlives data.** DCAT and PROV records remain available
   after a dataset is withdrawn and state its status and successor.
6. **Restore and continuity.** Restore drills are documented and dated.
   The status page reports planned and unplanned availability; incident
   runbooks include the recovery sequence.

## Baseline and gaps (2026-12-20)

- Immutable builds and build metadata exist for the vocab service in
  object storage; git history covers datasets and code.
- Publication PDFs and certificates PDFs currently live in static build
  outputs; moving them to R2 with checksums and a preservation manifest
  is pending.
- No second archival copy or formal fixity-audit schedule has been
  approved (`owner`).
- Bulletin, resolution and recommendation corpora need per-issue or
  per-edition manifests and retention statements.
- DOI/URN persistence commitments depend on the registration decisions
  (`owner`).

## Acceptance

- Every artifact class has an archival copy, manifest, checksum and
  restore evidence.
- Fixity audit and restore drill results are published with dates.
- Retired identifiers resolve to tombstones; no silent 404 is observed
  in link checks.
- The policy is referenced from the FAIR self-assessment and the
  publication runbooks.
