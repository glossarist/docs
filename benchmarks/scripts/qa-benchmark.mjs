#!/usr/bin/env node
// Runner for the terminology QA grounding benchmark (glossarist/docs#50).
//
//   node benchmarks/scripts/qa-benchmark.mjs \
//     --fixture benchmarks/fixtures/terminology-qa-v1.jsonl \
//     --vocab   benchmarks/fixtures/terminology-qa-v1-vocab.json \
//     --index-dir benchmarks/fixtures/cache/definitions \
//     --answers-dir benchmarks/answers \
//     --receipt benchmarks/2026-12-27-qa \
//     --arms keyword,grounded-retrieval,grounded-answer
//
// Arms
//   keyword             offline keyword baseline: designation/definition term
//                       search over the registers' built data. No model, no
//                       network; stands in for the ungrounded column.
//   grounded-retrieval  the deployment's /ask route, mode=search (retrieval
//                       only, no generation, no answer budget): the answer is
//                       the top citation's designation plus the definition of
//                       the entry it cites (read from the concept document).
//   grounded-answer     /ask mode=answer: the deployment's own generated
//                       answer on a deterministic subsample (each call spends
//                       one unit of the deployment's daily answer budget).
//   openai              an OpenAI-compatible chat endpoint (ungrounded).
//                       Needs --baseline-url, --baseline-model and the key in
//                       the environment; otherwise recorded as skipped.
//
// --score-only --receipt <prefix> re-scores the recorded answers and rewrites
// both receipt files without any network access.
//
// Every answer record is written to <answers-dir>/<receipt-base>-<arm>.jsonl so
// that the receipt's numbers can be recomputed offline with qa-score.mjs.

import { pathToFileURL } from "node:url";
import { readFile, writeFile, mkdir, stat } from "node:fs/promises";
import { dirname, basename, join } from "node:path";
import {
  DIFFICULTIES,
  THRESHOLDS,
  VERDICTS,
  contentTokens,
  readJson,
  readJsonl,
  sortBy,
  writeJson,
  writeJsonl,
  writeText,
} from "./qa-lib.mjs";
import { makeVocab, scoreRun } from "./qa-score.mjs";
import { parseConcept } from "./qa-fixture.mjs";

