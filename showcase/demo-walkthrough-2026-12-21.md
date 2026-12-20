# Demo walkthrough — 2026-12-21

Reproducible scripted walkthrough of the built OIML SMART estate, recorded
with Playwright (1280×720 WebM, 1.4 MB). Script:
`oimlsmart/cnml` `scripts/demo-walkthrough.mjs` (serves local dists under
their canonical paths, adds captions and records video).

| Step | Page | Caption |
|---|---|---|
| 1 | `/docs/api-catalogue/` (front door) | OIML SMART — machine-readable API catalogue |
| 2 | `/cnml/` | CNML — signed digital certificates (PQC profile v2) |
| 3 | `/cnml/verify/` | CNML verifier — browser-side verification pipeline |
| 4 | `/vocab/` | Vocabulary — VIM/VIML, OIML Complete, CIE, SI, 16 registers |

Video: `showcase/demo-walkthrough-2026-12-21.webm`.

To reproduce: build `oimlsmart.github.io`, `cnml` web app and `vocab` dists,
then run `node scripts/demo-walkthrough.mjs` from `oimlsmart/cnml`.
