# GOAL — Wave 2 (paste into /goal; reflects post-Wave-1 state, 2026-11-28)

MISSION: Finish Wave 2 of the Glossarist SOTA roadmap (master: glossarist/glossarist-server#32; strategy: https://github.com/glossarist/docs/blob/main/ROADMAP.md). Already shipped in Wave 1 — do NOT redo: semantic search + MCP semantic tool (live via the git-dep interim), AsyncAPI 3.0 (/asyncapi.json), OpenAPI 3.1 full schemas, /conformance, SHACL publish + ingest gate, CIE tenant live + cross-tenant SPARQL, observability, engine 81% + bench, llms-full.txt, deploy template (glossarist/deploy-template), graph/curation emission fixes (concept-browser#266).

REMAINING Wave-2 items, each an assignable issue with acceptance criteria:
- #45 editorial workflow MVP — THE critical path: FERIN register-spec config validated in D1 (schema from ferin.org/src/builder/schema/registerSpecificationSchema.js), roles via Workers OAuth Provider ↔ id.oimlsmart.org, proposal lifecycle = PR round-trip to the dataset repo (git SSOT; proposal-input→deliberation→published = open→review→merge), Durable Objects review queues, Workflows vote windows/sweeps, Email Service notifications, /v1/proposals API (Problem-Details, role-gated). Start with the design note; implement in slices, one PR each.
- glossarist-ruby#285 proposal→PR bridge CLI (pairs with #45's round-trip).
- #41 units demo tenant (unitsdb → unit/quantity item classes, QUDT/OM + IEC 62720 IRDI typing, by-unit/by-symbol browse) + IEV subset tenant (iev-data).
- #42 SIDF crosswalk tenant — BUILD ONLY; external contact owner-gated; public BIPM artifacts only, labeled demo.
- #44 federation hardening: stable DCAT dataset IRIs, harvester dry-run checks, cross-tenant query examples documented.
- sparql#18 aggregates + GROUP BY/HAVING (property paths stretch) → recompute the 26-item coverage and publish.
- browser#261 edition-diff view (needs #39 lineage proposals accepted — owner review pending) + <glossarist-term> widget as its own npm package + tree/facet navigation.
- docs#11 whitepaper ("register platform for the QI") + ISO 19135 cc/rc conformance doc + semantic cookbook recipes (live-verified per the cookbook rule).
- glossarist.github.io#120 platform page + "host with us" page (all claims backed by live URLs).
- #49 leftovers: glossarist-term widget package publish prep (release = owner tag), MCP registry listing metadata.
- oimlsmart/vocab hygiene: glossarist ^0.4.57 → ^0.4.65 (quad-direct writer; the current pin grounds oiml-complete ~20 CPU-min in jsonld.js), run edges after generate, document the global-binary shadowing (concept-browser@0.7.140 on PATH).

STANDING RULES: Git repos are the SSOT; the server is a read-only projection (writes = proposals through #45). Tests before features; golden suite (scripts/golden.mjs, 32 cases) green on BOTH vocab.oimlsmart.org and workers.dev before any deploy claim. Explicit `git add <paths>` only — never stage-all. NEVER commit/push to main, NEVER push tags (releases = owner-authorized tags only: v0.7.143 concept-browser and v0.2.0 glossarist-mcp are PENDING OWNER TAGS — the interim git deps make them non-blocking). npm version numbers are the owner's call. No AI attribution. Our orgs only (glossarist/*, oimlsmart/*, ribose/*); w3id/BIPM/CIE/IEC contact and filings owner-gated. Never fabricate lineage/coverage/rights/tenant data — honest gaps stated. Blocked → file it, move on — never idle. Verify every claim against the live deployment; update docs/EVIDENCE.md with numbers as they land. Subagents for independent repos; PR per issue; tick master #32 boxes as items close.

DONE = #45 round-trips a proposal on a scratch dataset repo; units + IEV tenants live with the cross-tenant demo query recorded; docs#11 + #120 owner-reviewed; sparql coverage re-published; every remaining Wave-2 checkbox on #32 ticked; golden 32/32 both origins at close.
