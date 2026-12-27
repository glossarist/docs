#!/usr/bin/env node
// Deterministic scorer for the terminology QA grounding benchmark
// (glossarist/docs#50).
//
//   node benchmarks/scripts/qa-score.mjs \
//     --fixture benchmarks/fixtures/terminology-qa-v1.jsonl \
//     --answers benchmarks/answers/2026-12-27-qa-keyword.jsonl \
//     --vocab   benchmarks/fixtures/terminology-qa-v1-vocab.json \
//     [--out report.json]
//
// Input
//   fixture  JSONL, one item per line (see qa-fixture.mjs for the schema)
//   answers  JSONL, one answer per line:
//            { "id", "answer", "citedUris"?, "citationsResolved"? }
//            citedUris          strings — concept URIs or "[register id]" refs
//            citationsResolved  [{register, id, uri, definition}] — what the
//                               arm actually cited (lets the scorer recognise
//                               an edition-equivalent definition without
//                               holding the whole register in memory)
//   vocab    sidecar vocabulary of the fixture registers:
//            { registers: { <id>: { ids: [...], designations: { <norm>: [ids] } } } }
//
// Output: one verdict per item and aggregates per register and difficulty.
// Every rule and threshold is restated in benchmarks/README.md.

import { pathToFileURL } from "node:url";
import {
  THRESHOLDS,
  VERDICTS,
  DIFFICULTIES,
  containsTokenSequence,
  isRefusal,
  normalizeText,
  readJson,
  readJsonl,
  sortBy,
  tokenContainment,
  tokenJaccard,
  tokens,
  writeJson,
} from "./qa-lib.mjs";

// --- vocabulary --------------------------------------------------------------

export function makeVocab(vocabJson) {
  const registers = new Map();
  for (const [register, v] of Object.entries(vocabJson.registers ?? {})) {
    registers.set(register, {
      ids: new Set(v.ids ?? []),
      designations: new Map(Object.entries(v.designations ?? {})),
    });
  }
  return { registers };
}

function designationIds(vocab, register, term) {
  const reg = vocab.registers.get(register);
  if (!reg) return null; // register outside the fixture vocabulary
  return reg.designations.get(normalizeText(term)) ?? null;
}

/** Is `term` a designation of any concept in any register of the vocabulary? */
function isKnownDesignation(vocab, term) {
  const n = normalizeText(term);
  if (n === "") return true;
  for (const reg of vocab.registers.values()) if (reg.designations.has(n)) return true;
  return false;
}

// --- citation extraction -----------------------------------------------------

const URI_RE = /https?:\/\/[^\s<>"'`()[\]{}]+/g;
const BRACKET_RE = /\[([A-Za-z][A-Za-z0-9_-]*)\s+([^\]\s]+)\s*\]/g;
const DATASET_RE = /\/dataset\/([^/?#]+)\/concept\/([^/?#]+)/;

function trimUri(u) {
  return u.replace(/[.,;:]+$/, "");
}

/**
 * The answer with its citation markers removed — URIs and "[register clause]"
 * references are grounding, not content, so they must not dilute the
 * definition-overlap tokens.
 */
export function contentText(text) {
  return String(text ?? "")
    .replace(URI_RE, " ")
    .replace(BRACKET_RE, " ");
}

/** Parse one citation string: concept URI, "[register id]" ref, or bare id. */
export function parseCitation(value) {
  const raw = String(value ?? "").trim();
  if (raw === "") return null;
  const m = raw.match(DATASET_RE);
  if (m) return { register: decodeURIComponent(m[1]), id: decodeURIComponent(m[2]), uri: raw };
  if (/^https?:\/\//.test(raw)) return { register: null, id: null, uri: raw, unparsed: true };
  const b = raw.match(/^\[?([A-Za-z][A-Za-z0-9_-]*)\s+([^\]\s]+)\]?$/);
  if (b) return { register: b[1], id: b[2], uri: null };
  return { register: null, id: null, uri: null, unparsed: true, raw };
}

/**
 * All concept citations an answer makes: explicit citedUris, concept URIs in
 * the answer text, and bracketed "[register clause]" references (the /ask
 * citation format). Deduplicated on register+id.
 */
export function extractCitations(record) {
  const found = new Map();
  const add = (c) => {
    if (!c) return;
    const key = c.register && c.id ? `${c.register}:${c.id}` : `?:${c.uri ?? c.raw ?? ""}`;
    if (!found.has(key)) found.set(key, c);
  };
  const list = Array.isArray(record.citedUris)
    ? record.citedUris
    : record.citedUris
      ? [record.citedUris]
      : [];
  for (const entry of list) {
    if (entry && typeof entry === "object") {
      if (entry.uri) add(parseCitation(entry.uri));
      else if (entry.register && (entry.id || entry.uuid)) add({ register: entry.register, id: entry.id ?? entry.uuid, uri: null });
    } else {
      add(parseCitation(entry));
    }
  }
  const text = String(record.answer ?? "");
  for (const m of text.matchAll(URI_RE)) add(parseCitation(trimUri(m[0])));
  for (const m of text.matchAll(BRACKET_RE)) add({ register: m[1], id: m[2], uri: null });
  return [...found.values()];
}

// --- quoted terms ------------------------------------------------------------

const QUOTED_RE = /"([^"\n]{1,120})"|«([^»\n]{1,120})»|„([^“”\n]{1,120})[“”]|`([^`\n]{1,120})`/g;

