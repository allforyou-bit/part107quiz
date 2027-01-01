/* Airspace simulator for airspace-simulator.html: made-up airports, a chart view and a side view.
   Altitudes are whole feet, distances nautical miles. Stores nothing; sends GA4 counts only
   (sim_start, mode_change, practice_finished). */
(function (root) {
  "use strict";
  /* vol: class, inner and outer radius (NM), floor and ceiling (ft MSL, inclusive; floor null = surface).
     e: [radius, Class E floor in ft AGL] from the centre outward; the last one runs to the edge. */
  var SCENES = {
    g: { name: "Open country", elev: 900, R: 10, top: 3000, tower: null, vol: [], e: [[99, 1200]], start: [2, 300],
      note: "No magenta shading and no airport: Class E starts at 1,200 ft AGL here, with Class G below it." },
    e7: { name: "Small airport, no tower", elev: 650, R: 10, top: 3000, tower: false, vol: [], e: [[6, 700], [99, 1200]], start: [2, 300],
      note: "Inside the fuzzy magenta band, Class E starts at 700 ft AGL. Below that is Class G, all the way down to the runway." },
    es: { name: "No tower, Class E to the surface", elev: 1250, R: 10, top: 3000, tower: false, vol: [], e: [[4, 0], [7.5, 700], [99, 1200]], start: [2, 300],
      note: "The dashed magenta line marks Class E that starts at the surface. There is no tower, and a drone still needs authorization." },
    d: { name: "Control tower, Class D", elev: 400, R: 11, top: 4000, tower: true, vol: [["D", 0, 4.5, null, 2900]], e: [[8, 700], [99, 1200]], start: [2, 300],
      note: "The dashed blue line is Class D. [29] is its ceiling: 2,900 ft MSL, which is 2,500 ft above this airport." },
    c: { name: "Class C airport", elev: 1000, R: 15, top: 6000, tower: true, vol: [["C", 0, 5, null, 5000], ["C", 5, 10, 2200, 5000]], e: [[13, 700], [99, 1200]], start: [7, 300],
      note: "Solid magenta lines are Class C. The inner circle goes down to the surface. The outer shelf starts at 2,200 ft MSL, 1,200 ft above this airport." },
    b: { name: "Class B airport", elev: 600, R: 24, top: 12000, tower: true, vol: [["B", 0, 6, null, 10000], ["B", 6, 13, 2500, 10000], ["B", 13, 20, 4000, 10000]], e: [[22.5, 700], [99, 1200]], start: [9, 300],
      note: "Solid blue lines are Class B, in layers that step up with distance. Only the inner circle reaches the surface. The fuzzy magenta band around them shows that Class E starts at 700 ft AGL inside it." }
  };
  var KEYS = ["g", "e7", "es", "d", "c", "b"];
  function num(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function eFloor(s, r) { for (var i = 0; i < s.e.length; i++) if (r <= s.e[i][0]) return s.e[i][1]; return 1200; }
  /* what is at distance r (NM) and height agl (ft) */
  function at(s, r, agl) {
    r = Math.abs(r);
    var msl = s.elev + agl, i, v, f = eFloor(s, r);
    for (i = 0; i < s.vol.length; i++) {
      v = s.vol[i];
      if (r >= v[1] && r <= v[2] && (v[3] === null || msl >= v[3]) && msl <= v[4]) return { k: v[0], floor: v[3], ceil: v[4], surface: v[3] === null, msl: msl };
    }
    if (agl >= f) return { k: "E", floor: f === 0 ? null : s.elev + f, agl: f, ceil: null, surface: f === 0, msl: msl };
    return { k: "G", floor: null, ceil: s.elev + f, agl: f, surface: false, msl: msl };
  }
  function needsAuth(a) { return a.k === "B" || a.k === "C" || a.k === "D" || (a.k === "E" && a.surface); }
  function why(s, r, agl) {
    var a = at(s, r, agl), t, over = null;
    s.vol.forEach(function (v) { if (Math.abs(r) >= v[1] && Math.abs(r) <= v[2] && a.msl > v[4]) over = v; });
    if (a.k === "G") t = "Class E starts at " + num(a.agl) + " ft AGL here, and nothing else reaches down this far, so " + num(agl) + " ft AGL is Class G.";
    else if (a.k === "E" && over) t = "Class " + over[0] + " stops at " + num(over[4]) + " ft MSL here. This point is at " + num(a.msl) + " ft MSL (" + num(agl) + " ft AGL plus the " + num(s.elev) + " ft ground), above it, so it is in Class E.";
    else if (a.k === "E") t = a.surface ? "The dashed magenta line marks Class E that starts at the surface." : "Class E starts at " + num(a.agl) + " ft AGL here, and this point is above that floor and outside Class B, C and D.";
    else t = "This part of Class " + a.k + " runs from " + (a.floor === null ? "the surface" : num(a.floor) + " ft MSL") + " to " + num(a.ceil) + " ft MSL. The point is at " + num(a.msl) + " ft MSL (" + num(agl) + " ft AGL plus the " + num(s.elev) + " ft ground).";
    s.vol.forEach(function (v) {
      if (Math.abs(r) >= v[1] && Math.abs(r) <= v[2] && v[3] !== null && a.msl < v[3]) t += " The Class " + v[0] + " shelf is overhead: its floor is " + num(v[3]) + " ft MSL, " + num(v[3] - a.msl) + " ft higher.";
    });
    return t;
  }

  /* ---------------- drawing */
  var MAG = "#b0246e", BLU = "#1b4f9c", W = 360, MH = 210;
  function circ(r, a) { return '<circle cx="180" cy="' + MH / 2 + '" r="' + r.toFixed(1) + '" fill="none" ' + a + "/>"; }
  function txt(x, y, s, size, c, a) { return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + size + '" fill="' + c + '" text-anchor="' + (a || "middle") + '" font-weight="700">' + s + "</text>"; }
  function halo(x, y, s, size, c) { return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + size + '" fill="' + c + '" text-anchor="middle" font-weight="700" stroke="#fbf7e9" stroke-width="4" paint-order="stroke">' + s + "</text>"; }
  var uid = 0;
  function dot(x, y) { return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="7" fill="#f5a524" stroke="#0a2540" stroke-width="2.5"/><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="1.8" fill="#0a2540"/>'; }
  /* chart view; pt = {x, y} in NM from the airport */
  function chart(s, pt, line) {
    var k = 172 / s.R, cy = MH / 2, id = "as" + (++uid), b = "", i, r, v, a = -2.45, fr;
    b += '<defs><clipPath id="' + id + 'c"><rect width="360" height="' + MH + '"/></clipPath>';
    for (i = 0; i < s.e.length - 1; i++) if (s.e[i][1] === 700) {
      r = s.e[i][0] * k;
      b += '<radialGradient id="' + id + 'g" gradientUnits="userSpaceOnUse" cx="180" cy="' + cy + '" r="' + r.toFixed(1) + '"><stop offset="' + (1 - 20 / r).toFixed(3) + '" stop-color="' + MAG + '" stop-opacity="0"/><stop offset="1" stop-color="' + MAG + '" stop-opacity=".62"/></radialGradient>';
    }
    b += '</defs><g clip-path="url(#' + id + 'c)"><rect width="360" height="' + MH + '" fill="#fbf7e9"/>';
    for (i = 0; i < s.e.length - 1; i++) {
      r = s.e[i][0] * k;
      if (s.e[i][1] === 700) b += '<circle cx="180" cy="' + cy + '" r="' + r.toFixed(1) + '" fill="url(#' + id + 'g)"/>';
      if (s.e[i][1] === 0) b += circ(r, 'stroke="' + MAG + '" stroke-width="2.4" stroke-dasharray="9 5"');
    }
    for (i = s.vol.length - 1; i >= 0; i--) {
      v = s.vol[i]; r = v[2] * k;
      b += circ(r, v[0] === "D" ? 'stroke="' + BLU + '" stroke-width="2.4" stroke-dasharray="9 5"' : 'stroke="' + (v[0] === "B" ? BLU : MAG) + '" stroke-width="3"');
    }
    if (line) b += '<line x1="0" x2="360" y1="' + cy + '" y2="' + cy + '" stroke="#55657a" stroke-dasharray="3 4"/>';
    if (s.tower !== null) {
      v = s.tower ? BLU : MAG;
      b += '<circle cx="180" cy="' + cy + '" r="8" fill="' + v + '"/><line x1="174.5" x2="185.5" y1="' + (cy + 3.5) + '" y2="' + (cy - 3.5) + '" stroke="#fff" stroke-width="2.4"/>' + halo(180, cy + 23, s.elev, 11, v);
    }
    for (i = 0; i < s.vol.length; i++) {
      v = s.vol[i]; fr = v[1] === 0 ? v[2] * 0.62 : (v[1] + v[2]) / 2;
      var x = 180 + fr * k * Math.cos(a), y = cy + fr * k * Math.sin(a) * 0.9;
      if (v[0] === "D") b += '<rect x="' + (x - 13).toFixed(1) + '" y="' + (y - 11).toFixed(1) + '" width="26" height="17" fill="#fbf7e9" stroke="' + BLU + '" stroke-dasharray="4 2"/>' + txt(x, y + 2.5, v[4] / 100, 13, BLU);
      else { fr = v[0] === "B" ? BLU : MAG; b += halo(x, y - 2, v[4] / 100, 12, fr) + '<line x1="' + (x - 11).toFixed(1) + '" x2="' + (x + 11).toFixed(1) + '" y1="' + (y + 1).toFixed(1) + '" y2="' + (y + 1).toFixed(1) + '" stroke="' + fr + '" stroke-width="1.4"/>' + halo(x, y + 13, v[3] === null ? "SFC" : v[3] / 100, 12, fr); }
    }
    b += dot(180 + pt.x * k, cy + pt.y * k) + "</g>";
    /* scale bar: 2 or 5 NM */
    i = s.R > 14 ? 5 : 2;
    b += '<rect x="6" y="' + (MH - 24) + '" width="' + (i * k + 14).toFixed(1) + '" height="20" rx="4" fill="#fff" opacity=".9"/><line x1="12" x2="' + (12 + i * k).toFixed(1) + '" y1="' + (MH - 9) + '" y2="' + (MH - 9) + '" stroke="#0a2540" stroke-width="2"/>' + txt(12 + i * k / 2, MH - 13, i + " NM", 9, "#0a2540");
    return '<svg viewBox="0 0 360 ' + MH + '" role="img" aria-label="Chart view seen from above: ' + s.name + '" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI,Arial,sans-serif">' + b + "</svg>";
  }
  var SH = 230, GY = 206;
  var FILL = { B: "#a9c8f2", C: "#eab3d0", D: "#c6dcf7", E: "#f8e3ee", G: "#e4f0e0" };
  function side(s, r, agl, top) {
    var k = 172 / s.R, ky = (GY - 12) / top, Y = function (h) { return GY - h * ky; }, b = '<rect width="360" height="' + SH + '" fill="' + FILL.E + '"/>', i, v, p = 0, f, w, x, y0, y1;
    for (i = 0; i < s.e.length; i++) {
      w = Math.min(s.e[i][0], s.R * 1.1); f = s.e[i][1];
      if (f) [-1, 1].forEach(function (g) { x = g < 0 ? 180 - w * k : 180 + p * k; b += '<rect x="' + x.toFixed(1) + '" y="' + Y(Math.min(f, top)).toFixed(1) + '" width="' + ((w - p) * k).toFixed(1) + '" height="' + (GY - Y(Math.min(f, top))).toFixed(1) + '" fill="' + FILL.G + '"/>'; });
      p = w;
    }
    for (i = 0; i < s.vol.length; i++) {
      v = s.vol[i]; y1 = Math.max(0, Y(v[4] - s.elev)); y0 = Math.min(GY, Y(v[3] === null ? 0 : v[3] - s.elev));
      if (y0 <= 0) continue;
      (v[1] === 0 ? [[-v[2], v[2]]] : [[-v[2], -v[1]], [v[1], v[2]]]).forEach(function (e) {
        b += '<rect x="' + (180 + e[0] * k).toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + ((e[1] - e[0]) * k).toFixed(1) + '" height="' + (y0 - y1).toFixed(1) + '" fill="' + FILL[v[0]] + '" stroke="' + (v[0] === "C" ? MAG : BLU) + '" stroke-width="1.5"' + (v[0] === "D" ? ' stroke-dasharray="6 4"' : "") + "/>";
        if (y0 - y1 > 24) b += txt(180 + (e[0] + e[1]) / 2 * k, (y0 + y1) / 2 + 5, v[0], 16, "#0a2540");
      });
    }
    /* the 400 ft line, the ground, the class names outside the boxes */
    if (400 * ky > 5) b += '<line x1="0" x2="360" y1="' + Y(400).toFixed(1) + '" y2="' + Y(400).toFixed(1) + '" stroke="#8a4b00" stroke-dasharray="5 4"/>' + txt(356, Y(400) - 3, "400 ft AGL", 9.5, "#8a4b00", "end");
    b += '<rect y="' + GY + '" width="360" height="' + (SH - GY) + '" fill="#b79f7b"/>' + txt(180, SH - 8, "ground " + num(s.elev) + " ft MSL", 11, "#2b2110");
    f = eFloor(s, s.R * 0.93);
    b += txt(14, f >= top ? 20 : Math.max(18, Y(Math.min(top, (f + top) / 2)) + 5), "E", 15, "#0a2540");
    if (f * ky > 15) b += txt(14, Y(f / 2) + 5, "G", 14, "#0a2540");
    b += txt(356, 11, num(top) + " ft AGL", 9.5, "#33445c", "end");
    x = 180 + r * k; y1 = Y(Math.min(agl, top));
    b += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + y1.toFixed(1) + '" y2="' + GY + '" stroke="#0a2540" stroke-dasharray="2 3"/>' + dot(x, Math.max(9, y1));
    return '<svg viewBox="0 0 360 ' + SH + '" role="img" aria-label="Side view: height against distance, ' + s.name + '" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI,Arial,sans-serif">' + b + "</svg>";
  }

  /* ---------------- practice sets: the same number gives the same 10 points everywhere */
  function rng(a) { return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  /* far enough from every boundary that the picture leaves no doubt */
  function clear(s, r, agl) {
    var gap = s.R / 20, ok = r > s.R / 9 && r < s.R * 0.9, msl = s.elev + agl;
    s.e.forEach(function (e) { if (e[0] < 90 && Math.abs(r - e[0]) < gap) ok = false; });
    s.vol.forEach(function (v) { [v[1], v[2]].forEach(function (q) { if (q && Math.abs(r - q) < gap) ok = false; }); [v[3], v[4]].forEach(function (q) { if (q !== null && r <= v[2] + gap && r >= v[1] - gap && Math.abs(msl - q) < 200) ok = false; }); });
    if (Math.abs(agl - eFloor(s, r)) < 150 && eFloor(s, r)) ok = false;
    return ok;
  }
  function makeSet(n) {
    var r = rng(Math.imul(n, 2654435761) ^ 0x107), order = [], out = [], i, j, s, d, h, a, low, t, guard;
    /* each airport with a surface area comes up twice: once inside it, once outside, so neither answer is a safe guess */
    order = ["g", "e7", "es", "es!", "d", "d!", "c", "c!", "b", "b!"];
    for (i = order.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = order[i]; order[i] = order[j]; order[j] = t; }
    low = { }; for (i = 0; i < 3;) { j = Math.floor(r() * 10); if (!low[j]) { low[j] = 1; i++; } }  /* three points above 400 ft */
    for (i = 0; i < 10; i++) {
      j = order[i].charAt(0) === "g" || order[i] === "e7" ? null : order[i].slice(-1) === "!"; order[i] = order[i].replace("!", "");
      s = SCENES[order[i]]; guard = 0;
      do {
        d = Math.round(r() * s.R * 9) / 10; a = (r() - 0.5) * 1.5;
        h = low[i] ? 500 + 100 * Math.floor(r() * (Math.min(s.top, 9000) - 700) / 100) : 50 + 50 * Math.floor(r() * 8);
      } while ((!clear(s, d, h) || (!low[i] && j !== null && needsAuth(at(s, d, h)) !== j) || Math.abs(d * Math.sin(a)) * 172 / s.R > 90 || (s.tower !== null && d * 172 / s.R < 22)) && ++guard < 5000);
      out.push({ s: order[i], r: d, a: a, h: h });
    }
    return out;
  }
  var api = { SCENES: SCENES, KEYS: KEYS, at: at, needsAuth: needsAuth, makeSet: makeSet, clear: clear, why: why, eFloor: eFloor };
  root.Airspace = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;

  document.addEventListener("DOMContentLoaded", function () {
    var app = document.getElementById("as-app");
    if (!app) return;
    var $ = function (i) { return document.getElementById(i); };
    var q = function (k) { var m = location.search.match(new RegExp("[?&]" + k + "=([\\w-]*)")); return m ? m[1] : ""; };
    var lim = function (v) { return Math.min(9999, Math.max(1, parseInt(v, 10) || 1)); };
    var sid = SCENES[q("scene")] ? q("scene") : "d", r = SCENES[sid].start[0], agl = SCENES[sid].start[1], near = false, mode = q("set") ? "practice" : "explore";
    var setNo = q("set") ? lim(q("set")) : 1 + Math.floor(Math.random() * 999), set = [], pos = 0, score = 0, a1 = null, a2 = null, started = false;
    function ga(n, p) { try { if (typeof root.gtag === "function") root.gtag("event", n, { placement: p, source_page: "airspace-simulator" }); } catch (e) { /* never break the page */ } }
    function used() { if (!started) { started = true; ga("sim_start", mode); } }
    function top(s) { return near ? 1500 : s.top; }
    function rule(s, rr, h) {
      var a = at(s, rr, h), need = needsAuth(a), t = "";
      if (h > 400) t += '<p class="as-rule warn"><b>Above 400 ft AGL.</b> Part 107 keeps a drone at or below 400 ft AGL. The exception is flying within 400 ft of a structure, and then no higher than 400 ft above its top (14 CFR 107.51(b)).</p>';
      t += need ? '<p class="as-rule stop"><b>Airspace authorization needed.</b> Class B, C, D and Class E that starts at the surface for an airport need prior ATC authorization (14 CFR 107.41), through LAANC or FAA DroneZone.</p>'
                : '<p class="as-rule go"><b>No airspace authorization needed.</b> This is ' + (a.k === "G" ? "Class G" : "Class E that does not start at the surface") + ". The other Part 107 rules still apply, and so do any TFRs.</p>";
      return t;
    }
    function paintExplore() {
      var s = SCENES[sid], a = at(s, r, agl), R0 = $("as-r"), H = $("as-h");
      $("as-chart").innerHTML = chart(s, { x: r, y: 0 }, true); $("as-side").innerHTML = side(s, r, agl, top(s));
      R0.min = -s.R; R0.max = s.R; R0.value = r; H.max = top(s); H.value = agl;
      R0.setAttribute("aria-valuetext", Math.abs(r) + " nautical miles " + (r < 0 ? "west" : "east")); H.setAttribute("aria-valuetext", num(agl) + " feet above the ground");
      $("as-rl").textContent = Math.abs(r) + " NM " + (r < 0 ? "west" : "east"); $("as-hl").textContent = num(agl) + " ft AGL = " + num(a.msl) + " ft MSL";
      $("as-class").textContent = "Class " + a.k; $("as-class").setAttribute("data-k", a.k);
      $("as-why").textContent = why(s, r, agl); $("as-rules").innerHTML = rule(s, r, agl); $("as-note").textContent = s.note; $("as-rt").textContent = s.tower === null ? "Distance from the centre" : "Distance from the airport";
      $("as-near").setAttribute("aria-pressed", String(near));
      [].forEach.call($("as-scenes").children, function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-s") === sid)); });
    }
    function paintPractice() {
      var p = set[pos], s = SCENES[p.s], a = at(s, p.r, p.h), two = p.h <= 400, done = a1 !== null && (!two || a2 !== null), ok1 = a1 === a.k, ok2 = !two || a2 === needsAuth(a);
      $("as-pcount").textContent = "Set " + setNo + ", point " + (pos + 1) + " of 10. Score " + score + ".";
      $("as-pchart").innerHTML = chart(s, { x: p.r * Math.cos(p.a), y: p.r * Math.sin(p.a) }, false);
      $("as-pq").textContent = "The orange point is " + num(p.h) + " ft above the ground. The ground here is " + num(s.elev) + " ft MSL. Where no dashed line or fuzzy band applies, take Class E as starting at 1,200 ft AGL. Which class of airspace is it in?";
      [].forEach.call($("as-pk").children, function (b) { var k = b.getAttribute("data-k"); b.disabled = a1 !== null; b.className = "as-k" + (a1 === null ? "" : k === a.k ? " right" : k === a1 ? " wrong" : ""); });
      $("as-p2").hidden = !two || a1 === null;
      [].forEach.call($("as-pa").children, function (b) { var v = b.getAttribute("data-v") === "1"; b.disabled = a2 !== null; b.className = "as-k" + (a2 === null ? "" : v === needsAuth(a) ? " right" : v === a2 ? " wrong" : ""); });
      $("as-pf").hidden = !done; $("as-setno").value = setNo;
      $("as-p1f").textContent = a1 === null ? "" : ok1 ? "Correct: Class " + a.k + "." : "Not this time: it is Class " + a.k + ".";
      if (done) {
        $("as-pwhy").textContent = why(s, p.r, p.h); $("as-pside").innerHTML = side(s, p.r, p.h, Math.max(1500, Math.min(s.top, p.h <= 1100 ? 1500 : s.top)));
        $("as-prules").innerHTML = rule(s, p.r, p.h); $("as-pnext").textContent = pos < 9 ? "Next point" : "Start a new set";
        $("as-pfinal").textContent = pos === 9 ? "Set " + setNo + " finished: " + score + " of 10. A point counts when every part is right." : "";
      }
    }
    function paint() {
      var e = mode === "explore"; $("as-explore").hidden = !e; $("as-practice").hidden = e; app.setAttribute("data-mode", mode);
      [].forEach.call($("as-modes").children, function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-m") === mode)); });
      if (e) paintExplore(); else paintPractice();
    }
    function newSet(n) { setNo = n; set = makeSet(n); pos = 0; score = 0; a1 = a2 = null; paint(); }
    function settle() {
      var p = set[pos], a = at(SCENES[p.s], p.r, p.h), two = p.h <= 400;
      if (a1 === null || (two && a2 === null)) return paintPractice();
      if (a1 === a.k && (!two || a2 === needsAuth(a))) score++;
      if (pos === 9) ga("practice_finished", "set");
      paintPractice(); $("as-pnext").focus({ preventScroll: true });
    }
    function link() { return document.querySelector("link[rel=canonical]").href + "?set=" + setNo; }
    $("as-scenes").innerHTML = KEYS.map(function (k) { return '<button type="button" class="as-chip" data-s="' + k + '">' + SCENES[k].name + "</button>"; }).join("");
    $("as-scenes").addEventListener("click", function (e) { var k = e.target.getAttribute("data-s"); if (!k) return; used(); sid = k; r = SCENES[k].start[0]; agl = SCENES[k].start[1]; paint(); });
    $("as-modes").addEventListener("click", function (e) { var k = e.target.getAttribute("data-m"); if (!k || k === mode) return; used(); mode = k; ga("mode_change", mode); paint(); });
    $("as-r").addEventListener("input", function () { r = +this.value; used(); paintExplore(); });
    $("as-h").addEventListener("input", function () { agl = +this.value; used(); paintExplore(); });
    $("as-near").addEventListener("click", function () { near = !near; used(); if (near && agl > 1500) agl = 1500; paintExplore(); });
    $("as-side").addEventListener("click", function (e) {
      var s = SCENES[sid], b = this.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 360, y = (e.clientY - b.top) / b.height * SH;
      r = Math.max(-s.R, Math.min(s.R, Math.round((x - 180) / (172 / s.R) * 4) / 4)); agl = Math.max(0, Math.min(top(s), Math.round((GY - y) / ((GY - 12) / top(s)) / 50) * 50)); used(); paintExplore();
    });
    $("as-pk").addEventListener("click", function (e) { var k = e.target.getAttribute("data-k"); if (!k || a1 !== null) return; used(); a1 = k; settle(); });
    $("as-pa").addEventListener("click", function (e) { var v = e.target.getAttribute("data-v"); if (v === null || a2 !== null) return; used(); a2 = v === "1"; settle(); });
    $("as-pnext").addEventListener("click", function () { if (pos < 9) { pos++; a1 = a2 = null; paint(); } else newSet(setNo % 9999 + 1); $("as-practice").scrollIntoView({ block: "start" }); });
    $("as-load").addEventListener("click", function () { used(); newSet(lim($("as-setno").value)); });
    $("as-link").addEventListener("click", function () {
      var b = this, box = $("as-url"); box.hidden = false; box.value = link(); box.focus(); box.select();
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(box.value).then(function () { b.textContent = "Link copied"; setTimeout(function () { b.textContent = "Copy class link"; }, 2500); }, function () { /* stays selected */ });
    });
    $("as-print").addEventListener("click", function () {
      var old = $("as-sheet"), d = document.createElement("div"); if (old) old.remove(); used(); d.id = "as-sheet";
      d.innerHTML = "<h1>Airspace practice: set " + setNo + "</h1><p>Name: ______________________ Date: ____________. Write the class of airspace at each point. At 400 ft AGL or lower, also write whether Part 107 needs airspace authorization there. Where no dashed line or fuzzy band applies, take Class E as starting at 1,200 ft AGL.</p><div class=\"as-grid\">" +
        set.map(function (p, i) { var s = SCENES[p.s]; return "<div class=\"as-item\"><b>" + (i + 1) + ". " + num(p.h) + " ft AGL, ground " + num(s.elev) + " ft MSL</b>" + chart(s, { x: p.r * Math.cos(p.a), y: p.r * Math.sin(p.a) }, false) + "<p>Class ______" + (p.h <= 400 ? " Authorization? ______" : "") + "</p></div>"; }).join("") +
        "</div><div class=\"as-key\"><h2>Answer key: airspace set " + setNo + "</h2><ol>" + set.map(function (p) { var s = SCENES[p.s], a = at(s, p.r, p.h); return "<li><b>Class " + a.k + (p.h <= 400 ? ", authorization " + (needsAuth(a) ? "needed" : "not needed") : "") + ".</b> " + why(s, p.r, p.h) + "</li>"; }).join("") + "</ol><p>Made-up airports. " + link() + "</p></div>";
      document.body.appendChild(d); document.body.classList.add("as-printing"); window.print();
    });
    window.addEventListener("afterprint", function () { document.body.classList.remove("as-printing"); });
    newSet(setNo); app.setAttribute("data-ready", "1");
  });
})(typeof window !== "undefined" ? window : globalThis);
