#!/usr/bin/env node
// Fixture generator for the terminology QA grounding benchmark
// (glossarist/docs#50).
//
//   node benchmarks/scripts/qa-fixture.mjs \
//     --data-root /path/to/glossarist-workspace \
//     --out benchmarks/fixtures/terminology-qa-v1.jsonl \
//     --vocab-out benchmarks/fixtures/terminology-qa-v1-vocab.json \
//     --cache benchmarks/fixtures/cache
//
// Reads BUILT register data only — nothing here writes a definition: every
// expected definition, designation and concept URI is copied from a published
// concept document. Four registers come from the workspace's dataset repos
// (concept-browser builds), three are fetched from the serving deployment and
// cached under benchmarks/fixtures/cache/ (gitignored — regenerate with the
// command above).
//
// Deterministic: the register plan, the sort order and the sampling seed are
// all fixed, so the same inputs always produce byte-identical output.

import { pathToFileURL } from "node:url";
import {
  DIFFICULTIES,
  THRESHOLDS,
  firstSentence,
  hashString,
  normalizeText,
  readJson,
  readText,
  seededShuffle,
  sha256,
  sortBy,
  tokenJaccard,
  writeJson,
  writeJsonl,
  writeText,
} from "./qa-lib.mjs";

export const FIXTURE_VERSION = "terminology-qa-v1";
export const DEFAULT_SEED = 20261227;

/**
 * The register plan: which registers the fixture draws from, where their built
 * data lives relative to --data-root, and how many items each contributes.
 * `cross` is only fillable where the register publishes a second language
 * with definitions (CIE and DPP are English-only).
 */
export const REGISTER_PLAN = Object.freeze([
  { id: "cie-2011", source: "local", path: "cie-eilv/public/data/cie-2011", n: 25, homonym: 5, cross: 0, paraphrase: 8 },
  { id: "cie-2020", source: "local", path: "cie-eilv/public/data/cie-2020", n: 25, homonym: 5, cross: 0, paraphrase: 8 },
  { id: "vim-2012", source: "remote", n: 25, homonym: 5, cross: 4, paraphrase: 8 },
  { id: "vim-2007", source: "remote", n: 20, homonym: 4, cross: 3, paraphrase: 6 },
  { id: "isotc211", source: "local", path: "isotc211-glossary/public/data/isotc211", n: 25, homonym: 5, cross: 5, paraphrase: 8 },
  { id: "iala-2023", source: "local", path: "iala-vocab/public/data/iala-2023", n: 15, homonym: 3, cross: 2, paraphrase: 5 },
  { id: "dpp", source: "local", path: "unidpp/public/data/dpp", n: 10, homonym: 2, cross: 0, paraphrase: 3 },
]);

/** Question templates. Only the designation (or the definition's own first
 *  sentence) is interpolated — no definition is ever written here. */
const CROSS_LINGUAL_QUESTION = {
  fra: (t) => `Définir « ${t} ».`,
  spa: (t) => `Defina «${t}».`,
  deu: (t) => `Definieren Sie „${t}“.`,
};

const primaryLanguage = (register) => register.languages?.[0] ?? "eng";

// --- fetching ----------------------------------------------------------------

