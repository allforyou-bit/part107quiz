/* node tools/sectional_sim_test.js [first last] - practice sets of every topic, checked from the picture the student gets.
   Each answer is worked out here from the drawing alone (tick positions, printed figures, colors), with rules written
   separately from the page's own. Every wrong answer must be wrong by the same reading. */
"use strict";
const S = require("../sectional-sim.js");
const from = +process.argv[2] || 1, to = +process.argv[3] || 9999;
let bad = 0, n = 0;
const kinds = {}, place = [0, 0, 0];
const fail = (...a) => { if (bad++ < 15) console.log("FAIL", ...a); };
const ok = (c, ...a) => { n++; if (!c) fail(...a); };
const texts = s => [...s.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)" font-size="([\d.]+)"([^>]*)>(.*?)<\/text>/g)].map(m => ({ x: +m[1], y: +m[2], size: +m[3], at: m[4], t: m[5].replace(/<[^>]+>/g, "") }));
const groups = s => [...s.matchAll(/<g transform="translate\(([-\d.]+) ([-\d.]+)\) scale\(([\d.]+)\)">/g)].map(m => ({ x: +m[1], y: +m[2] }));

/* the coordinates of a named airport, read off the drawing: long lines, one-minute ticks, printed degrees */
function readQuad(pic, name) {
  const tx = texts(pic), main = pic.match(/<path d="M0 ([\d.]+)H360M0 ([\d.]+)H360M([\d.]+) 0V392M([\d.]+) 0V392"/).slice(1).map(Number), [yt, yb, xl, xr] = main;
  const xs = new Set(), ys = new Set(); let m;
  const ticks = pic.match(/<path d="((?:M[-\d.]+ [-\d.]+[VH][-\d.]+)+)" stroke="#1a1a1a" stroke-width="1"\/>/)[1];
  const reV = /M([-\d.]+) ([-\d.]+)V([-\d.]+)/g, reH = /M([-\d.]+) ([-\d.]+)H([-\d.]+)/g;
  while ((m = reV.exec(ticks))) if (+m[2] < yt && +m[3] >= yt - 0.1 && +m[3] < yt + 12) xs.add(+m[1]);
  while ((m = reH.exec(ticks))) if (+m[3] > xl && +m[1] <= xl + 0.1 && +m[1] > xl - 12) ys.add(+m[2]);
  const X = [...xs].sort((a, b) => a - b), Y = [...ys].sort((a, b) => a - b);
  ok(X.filter(x => x > xl + 1 && x < xr - 1).length === 29 && Y.filter(y => y > yt + 1 && y < yb - 1).length === 29, "29 ticks between the lines", name);
  const deg = tx.filter(t => /^\d+°$/.test(t.t)), la = deg.find(t => +t.t.slice(0, -1) < 60), lo = deg.find(t => +t.t.slice(0, -1) > 60);
  const atTop = Math.abs(la.y - yt) < Math.abs(la.y - yb), atLeft = Math.abs(lo.x - xl) < Math.abs(lo.x - xr);
  const lab = tx.find(t => t.t === name), g = groups(pic).filter(p => Math.abs(p.x - lab.x) < 0.2 && lab.y - p.y > 10 && lab.y - p.y < 30)[0];
  const cnt = (arr, a, b) => arr.filter(v => v > Math.min(a, b) + 0.3 && v <= Math.max(a, b) + 0.3).length;
  const down = cnt(Y, yt, g.y), right = cnt(X, xl, g.x);
  const LA = atTop ? parseInt(la.t) * 60 - down : parseInt(la.t) * 60 + (30 - down), LO = atLeft ? parseInt(lo.t) * 60 - right : parseInt(lo.t) * 60 + (30 - right);
  const f = (v, h) => `${Math.floor(v / 60)}°${String(v % 60).padStart(2, "0")}'${h}`;
  return f(LA, "N") + ", " + f(LO, "W");
}
/* the data block as printed: lines of text in reading order, with the circled C and stars put back */
function readBlockPic(pic) {
  const b = pic.slice(pic.lastIndexOf("</g>")), it = texts(b).map(t => ({ x: t.x, y: t.y, t: t.t }));
  for (const m of b.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="[\d.]+" fill="#\w+"\/><text[^>]*>C<\/text>/g)) it.push({ x: +m[1], y: +m[2] + 6, t: "(C)" });
  for (const m of b.matchAll(/<polygon points="([\d.]+),([\d.]+) [^"]*" fill="(#0b5c86|#7d1f4b)"/g)) it.push({ x: +m[1], y: +m[2] + 14, t: "(*)" });
  const rows = [];
  it.filter(t => t.t !== "C").sort((p, q) => p.y - q.y).forEach(t => { const r = rows.find(w => Math.abs(w.y - t.y) < 9); if (r) r.i.push(t); else rows.push({ y: t.y, i: [t] }); });
  const L = rows.map(r => r.i.sort((p, q) => p.x - q.x).map(t => t.t).join(" "));
  const d = L.find(l => /^\d+ (L|\*L|-) \d+( |$)/.test(l)), o = d.match(/^(\d+) (L|\*L|-) (\d+)(?: ([\d.]+))?( \(C\))?/);
  const ct = L.find(l => /^CT - /.test(l)), blue = /#0b5c86/.test(b);
  const before = L.map(l => l.match(/([\d.]+)(?: \(\*\))? \(C\)/)).filter(Boolean).map(m => m[1]);
  return { el: +o[1], l: o[2], len: +o[3], ct: ct && ct.match(/([\d.]+)/)[1], part: !!ct && ct.includes("(*)"), ctaf: before, blue, lines: L };
}
const num = v => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
function towersPic(pic) {
  const t = texts(pic), m = t.filter(x => /^\d+$/.test(x.t)), h = t.filter(x => /^\(\d+\)$/.test(x.t));
  return m.map(a => ({ m: +a.t, h: +h.find(b => Math.abs(b.x - a.x) < 1).t.slice(1, -1) }));
}
const A = {
  read: (q) => readQuad(q.p, q.q.match(/of (\w+)\?/)[1]),
  find: (q) => { const w = q.q.match(/at (.*)\?/)[1], hits = q.o.filter(a => readQuad(q.p, a) === w); ok(hits.length === 1, "one airport at", w, hits); return hits[0]; },
  elev: (q) => num(readBlockPic(q.p).el) + " ft MSL",
  rwy: (q) => { const L = readBlockPic(q.p).len * 100; ok(q.o.filter(t => Math.abs(parseInt(t.replace(/,/g, "")) - L) < 200).length === 1, "one length near the charted one", q.o); return num(L) + " ft"; },
  ctaf: (q) => { const b = readBlockPic(q.p); ok(b.ctaf.length === 1, "one circled C", b.lines); return b.ctaf[0]; },
  twr: (q) => { const b = readBlockPic(q.p); ok(b.blue === !!b.ct, "color and CT agree", b.lines); return !b.ct ? "No control tower" : b.part ? "A tower that is open part of the time" : "A tower that is not marked part-time"; },
  lit: (q) => ({ "-": "There are no runway edge lights", L: "They are on from sunset to sunrise", "*L": "They have a limitation listed in the Chart Supplement" })[readBlockPic(q.p).l],
  msl: (q) => num(readBlockPic(q.p).el + 400) + " ft MSL",
  agl: (q) => num(towersPic(q.p)[0].h) + " ft",
  top: (q) => num(towersPic(q.p)[0].m) + " ft MSL",
  base: (q) => { const t = towersPic(q.p)[0]; return num(t.m - t.h) + " ft MSL"; },
  lim: (q) => num(towersPic(q.p)[0].m + 400) + " ft MSL",
  tallest: (q) => { const t = towersPic(q.p).sort((a, b) => b.h - a.h); ok(t.length === 3 && t[0].h > t[1].h && t[0].m < Math.max(t[1].m, t[2].m), "three towers, MSL misleads", t); return `The one marked ${t[0].m} (${t[0].h})`; },
  sym: (q) => { const c = S.CARDS.filter(x => S.cardPic(x) === q.p); ok(c.length === 1, "one card with this picture"); return c[0].n; }
};
/* symbol cards: no wrong answer may be another card's meaning that the same picture could carry */
const names = new Set(S.CARDS.map(c => c.n));
ok(names.size === S.CARDS.length && new Set(S.CARDS.map(c => c.p)).size === S.CARDS.length, "cards are distinct");
for (const c of S.CARDS) { ok(c.bad.length === 3 && !c.bad.includes(c.n) && new Set(c.bad).size === 3, "card", c.id); ok(!/—|;/.test(c.n + c.t), "punctuation", c.id); }
for (let i = from; i <= to; i++) for (const t of Object.keys(S.TOPICS)) {
  if (i > 400 && t !== "mix" && i % 9) continue;
  const q = S.makeSet(t, i);
  ok(q.length === 10, "ten questions", t, i);
  if (i % 50 === 0) ok(JSON.stringify(q) === JSON.stringify(S.makeSet(t, i)), "same number, same set", t, i);
  const syms = q.filter(x => x.t === "sym").map(x => x.p); ok(new Set(syms).size === syms.length, "symbol repeated", t, i);
  for (const x of q) {
    kinds[x.t] = (kinds[x.t] || 0) + 1; place[x.right]++;
    const a = A[x.t](x);
    ok(new Set(x.o).size === 3, "three different answers", t, i, x.o);
    ok(x.o[x.right] === a, t, i, x.t, "page says", x.o[x.right], "picture says", a);
    ok(!/undefined|NaN|\{|\}/.test(x.q + x.why + x.o.join()), "text", x.why);
    if (x.pf) ok(x.pf.includes(a.split(", ")[0]) || x.t === "find", "answer shown on the chart", t, i);
  }
}
console.log(from + "-" + to, n, "checks,", bad, "failures", JSON.stringify(kinds), "answer A/B/C", place.join("/"));
process.exit(bad ? 1 : 0);