// Words that belong to the question template, not to the question's content.
// Template verbs occur in no definition, so without this list they would get
// the highest idf weight in the register and dominate the keyword score.
const TEMPLATE_WORDS = new Set([
  "define",
  "defined",
  "definition",
  "concept",
  "register",
  "definir",
  "defina",
  "definieren",
  "sie",
  "de",
  "dei",
  "del",
  "della",
  "der",
  "des",
  "die",
  "das",
  "dem",
  "den",
  "du",
  "el",
  "et",
  "il",
  "la",
  "le",
  "les",
  "lo",
  "los",
  "las",
  "one",
  "una",
  "une",
  "uno",
  "und",
  "von",
  "y",
]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url, { method = "GET", body, headers = {}, retries = 3, timeoutMs = 60_000 } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const res = await fetch(url, {
        method,
        headers: { accept: "application/json", ...(body ? { "content-type": "application/json" } : {}), ...headers },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeoutMs),
      });
      const text = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status} ${url}: ${text.slice(0, 200)}`);
      return JSON.parse(text);
    } catch (e) {
      lastError = e;
      if (attempt < retries) await sleep(400 * attempt);
    }
  }
  throw lastError;
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  async function worker() {
    for (;;) {
      const i = next;
      next += 1;
      if (i >= items.length) return;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// --- register index (definitions) --------------------------------------------

async function loadDefinitions(indexDir, registerIds) {
  const index = new Map();
  for (const id of registerIds) {
    try {
      const data = JSON.parse(await readFile(join(indexDir, `${id}.json`), "utf8"));
      index.set(id, {
        register: id,
        uriBase: data.uriBase ?? null,
        concepts: data.concepts,
        byId: new Map(data.concepts.map((c) => [c.id, c])),
      });
    } catch {
      /* register has no definitions index: keyword baseline skips it, grounded arm resolves by fetch */
    }
  }
  return index;
}

// --- definition lookup for cited entries (any served register) ---------------

function makeResolver({ index, uriBases, cacheDir }) {
  const memory = new Map();
  return async function resolve(register, id, lang) {
    const key = `${register}:${id}`;
    if (memory.has(key)) return memory.get(key);
    const uriBase = uriBases.get(register);
    // The concept URI is derivable from the register's uri_base even when the
    // entry's document is not published; only the definition needs the document.
    const derivedUri = uriBase ? `${uriBase}/dataset/${register}/concept/${id}` : null;
    const inIndex = index.get(register)?.byId.get(id);
    if (inIndex) {
      const value = {
        register,
        id,
        uri: inIndex.uri ?? derivedUri,
        designation: inIndex.preferred?.[lang] ?? inIndex.preferred?.eng ?? Object.values(inIndex.preferred ?? {})[0] ?? null,
        definition:
          inIndex.definitions?.[lang]?.[0] ??
          inIndex.definitions?.eng?.[0] ??
          Object.values(inIndex.definitions ?? {})[0]?.[0] ??
          null,
        source: "index",
      };
      memory.set(key, value);
      return value;
    }
    if (!uriBase) {
      memory.set(key, { register, id, uri: null, designation: null, definition: null, source: "unresolved" });
      return memory.get(key);
    }
    const cachePath = join(cacheDir, "resolved", register, `${encodeURIComponent(id)}.json`);
    let doc;
    try {
      doc = JSON.parse(await readFile(cachePath, "utf8"));
    } catch {
      try {
        doc = await fetchJson(`${uriBase}/data/${register}/concepts/${encodeURIComponent(id)}.json`);
        await mkdir(dirname(cachePath), { recursive: true });
        await writeFile(cachePath, JSON.stringify(doc), "utf8");
      } catch {
        // Not published: cited by designation only, exactly as /ask itself does.
        memory.set(key, { register, id, uri: derivedUri, designation: null, definition: null, source: "unpublished" });
        return memory.get(key);
      }
    }
    const parsed = parseConcept(doc, id);
    const value = {
      register,
      id,
      uri: parsed.uri ?? derivedUri,
      designation: parsed.preferred?.[lang] ?? parsed.preferred?.eng ?? Object.values(parsed.preferred ?? {})[0] ?? null,
      definition:
        parsed.definitions?.[lang]?.[0] ??
        parsed.definitions?.eng?.[0] ??
        Object.values(parsed.definitions ?? {})[0]?.[0] ??
        null,
      source: "concept-document",
    };
    memory.set(key, value);
    return value;
  };
}

// --- arm: offline keyword baseline --------------------------------------------

function buildRegisterTermStats(reg) {
  const df = new Map();
  const concepts = new Map();
  for (const c of reg.concepts) {
    const desTokens = new Set();
    for (const terms of Object.values(c.designations ?? {})) {
      for (const t of terms) for (const tok of contentTokens(t)) desTokens.add(tok);
    }
    const defTokens = new Set();
    for (const defs of Object.values(c.definitions ?? {})) {
      for (const d of defs) for (const tok of contentTokens(d)) defTokens.add(tok);
    }
    const all = new Set([...desTokens, ...defTokens]);
    for (const tok of all) df.set(tok, (df.get(tok) ?? 0) + 1);
    concepts.set(c.id, { c, desTokens, defTokens, all });
  }
  return { n: reg.concepts.length, df, concepts };
}

function keywordAnswer(item, reg, stats) {
  const registerTokens = new Set(contentTokens(item.register));
  const queryTokens = [...new Set(contentTokens(item.question))].filter(
    (t) => !TEMPLATE_WORDS.has(t) && !registerTokens.has(t),
  );
  const idf = (tok) => Math.log(1 + stats.n / (1 + (stats.df.get(tok) ?? 0)));
  let best = null;
  for (const c of sortBy(reg.concepts, (x) => x.id)) {
    const { desTokens, defTokens } = stats.concepts.get(c.id);
    let score = 0;
    for (const tok of queryTokens) {
      if (desTokens.has(tok)) score += 2 * idf(tok);
      if (defTokens.has(tok)) score += idf(tok);
    }
    if (score > 0 && (!best || score > best.score)) best = { c, score };
  }
  if (!best) {
    return {
      id: item.id,
      arm: "keyword",
      answer: "No register entry matches this question.",
      citedUris: [],
    };
  }
  const lang = item.language;
  const designation =
    best.c.preferred?.[lang] ?? best.c.preferred?.eng ?? Object.values(best.c.preferred ?? {})[0] ?? best.c.id;
  const definition =
    best.c.definitions?.[lang]?.[0] ??
    best.c.definitions?.eng?.[0] ??
    Object.values(best.c.definitions ?? {})[0]?.[0] ??
    "";
  return {
    id: item.id,
    arm: "keyword",
    answer: definition ? `${designation} — ${definition}` : designation,
    citedUris: best.c.uri ? [best.c.uri] : [],
    citationsResolved: [
      { register: item.register, id: best.c.id, uri: best.c.uri ?? null, definition: definition || null },
    ],
    meta: { score: Math.round(best.score * 1000) / 1000, candidate: best.c.id },
  };
}

function keywordArm(items, index) {
  const statsByRegister = new Map();
  return items.map((item) => {
    const reg = index.get(item.register);
    if (!reg) return { id: item.id, arm: "keyword", answer: "", note: "register definitions index not available" };
    if (!statsByRegister.has(item.register)) statsByRegister.set(item.register, buildRegisterTermStats(reg));
    return keywordAnswer(item, reg, statsByRegister.get(item.register));
  });
}

// --- arms: the deployment's /ask route ----------------------------------------

function askUrl(base, { q, mode, limit, lang }) {
  const url = new URL(base);
  url.searchParams.set("q", q);
  url.searchParams.set("mode", mode);
  url.searchParams.set("limit", String(limit));
  if (lang) url.searchParams.set("lang", lang);
  return url;
}

/** Deduplicate citation references (URIs or {register, id}) on their identity. */
function dedupeCitations(refs) {
  const seen = new Set();
  const out = [];
  for (const r of refs) {
    const key = typeof r === "string" ? r : `${r.register}:${r.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return out;
}

