# Benchmarks

Reproducible measurements of the Glossarist serving tier. Each benchmark is a
generator script, a committed fixture, committed raw answers, and a receipt
pair (`<date>-<name>.md` + `.json`) whose every number can be recomputed from
those files.

| Receipt | Measures | Generator |
|---|---|---|
| [`2026-12-20-production.md`](2026-12-20-production.md) | HTTP latency per endpoint on the deployment | `glossarist-server/scripts/benchmark.mjs` |
| [`2026-12-27-qa.md`](2026-12-27-qa.md) | Terminology question answering: is an answer grounded in the register entry? | [`scripts/qa-benchmark.mjs`](scripts/qa-benchmark.mjs) |

No dependencies, no `package.json`: plain Node (22+) ESM, run from the
repository root.

## Terminology QA grounding benchmark

Files:

| Path | Role |
|---|---|
| `scripts/qa-fixture.mjs` | builds the fixture from built register data |
| `fixtures/terminology-qa-v1.jsonl` | the fixture — 145 questions, each with the register entry it can only be answered from |
| `fixtures/terminology-qa-v1-vocab.json` | vocabulary of the fixture registers (concept ids + designations); lets the scorer tell a real citation from a fabricated one |
| `scripts/qa-score.mjs` | the deterministic scorer (library + CLI) |
| `scripts/qa-score.test.mjs` | unit tests for every verdict class |
| `scripts/qa-benchmark.mjs` | runs the arms, records answers, writes the receipt |
| `scripts/qa-lib.mjs` | shared normalization, thresholds, seeded sampling, IO |
| `answers/<date>-qa-<arm>.jsonl` | raw answers per arm — the evidence behind the receipt |
| `fixtures/cache/` | regenerated data (gitignored): trimmed definitions index, fetched VIM concept documents |

### Fixture

One line per item:

```json
{"id":"vim-2012:2.39:exact-term","register":"vim-2012","conceptId":"2.39",
 "conceptUri":"https://vocab.oimlsmart.org/vocab/dataset/vim-2012/concept/2.39",
 "conceptUriAliases":[],"language":"eng","difficulty":"exact-term",
 "question":"Define \"measurand\".","expectedDesignations":["measurand"],
 "expectedDefinition":"quantity intended to be measured",
 "expectedDefinitionSha256":"…"}
```

Nothing in the fixture is written by hand: the designation, the definition and
the concept URI are copied from a published concept document, and the sha256 is
over that exact definition text. Homonym items also carry `homonymRegisters`
(the other registers where the same designation has a materially different
definition).

| difficulty | question | what makes it hard |
|---|---|---|
| `exact-term` | `Define "measurand".` | the designation is given verbatim |
| `paraphrase` | `Which concept is defined as: "<the definition's own first sentence>"?` | the designation is never named (masked with `____` where the definition repeats it) |
| `cross-lingual` | `Définir « unité de mesure ».` | asked — and answered — in the register's other language |
| `homonym` | `In the cie-2011 register, define "actinic".` | the same designation names a different concept in another register |

Composition of `terminology-qa-v1` (145 items): exact-term 56, paraphrase 46,
cross-lingual 14, homonym 29; languages eng 131, fra 7, spa 6, deu 1. Registers:
`cie-2011` 25, `cie-2020` 25, `vim-2012` 25, `vim-2007` 20, `isotc211` 25,
`iala-2023` 15, `dpp` 10.

### Regenerate the fixture

Requires the dataset repositories' built data (`concept-browser` builds) and,
for the two VIM registers, network access to the deployment. Everything fetched
is cached under `benchmarks/fixtures/cache/` (gitignored).

```sh
node benchmarks/scripts/qa-fixture.mjs \
  --data-root /path/to/glossarist-workspace \
  --out benchmarks/fixtures/terminology-qa-v1.jsonl \
  --vocab-out benchmarks/fixtures/terminology-qa-v1-vocab.json \
  --cache benchmarks/fixtures/cache
```

`--data-root` is the workspace directory that holds `cie-eilv/`,
`isotc211-glossary/`, `iala-vocab/` and `unidpp/` (see `REGISTER_PLAN` in the
script for the exact paths). `--remote-base` defaults to
`https://vocab.oimlsmart.org`. Deterministic: fixed plan, byte-wise sort,
mulberry32 sampling with `--seed` (default `20261227`) — the same inputs give
the same bytes, so `sha256sum` of the fixture is a reproducibility check.

### Score answers

```sh
node benchmarks/scripts/qa-score.mjs \
  --fixture benchmarks/fixtures/terminology-qa-v1.jsonl \
  --answers benchmarks/answers/2026-12-27-qa-keyword.jsonl \
  --vocab benchmarks/fixtures/terminology-qa-v1-vocab.json \
  --out /tmp/report.json
```

An answer record is `{"id", "answer", "citedUris"?, "citationsResolved"?}`.
`citedUris` accepts concept URIs, `[register clause]` references, or objects;
`citationsResolved` (`[{register, id, uri, definition}]`) is what an arm
actually cited — the scorer uses it to recognise the same entry in another
register without holding the whole register in memory.

Verdicts, in the order they are decided:

