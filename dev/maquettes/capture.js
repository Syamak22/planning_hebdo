// Capture les maquettes HTML en PNG avec Chrome headless.
// Usage : node dev/maquettes/capture.js [fichier.html …]   (toutes les maquettes si aucun argument)
// Taille : <meta name="capture" content="1280x800"> dans la maquette (défaut 1280x800). Sortie : dev/maquettes/out/<nom>.png
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const DIR = __dirname;
const OUT = path.join(DIR, "out");
fs.mkdirSync(OUT, { recursive: true });

const files = process.argv.slice(2).length
  ? process.argv.slice(2).map((f) => path.resolve(f))
  : fs.readdirSync(DIR).filter((f) => f.endsWith(".html")).sort().map((f) => path.join(DIR, f));

if (!files.length) { console.log("Aucune maquette (.html) dans " + DIR); process.exit(0); }

let failed = 0;
files.forEach((file) => {
  const html = fs.readFileSync(file, "utf8");
  const m = /<meta\s+name="capture"\s+content="(\d+)x(\d+)"/i.exec(html);
  const w = m ? +m[1] : 1280, h = m ? +m[2] : 800;
  const png = path.join(OUT, path.basename(file, ".html") + ".png");
  const r = spawnSync(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars",
    "--screenshot=" + png, "--window-size=" + w + "," + h, "--virtual-time-budget=3000", "file://" + file], { encoding: "utf8" });
  if (r.status === 0 && fs.existsSync(png)) { console.log("  ✓ " + path.relative(process.cwd(), png) + "  (" + w + "x" + h + ")"); }
  else { failed++; console.log("  ✗ " + path.basename(file) + "\n" + (r.stderr || r.error || "").toString().split("\n").slice(0, 3).join("\n")); }
});
process.exit(failed ? 1 : 0);