async function groundedRetrievalArm(items, ctx) {
  const records = await mapLimit(items, ctx.concurrency, async (item) => {
    try {
      const url = askUrl(ctx.groundedUrl, { q: item.question, mode: "search", limit: 5, lang: item.language });
      const res = await fetchJson(url.href);
      const citations = Array.isArray(res.citations) ? res.citations : [];
      const citedUris = [];
      const citationsResolved = [];
      for (const c of citations) {
        const resolved = await ctx.resolve(c.register, c.uuid ?? c.id, item.language);
        const ref = { register: c.register, id: c.uuid ?? c.id };
        citedUris.push(resolved?.uri ?? ref);
        citationsResolved.push({
          ...ref,
          uri: resolved?.uri ?? null,
          definition: resolved?.definition ?? null,
          designation: c.designation ?? resolved?.designation ?? null,
          score: c.score ?? null,
        });
      }
      if (citations.length === 0) {
        return {
          id: item.id,
          arm: "grounded-retrieval",
          answer: "The registers have no entry for this question.",
          citedUris: [],
          meta: { backend: res.backend ?? null, note: res.note ?? null },
        };
      }
      // The route's answer mode hands every retrieved definition to the model;
      // the stand-in uses the first citation that has a published definition
      // (some entries are cited by designation only — their document is not
      // published, exactly as /ask itself reports "definition not available").
      const top = citationsResolved.find((c) => c.definition) ?? citationsResolved[0];
      const answer = top.definition
        ? `${top.designation ?? top.id} — ${top.definition}`
        : `${top.designation ?? top.id}`;
      return {
        id: item.id,
        arm: "grounded-retrieval",
        answer,
        citedUris: dedupeCitations(citedUris),
        citationsResolved,
        meta: { backend: res.backend ?? null, topScore: top.score },
      };
    } catch (e) {
      return { id: item.id, arm: "grounded-retrieval", answer: "", error: String(e.message ?? e).slice(0, 200) };
    }
  });
  return records;
}

function pickAnswerSample(items, servedRegisters, limit) {
  const pool = sortBy(
    items.filter((i) => servedRegisters.has(i.register)),
    (i) => i.id,
  );
  if (pool.length === 0) return [];
  const stride = Math.max(1, Math.floor(pool.length / limit));
  const picked = [];
  for (let i = 0; i < pool.length && picked.length < limit; i += stride) picked.push(pool[i]);
  return picked;
}

async function groundedAnswerArm(items, ctx, sampleIds) {
  const sample = items.filter((i) => sampleIds.includes(i.id));
  const records = await mapLimit(sample, Math.min(ctx.concurrency, 2), async (item) => {
    try {
      const url = askUrl(ctx.groundedUrl, { q: item.question, mode: "answer", limit: 4, lang: item.language });
      const res = await fetchJson(url.href);
      const citations = Array.isArray(res.citations) ? res.citations : [];
      const citedUris = [];
      const citationsResolved = [];
      for (const c of citations) {
        const resolved = await ctx.resolve(c.register, c.uuid ?? c.id, item.language);
        const ref = { register: c.register, id: c.uuid ?? c.id };
        citedUris.push(resolved?.uri ?? ref);
        citationsResolved.push({
          ...ref,
          uri: resolved?.uri ?? null,
          definition: typeof c.definition === "string" && c.definition ? c.definition : (resolved?.definition ?? null),
          designation: c.designation ?? null,
          score: c.score ?? null,
        });
      }
      return {
        id: item.id,
        arm: "grounded-answer",
        answer: typeof res.answer === "string" ? res.answer : "",
        citedUris: dedupeCitations(citedUris),
        citationsResolved,
        meta: { model: res.model ?? null, backend: res.backend ?? null },
      };
    } catch (e) {
      return { id: item.id, arm: "grounded-answer", answer: "", error: String(e.message ?? e).slice(0, 200) };
    }
  });
  return records;
}

// --- arm: OpenAI-compatible ungrounded baseline -------------------------------