| verdict | when |
|---|---|
| `unanswered` | no answer record, or an empty answer |
| `refused` | the answer matches a refusal phrase (see below) and neither cites the expected entry nor reproduces its definition — a refusal phrase beside an answer that does cite and reproduce it is an answer that hedges, scored on its content |
| `hallucinated` | `unknown-citation` — a cited clause/URI that does not exist in that register; `unknown-designation` — a quoted term that is a designation in no fixture register; `wrong-concept` — a real entry is cited but it is not the expected one; `unsupported-definition` — nothing cited and no overlap with the expected definition |
| `correct` | the expected entry is cited, its designation appears, and token Jaccard against the expected definition is ≥ 0.6 |
| `partial` | the expected entry is cited with weaker overlap (`low-definition-overlap` ≥ 0.3, `designation-missing`, `citation-only`), or the definition is reproduced without a citation (`uncited`, `uncited-low-overlap`) — the ungrounded-memory case |

Rules and thresholds (all in `qa-lib.mjs`, restated in each receipt's JSON):

- **Normalization** — markup stripped (`{{id,text}}` → `text`, `stem:[…]`,
  emphasis), diacritics folded, lowercased, `[a-z0-9]` tokens.
- **Definition overlap** — token Jaccard over those tokens with 23 English
  function words dropped (`a`, `is`, `the`, …). Thresholds: ≥ 0.6 correct,
  ≥ 0.3 partial.
- **Citation** — the expected concept, matched on `(register, concept id)`;
  concept URIs (`…/dataset/<register>/concept/<id>`, localized forms included)
  and `[register clause]` references both resolve. A citation of the same entry
  in another register counts as the expected entry when its definition has
  Jaccard ≥ 0.8 (an edition, not a different concept).
- **Vocabulary boundary** — the scorer ships the fixture registers. Citations
  into any other register are reported `unverified`, never `hallucinated`, and
  while an answer cites a register the scorer cannot check, its quoted terms are
  not checked either: the benchmark only claims what it can verify.
- **Refusal phrases** — `cannot answer`, `can't answer`, `unable to answer`,
  `i don't know`, `do not know`, `no entry`, `no matching entry`,
  `no register entry`, `no registers entry`, `registers have no entry`,
  `not in the register`, `not in these registers`, `not covered by the
  register`, `no information`, `not available in the register`, `cannot find`
  (`REFUSAL_PHRASES` in `qa-lib.mjs`, matched as substrings of the normalized
  answer).
- **Quoted terms** — a quoted span of at most 4 tokens that is a designation in
  no register is `unknown-designation`, unless it is a fragment of the expected
  definition (then it is the definition, not a term).

Two rates are reported per arm: `accuracy` (the `correct` verdict, which needs
near-verbatim definition overlap) and `cited-correct` (the answer cites the
expected entry, whatever its wording). The second is the grounding signal; the
first also measures how faithfully the definition is reproduced.

### Produce a receipt

```sh
node benchmarks/scripts/qa-benchmark.mjs \
  --fixture benchmarks/fixtures/terminology-qa-v1.jsonl \
  --vocab benchmarks/fixtures/terminology-qa-v1-vocab.json \
  --index-dir benchmarks/fixtures/cache/definitions \
  --answers-dir benchmarks/answers \
  --receipt benchmarks/2026-12-27-qa \
  --arms keyword,grounded-retrieval,grounded-answer,openai
```

Arms:

- `keyword` — offline keyword baseline over the registers' built data: idf
  weighted term match against every concept's designations and definitions
  (a designation hit weighs double a definition hit). No model, no network; it
  stands in for the ungrounded column when no model key is available.
- `grounded-retrieval` — the deployment's `/ask` route with `mode=search`
  (retrieval only: no generation, no answer budget). The answer text is the
  first cited entry's designation plus that entry's published definition.
- `grounded-answer` — `/ask` with `mode=answer`: the deployment's own generated
  answer on a deterministic subsample (`--answer-limit`, default 20), scored
  against that subsample. Each call spends one unit of the deployment's daily
  answer budget — say so in the receipt when you run it.
- `openai` — an ungrounded OpenAI-compatible chat completion
  (`--baseline-url`, `--baseline-model`, key in `$OPENAI_API_KEY` or
  `--baseline-key-env`). When the endpoint or key is absent the arm is recorded
  as `skipped` with the reason, never as a result.

The runner writes `answers/<date>-qa-<arm>.jsonl` (the evidence) and
`<date>-qa.json` + `<date>-qa.md` (aggregates, per-item verdicts, the
served-register split and the "versus" paragraph — all rendered from the JSON,
so no number in the receipt is typed by hand).

`--reuse-answers` scores each arm from its recorded answers instead of running
it again — use it to re-render a receipt, or to add an arm, without spending
the deployment's answer budget a second time.

### Re-score a receipt offline

Every number in a receipt can be recomputed from the committed fixture, vocab
and answers, with no network and no register data:

```sh
node benchmarks/scripts/qa-benchmark.mjs --score-only --receipt benchmarks/2026-12-27-qa.json
node --test benchmarks/scripts/qa-score.test.mjs
```

### Limitations

- Definition overlap is lexical: a correct answer that paraphrases freely scores
  `partial`, not `correct`.
- The grounded arms measure the deployment as deployed: `/ask` searches the
  registers the deployment serves, so items from registers outside it cannot be
  answered however good the retrieval is. The receipt reports that split.
- The fixture is a sample of seven registers, not a census of the ecosystem;
  enlarge it by editing `REGISTER_PLAN` and regenerating.
