# Estate accessibility audit — 2026-12-21

Automated WCAG audit of the built OIML SMART estate using Playwright and
axe-core (tags: `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`).
Harness: `oimlsmart/cnml` `scripts/a11y-audit.mjs` (PR #91). Local dist
builds were served under their canonical base paths.

| Site | Pages scanned | Result |
|---|---|---|
| front-door | `/`, `/docs/api-catalogue/`, `/about/` | 3 scanned; color-contrast violations (8/14/8 nodes) |
| cnml | `/cnml/`, `/cnml/docs/`, `/cnml/verify/` | 3 scanned; 0 violations |
| publications | `/publications/`, `/publications/browse/`, `/publications/search/` | 3 scanned; browse: color-contrast (4), select-name (1); others 0 |
| certificates | `/certificates/browse/` | 1 scanned; color-contrast (1) |
| recs | `/recs/`, `/recs/docs/` | 2 scanned; color-contrast (7/9) |
| studio | `/studio/`, `/studio/view/` | 2 scanned; color-contrast (7); `/view`: scrollable-region-focusable (1) |
| smi | `/smi/`, `/smi/docs/` | 2 scanned; color-contrast (7/9) |
| concepts-management | `/concepts-management/`, `/concepts-management/g18/current/` | 2 scanned; color-contrast (24/22); link-in-text-block (1); target-size (1/1) |
| resolutions | `/resolutions/en/`, `/resolutions/en/about/` | 2 scanned; color-contrast (24/11) |

## Findings and remediation

- **Color contrast (site-shell/app theme tokens):** automated scans flag
  contrast on shared chrome and content pages. Review the token contrast in
  both themes, then re-run the harness.
- **publications browse:** add an accessible name to the select control.
- **studio `/view`:** make the scrollable region keyboard-focusable.
- **concepts-management:** fix the inline-link distinction and target-size
  violations.
- **cnml:** clean on these 3 pages (existing `e2e/06-a11y.spec.js` covers
  additional critical pages).

This is an automated baseline; manual keyboard, screen-reader, reduced-motion
and WCAG 2.2 AA conformance statements per app remain outstanding.