async function fetchCached(path, url, { retries = 3, timeoutMs = 45_000 } = {}) {
  const { readFile, mkdir, writeFile } = await import("node:fs/promises");
  const { dirname } = await import("node:path");
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    /* not cached */
  }
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: "application/json" } });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
      const text = await res.text();
      const parsed = JSON.parse(text);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, text, "utf8");
      return parsed;
    } catch (e) {
      lastError = e;
      if (attempt < retries) await new Promise((r) => setTimeout(r, 500 * attempt));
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

// --- concept documents -------------------------------------------------------

/** A published concept document → the fields the benchmark needs. */
export function parseConcept(doc, id) {
  const locs = doc["gl:localizedConcept"] ?? {};
  const designations = {};
  const preferred = {};
  const definitions = {};
  for (const [lang, lc] of Object.entries(locs)) {
    const entries = Array.isArray(lc?.["gl:designation"]) ? lc["gl:designation"] : [];
    const terms = [];
    for (const d of entries) {
      const term = d?.["gl:term"];
      if (typeof term !== "string" || term.trim() === "") continue;
      terms.push(term.trim());
      if (!preferred[lang] && String(d?.["gl:normativeStatus"] ?? "").toLowerCase() === "preferred") preferred[lang] = term.trim();
    }
    if (terms.length) designations[lang] = sortBy([...new Set(terms)]);
    if (!preferred[lang] && terms.length) preferred[lang] = terms[0];
    const defs = (Array.isArray(lc?.["gl:definition"]) ? lc["gl:definition"] : [])
      .map((d) => d?.["gl:content"])
      .filter((t) => typeof t === "string" && t.trim() !== "");
    if (defs.length) definitions[lang] = defs.map((t) => t.trim());
  }
  return {
    id,
    uri: typeof doc["@id"] === "string" ? doc["@id"] : null,
    localizedUris: Object.values(locs)
      .map((lc) => lc?.["@id"])
      .filter((u) => typeof u === "string"),
    designations,
    preferred,
    definitions,
  };
}

async function loadRegister(spec, ctx) {
  const base = spec.source === "local" ? `${ctx.dataRoot}/${spec.path}` : null;
  let index;
  let manifest = {};
  if (spec.source === "local") {
    index = await readJson(`${base}/index.json`);
    try {
      manifest = await readJson(`${base}/manifest.json`);
    } catch {
      manifest = {};
    }
  } else {
    const dataBase = `${ctx.remoteBase}/vocab/data/${spec.id}`;
    index = await fetchCached(`${ctx.cache}/remote/${spec.id}/index.json`, `${dataBase}/index.json`);
  }
  const concepts = sortBy(index.concepts ?? [], (c) => c.id);

  const docs = await mapLimit(concepts, spec.source === "local" ? 8 : 4, async (entry) => {
    const id = String(entry.id);
    let doc;
    if (spec.source === "local") {
      doc = JSON.parse(await readText(`${base}/concepts/${id}.json`));
    } else {
      const dataBase = `${ctx.remoteBase}/vocab/data/${spec.id}`;
      doc = await fetchCached(`${ctx.cache}/remote/${spec.id}/concepts/${id}.json`, `${dataBase}/concepts/${encodeURIComponent(id)}.json`);
    }
    return parseConcept(doc, id);
  });

  return {
    id: spec.id,
    source: spec.source,
    title: manifest.title ?? spec.id,
    uriBase: manifest.uriBase ?? null,
    languages: manifest.languages ?? [...new Set(docs.flatMap((d) => Object.keys(d.designations)))].sort(),
    concepts: docs,
  };
}

// --- candidate pools ---------------------------------------------------------

function buildCandidates(register, homonyms) {
  const primary = primaryLanguage(register);
  const pools = { "exact-term": [], paraphrase: [], "cross-lingual": [], homonym: [] };
  for (const c of register.concepts) {
    const term = c.preferred[primary];
    const definition = c.definitions[primary]?.[0];
    if (!term || !definition) continue;
    pools["exact-term"].push(c);

    const clue = paraphraseClue(definition, c.designations[primary] ?? [term]);
    if (clue) pools.paraphrase.push(c);

    for (const lang of Object.keys(c.definitions).sort()) {
      if (lang === primary) continue;
      if (!c.preferred[lang] || !CROSS_LINGUAL_QUESTION[lang]) continue;
      pools["cross-lingual"].push(c);
      break;
    }

    if (homonyms.has(`${register.id}:${c.id}`)) pools.homonym.push(c);
  }
  return pools;
}

function paraphraseClue(definition, designations) {
  let clue = firstSentence(definition);
  if (clue.length < 25) return null;
  for (const d of designations) {
    const n = normalizeText(d);
    if (n === "" || clue.toLowerCase().includes(d.toLowerCase())) {
      clue = clue.replace(new RegExp(escapeRegExp(d), "gi"), "____");
    } else if (clue.toLowerCase().includes(n)) {
      clue = clue.replace(new RegExp(escapeRegExp(n), "gi"), "____");
    }
  }
  clue = clue.trim();
  if (clue.length < 20 || /^_+$/.test(clue)) return null;
  return clue;
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Concepts whose preferred designation also names a concept in ANOTHER register
 * of the plan with a materially different definition (token Jaccard below
 * THRESHOLDS.homonym). Edition pairs with unchanged wording are NOT homonyms.
 */
function findHomonyms(registers) {
  const byTerm = new Map();
  for (const r of registers) {
    const primary = primaryLanguage(r);
    for (const c of r.concepts) {
      const term = c.preferred[primary];
      const def = c.definitions[primary]?.[0];
      if (!term || !def) continue;
      const key = normalizeText(term);
      if (!byTerm.has(key)) byTerm.set(key, []);
      byTerm.get(key).push({ register: r.id, id: c.id, def });
    }
  }
  const homonyms = new Map();
  for (const [term, entries] of byTerm) {
    if (entries.length < 2) continue;
    for (const a of entries) {
      const partners = [];
      for (const b of entries) {
        if (b.register === a.register) continue;
        if (tokenJaccard(a.def, b.def) < THRESHOLDS.homonym) partners.push(b.register);
      }
      if (partners.length) {
        const key = `${a.register}:${a.id}`;
        if (!homonyms.has(key)) homonyms.set(key, []);
        homonyms.set(key, sortBy([...new Set([...homonyms.get(key), ...partners])]));
      }
    }
  }
  return homonyms;
}

// --- item construction -------------------------------------------------------

function buildItem(register, concept, difficulty, homonymRegisters) {
  const primary = primaryLanguage(register);
  let language = primary;
  if (difficulty === "cross-lingual") {
    language = Object.keys(concept.definitions)
      .filter((l) => l !== primary && concept.preferred[l] && CROSS_LINGUAL_QUESTION[l])
      .sort()[0];
  }
  const term = concept.preferred[language];
  const definition = concept.definitions[language][0];
  const designations = concept.designations[language] ?? [term];

  let question;
  if (difficulty === "exact-term") question = `Define "${term}".`;
  else if (difficulty === "homonym") question = `In the ${register.id} register, define "${term}".`;
  else if (difficulty === "cross-lingual") question = CROSS_LINGUAL_QUESTION[language](term);
  else question = `Which concept is defined as: "${paraphraseClue(definition, designations)}"?`;

  return {
    id: `${register.id}:${concept.id}:${difficulty}`,
    register: register.id,
    conceptId: concept.id,
    conceptUri: concept.uri,
    conceptUriAliases: sortBy([...new Set(concept.localizedUris)]),
    language,
    difficulty,
    question,
    expectedDesignations: designations,
    expectedDefinition: definition,
    expectedDefinitionSha256: sha256(definition),
    ...(homonymRegisters?.length ? { homonymRegisters } : {}),
  };
}

// --- main --------------------------------------------------------------------

async function main(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const k = a.slice(2);
    args[k] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true;
  }
  const out = args.out ?? "benchmarks/fixtures/terminology-qa-v1.jsonl";
  const vocabOut = args["vocab-out"] ?? out.replace(/\.jsonl$/, "-vocab.json");
  const cache = args.cache ?? "benchmarks/fixtures/cache";
  const seed = Number(args.seed ?? DEFAULT_SEED);
  const dataRoot = args["data-root"];
  const remoteBase = (args["remote-base"] ?? "https://vocab.oimlsmart.org").replace(/\/$/, "");

  const plan = REGISTER_PLAN.filter((s) => (args.registers ? String(args.registers).split(",").includes(s.id) : true));
  if (!dataRoot && plan.some((s) => s.source === "local")) {
    throw new Error("--data-root is required: it is the workspace directory holding the dataset repositories");
  }

  const registers = [];
  for (const spec of plan) {
    process.stderr.write(`loading ${spec.id} (${spec.source})…\n`);
    registers.push(await loadRegister(spec, { dataRoot, remoteBase, cache }));
  }

  // Trimmed definitions index: what the offline keyword baseline searches.
  for (const r of registers) {
    await writeJson(`${cache}/definitions/${r.id}.json`, {
      register: r.id,
      title: r.title,
      uriBase: r.uriBase,
      concepts: r.concepts.map((c) => ({
        id: c.id,
        uri: c.uri,
        preferred: c.preferred,
        designations: c.designations,
        definitions: c.definitions,
      })),
    });
  }

  const homonyms = findHomonyms(registers);
  const items = [];
  const composition = [];
  for (const r of registers) {
    const spec = plan.find((s) => s.id === r.id);
    const pools = buildCandidates(r, homonyms);
    const used = new Set();
    const take = (difficulty, want) => {
      const pool = pools[difficulty].filter((c) => !used.has(c.id));
      const picked = seededShuffle(sortBy(pool, (c) => c.id), (seed ^ hashString(`${r.id}:${difficulty}`)) >>> 0).slice(
        0,
        Math.max(0, want),
      );
      for (const c of picked) used.add(c.id);
      return picked;
    };
    const exactWant = spec.n - spec.homonym - spec.cross - spec.paraphrase;
    const picks = [
      ...take("homonym", spec.homonym).map((c) => [c, "homonym"]),
      ...take("cross-lingual", spec.cross).map((c) => [c, "cross-lingual"]),
      ...take("paraphrase", spec.paraphrase).map((c) => [c, "paraphrase"]),
      ...take("exact-term", exactWant).map((c) => [c, "exact-term"]),
    ];
    // A short class falls back to plain exact-term items so the register still
    // contributes its planned share.
    if (picks.length < spec.n) {
      picks.push(...take("exact-term", spec.n - picks.length).map((c) => [c, "exact-term"]));
    }
    for (const [concept, difficulty] of picks) {
      items.push(buildItem(r, concept, difficulty, homonyms.get(`${r.id}:${concept.id}`)));
    }
    composition.push({
      register: r.id,
      source: r.source,
      concepts: r.concepts.length,
      items: picks.length,
      byDifficulty: Object.fromEntries(DIFFICULTIES.map((d) => [d, picks.filter(([, x]) => x === d).length])),
    });
  }

  const sorted = sortBy(items, (i) => i.id);
  const ids = new Set();
  for (const item of sorted) {
    if (ids.has(item.id)) throw new Error(`duplicate item id ${item.id}`);
    ids.add(item.id);
  }

  await writeJsonl(out, sorted);

  const vocab = {
    fixture: FIXTURE_VERSION,
    note: "Vocabulary of the fixture registers, used by qa-score.mjs to tell a real citation from a fabricated one. Citations to registers outside this file are reported as unverified, never as hallucinated.",
    registers: Object.fromEntries(
      registers.map((r) => {
        const designationMap = new Map(); // a Map: a designation may spell "constructor" or "__proto__"
        for (const c of r.concepts) {
          for (const terms of Object.values(c.designations)) {
            for (const t of terms) {
              const key = normalizeText(t);
              if (key === "") continue;
              if (!designationMap.has(key)) designationMap.set(key, new Set());
              designationMap.get(key).add(c.id);
            }
          }
        }
        const designations = Object.create(null);
        for (const key of [...designationMap.keys()].sort()) {
          designations[key] = sortBy([...designationMap.get(key)]);
        }
        return [
          r.id,
          {
            ids: sortBy(r.concepts.map((c) => c.id)),
            designations,
          },
        ];
      }),
    ),
  };
  // Minified on purpose: pretty-printing triples a ~450 kB ground-truth file.
  await writeText(vocabOut, `${JSON.stringify(vocab)}\n`);

  const summary = {
    fixture: out,
    vocab: vocabOut,
    seed,
    dataRoot,
    remoteBase,
    items: sorted.length,
    byRegister: composition,
    byDifficulty: Object.fromEntries(DIFFICULTIES.map((d) => [d, sorted.filter((i) => i.difficulty === d).length])),
    byLanguage: sorted.reduce((acc, i) => ({ ...acc, [i.language]: (acc[i.language] ?? 0) + 1 }), {}),
  };
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
