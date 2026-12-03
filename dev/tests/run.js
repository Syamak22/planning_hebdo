// Lance les tests dans Chrome headless, directement sur les fichiers du plugin (racine).
// Usage : node dev/tests/run.js [filtre]     (variable CHROME pour changer le navigateur)
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const ROOT = path.join(__dirname, "..", "..");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "ph-tests-"));
const filter = process.argv[2] || "";

// 1. Syntaxe des 3 fichiers collés dans Bubble
for (const f of ["initialize4.js", "update4.js", "preview4.js"]) {
  try { new Function("return " + fs.readFileSync(path.join(ROOT, f), "utf8")); }
  catch (e) { console.log("✗ Syntaxe " + f + " : " + e.message); process.exit(1); }
}

// 2. Page de test
const wrap = (name, file) => {
  const out = path.join(TMP, name + ".js");
  fs.writeFileSync(out, "window." + name + " = " + fs.readFileSync(path.join(ROOT, file), "utf8") + "\n;");
  return out;
};
const scripts = [
  path.join(__dirname, "harness.js"),
  wrap("initializeFn", "initialize4.js"),
  wrap("updateFn", "update4.js"),
  ...fs.readdirSync(__dirname).filter((f) => /^t-.*\.js$/.test(f)).sort().map((f) => path.join(__dirname, f)),
];
const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>*{animation:none !important;transition:none !important}</style></head><body>'
  + '<div id="results"></div>'
  + scripts.map((s) => '<script src="file://' + s + '"></script>').join("")
  + "<script>runAll(" + JSON.stringify(filter) + ")</script></body></html>";
const page = path.join(TMP, "tests.html");
fs.writeFileSync(page, html);

// 3. Chrome (fuseau Paris : les tests de changement d'heure en dépendent)
const r = spawnSync(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--allow-file-access-from-files",
  "--window-size=1400,900", "--virtual-time-budget=600000", "--dump-dom", "file://" + page],
  { encoding: "utf8", timeout: 180000, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, TZ: "Europe/Paris" } });

const m = /<div id="results" data-b64="([^"]*)"/.exec(r.stdout || "");
if (!m) { console.log("✗ Aucun résultat reçu de Chrome\n" + (r.stderr || r.error || "").toString().slice(0, 1500)); process.exit(1); }
const results = JSON.parse(Buffer.from(m[1], "base64").toString("utf8"));
fs.rmSync(TMP, { recursive: true, force: true });

let group = "", ok = 0, ko = 0;
const bugs = [], fixed = [];
for (const t of results) {
  if (t.group !== group) { group = t.group; console.log("\n" + group); }
  if (t.status === "ok") { ok++; console.log("  ✓ " + t.name); }
  else if (t.status === "fail") { ko++; console.log("  ✗ " + t.name + "\n      " + t.error); }
  else if (t.status === "bug") { bugs.push(t); console.log("  - BUG CONNU : " + t.name); }
  else { fixed.push(t); console.log("  ! " + t.name + " : le bug ne se reproduit plus, passer bug() en test()"); }
}
if (bugs.length) {
  console.log("\nBugs connus, non corrigés (" + bugs.length + ") :");
  bugs.forEach((b, i) => console.log("  " + (i + 1) + ". " + b.name + "\n      " + b.error));
}
console.log("\n" + ok + " réussis, " + ko + " échoués, " + bugs.length + " bugs connus");
process.exit(ko || fixed.length || !results.length ? 1 : 0);
