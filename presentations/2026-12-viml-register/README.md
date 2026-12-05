# The VIML register is live — presentation (2026-12)

A fifteen-slide deck for the OIML announcement of the VIML register's
state-of-the-art status and the proposal to JCGM that the VIM take the same
path. It demos the three systems the announcement rests on — SPARQL, the
Model Context Protocol (for AI agents), and "ask the register" — and the
verifiable credentials behind them.

**Every figure, answer and result is captured live** from the production
register by `capture.sh` and embedded by `build_deck.py`; nothing on the
slides is typed in. Re-run `./build.sh` to regenerate (HTML and PDF); the
render step fails if a slide overflows its page.

- `deck.html` / `deck.pdf` — the deck
- `capture/` — the live responses the slides are built from
- `capture.sh` → `build_deck.py` → `render.mjs` — the build
- `showcase-smoke.mjs` — a real browser against the live site: home strip, ask (retrieval, answer, grounded refusal), SPARQL rows, entities + anonymous verification, live MCP tool list, conformance, concept verification, edition diff (11 checks; its result is printed on the "site is the demo" slide)
- `preview-proxy.mjs` — serve a built dist locally with the API proxied to production (optional mount argument), to smoke a build before switching
- `capture-shots.mjs` — the person-readable site as it looks: five live screenshots (landing page with the question box, an answered question, a verified entry, the recognized entities, the conformance sheet), 800×520 at 2x, embedded in slides 15–19

Sources: glossarist/glossarist-server (API, SPARQL, MCP, ask, credentials;
`docs/EVIDENCE.md` for the evidence log), concept-browser (the site).
