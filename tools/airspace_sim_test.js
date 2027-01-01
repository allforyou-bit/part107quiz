/* node tools/airspace_sim_test.js - every point of every scene and all 9,999 practice sets, against a rule table
   written from the scene descriptions (not from the page's own functions). Also: each Class E floor used in a
   practice point must be one the chart shows (a band or dashed line), or 1,200 ft AGL. */
"use strict";
const A = require("../airspace-sim.js");
const EL = { g: 900, e7: 650, es: 1250, d: 400, c: 1000, b: 600 }, SEVEN = { g: -1, e7: 6, es: 7.5, d: 8, c: 13, b: 22.5 };
let bad = 0, n = 0;
const fail = (...a) => { if (bad++ < 10) console.log("FAIL", ...a); };
function ref(k, r, h) {
  const m = EL[k] + h;
  if (k === "b" && m <= 10000 && (r <= 6 || (r <= 13 && m >= 2500) || (r <= 20 && m >= 4000))) return "B";
  if (k === "c" && m <= 5000 && (r <= 5 || (r <= 10 && m >= 2200))) return "C";
  if (k === "d" && r <= 4.5 && m <= 2900) return "D";
  if (k === "es" && r <= 4) return "E";
  return h >= (r <= SEVEN[k] ? 700 : 1200) ? "E" : "G";
}
const ring = { b: [20, 10000], c: [10, 5000], d: [4.5, 2900] };
for (const k of A.KEYS) {
  const s = A.SCENES[k];
  if (s.e[s.e.length - 1][1] !== 1200) fail(k, "the undrawn outer Class E floor must be 1,200 ft");
  for (let r = 0; r <= s.R; r += 0.25) for (let h = 0; h <= s.top; h += 50) {
    n++;
    const a = A.at(s, r, h), w = A.why(s, r, h), t = ref(k, r, h);
    if (a.k !== t) fail(k, r, h, a.k, "want", t);
    if (A.needsAuth(a) !== ("BCD".includes(t) || (k === "es" && r <= 4))) fail("authorization", k, r, h);
    const above = ring[k] && r <= ring[k][0] && EL[k] + h > ring[k][1];
    if (!!above !== / stops at /.test(w)) fail("explanation above the ceiling", k, r, h, w);
    if (!w.includes("Class " + t) && !(k === "es" && t === "E")) fail("explanation", k, r, h, w);
  }
}
const mix = {}, au = [0, 0];
for (let i = 1; i <= 9999; i++) {
  const S = A.makeSet(i);
  if (JSON.stringify(S) !== JSON.stringify(A.makeSet(i)) || S.length !== 10 || S.filter(p => p.h > 400).length !== 3) fail("set", i);
  for (const p of S) {
    n++;
    if (!A.clear(A.SCENES[p.s], p.r, p.h)) fail("too close to a boundary", i, p);
    const a = A.at(A.SCENES[p.s], p.r, p.h); mix[a.k] = (mix[a.k] || 0) + 1;
    if (p.h <= 400) au[+A.needsAuth(a)]++;
  }
}
console.log(n, "points,", bad, "failures; classes", mix, "authorization no/yes", au);
process.exit(bad ? 1 : 0);
