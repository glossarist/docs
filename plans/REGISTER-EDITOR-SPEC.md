# Glossarist Register Editor — Product Specification

*Consolidated 2026-11-14 from owner directives. Supersedes all partial lists in conversation.*

## 0. Product definition

A **web-based glossary concept dataset editor** — the write-side of `concept-browser`. It edits glossarist concept datasets (the YAML/GCR files concept-browser renders) with **feature parity to the archived glossarist-desktop app**, the **Paneron/isogr proposal→approval process**, and the **four domain ecosystems** (Relaton, PubID, Plurimath, UnitsML) wired to their surfaces. It is NOT: a source-document (DOCX/PDF) tool, an extraction pipeline, a generic CMS.

Scope floor (owner-mandated, permanent): ≥ glossarist-desktop parity + isogr proposal/approval + model-driven dataset editing + the integration layer. Nothing below ships.

## 1. Modules

**A. Concept editing (desktop parity)** — browse/search; view entry (entry-details: designations, definitions, sources, relations, all localizations); create; revise; translate (dedicated multilingual workflow); lifecycle stages; model-driven forms from the LML SSOT with YAML source-view toggle; **schema-complete forms** — hyperedges with completeness/criterion/delimiting members, grammar info, pronunciation, letter/graphical symbols, subject fields, dates, domains — every field the schema allows, never a subset.

**B. Concept map** — spatial relationship editing (desktop `map` module → D3 sphere reuse), incoming + outgoing relations.

**C. Collections, catalog, database overview** — collection management (collection-manager parity); dataset stats and item-class inventory panels.

**D. Batch operations** — batch-commit parity: multi-concept edits applied as one atomic change.

**E. Change requests + reviews (desktop parity)** — draft CRs, submitted CRs, per-CR revisions, reviews (comment/approve), statuses draft → submitted → accepted/rejected.

**F. Proposal/approval process (Paneron/isogr parity)** — event-sourced state machine: propose → register-manager screening → control-body decision → disposition. Transition log `{label, stakeholder{name, role}, timestamp, input}`; per-item change types (clarification/substantive/correctional); `justification`, `controlBodyNotes`, `registerManagerNotes`, `isConcluded`, disposal timestamps; stakeholder identity via signed commits. E and F reconcile: local draft → proposal → governance disposition.

**G. Foundations** — multilingual side-by-side with per-language completeness; `{{cite:}}`/`{{fig:}}`/`{{table:}}` mention completion against the dataset; editor UI i18n (lang.tsx parity) with **UI vocabulary matching the standards** (designations, normative status — the ISO terms); keyboard-first (quick-switcher, cmd+s), undo/redo, WCAG accessibility, help panel (help.tsx parity); full-text search across designations *and* definitions, all languages, unicode-aware, virtualized at IEV scale (10k+ concepts).

