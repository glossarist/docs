# Estate accessibility re-audit — 2026-12-22

Automated WCAG 2.2 AA re-audit of the live OIML SMART estate after the
site-shell 0.2.6 release and the www front-door cutover. Tooling: Playwright
and axe-core via `@axe-core/playwright`, tags `wcag2a`, `wcag2aa`, `wcag21a`,
`wcag21aa`, `wcag22aa`, with `reducedMotion: "reduce"` and a 1280×900 viewport.

Baseline report: [`accessibility-audit-2026-12-21.md`](accessibility-audit-2026-12-21.md).

## Results

### Light mode — 22 pages, 0 violations

| Site | Pages scanned | Result |
|---|---|---|
| front-door | `/`, `/docs/api-catalogue/` | 0 violations |
| vocab | `/vocab/` | 0 violations |
| recs | `/recs/`, `/recs/docs/` | 0 violations |
| publications | `/publications/`, `/publications/browse/`, `/publications/search/` | 0 violations |
| certificates | `/certificates/browse/`, `/certificates/schemas/` | 0 violations |
| resolutions | `/resolutions/en/`, `/resolutions/en/about/`, `/resolutions/fr/` | 0 violations |
| concepts-management | `/concepts-management/`, `/concepts-management/g18/current/` | 0 violations |
| cnml | `/cnml/`, `/cnml/docs/`, `/cnml/verify/` | 0 violations |
| studio | `/studio/`, `/studio/view/` | 0 violations |
| smi | `/smi/`, `/smi/docs/` | 0 violations |

### Dark mode — 10 key pages, 0 violations

`/`, `/vocab/`, `/recs/`, `/publications/`, `/certificates/browse/`,
`/resolutions/en/`, `/concepts-management/`, `/cnml/`, `/studio/`, `/smi/`.
Pages whose theme toggle exists were switched to dark before scanning.

Both `https://www.oimlsmart.org/...` and `https://oimlsmart.org/...` served the
same estate; the browser sweep also covered 25 routes per host with clean
statuses, assets, console, theme toggle and no horizontal overflow.

## Remediation closed since the baseline

- Shared shell contrast: `@oimlsmart/site-shell` 0.2.6 (`--color-ink-muted`
  #546077 on light paper, DRAFT badge deep amber); all consumer sites moved to
  the exact pin and were rebuilt/deployed.
- publications browse: select now has an associated visible `<label>`.
- studio viewer: model tree is keyboard-focusable (editor shim until the
  @primmel/editor kernel upgrade; editor 0.4.2 is published but Studio's
  pinned content bundle still targets the staging kernel).
- concepts-management: inline-link distinction, help-link target size and the
  dashboard's dark-mode status descriptions (status text tokens on tinted
  cards) fixed; link-in-text-block and target-size findings closed.
- resolutions: action-chip and URN-copy contrast corrected.
- cnml: already clean; CSP and responsive docs fixes verified in the same run.

## Outstanding

This is an automated audit only. Manual keyboard, screen-reader, reduced-motion
and formal WCAG 2.2 AA conformance statements per app remain outstanding; the
machine-readable statements therefore report `partially_conformant` with
`manual_audit: pending` and no known automated issues.