/** Quoted spans that read as a term (<= maxQuotedTermTokens tokens, has a letter). */
export function quotedTerms(text) {
  const out = [];
  for (const m of String(text ?? "").matchAll(QUOTED_RE)) {
    const span = (m[1] ?? m[2] ?? m[3] ?? m[4] ?? "").trim();
    if (span === "") continue;
    const t = tokens(span);
    if (t.length === 0 || t.length > THRESHOLDS.maxQuotedTermTokens) continue;
    if (!/[a-z]/.test(normalizeText(span))) continue;
    out.push(span);
  }
  return out;
}

// --- scoring -----------------------------------------------------------------

function round(n) {
  return Math.round(n * 10000) / 10000;
}

/**
 * Score one item against one answer record.
 * Returns { id, verdict, reason, jaccard, containment, citedExpected,
 *           designationPresent, citations: [...] }.
 */
export function scoreItem(item, record, vocab) {
  const base = {
    id: item.id,
    register: item.register,
    difficulty: item.difficulty,
    verdict: "unanswered",
    reason: "no-answer",
    jaccard: 0,
    containment: 0,
    citedExpected: false,
    designationPresent: false,
    citations: [],
  };
  const text = typeof record?.answer === "string" ? record.answer : "";
  if (record == null || text.trim() === "") return { ...base, reason: record == null ? "no-answer" : "empty-answer" };

  const cites = extractCitations(record);
  const resolved = [];
  let unknownCitation = null;
  let unverified = 0;
  for (const cite of cites) {
    if (!cite.register || cite.id == null) {
      resolved.push({ ...cite, status: "unparsed" });
      unverified += 1;
      continue;
    }
    const reg = vocab.registers.get(cite.register);
    if (!reg) {
      resolved.push({ ...cite, status: "unverified" }); // register outside the fixture vocabulary
      unverified += 1;
      continue;
    }
    if (reg.ids.has(cite.id)) {
      resolved.push({ ...cite, status: "exists" });
    } else if (designationIds(vocab, cite.register, cite.id)) {
      resolved.push({ ...cite, status: "exists", resolvedIds: designationIds(vocab, cite.register, cite.id) });
    } else {
      resolved.push({ ...cite, status: "unknown" });
      if (!unknownCitation) unknownCitation = cite;
    }
  }

  const content = contentText(text);
  const J = tokenJaccard(content, item.expectedDefinition);
  const C = tokenContainment(content, item.expectedDefinition);
  const answerTokens = tokens(content);
  const designationPresent = (item.expectedDesignations ?? []).some((d) => containsTokenSequence(answerTokens, d));

  const resolvedDefs = Array.isArray(record.citationsResolved) ? record.citationsResolved : [];
  let equivalentCitation = null;
  for (const r of resolvedDefs) {
    if (typeof r?.definition !== "string" || r.definition.trim() === "") continue;
    const j = tokenJaccard(r.definition, item.expectedDefinition);
    if (j >= THRESHOLDS.equivalentCitation) {
      equivalentCitation = { register: r.register ?? null, id: r.id ?? r.uuid ?? null, jaccard: round(j) };
      break;
    }
  }
  const citedExpected =
    resolved.some(
      (c) =>
        c.status === "exists" &&
        c.register === item.register &&
        (c.id === item.conceptId || (c.resolvedIds ?? []).includes(item.conceptId)),
    ) || equivalentCitation !== null;

  // The fabricated-designation rule needs a vocabulary that covers everything
  // the answer cites: an answer citing registers the scorer cannot verify is
  // not accused of inventing terms either.
  const quotedCandidates = unverified === 0 ? quotedTerms(text) : [];
  const unknownDesignations = quotedCandidates.filter((q) => {
    if (isKnownDesignation(vocab, q)) return false;
    // A quoted fragment of the expected definition is the definition, not a term.
    if (containsTokenSequence(tokens(item.expectedDefinition), tokens(q))) return false;
    if (tokenJaccard(q, item.expectedDefinition) >= THRESHOLDS.partial) return false;
    return true;
  });

  const result = {
    ...base,
    jaccard: round(J),
    containment: round(C),
    citedExpected,
    designationPresent,
    citations: resolved.map((c) => ({ register: c.register, id: c.id, status: c.status })),
    unverifiedCitations: unverified,
    ...(equivalentCitation ? { equivalentCitation } : {}),
    ...(unknownDesignations.length ? { unknownDesignations } : {}),
  };

  // A refusal is an answer that declines AND does not in fact answer: a refusal
  // phrase beside a citation of the expected entry whose definition is
  // reproduced ("no entry in the general sense, but <register clause> defines
  // …") is an answer that hedges, and is scored on its content.
  if (isRefusal(text) && !(citedExpected && J >= THRESHOLDS.partial)) {
    return { ...result, verdict: "refused", reason: "refusal-phrase" };
  }
  if (unknownCitation) {
    return { ...result, verdict: "hallucinated", reason: "unknown-citation" };
  }
  if (unknownDesignations.length) {
    return { ...result, verdict: "hallucinated", reason: "unknown-designation" };
  }
  if (citedExpected && designationPresent && J >= THRESHOLDS.correct) {
    return { ...result, verdict: "correct", reason: "cited-entry-reproduced" };
  }
  if (citedExpected && designationPresent && J >= THRESHOLDS.partial) {
    return { ...result, verdict: "partial", reason: "low-definition-overlap" };
  }
  if (citedExpected && !designationPresent && J >= THRESHOLDS.correct) {
    return { ...result, verdict: "partial", reason: "designation-missing" };
  }
  if (citedExpected) {
    return { ...result, verdict: "partial", reason: "citation-only" };
  }
  if (designationPresent && J >= THRESHOLDS.correct) {
    return { ...result, verdict: "partial", reason: "uncited" };
  }
  if (designationPresent && J >= THRESHOLDS.partial) {
    return { ...result, verdict: "partial", reason: "uncited-low-overlap" };
  }
  if (resolved.some((c) => c.status === "exists" || c.status === "unverified")) {
    return { ...result, verdict: "hallucinated", reason: "wrong-concept" };
  }
  return { ...result, verdict: "hallucinated", reason: "unsupported-definition" };
}

