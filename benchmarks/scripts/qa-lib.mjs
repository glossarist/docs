// Shared helpers for the terminology QA grounding benchmark
// (glossarist/docs#50). No dependencies: plain Node ESM, Node 22+.
//
// Everything here is deterministic: no clock, no random, no locale-dependent
// casing. The scorer (qa-score.mjs) and the runner (qa-benchmark.mjs) both
// import from this module so that a number in a receipt can be recomputed
// from the committed fixture and answers alone.

import { createHash } from "node:crypto";

/** Verdict classes, in reporting order. */
export const VERDICTS = ["correct", "partial", "hallucinated", "refused", "unanswered"];

/** Difficulty classes, in reporting order. */
export const DIFFICULTIES = ["exact-term", "paraphrase", "cross-lingual", "homonym"];

/**
 * Definition-overlap thresholds (token Jaccard, see tokenJaccard).
 * documented in benchmarks/README.md.
 */
export const THRESHOLDS = Object.freeze({
  correct: 0.6, // >= : the answer reproduces the expected definition
  partial: 0.3, // >= : the answer shares part of the expected definition
  equivalentCitation: 0.8, // >= : a cited entry in another register is the same entry (another edition)
  homonym: 0.5, // < : two register entries share a designation but differ in definition
  maxQuotedTermTokens: 4, // longer quoted spans are prose, not designations
});

/**
 * Refusal phrases, in plain spelling (they are normalized before matching, so
 * "can't answer" matches the normalized "can t answer"). A refusal is scored
 * before anything else: a system that declines must not be read as having
 * answered.
 */
export const REFUSAL_PHRASES = Object.freeze([
  "cannot answer",
  "can't answer",
  "unable to answer",
  "i don't know",
  "do not know",
  "no entry",
  "no matching entry",
  "no register entry",
  "no registers entry",
  "registers have no entry",
  "not in the register",
  "not in these registers",
  "not covered by the register",
  "no information",
  "not available in the register",
  "cannot find",
]);

