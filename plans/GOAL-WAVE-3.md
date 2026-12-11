# GOAL — Wave 3 (paste into /goal after Wave 2 completes)

MISSION: Finish Wave 3 of the Glossarist SOTA roadmap (master: glossarist/glossarist-server#32; strategy: https://github.com/glossarist/docs/blob/main/ROADMAP.md). Wave 3 = generalization, behind flags until tenants need them; the v1 API never breaks. Work items:
- glossarist-server #46: generic-items core scaffold — generic items core (register, uuid, class, status flags, temporal validity, identifier) under the existing D1 tables; item-class registry contract {schema, SHACL, identity/search projection, ontology module, browser surfaces, exports} as Workers modules; glossary runs unchanged over the generic core in staging; the unit class renders through it
- glossarist-server #47: web editor MVP — CR model first (draft→submit→review→accept over #45's proposal API), then the 36-feature desktop parity floor from REGISTER-EDITOR-SPEC.md in slices: editing forms (designations with grammar fields, definitions, notes, examples, sources, relations) → review diff + revision lineage → translate module with outdated detection → collections + batch operations → i18n (20 locales per the glossarist-ruby LANG_CODES SSOT, incl. ara→RTL) + math previews via the existing Plurimath→MathML pipeline + in-app help. SCOPE GUARD: glossary concept datasets ONLY — never widen into source-document reconciliation
- concept-model#97: core/gloss ontology module split (core Register/Item/Edition/Status/Source/Agent vs gloss module importing core; compat notes for existing IRIs) + units/quantity model (unitsdb + sdu-smart TermEntry alignment; check unitsdb EULA for license cleanliness)
- glossarist-server #48 (DESIGN NOTE ONLY, owner-gated): recognized entities + verifiable credentials — item-class recognized-entity with VC attestations as source type, ML-DSA proof suites via native Web Crypto, credential status via the flag model; no PoC build until the owner approves the design
- Multi-tenant runbook draft (Workers for Platforms dispatch + per-tenant metering + DO Facets) — preparation for the first external SDO, no external onboarding without owner go

AUTHORITY: ROADMAP.md + issue acceptance criteria + REGISTER-EDITOR-SPEC.md (editor floor).

HARD RULES: identical to GOAL-WAVE-1/2. Wave-3-specific: every generic-core change must keep the FULL golden suite green against the current API on every PR — migration is observed by tests, not promised. Editor slices land incrementally with their own e2e cases (playwright per concept-browser's pattern).

PROCESS: #46 gates #47's persistence layer (editor writes through the proposal API, never directly to D1). Editor UI slices parallelize with #46/#97 by repo. Tick master #32 Wave-3 boxes as items close; update ROADMAP checkboxes and docs/EVIDENCE.md.

DONE = generic core running glossary + unit classes in staging behind flags with golden green; editor CR skeleton round-trips a change on a scratch repo and editing slices pass their e2e suites; core ontology module importable standalone; #48 design note owner-reviewed; runbook drafted; all Wave-3 boxes ticked on #32.
