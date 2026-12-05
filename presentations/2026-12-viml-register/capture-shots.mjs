// Capture the person-readable site as it actually looks, for the deck.
// Each shot is a real page in a real browser against the live register,
// 800×520 CSS px at 2x, with the page driven into the state the slide shows
// (an answered question, a verified credential, the entity list, …).
// Usage: node capture-shots.mjs https://vocab.oimlsmart.org/vocab <out-dir>
import { chromium } from "/Users/mulgogi/src/glossarist/concept-browser/node_modules/playwright/index.mjs";
import { mkdirSync } from "node:fs";

const base = (process.argv[2] || "https://vocab.oimlsmart.org/vocab").replace(/\/$/, "");
const out = process.argv[3] || "capture/shots";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 520 }, deviceScaleFactor: 2 });
const go = (path) => page.goto(`${base}${path}`, { waitUntil: "domcontentloaded", timeout: 45000 });

await go("/");
await page.getByTestId("home-ask-input").waitFor({ timeout: 20000 });
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/home.png` });
console.log("home.png");

await go("/ask?q=What%20is%20legal%20metrology%3F");
await page.locator("a[href*='/concept/']").first().waitFor({ timeout: 45000 });
await page.getByTestId("ask-answer").click();
await page.getByTestId("ask-answer-panel").waitFor({ timeout: 90000 });
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/ask.png` });
console.log("ask.png");

await go("/dataset/viml-2022/concept/1.01");
await page.getByTestId("verify-button").click();
await page.getByTestId("verify-result").waitFor({ timeout: 45000 });
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/verify.png` });
console.log("verify.png");

await go("/entities?register=vim-2012");
await page.getByTestId("entity-card").first().waitFor({ timeout: 30000 });
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/entities.png` });
console.log("entities.png");

await go("/conformance");
await page.getByTestId("conformance-list").waitFor({ timeout: 30000 });
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/conformance.png` });
console.log("conformance.png");

await browser.close();
