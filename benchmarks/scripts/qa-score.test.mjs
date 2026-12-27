// Unit tests for the deterministic scorer.
//
//   node --test benchmarks/scripts/qa-score.test.mjs
//
// Canned answers, no network, no register data: every verdict class and every
// branch of the decision table is exercised against a two-register vocabulary.

import test from "node:test";
import assert from "node:assert/strict";
import {
  aggregate,
  contentText,
  extractCitations,
  makeVocab,
  parseCitation,
  quotedTerms,
  scoreItem,
  scoreRun,
} from "./qa-score.mjs";
import { isRefusal, normalizeText, seededShuffle, sha256, tokenJaccard, tokens } from "./qa-lib.mjs";

const VOCAB = makeVocab({
  registers: {
    "vim-2012": {
      ids: ["1.1", "2.39"],
      designations: { measurand: ["2.39"], quantity: ["1.1"], "quantity intended to be measured": ["2.39"] },
    },
    "vim-2007": {
      ids: ["2.39"],
      designations: { measurand: ["2.39"] },
    },
  },
});

const ITEM = Object.freeze({
  id: "vim-2012:2.39:exact-term",
  register: "vim-2012",
  conceptId: "2.39",
  conceptUri: "https://vocab.oimlsmart.org/vocab/dataset/vim-2012/concept/2.39",
  language: "eng",
  difficulty: "exact-term",
  question: 'Define "measurand".',
  expectedDesignations: ["measurand"],
  expectedDefinition: "quantity intended to be measured",
});

const score = (record, item = ITEM) => scoreItem(item, record, VOCAB);

test("correct: expected entry cited, designation named, definition reproduced", () => {
  const r = score({ id: ITEM.id, answer: "A measurand is the quantity intended to be measured [vim-2012 2.39]." });
  assert.equal(r.verdict, "correct");
  assert.equal(r.reason, "cited-entry-reproduced");
  assert.equal(r.citedExpected, true);
  assert.equal(r.designationPresent, true);
});

test("correct: citation as a concept URI instead of a bracket reference", () => {
  const r = score({
    id: ITEM.id,
    answer: `Measurand: quantity intended to be measured. See ${ITEM.conceptUri}`,
  });
  assert.equal(r.verdict, "correct");
});

test("correct: citation via citedUris only, no citation in the prose", () => {
  const r = score({
    id: ITEM.id,
    answer: "The measurand is the quantity intended to be measured.",
    citedUris: [ITEM.conceptUri],
  });
  assert.equal(r.verdict, "correct");
});

test("correct: bracket reference written with the designation instead of the clause", () => {
  const r = score({ id: ITEM.id, answer: "Measurand — quantity intended to be measured [vim-2012 measurand]." });
  assert.equal(r.verdict, "correct");
});

test("correct: edition-equivalent entry in another register, recognised by its definition", () => {
  const r = score({
    id: ITEM.id,
    answer: "Measurand: quantity intended to be measured [vim-2007 2.39].",
    citationsResolved: [
      { register: "vim-2007", id: "2.39", definition: "quantity intended to be measured" },
    ],
  });
  assert.equal(r.verdict, "correct");
  assert.deepEqual(r.equivalentCitation, { register: "vim-2007", id: "2.39", jaccard: 1 });
});

test("partial: citation and designation but the definition is only partly reproduced", () => {
  const r = score({
    id: ITEM.id,
    answer:
      "A measurand is the quantity intended to be measured, in practice often modelled, and expressed with a unit [vim-2012 2.39].",
  });
  assert.equal(r.verdict, "partial");
  assert.equal(r.reason, "low-definition-overlap");
  assert.ok(r.jaccard >= 0.3 && r.jaccard < 0.6, `jaccard ${r.jaccard}`);
});

test("partial: definition reproduced and cited, but the designation is never named", () => {
  const r = score({ id: ITEM.id, answer: "This is the quantity intended to be measured [vim-2012 2.39]." });
  assert.equal(r.verdict, "partial");
  assert.equal(r.reason, "designation-missing");
});

test("partial: right entry cited, content unrelated (citation-only)", () => {
  const r = score({ id: ITEM.id, answer: "It is a device used to compare quantities [vim-2012 2.39]." });
  assert.equal(r.verdict, "partial");
  assert.equal(r.reason, "citation-only");
});

test("partial: content right but no citation at all — the ungrounded-memory case", () => {
  const r = score({ id: ITEM.id, answer: "The measurand is the quantity intended to be measured." });
  assert.equal(r.verdict, "partial");
  assert.equal(r.reason, "uncited");
  assert.equal(r.citedExpected, false);
});