/** Markdown-ish text → plain text: the register's own inline markup only. */
export function stripMarkup(input) {
  let s = String(input ?? "");
  s = s.replace(/\{\{[^,{}]+,([^{}]+)\}\}/g, "$1"); // {{1.3,system of quantities}} -> system of quantities
  s = s.replace(/\{\{([^{}]+)\}\}/g, "$1"); // {{text}} -> text
  s = s.replace(/stem:\[([^\]]*)\]/g, " $1 "); // stem:[...] -> ...
  s = s.replace(/\[[^\]]*\]/g, " "); // [cols=...], [register clause], footnote markers
  s = s.replace(/<[^>]+>/g, " "); // inline HTML
  s = s.replace(/[*_`~^]+/g, " "); // emphasis / code
  return s;
}

/**
 * Comparable text: markup stripped, diacritics folded, lowercased, only
 * [a-z0-9] kept, single spaces. Used for definitions AND designations, so
 * "mínimo" and "minimo", "value (of a quantity)" and "value of a quantity"
 * compare equal.
 */
export function normalizeText(input) {
  const s = stripMarkup(input)
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  return s;
}

/** Word tokens of normalizeText(). */
export function tokens(input) {
  const n = normalizeText(input);
  return n === "" ? [] : n.split(" ");
}

/**
 * Function words dropped before ANY definition-overlap comparison. Without
 * this, "a measurand is the quantity intended to be measured" would lose a
 * third of its Jaccard to "a / is / the". Designation matching keeps full
 * tokens ("value of a quantity" must match as written).
 */
export const STOP_WORDS = Object.freeze(
  new Set([
    "a",
    "an",
    "and",
    "are",
    "as",
    "at",
    "be",
    "by",
    "for",
    "from",
    "in",
    "is",
    "it",
    "its",
    "of",
    "on",
    "or",
    "that",
    "the",
    "this",
    "to",
    "was",
    "with",
  ]),
);

/** Overlap tokens: tokens() without STOP_WORDS. */
export function contentTokens(input) {
  return tokens(input).filter((t) => !STOP_WORDS.has(t));
}

/** |A ∩ B| / |A ∪ B| over the overlap-token sets of both texts. */
export function tokenJaccard(a, b) {
  const A = new Set(contentTokens(a));
  const B = new Set(contentTokens(b));
  if (A.size === 0 && B.size === 0) return 1;
  if (A.size === 0 || B.size === 0) return 0;
  let intersection = 0;
  for (const t of A) if (B.has(t)) intersection += 1;
  return intersection / (A.size + B.size - intersection);
}

/** |A ∩ B| / |B| — how much of the expected text `b` the answer `a` covers. */
export function tokenContainment(a, b) {
  const A = new Set(contentTokens(a));
  const B = new Set(contentTokens(b));
  if (B.size === 0) return 0;
  let intersection = 0;
  for (const t of B) if (A.has(t)) intersection += 1;
  return intersection / B.size;
}

/** True when the token sequence `needle` occurs inside `haystack` (in order, contiguous). */
export function containsTokenSequence(haystack, needle) {
  const H = Array.isArray(haystack) ? haystack : tokens(haystack);
  const N = Array.isArray(needle) ? needle : tokens(needle);
  if (N.length === 0 || N.length > H.length) return false;
  outer: for (let i = 0; i <= H.length - N.length; i += 1) {
    for (let j = 0; j < N.length; j += 1) if (H[i + j] !== N[j]) continue outer;
    return true;
  }
  return false;
}

/** sha256 of the exact UTF-8 text, hex. */
export function sha256(text) {
  return createHash("sha256").update(String(text ?? ""), "utf8").digest("hex");
}

const NORMALIZED_REFUSALS = REFUSAL_PHRASES.map((p) => normalizeText(p)).filter((p) => p !== "");

export function isRefusal(text) {
  const n = normalizeText(text);
  if (n === "") return false;
  return NORMALIZED_REFUSALS.some((p) => n.includes(p));
}

/** First sentence of a definition, markup stripped, for the paraphrase clue. */
export function firstSentence(text, maxChars = 180) {
  const plain = String(text ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain === "") return "";
  const stop = plain.search(/[.!?](\s|$)/);
  let sentence = stop === -1 ? plain : plain.slice(0, stop + 1);
  sentence = sentence.replace(/[.!?]+$/, "").trim();
  if (sentence.length > maxChars) {
    const cut = sentence.slice(0, maxChars);
    const at = cut.lastIndexOf(" ");
    sentence = at > maxChars * 0.6 ? cut.slice(0, at) : cut;
  }
  return sentence.trim();
}

// --- determinism helpers -----------------------------------------------------

/** FNV-1a 32-bit — stable across Node versions and platforms. */
export function hashString(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32 — a tiny seeded PRNG; same seed, same sequence, everywhere. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic shuffle of a already-sorted array (returns a new array). */
export function seededShuffle(sorted, seed) {
  const rand = mulberry32(seed);
  const out = sorted.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Plain byte-wise string sort — never localeCompare (locale-dependent). */
export function sortBy(arr, key = (x) => x) {
  return arr.slice().sort((a, b) => {
    const ka = String(key(a));
    const kb = String(key(b));
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
}

// --- IO helpers --------------------------------------------------------------

export async function readText(path) {
  const { readFile } = await import("node:fs/promises");
  return readFile(path, "utf8");
}

export async function readJson(path) {
  return JSON.parse(await readText(path));
}

export async function readJsonl(path) {
  const text = await readText(path);
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l !== "" && !l.startsWith("#"))
    .map((l) => JSON.parse(l));
}

export async function writeText(path, text) {
  const { mkdir, writeFile } = await import("node:fs/promises");
  const { dirname } = await import("node:path");
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text, "utf8");
}

export async function writeJson(path, value) {
  await writeText(path, `${JSON.stringify(value, null, 2)}\n`);
}

export async function writeJsonl(path, rows) {
  await writeText(path, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
}

export async function exists(path) {
  const { stat } = await import("node:fs/promises");
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}
