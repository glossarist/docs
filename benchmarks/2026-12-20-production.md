# Production latency receipt — 2026-12-20

Deployment: https://vocab.oimlsmart.org (worker `a3addeb8` / later 1.3.4 build).
Generator: `glossarist-server/scripts/benchmark.mjs` (`--origin <deployment> --samples 20 --warmup 2`).
Raw data: [`2026-12-20-production.json`](2026-12-20-production.json).

Method: each endpoint received 2 warm-up requests (discarded), then 20 timed
requests; every sample is a fresh HTTPS request from a workstation (time
includes TLS, network RTT, edge and worker compute; the SPA and caches are
not exercised). Errors would be counted per endpoint — 0 errors across all
180 timed samples.

| Endpoint | n | errors | p50 ms | p95 ms | min ms | max ms |
|---|---:|---:|---:|---:|---:|---:|
| GET /healthz | 20 | 0 | 45.8 | 313.3 | 12.7 | 315.9 |
| GET /v1/registers/vim-2012/concepts?limit=12 | 20 | 0 | 54.9 | 371.5 | 26.4 | 523 |
| GET /v1/concepts/1.1?register=vim-2012 | 20 | 0 | 126.2 | 224.3 | 74.5 | 262.9 |
| GET /v1/concepts/4.7/relations?register=vim-2012 | 20 | 0 | 49.6 | 190.2 | 28.6 | 313.8 |
| GET /v1/concepts/4.7/lineage?register=vim-2012 | 20 | 0 | 62.2 | 137.4 | 36.3 | 163.2 |
| GET /v1/search?q=calibration&limit=5 | 20 | 0 | 61.8 | 171.1 | 37.2 | 175.9 |
| GET /dcat | 20 | 0 | 111.3 | 223.9 | 47.9 | 256.6 |
| GET /sparql (one-row SELECT) | 20 | 0 | 62.4 | 113.4 | 38.2 | 141.9 |
| POST /mcp initialize | 20 | 0 | 112 | 268.9 | 16.7 | 426.4 |

**Versus the BIPM SI Reference Point.** The SI Reference Point / SIDF
publishes files and PIDs; it does not offer a machine API (see the
receipt-backed capability comparison in the whitepaper §5.1), so there is no
comparable HTTP latency baseline to quote. This receipt is the reproducible
baseline for the Glossarist serving tier; rerun the generator against any
deployment to compare.

Related: conformance matrix — `/conformance` and the ISO 19135 mapping
(`spec/conformance-19135.adoc`); demo walkthrough — tracked in the receipts
issue.