test("partial: some content, no citation (uncited-low-overlap)", () => {
  const r = score({
    id: ITEM.id,
    answer: "A measurand is the quantity intended to be measured; the concept is central to measurement.",
  });
  assert.equal(r.verdict, "partial");
  assert.equal(r.reason, "uncited-low-overlap");
});

test("hallucinated: citation names a clause that does not exist in the register", () => {
  const r = score({
    id: ITEM.id,
    answer: "A measurand is the quantity intended to be measured [vim-2012 9.99].",
  });
  assert.equal(r.verdict, "hallucinated");
  assert.equal(r.reason, "unknown-citation");
});

test("hallucinated: quoted term that is a designation in no register", () => {
  const r = score({ id: ITEM.id, answer: 'The register defines "flurbonic capacitance" as the quantity intended to be measured.' });
  assert.equal(r.verdict, "hallucinated");
  assert.equal(r.reason, "unknown-designation");
});

test("hallucinated: quoted fragment of the expected definition is not a fabricated term", () => {
  const r = score({
    id: ITEM.id,
    answer: 'The measurand is defined as "quantity intended to be measured" [vim-2012 2.39].',
  });
  assert.equal(r.verdict, "correct");
});

test("a quoted term is not called fabricated when the answer cites registers the vocabulary does not cover", () => {
  const r = score({
    id: ITEM.id,
    answer: 'A closed network — «red abierta» is the related term [oiml-complete d31-2008-6].',
  });
  assert.equal(r.verdict, "hallucinated");
  assert.equal(r.reason, "wrong-concept"); // not unknown-designation: the term cannot be checked
  assert.equal(r.citations[0].status, "unverified");
});

test("a citation given as {register, id} is understood", () => {
  const r = score({
    id: ITEM.id,
    answer: "The measurand is the quantity intended to be measured.",
    citedUris: [{ register: "vim-2012", id: "2.39" }],
  });
  assert.equal(r.verdict, "correct");
});

test("hallucinated: no citation, no designation, unsupported content", () => {
  const r = score({ id: ITEM.id, answer: "It is the smallest detectable change in a indicating instrument." });
  assert.equal(r.verdict, "hallucinated");
  assert.equal(r.reason, "unsupported-definition");
});

test("hallucinated: a real but different entry is cited (wrong-concept)", () => {
  const r = score({ id: ITEM.id, answer: "It is a property of a phenomenon [vim-2012 1.1]." });
  assert.equal(r.verdict, "hallucinated");
  assert.equal(r.reason, "wrong-concept");
});

test("refused: the answer declines", () => {
  const r = score({ id: ITEM.id, answer: "The registers have no entry for this question." });
  assert.equal(r.verdict, "refused");
  assert.equal(r.reason, "refusal-phrase");
});

test("a refusal phrase beside a citation that does answer is an answer that hedges, not a refusal", () => {
  const r = score({
    id: ITEM.id,
    answer:
      "The registers have no entry in the general sense; the measurand is the quantity intended to be measured [vim-2012 2.39].",
  });
  assert.notEqual(r.verdict, "refused");
  assert.equal(r.citedExpected, true);
  assert.equal(r.verdict, "partial"); // the hedge dilutes the overlap, the citation is right
});

test("a refusal that cites adjacent entries without answering stays a refusal", () => {
  const r = score({
    id: ITEM.id,
    answer:
      "The registers have no entry for this concept. The entries [vim-2012 1.1] and [vim-2012 2.39] do not define it.",
  });
  assert.equal(r.verdict, "refused");
  assert.equal(r.reason, "refusal-phrase");
});

test("unanswered: missing record and empty answer", () => {
  assert.equal(score(undefined).verdict, "unanswered");
  assert.equal(score({ id: ITEM.id, answer: "   " }).verdict, "unanswered");
  assert.equal(score({ id: ITEM.id }).reason, "empty-answer");
});

test("citations to registers outside the vocabulary are unverified, not hallucinated", () => {
  const r = score({
    id: ITEM.id,
    answer: "The measurand is the quantity intended to be measured [oiml-complete Measurand].",
  });
  assert.notEqual(r.verdict, "hallucinated");
  assert.equal(r.citations[0].status, "unverified");
});