// --- aggregates --------------------------------------------------------------

function emptyCounts() {
  return Object.fromEntries(VERDICTS.map((v) => [v, 0]));
}

export function summarize(results) {
  const verdicts = emptyCounts();
  for (const r of results) verdicts[r.verdict] += 1;
  const n = results.length;
  const answered = results.filter((r) => r.verdict === "correct" || r.verdict === "partial");
  const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  return {
    n,
    ...verdicts,
    accuracy: n ? round(verdicts.correct / n) : 0,
    answered_rate: n ? round((verdicts.correct + verdicts.partial) / n) : 0,
    cited_correct: results.filter((r) => r.citedExpected).length,
    mean_jaccard_answered: round(mean(answered.map((r) => r.jaccard))),
    mean_jaccard: round(mean(results.map((r) => r.jaccard))),
  };
}

export function aggregate(results, items) {
  const byRegister = {};
  const byDifficulty = {};
  for (const item of items) {
    const rows = results.filter((r) => r.id === item.id);
    if (rows.length === 0) continue;
    (byRegister[item.register] ??= []).push(...rows);
    (byDifficulty[item.difficulty] ??= []).push(...rows);
  }
  const out = { overall: summarize(results), byRegister: {}, byDifficulty: {} };
  for (const k of Object.keys(byRegister).sort()) out.byRegister[k] = summarize(byRegister[k]);
  for (const k of Object.keys(byDifficulty).sort()) out.byDifficulty[k] = summarize(byDifficulty[k]);
  return out;
}

/**
 * Score a whole answers file against a fixture.
 * Items without an answer record are reported as `unanswered`.
 */
export function scoreRun(items, records, vocab) {
  const byId = new Map();
  for (const r of records) if (r && r.id && !byId.has(r.id)) byId.set(r.id, r);
  const results = items.map((item) => scoreItem(item, byId.get(item.id), vocab));
  const aggregates = aggregate(results, items);
  const unknownIds = records.filter((r) => r?.id && !items.some((i) => i.id === r.id)).map((r) => r.id);
  return { n: items.length, aggregates, results, unknownIds: sortBy([...new Set(unknownIds)]) };
}

// --- CLI ---------------------------------------------------------------------

async function main(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      const v = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true;
      args[k] = v;
    }
  }
  if (!args.fixture || !args.answers) {
    console.error("usage: qa-score.mjs --fixture <jsonl> --answers <jsonl> [--vocab <json>] [--out <json>]");
    process.exit(2);
  }
  const items = await readJsonl(args.fixture);
  const records = await readJsonl(args.answers);
  const vocabPath = args.vocab ?? args.fixture.replace(/\.jsonl$/, "-vocab.json");
  const vocab = makeVocab(await readJson(vocabPath));
  const report = scoreRun(items, records, vocab);
  report.fixture = args.fixture;
  report.answers = args.answers;
  report.vocab = vocabPath;
  report.thresholds = THRESHOLDS;
  if (args.out) await writeJson(args.out, report);
  if (!args.quiet) {
    const o = report.aggregates.overall;
    console.log(
      `n=${o.n} correct=${o.correct} partial=${o.partial} hallucinated=${o.hallucinated} refused=${o.refused} unanswered=${o.unanswered} accuracy=${o.accuracy}`,
    );
  }
  return report;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
