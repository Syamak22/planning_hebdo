// Captures du plugin réel avec les données fictives. Usage : node dev/visual/shots.js [filtre]   (W=900 pour la largeur)
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const ROOT = path.join(__dirname, "..", "..");
const OUT = path.join(__dirname, "out");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "ph-shots-"));
const W = +process.env.W || 1400;
fs.mkdirSync(OUT, { recursive: true });

// Monde "rempli" commun aux scènes
const FULL = `var w = world(); w.tt = ["u2"];
w.plan.push({ id:"t", type:"Transport", rowId:"t", cha:["c5"], veh:"v3", equipe:["u5"], com:"Départ dépôt 7h" },
  { id:"a", type:"Atelier", rowId:"a", cha:["c3"], poste:"K2", stt:["s1"] }, { id:"b", type:"Bureau", rowId:"b", equipe:["u6"] });
w.absRecs = [{ userId:"u4", motif:"Congés", sousMotif:"RTT", creneau:"Matin", com:"retour 14h" }];`;

const SCENES = [
  ["01-planning", FULL + `var m = mount(w, OPTS); ["equipiers","vehicules","chantier","soustraitants"].forEach(m.openPool);`, 900],
  ["02-picker-chantier", FULL + `var m = mount(w, OPTS); click(m.cell("chantier","chantiers",0));`, 700],
  ["03-affichage-tv", FULL + `w.isDisplay = true; mount(w, OPTS);`, 900],
  ["05-indispo", FULL + `w.indispo = [{ veh:"v1", debut:new Date(2027,2,1,14), fin:new Date(2027,2,20,8) }, { veh:"v2", debut:new Date(2027,2,1), fin:new Date(2027,2,9,8) }, { veh:"v4", debut:new Date(2027,2,9,10), fin:new Date(2027,2,9,12) }];
var m = mount(w, OPTS); m.openPool("vehicules");`, 700],
  ["06-indispo-tv", FULL + `w.isDisplay = true; w.indispo = [{ veh:"v1", debut:new Date(2027,2,1,14), fin:new Date(2027,2,20,8) }, { veh:"v3", debut:new Date(2027,2,9,14), fin:new Date(2027,2,12,17) }]; mount(w, OPTS);`, 900],
  ["07-intervention", FULL + `w.indispo = [{ veh:"v1", debut:new Date(2027,2,9,14), fin:new Date(2027,2,9,14), dispo:true, titre:"Révision annuelle complète et passage aux mines" }, { veh:"v2", debut:new Date(2027,2,1), fin:new Date(2027,2,20,8), titre:"Remplacement embrayage" }, { veh:"v3", debut:new Date(2027,2,9,14), fin:new Date(2027,2,9,14), titre:"Vidange" }];
var m = mount(w, OPTS); m.openPool("vehicules");`, 800],
  ["08-intervention-tv", FULL + `w.isDisplay = true; w.indispo = [{ veh:"v1", debut:new Date(2027,2,9,10), fin:new Date(2027,2,9,12), dispo:true, titre:"Contrôle technique" }, { veh:"v3", debut:new Date(2027,2,1), fin:new Date(2027,2,20,8), titre:"Remplacement embrayage" }]; mount(w, OPTS);`, 900],
  ["04-vide", `var w = world(); w.plan = []; mount(w, OPTS);`, 700],
];

const wrap = (name, file) => {
  const out = path.join(TMP, name + ".js");
  fs.writeFileSync(out, "window." + name + " = " + fs.readFileSync(path.join(ROOT, file), "utf8") + "\n;");
  return out;
};
const scripts = [path.join(__dirname, "..", "tests", "harness.js"), wrap("initializeFn", "initialize4.js"), wrap("updateFn", "update4.js")];
let failed = 0;
SCENES.filter((s) => !process.argv[2] || s[0].includes(process.argv[2])).forEach(([name, steps, h]) => {
  const page = path.join(TMP, name + ".html");
  fs.writeFileSync(page, '<!DOCTYPE html><html><head><meta charset="utf-8"><style>*{animation:none !important;transition:none !important}body{margin:10px;font-family:-apple-system,sans-serif}'
    + '#err{position:fixed;left:0;bottom:0;background:#c00;color:#fff;font:13px monospace;z-index:999999}</style></head><body><div id="err"></div>'
    + scripts.map((s) => '<script src="file://' + s + '"></script>').join("")
    + "<script>window.onerror=function(m){document.getElementById('err').textContent+='ERREUR : '+m};var OPTS={width:" + W + ",height:" + h + "};"
    + steps + "</script></body></html>");
  const png = path.join(OUT, name + ".png");
  const r = spawnSync(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars", "--allow-file-access-from-files",
    "--screenshot=" + png, "--window-size=" + (W + 20) + "," + (h + 20), "--virtual-time-budget=8000", "file://" + page],
    { encoding: "utf8", timeout: 60000 });
  if (r.status === 0 && fs.existsSync(png)) console.log("  ✓ " + path.relative(process.cwd(), png));
  else { failed++; console.log("  ✗ " + name); }
});
fs.rmSync(TMP, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