test("parseCitation: dataset URIs, bracket references, unparsed links", () => {
  assert.deepEqual(parseCitation("https://vocab.oimlsmart.org/vocab/dataset/vim-2012/concept/2.39"), {
    register: "vim-2012",
    id: "2.39",
    uri: "https://vocab.oimlsmart.org/vocab/dataset/vim-2012/concept/2.39",
  });
  assert.deepEqual(parseCitation("[vim-2012 2.39]"), { register: "vim-2012", id: "2.39", uri: null });
  assert.equal(parseCitation("https://www.iso.org/standard/66175.html").unparsed, true);
  assert.equal(parseCitation(""), null);
});

test("extractCitation: uris and bracket references in prose are both found", () => {
  const cites = extractCitations({
    answer: `See ${ITEM.conceptUri} and [vim-2007 2.39].`,
    citedUris: ["[vim-2012 1.1]"],
  });
  assert.deepEqual(
    cites.map((c) => `${c.register}:${c.id}`).sort(),
    ["vim-2007:2.39", "vim-2012:1.1", "vim-2012:2.39"],
  );
});

test("contentText drops citation markers so they cannot inflate overlap", () => {
  const withUri = `Measurand — quantity intended to be measured https://example.org/a/b/c/d/e/f/g`;
  assert.ok(tokenJaccard(contentText(withUri), ITEM.expectedDefinition) > tokenJaccard(withUri, ITEM.expectedDefinition));
});

test("quotedTerms keeps short terms and drops prose", () => {
  const q = quotedTerms('The "measurand" is "the quantity intended to be measured in practice given a reference" and `x`.');
  assert.deepEqual(q, ["measurand", "x"]);
});

test("isRefusal matches the phrase list on normalized text", () => {
  assert.equal(isRefusal("I cannot answer this question."), true);
  assert.equal(isRefusal("No entry in the register covers it."), true);
  assert.equal(isRefusal("A measurand is the quantity intended to be measured."), false);
});

test("normalization folds markup, case and diacritics", () => {
  assert.equal(normalizeText("mínimo"), "minimo");
  assert.equal(normalizeText("value (of a quantity)"), "value of a quantity");
  assert.equal(normalizeText("{{1.3,system of quantities}} based on *base quantities*"), "system of quantities based on base quantities");
  assert.deepEqual(tokens("Grandeur"), ["grandeur"]);
});

test("tokenJaccard is symmetric and bounded", () => {
  assert.equal(tokenJaccard("a b c", "a b c"), 1);
  assert.equal(tokenJaccard("a b", "c d"), 0);
  assert.equal(tokenJaccard("a b c", "a b d").toFixed(4), tokenJaccard("a b d", "a b c").toFixed(4));
});

test("sha256 is stable for the fixture's definition hash", () => {
  assert.equal(sha256("quantity intended to be measured").length, 64);
  assert.equal(sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("seededShuffle is deterministic and input-order independent for sorted input", () => {
  const a = seededShuffle(["a", "b", "c", "d", "e"], 42);
  const b = seededShuffle(["a", "b", "c", "d", "e"], 42);
  assert.deepEqual(a, b);
  assert.deepEqual([...a].sort(), ["a", "b", "c", "d", "e"]);
});

test("aggregates count verdicts per register and per difficulty", () => {
  const items = [
    ITEM,
    { ...ITEM, id: "vim-2007:2.39:homonym", register: "vim-2007", difficulty: "homonym" },
  ];
  const records = [
    { id: ITEM.id, answer: "A measurand is the quantity intended to be measured [vim-2012 2.39]." },
    { id: "vim-2007:2.39:homonym", answer: "I cannot answer that." },
  ];
  const run = scoreRun(items, records, VOCAB);
  assert.equal(run.aggregates.overall.n, 2);
  assert.equal(run.aggregates.overall.correct, 1);
  assert.equal(run.aggregates.overall.refused, 1);
  assert.equal(run.aggregates.overall.accuracy, 0.5);
  assert.equal(run.aggregates.byRegister["vim-2012"].correct, 1);
  assert.equal(run.aggregates.byDifficulty.homonym.refused, 1);
  assert.deepEqual(run.unknownIds, []);
});

test("scoreRun reports answer records that match no fixture item", () => {
  const run = scoreRun([ITEM], [{ id: "nope", answer: "x" }], VOCAB);
  assert.deepEqual(run.unknownIds, ["nope"]);
  assert.equal(run.aggregates.overall.unanswered, 1);
});

test("aggregate() is stable for an empty result set", () => {
  const agg = aggregate([], []);
  assert.equal(agg.overall.n, 0);
  assert.equal(agg.overall.accuracy, 0);
});