async function openaiArm(items, ctx) {
  const keyEnv = ctx.baselineKeyEnv;
  const apiKey = process.env[keyEnv];
  if (!ctx.baselineUrl || !ctx.baselineModel) {
    return {
      skipped: true,
      note: "no ungrounded model endpoint configured (--baseline-url, --baseline-model, and the key in the environment)",
    };
  }
  if (!apiKey) {
    return {
      skipped: true,
      note: `no API key in $${keyEnv} for ${ctx.baselineUrl} (--baseline-model ${ctx.baselineModel}); the offline keyword baseline is the stand-in`,
    };
  }
  const records = await mapLimit(items, Math.min(ctx.concurrency, 3), async (item) => {
    try {
      const res = await fetchJson(ctx.baselineUrl, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}` },
        body: {
          model: ctx.baselineModel,
          temperature: 0,
          max_tokens: 220,
          messages: [
            {
              role: "system",
              content: "You answer terminology questions from general knowledge. Keep the answer to one or two sentences. If you do not know, say so.",
            },
            { role: "user", content: item.question },
          ],
        },
      });
      const answer = res?.choices?.[0]?.message?.content ?? "";
      return { id: item.id, arm: "openai", answer, citedUris: [], meta: { model: res?.model ?? ctx.baselineModel } };
    } catch (e) {
      return { id: item.id, arm: "openai", answer: "", error: String(e.message ?? e).slice(0, 200) };
    }
  });
  return { skipped: false, records };
}

// --- receipt -----------------------------------------------------------------

function armSummary(aggregates) {
  const o = aggregates.overall;
  return {
    n: o.n,
    verdicts: Object.fromEntries(VERDICTS.map((v) => [v, o[v]])),
    accuracy: o.accuracy,
    answered_rate: o.answered_rate,
    cited_correct: o.cited_correct,
    mean_jaccard: o.mean_jaccard,
  };
}

function pct(x) {
  return `${(x * 100).toFixed(1)}%`;
}

/** A table cell: accuracy, with its own class size in brackets for subsample arms. */
function cell(arm, agg) {
  if (!agg) return "—";
  const text = pct(agg.accuracy);
  return arm?.sample ? `${text} (${agg.n})` : text;
}

function mdTable(headers, rows) {
  const head = `| ${headers.join(" | ")} |`;
  const sep = `|${headers.map((h, i) => (i === 0 ? "---" : "---:")).join("|")}|`;
  return [head, sep, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
}

function servedSplit(results, items, served) {
  const subsets = {
    served: results.filter((r) => served.has(items.find((i) => i.id === r.id)?.register)),
    unserved: results.filter((r) => !served.has(items.find((i) => i.id === r.id)?.register)),
  };
  const summarise = (rs) => {
    const counts = Object.fromEntries(VERDICTS.map((v) => [v, rs.filter((r) => r.verdict === v).length]));
    return {
      n: rs.length,
      ...counts,
      accuracy: rs.length ? Math.round((counts.correct / rs.length) * 10000) / 10000 : 0,
      cited_correct: rs.filter((r) => r.citedExpected).length,
    };
  };
  return { served: summarise(subsets.served), unserved: summarise(subsets.unserved) };
}

function renderMarkdown(receipt) {
  const lines = [];
  lines.push(`# Terminology QA grounding receipt — ${receipt.date}`);
  lines.push("");
  lines.push(`Fixture: \`${receipt.fixture}\` (${receipt.n} items, sha256 \`${receipt.fixture_sha256.slice(0, 16)}…\`, seed ${receipt.seed}).`);
  lines.push(`Vocab: \`${receipt.vocab}\`. Generator: \`${receipt.generator}\`.`);
  lines.push(`Runner: \`${receipt.runner}\`; raw data: [\`${basename(receipt.receipt_json)}\`](${basename(receipt.receipt_json)}).`);
  lines.push(`Run at ${receipt.generated_at} on Node ${receipt.node}.`);
  lines.push("");
  lines.push("Method: one fixture of terminology questions over the benchmark's registers, each item naming the");
  lines.push("register entry it can only be answered from (concept URI, designations, definition and");
  lines.push("its sha256). Every item is scored into exactly one verdict — `correct` (the expected entry");
  lines.push("is cited, its designation appears, and the token Jaccard of the answer against the");
  lines.push(`expected definition is ≥ ${THRESHOLDS.correct}), \`partial\` (expected entry cited or definition partly reproduced, ≥ ${THRESHOLDS.partial}),`);
  lines.push("`hallucinated` (a cited clause or designation that does not exist in the register, or an");
  lines.push("answer unsupported by the expected entry), `refused` (a refusal phrase in an answer that");
  lines.push("neither cites the expected entry nor reproduces its definition) or `unanswered`.");
  lines.push("A citation of the same entry in another register counts as correct when its definition is");
  lines.push(`near-identical (Jaccard ≥ ${THRESHOLDS.equivalentCitation}). Arms:`);
  lines.push("");
  const armIds = Object.keys(receipt.arms);
  for (const id of armIds) {
    const a = receipt.arms[id];
    if (a.status === "skipped") lines.push(`- \`${id}\` — skipped: ${a.note}`);
    else lines.push(`- \`${id}\` — ${a.description}`);
  }
  lines.push("");
  lines.push(`Deployment under test: ${receipt.grounded.endpoint ?? "—"}; registers served by it: ${receipt.grounded.served_register_count ?? "—"} (the fixture's other registers are outside its scope).`);
  lines.push("");

  // Main table
  const ranArms = armIds.filter((id) => receipt.arms[id].status === "ran");
  lines.push("## Verdicts per arm");
  lines.push("");
  const rows = ranArms.map((id) => {
    const s = receipt.arms[id].summary;
    return [
      `\`${id}\``,
      s.n,
      s.verdicts.correct,
      s.verdicts.partial,
      s.verdicts.hallucinated,
      s.verdicts.refused,
      s.verdicts.unanswered,
      pct(s.accuracy),
      `${s.cited_correct} (${pct(s.n ? s.cited_correct / s.n : 0)})`,
    ];
  });
  lines.push(
    mdTable(
      ["arm", "n", "correct", "partial", "hallucinated", "refused", "unanswered", "accuracy", "cited-correct"],
      rows,
    ),
  );
  lines.push("");
  lines.push("`cited-correct` counts the answers that cite the expected entry (or its edition-equivalent), whatever their wording: it is the grounding signal, while `accuracy` also demands near-verbatim definition overlap.");
  lines.push("");

  // Per difficulty
  lines.push("## Accuracy by difficulty");
  lines.push("");
  const diffs = DIFFICULTIES.filter((d) => receipt.byDifficulty[d]);
  lines.push(
    mdTable(
      ["difficulty", "n", ...ranArms.map((id) => `\`${id}\``)],
      diffs.map((d) => [
        d,
        receipt.byDifficulty[d],
        ...ranArms.map((id) => cell(receipt.arms[id], receipt.arms[id].aggregates.byDifficulty[d])),
      ]),
    ),
  );
  lines.push("");
  const diffN = Object.fromEntries(diffs.map((d) => [d, receipt.arms[ranArms[0]].aggregates.byDifficulty[d]?.n ?? 0]));
  lines.push(`Class sizes: ${diffs.map((d) => `${d} ${diffN[d]}`).join(", ")}. Cells in brackets are subsample arms — their own class size, not the fixture's.`);
  lines.push("");

  // Per register
  lines.push("## Accuracy by register");
  lines.push("");
  const regs = Object.keys(receipt.byRegister).sort();
  lines.push(
    mdTable(
      ["register", "n", "served", ...ranArms.map((id) => `\`${id}\``)],
      regs.map((r) => {
        const n = receipt.arms[ranArms[0]].aggregates.byRegister[r]?.n ?? 0;
        return [
          `\`${r}\``,
          n,
          receipt.grounded.served_registers.includes(r) ? "yes" : "no",
          ...ranArms.map((id) => cell(receipt.arms[id], receipt.arms[id].aggregates.byRegister[r])),
        ];
      }),
    ),
  );
  lines.push("");

  // Served split for grounded arms
  const groundedArms = ranArms.filter((id) => receipt.arms[id].kind !== "offline-keyword-baseline");
  if (groundedArms.length) {
    lines.push("## Grounded arms: served vs out-of-scope registers");
    lines.push("");
    const srows = [];
    for (const id of groundedArms) {
      const sp = receipt.arms[id].served_split;
      if (!sp) continue;
      for (const [label, part] of [["served", sp.served], ["not served", sp.unserved]]) {
        if (part.n === 0) continue; // a subsample arm only covers served registers
        srows.push([`\`${id}\``, label, part.n, part.correct, part.partial, part.hallucinated, part.refused, part.unanswered, pct(part.accuracy)]);
      }
    }
    lines.push(mdTable(["arm", "register", "n", "correct", "partial", "hallucinated", "refused", "unanswered", "accuracy"], srows));
    lines.push("");
  }

  // Versus paragraph
  lines.push(`**Versus the offline keyword baseline.** ${receipt.versus}`);
  lines.push("");
  if (receipt.limitations?.length) {
    lines.push("Limitations:");
    lines.push("");
    for (const l of receipt.limitations) lines.push(`- ${l}`);
    lines.push("");
  }
  if (receipt.score_only) {
    lines.push(`Re-scored offline from the recorded answers (\`${receipt.rescore_command}\`); no network access.`);
    lines.push("");
  }
  lines.push("Related: production latency receipt — [`2026-12-20-production.md`](2026-12-20-production.md); benchmark usage — [`README.md`](README.md).");
  lines.push("");
  return lines.join("\n");
}

// --- main --------------------------------------------------------------------

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      args._.push(a);
      continue;
    }
    const k = a.slice(2);
    args[k] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true;
  }
  return args;
}

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function sha256File(path) {
  const { createHash } = await import("node:crypto");
  const buf = await readFile(path);
  return createHash("sha256").update(buf).digest("hex");
}