**H. Integration layer (the editor is concept-browser's write side)** —
- **Relaton**: sources/citations are structured Relaton records (never free-text); pick from relaton-data registers or model fresh; `{{cite:}}` targets live here.
- **PubID**: document identifiers parsed/validated/normalized per SDO grammar (ISO/IEC/IEEE/ITU/NIST…); identifier-aware autocomplete.
- **Plurimath**: math in designations/definitions — `stem:[...]` input, round-trip verified, preview identical to published rendering.
- **UnitsML/unitsdb**: units-aware authoring in definitions.
- Every field a modeled object; the editor cannot produce data concept-browser renders wrong.

**I. Rich content editing** — a markup-aware definition editor (not a textarea, not WYSIWYG-HTML): `stem:` math, mentions, lists, bibliography refs — with live preview through the same content-renderer pipeline concept-browser publishes.

**J. Non-verbal content** — figures, tables, formulas, non-verbal representations (K1 shapes: `gloss:Figure/Table/Formula/NonVerbalRep`), image upload with variants and captions.

**K. Dataset structure editing** — `register.yaml` / manifest metadata; **hierarchical sections** tree (`gloss:hasChildSection`/`hasParentSection`); dataset assets: `bibliography.yaml` editor, image library; `datasets.yml` / site-config workspace model — the editor's workspace concept is exactly concept-browser's site-config (multi-dataset: one site = N datasets, e.g. vocab's g18-2010 + g18-202X), with cross-dataset mention resolution and relations.

**L. Dataset-wide refactoring** — merge/split concepts; identifier renumbering schemes; bulk replace; move concepts between datasets; **supersession records between editions** as data; **referential integrity**: delete/rename blocked or warned when incoming relations/cites/hyperedges exist, with cascade preview.

**M. Import/export (in-app)** — GCR packages; TBX/RDF/CSV round-trips (glossarist-ruby CLI parity); v1→v3 migration prompts for legacy datasets.

**N. History & audit** — per-concept history (who changed what, when), view-at-revision (desktop Revision/Review parity), git blame surfaced semantically.

**O. Governance configuration** — roles/teams per dataset (TC 211 control body ≠ OIML TC1/P3); approval-chain config; review queues with assignments and notifications (control-body members get a queue, not a PR list).

**P. Drafts & offline** — autosave; drafts persisted locally (IndexedDB/OPFS), recoverable across sessions and editor releases (draft-change-requests parity); offline drafting with sync-on-reconnect (desktop was offline-capable — parity implies this); **multi-tab concurrency guard** (same concept open twice → last-write protection).

**Q. CI awareness** — dataset repo CI status visible on open drafts; editor blocks/flags proposals that would go red.

## 2. Hard constraints

1. **Lossless save** — never reformat or strip comments from untouched YAML; round-trip fidelity tests are release gates.
2. **Format-preserving editing** — canonical-format datasets stay canonical; managed (multi-doc) stay managed. ConceptParser detects; the editor never converts format on save.
3. **Schema-version lifecycle** —
   - Editor releases track glossarist model releases (vendored concept-model artifacts + SOURCE.json + predicates-drift gates; forms regenerate from schemas).
   - The dataset declares its version; **save writes in the dataset's version** — no silent upgrade, no version drift.
   - Dataset older than editor → forms show only that version's fields (never inject new fields into old data).
   - Dataset newer than editor → **read-only with update-required**; never open-and-save data containing unknown fields (silent destruction is the worst failure class).
   - Upgrade is explicit: migration chain → semantic diff → validation → one reviewable PR. Never folded into edit-save.
   - Migration chains ship as data in glossarist-js/ruby; editor, site-builder, and CLI run identical chain code (byte-identical migration results).
   - Version-aware preview: old datasets preview with their version's renderers.
4. **Validation-rule parity ruby↔js** — the editor validates in-browser (glossarist-js rules + SHACL + JSON Schema); CI validates in ruby. Rule-for-rule parity enforced by shared fixtures; a rule that fires in ruby fires in the editor.
5. **Referential integrity** (see L) — the editor cannot delete/rename a concept that is cited, related, or hyperlinked without surfacing the incoming references.
6. **Identifier & layout conventions** — new concepts get UUIDs per glossarist conventions, correct item-class directory naming, register-scoped identifier allocation UI (next available number per scheme); duplicate-designation warnings against the dataset (designationLookup precedent).

## 3. Architecture sketch

- **Data layer**: glossarist-js in the browser — parse YAML → Concept model → forms → serialize; glossarist-ruby stays CLI/CI; the two never disagree (constraint 4).
- **Workspace**: a git repo (site repo with `datasets.yml`, or dataset repo); concepts lazy-loaded and parsed on demand (lutaml-store lazy precedent) — never parse the whole dataset up front.
- **Draft store**: local (IndexedDB/OPFS) per user per dataset; sync engine in Phase 2 (pull/push/conflict UI — three-way concept diff using concept-diff).
- **Governance engine**: the proposal state machine as data (per-dataset config), transitions as signed commits; one proposal = one branch = one reviewable merge; git history is the audit trail.
- **Deployment**: static (GH Pages/Cloudflare) beside concept-browser; auth via OIDC/GitHub; roles mapped to teams. **Open decision: the editor ships as an authenticated mode of the concept-browser site vs a companion app sharing its config.**
- **Git LFS policy** for image assets — decide inline-commit vs LFS (paneron used isogit-lfs).

## 4. Phasing (owner-mandated order)

**Phase 1 — glossarist-desktop feature parity. FIRST.** Web editor does everything the desktop did over a cloned dataset, single-user, saves to the working copy: modules A, B, C, D, E (draft side), G, I, J, K, N; constraints 1–3 (open/save correctness), 6. Plus: the **formal parity checklist artifact** — glossarist-desktop's feature inventory extracted into a tracked checklist; Phase 1 exit = checklist green, module by module.

**Phase 2 — data management processes and save/sync.** Multi-user write path: sync engine (pull/push/conflict UI), constraint 4 (validation parity), proposals/approval complete (F, E review side), O governance config, L refactoring, M import/export, P offline/queue/Q CI awareness. **Exit: multiple users run propose → review → approve against real dataset repos.**

**Phase 3 — deploy.** Publishing untouched (concept-browser) but wired: PR preview builds, site deploys, login/editing/publishing topology per SDO, onboarding wizard (point at repo → detect site-config → configure roles), editor release cadence aligned to model releases. **Exit: a live SDO site runs edit → propose → approve → publish end to end.**

**Explicitly deferred (owner call only):** AI-assisted authoring/MCP surface; CRDT co-editing.

## 5. Open decisions

1. Editor as a mode of the concept-browser site vs companion app (§3).
2. Git LFS policy for images.
3. Identity: GitHub-only v1 vs generic OIDC day one.
4. CRDT: confirmed out of current scope.
5. Where drafts live when offline long-term (local-only vs draft branches).


---

## Appendix A — glossarist-desktop parity checklist (extracted from source, 2026-11-14)

Source: `~/src/glossarist/glossarist-desktop` (v1.6.14, Electron/coulomb, React/Blueprint/cytoscape). Every row is a Phase 1 checklist item. [spec §ref] = where the feature lands in this spec.

**Modules (`src/renderer/home/modules/`)** — 7
- [ ] browse — search/filter concept list [A]
- [ ] view — full entry display [A, N]
- [ ] create — new concept (template per item class, UUID/dir conventions) [A, §2.6]
- [ ] revise — edit existing concept [A]
- [ ] translate — dedicated multilingual workflow [A, G]
- [ ] review — review workbench [E]
- [ ] map — concept graph (cytoscape → D3 sphere) [B]

**Panels (`src/renderer/home/panels/`)** — 16 feature panels
- [ ] basics — core concept fields [A]
- [ ] relationships — relation editing incl. incoming [A, B]
- [ ] languages — localization config/completeness [G, K]
- [ ] lifecycle — concept lifecycle stages [A]
- [ ] lineage — concept lineage/supersession chains [L, N]
- [ ] revision — single-revision view [N]
- [ ] source-roll — authoritative-source rollup [H-Relaton]
- [ ] status — concept/entry status [A]
- [ ] catalog — item-class inventory [C]
- [ ] database — dataset overview/stats [C]
- [ ] collections — concept collections management [C]
- [ ] change-requests — CR list/triage [E]
- [ ] draft-change-requests — local drafts [E, P]
- [ ] change-request-revisions — per-CR revisions [E]
- [ ] help — in-app help [G]
- [ ] system — system/dataset settings [K, O]

**Concept surfaces (`home/concepts/`)** — entry-form, entry-edit, entry-details, designation (per-type forms), auth-source (Relaton surface), item, list, localized-entry-list [A, H]

**Change-request machinery** — main-process `change-request-manager` (224 ln: draft→submitted→accepted/rejected), `review-manager` (153 ln: reviews), revisions per CR; renderer `change-requests/list`, `inline-diff` widget (semantic diff), batch-commit full-screen workflow [D, E]

**Main-process managers** — concept-manager (302 ln CRUD), collection-manager, legacy `migrateConcept` (format migration — the in-app schema-migration precedent) [M, §2.3]

**Models (`src/models*.ts`)** — Concept, Designation, ConceptRelation + IncomingConceptRelation, AuthoritativeSource, SubjectFieldLabel, ConceptRef, ConceptCollection, MultiLanguageConcept, LifecycleStage, Revision, Review, WithRevisions, SupportedLanguages — all typed, schema-complete [A, §2 schema-complete]

**Cross-cutting** — module-config/panel-config (configurable module/panel registry → our UI is config-driven too), module-sidebar navigation, widgets library, contexts, i18n (lang.tsx) [G]

**Phase 1 exit = every checkbox above verified in the web editor, plus constraints §2.1–2.3, §2.6.**

## Appendix B — proposal/approval process reference (isogr/Paneron)

Canonical artifact: `isogr/registry/gr-registry/proposals/<uuid>/main.yaml`. Field map (generalized verbatim):

| Field | Meaning | Spec ref |
|---|---|---|
| `id` | proposal UUID | F |
| `justification` | submitter rationale, persisted | F |
| `state` | machine state (e.g. `accepted`) | F |
| `isConcluded` / `timeDisposed` | disposition lifecycle | F |
| `items` | map of item paths → change type (`clarification`/`substantive`/…) | F, L |
| `pastTransitions[]` | `{label: Propose\|Accept, stakeholder{name, role}, timestamp, input}` — the event-sourced audit log | F |
| `controlBodyDecisionEvent` / `controlBodyNotes` | control-body decision record | F, O |
| `registerManagerNotes` | register-manager screening notes | F, O |
| `submittingStakeholderGitServerUsername` | stakeholder identity (Paneron cert account; successor = signed commits) | F |
| `notes[]` | free annotations | E reviews |

State machine: **Propose → register-manager screening → control-body decision (Accept/Reject) → concluded**, each hop a transition-log entry with stakeholder + timestamp + input payload. ISO 19135 Ed 2 extends the action set (supersession, invalidate, unpublish, redaction; appeals) — the engine takes the Ed 2 action taxonomy as its default state-machine config, per-dataset overridable.

## Appendix C — strategy: what beats the field

Incumbent terminology tools are DB-and-seat products whose machine-readability is an export step; semantic-web tools are SKOS-strong but terminology-weak; the big public term banks are read-mostly. The moat is being **the structured layer everyone consumes**:

1. **Lossless multi-format SSOT** — the concept is the resource (YAML author / JSON-LD / TBX / Turtle / CSV / GCR projections), byte-stable, with published format-fidelity proof.
2. **Executable governance** — ISO 19135 Ed 2's own conformance classes + abstract test suite run as CI; signed transitions; FERIN conformance as a public badge.
3. **Versioned all the way down** — concepts, versions, definitions, kinds, schemas; migrations never break consumers; stable UUIDs/IRIs across schema evolutions.
4. **Static-first, zero-infrastructure publishing** — free tier is GitHub Pages with ~1-minute builds.
5. **AI-native surface (deferred, owner-gated)** — MCP server exposing the register; SHACL-gated LLM authoring; the deterministic corpus as RAG substrate.
6. **Federation without a vendor** — cross-register references, hierarchical registers, the FERIN conformance matrix as public infrastructure.

## Appendix D — program index & decisions ledger

**Documents**
- This spec: `~/src/glossarist/REGISTER-EDITOR-SPEC.md`
- Platform plan (FERIN/19135 conformance, multi-site topology, 2027 roadmap): `~/src/isogr/SOTA-2027-PLAN.md`

**Open decisions**
1. Editor = authenticated mode of the concept-browser site vs companion app
2. Git LFS policy for images
3. Identity: GitHub-only v1 vs generic OIDC
4. Drafts offline policy (local-only vs draft branches)
5. CRDT co-editing — out of scope (owner-confirmed)
6. AI-assisted authoring/MCP — deferred (owner-gated)
7. Platform-level (from SOTA-2027-PLAN §7): model custody, Cloudflare vs pure-GitHub, multi-tenant vs per-register, Paneron desktop disposition

**Baseline already shipped (Nov 2026)** — glossarist-js 0.4.65 (quad-direct JSON-LD; isotc211 build 42 min → 71 s), concept-browser 0.7.141/0.7.142 (worker pipeline, incremental emission cache, phase logging, hosted-by/"A service of" footer), glossarist.org stats/SSOT-versions fixes, four geolexica sites + www.geolexica.org redeployed, deprecated-repo archive wave, owner-lane issues filed (concept-model#94, lutaml-model#1158, glossarist-js#155).