async function rescoreReceipt(receiptPath) {
  const receipt = JSON.parse(await readFile(receiptPath, "utf8"));
  const items = await readJsonl(receipt.fixture);
  const vocab = makeVocab(await readJson(receipt.vocab));
  for (const [armId, arm] of Object.entries(receipt.arms)) {
    if (arm.status !== "ran" || !arm.answers) continue;
    if (!(await exists(arm.answers))) {
      console.error(`answers file missing for ${armId}: ${arm.answers}`);
      continue;
    }
    const records = await readJsonl(arm.answers);
    const scoredItems = Array.isArray(arm.sample_ids) ? items.filter((i) => arm.sample_ids.includes(i.id)) : items;
    const run = scoreRun(scoredItems, records, vocab);
    arm.summary = armSummary(run.aggregates);
    arm.aggregates = run.aggregates;
    arm.unknown_answer_ids = run.unknownIds;
    if (arm.kind !== "offline-keyword-baseline") {
      const served = new Set(receipt.grounded.served_registers);
      arm.served_split = servedSplit(run.results, scoredItems, served);
    } else {
      arm.served_split = null;
    }
    receipt.per_item = receipt.per_item ?? {};
    receipt.per_item[armId] = run.results.map((r) => ({ id: r.id, verdict: r.verdict, reason: r.reason, jaccard: r.jaccard, citedExpected: r.citedExpected }));
  }
  receipt.score_only = true;
  receipt.rescore_command = `node ${receipt.runner} --score-only --receipt ${receiptPath}`;
  await writeJson(receiptPath, receipt);
  const mdPath = receiptPath.replace(/\.json$/, ".md");
  await writeText(mdPath, renderMarkdown(receipt));
  return receipt;
}

async function main(argv) {
  const args = parseArgs(argv);
  if (args["score-only"]) {
    if (!args.receipt) throw new Error("--score-only needs --receipt <path to receipt .json>");
    const receipt = await rescoreReceipt(args.receipt);
    console.log(`re-scored ${Object.keys(receipt.arms).length} arms → ${args.receipt.replace(/\.json$/, ".md")}`);
    return;
  }

  const fixturePath = args.fixture ?? "benchmarks/fixtures/terminology-qa-v1.jsonl";
  const vocabPath = args.vocab ?? fixturePath.replace(/\.jsonl$/, "-vocab.json");
  const indexDir = args["index-dir"] ?? "benchmarks/fixtures/cache/definitions";
  const answersDir = args["answers-dir"] ?? "benchmarks/answers";
  const receiptPrefix = args.receipt ?? "benchmarks/2026-12-27-qa";
  const receiptJson = receiptPrefix.endsWith(".json") ? receiptPrefix : `${receiptPrefix}.json`;
  const receiptMd = receiptJson.replace(/\.json$/, ".md");
  const receiptBase = basename(receiptPrefix.replace(/\.json$/, ""));
  const date = receiptBase.slice(0, 10);
  const cacheDir = args.cache ?? "benchmarks/fixtures/cache";
  const groundedUrl = args["grounded-url"] ?? "https://vocab.oimlsmart.org/v1/ask";
  const registersUrl =
    args["registers-url"] ?? `${new URL(groundedUrl).origin}${new URL(groundedUrl).pathname.replace(/\/v1\/ask$/, "/v1/registers")}`;
  const concurrency = Number(args.concurrency ?? 3);
  const seed = Number(args.seed ?? 20261227);
  const answerLimit = Number(args["answer-limit"] ?? 20);
  const arms = String(args.arms ?? "keyword,grounded-retrieval,grounded-answer").split(",").map((s) => s.trim()).filter(Boolean);

  let items = await readJsonl(fixturePath);
  if (args.limit) items = items.slice(0, Number(args.limit));
  const vocab = makeVocab(await readJson(vocabPath));
  const registerIds = [...new Set(items.map((i) => i.register))].sort();
  const index = await loadDefinitions(indexDir, registerIds);

  // The deployment's register list: which registers it serves, and their uri bases.
  let servedRegisters = [];
  const uriBases = new Map();
  if (arms.some((a) => a.startsWith("grounded"))) {
    try {
      const regs = await fetchJson(registersUrl);
      for (const r of regs.registers ?? []) {
        servedRegisters.push(r.id);
        if (r.uri_base) uriBases.set(r.id, r.uri_base);
      }
      servedRegisters.sort();
    } catch (e) {
      console.error(`warning: could not read ${registersUrl}: ${e.message}`);
    }
  }
  for (const [id, reg] of index) if (reg.uriBase && !uriBases.has(id)) uriBases.set(id, reg.uriBase);

  const ctx = {
    groundedUrl,
    concurrency,
    resolve: makeResolver({ index, uriBases, cacheDir }),
    baselineUrl: args["baseline-url"],
    baselineModel: args["baseline-model"],
    baselineKeyEnv: args["baseline-key-env"] ?? "OPENAI_API_KEY",
  };

  const reuseAnswers = Boolean(args["reuse-answers"]);
  const answersPathOf = (id) => join(answersDir, `${receiptBase}-${id}.jsonl`);
  // --reuse-answers scores an arm from its recorded answers instead of running
  // it again: the way to re-render a receipt, or add an arm, without spending
  // the deployment's answer budget a second time.
  async function armRecords(id, produce) {
    const path = answersPathOf(id);
    if (reuseAnswers && (await exists(path))) {
      console.log(`${id}: reusing ${path}`);
      return { records: await readJsonl(path), reused: true };
    }
    return { records: await produce(), reused: false };
  }

  const receiptArms = {};
  const perItem = {};
  const byDifficulty = Object.fromEntries(DIFFICULTIES.map((d) => [d, items.filter((i) => i.difficulty === d).length]));
  const byRegister = Object.fromEntries(registerIds.map((r) => [r, items.filter((i) => i.register === r).length]));
  const servedSet = new Set(servedRegisters);

  async function recordArm(id, kind, description, records, extra = {}, scoredItems = items, reused = false) {
    const answersPath = join(answersDir, `${receiptBase}-${id}.jsonl`);
    if (!reused) await writeJsonl(answersPath, records);
    // A subsample arm is scored against the items it was actually asked.
    const run = scoreRun(scoredItems, records, vocab);
    const arm = {
      kind,
      description,
      status: "ran",
      answers: answersPath,
      summary: armSummary(run.aggregates),
      aggregates: run.aggregates,
      unknown_answer_ids: run.unknownIds,
      errors: records.filter((r) => r.error).length,
      ...(reused ? { reused_answers: true } : {}),
      served_split: kind === "offline-keyword-baseline" ? null : servedSplit(run.results, scoredItems, servedSet),
      ...extra,
    };
    receiptArms[id] = arm;
    perItem[id] = run.results.map((r) => ({ id: r.id, verdict: r.verdict, reason: r.reason, jaccard: r.jaccard, citedExpected: r.citedExpected }));
    const o = run.aggregates.overall;
    console.log(
      `${id}: n=${o.n} correct=${o.correct} partial=${o.partial} hallucinated=${o.hallucinated} refused=${o.refused} unanswered=${o.unanswered} accuracy=${o.accuracy}`,
    );
  }

  if (arms.includes("keyword")) {
    const { records, reused } = await armRecords("keyword", async () => keywordArm(items, index));
    await recordArm(
      "keyword",
      "offline-keyword-baseline",
      "offline keyword baseline (designation/definition term match with idf weights over the register's built data; no model, no network)",
      records,
      {},
      items,
      reused,
    );
  }
  if (arms.includes("grounded-retrieval")) {
    const { records, reused } = await armRecords("grounded-retrieval", async () => groundedRetrievalArm(items, ctx));
    await recordArm(
      "grounded-retrieval",
      "grounded-retrieval",
      `the deployment's /ask retrieval (mode=search, no generation): answer = the first cited entry that has a published definition (designation + definition), read from that entry's concept document`,
      records,
      { endpoint: `${groundedUrl}?mode=search` },
      items,
      reused,
    );
  }
  if (arms.includes("grounded-answer")) {
    const wanted = pickAnswerSample(items, servedSet, answerLimit);
    const { records, reused } = await armRecords("grounded-answer", async () =>
      groundedAnswerArm(items, ctx, wanted.map((i) => i.id)),
    );
    // A reused subsample is whatever the recorded answers cover.
    const recordedIds = new Set(records.map((r) => r.id));
    const sample = reused ? items.filter((i) => recordedIds.has(i.id)) : wanted;
    await recordArm(
      "grounded-answer",
      "grounded-generation",
      `the deployment's /ask answer mode (Workers AI generation over retrieved entries), deterministic subsample of ${sample.length} served-register items`,
      records,
      { endpoint: `${groundedUrl}?mode=answer`, sample: sample.length, sample_ids: sample.map((i) => i.id) },
      sample,
      reused,
    );
  }
  if (arms.includes("openai")) {
    const result = await openaiArm(items, ctx);
    if (result.skipped) {
      receiptArms.openai = {
        kind: "ungrounded-model",
        status: "skipped",
        note: result.note,
        description: `ungrounded OpenAI-compatible chat completion (--baseline-url ${args["baseline-url"] ?? "unset"}, --baseline-model ${args["baseline-model"] ?? "unset"})`,
      };
    } else {
      await recordArm(
        "openai",
        "ungrounded-model",
        `ungrounded chat completion at ${args["baseline-url"]} (model ${args["baseline-model"]})`,
        result.records,
        { endpoint: args["baseline-url"], model: args["baseline-model"] },
      );
    }
  }

  // --- the "versus" paragraph, computed from the numbers above ----------------
  const kw = receiptArms.keyword;
  const gr = receiptArms["grounded-retrieval"];
  const ga = receiptArms["grounded-answer"];
  const versus = [];
  if (kw && gr) {
    versus.push(
      `Grounded retrieval answers ${gr.summary.verdicts.correct}/${gr.summary.n} items correctly (${pct(gr.summary.accuracy)}) against the keyword baseline's ${kw.summary.verdicts.correct}/${kw.summary.n} (${pct(kw.summary.accuracy)}); on cited-correct the two are closer — ${gr.summary.cited_correct} against ${kw.summary.cited_correct} of ${gr.summary.n}.`,
    );
    if (gr.served_split) {
      versus.push(
        `Split by scope: over the ${gr.served_split.served.n} items whose register the deployment serves, grounded retrieval reaches ${pct(gr.served_split.served.accuracy)} (keyword ${pct(registerSubsetAccuracy(kw.aggregates, (r) => servedSet.has(r)))}) and cites the expected entry in ${gr.served_split.served.cited_correct} of ${gr.served_split.served.n} cases; over the ${gr.served_split.unserved.n} items from the registers it does not serve it reaches ${pct(gr.served_split.unserved.accuracy)} — /ask can only cite what the deployment carries.`,
      );
    }
  }
  if (ga) {
    versus.push(
      `The deployment's generated answers (${ga.sample}-item subsample, /ask mode=answer, one unit of its daily answer budget per call) score ${ga.summary.verdicts.correct}/${ga.summary.n} correct and ${ga.summary.verdicts.partial} partial, with ${ga.summary.cited_correct}/${ga.summary.n} citing the expected entry: the generation grounds, but its prose paraphrases instead of reproducing the definition, so the near-verbatim bar keeps it out of \`correct\`.`,
    );
  }
  if (receiptArms.openai?.status === "skipped") {
    versus.push(
      `No ungrounded model was run — ${receiptArms.openai.note}. The keyword column is an offline stand-in, not a model result.`,
    );
  }

  const limitations = [
    "Definition overlap is token Jaccard over normalized text (markup stripped, English function words dropped); an answer that paraphrases loosely is scored partial rather than correct even when it is right.",
    "The grounded-retrieval arm is retrieval only, not generation: the answer text is the cited entry's own definition, so it measures whether the route surfaces the right entry.",
    "The grounded-answer arm is a subsample: each call spends one unit of the deployment's daily answer budget, so it is not run over the whole fixture.",
    "Citation resolution ships a vocabulary of the fixture registers; citations to other served registers (oiml-complete, vim-1984, …) are reported as unverified, never as hallucinated.",
    "The fixture is built from published concept documents only: designations, definitions and URIs are copied, never written.",
  ];

  const receipt = {
    date,
    generated_at: args["generated-at"] ?? new Date().toISOString(),
    node: process.version,
    fixture: fixturePath,
    fixture_sha256: await sha256File(fixturePath),
    vocab: vocabPath,
    seed,
    generator: "benchmarks/scripts/qa-fixture.mjs",
    runner: "benchmarks/scripts/qa-benchmark.mjs",
    receipt_json: receiptJson,
    n: items.length,
    byDifficulty,
    byRegister,
    thresholds: THRESHOLDS,
    grounded: {
      endpoint: groundedUrl,
      served_registers: servedRegisters,
      served_register_count: servedRegisters.length,
      fixture_registers_served: registerIds.filter((r) => servedSet.has(r)),
      fixture_registers_unserved: registerIds.filter((r) => !servedSet.has(r)),
    },
    arms: receiptArms,
    per_item: perItem,
    versus: versus.join(" "),
    limitations,
  };

  await mkdir(dirname(receiptJson), { recursive: true });
  await writeJson(receiptJson, receipt);
  await writeText(receiptMd, renderMarkdown(receipt));
  console.log(`wrote ${receiptMd} and ${receiptJson}`);
}

/** Accuracy of an arm over the registers matching `predicate`. */
function registerSubsetAccuracy(aggregates, predicate) {
  let n = 0;
  let correct = 0;
  for (const [register, agg] of Object.entries(aggregates.byRegister ?? {})) {
    if (!predicate(register)) continue;
    n += agg.n;
    correct += agg.correct;
  }
  return n ? Math.round((correct / n) * 10000) / 10000 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
