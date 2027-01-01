/* Sectional chart practice for sectional-chart-symbols-quiz.html: made-up charts, drawn here.
   Symbols follow the FAA Aeronautical Chart Users' Guide (effective July 9, 2026), pages 11-36.
   Elevations are whole feet, positions whole minutes. Stores nothing; sends GA4 counts only
   (sim_start, mode_change, practice_finished). */
(function (root) {
  "use strict";
  var MAG = "#7d1f4b", BLU = "#0b5c86", INK = "#1a1a1a", LAND = "#dcebcf", YEL = "#f6e04a", WAT = "#a9d3ea";
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function f1(n) { return (Math.round(n * 10) / 10).toString(); }
  function rng(a) { return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------------- drawing pieces; every piece is drawn around x, y at scale k */
  function T(x, y, s, size, c, o) { o = o || {}; return '<text x="' + f1(x) + '" y="' + f1(y) + '" font-size="' + f1(size) + '" fill="' + c + '" text-anchor="' + (o.a || "middle") + '" font-weight="' + (o.w || 700) + '"' + (o.i ? ' font-style="italic"' : "") + ' stroke="' + (o.bg || LAND) + '" stroke-width="' + f1(size * 0.28) + '" stroke-linejoin="round" paint-order="stroke"' + (o.r ? ' transform="rotate(' + o.r + " " + f1(x) + " " + f1(y) + ')"' : "") + ">" + s + "</text>"; }
  function G(x, y, k, s) { return '<g transform="translate(' + f1(x) + " " + f1(y) + ") scale(" + k + ')">' + s + "</g>"; }
  function star(x, y, r, c, full) { var p = "", i, a, q; for (i = 0; i < 10; i++) { a = -Math.PI / 2 + i * Math.PI / 5; q = i % 2 ? r * 0.42 : r; p += f1(x + q * Math.cos(a)) + "," + f1(y + q * Math.sin(a)) + " "; } return '<polygon points="' + p + '" fill="' + (full ? c : "#fff") + '" stroke="' + c + '" stroke-width="1.1"/>'; }
  /* airport symbol. s: hard (filled, white runway), soft (open circle), long (runway outline), R H U F X (letter in a circle), sea */
  function apt(a) {
    var c = a.tw ? BLU : MAG, b = "", d = (a.rw || 18) * 10;
    if (a.fuel) b += '<path d="M0-13V13M-13 0H13" stroke="' + c + '" stroke-width="4"/>';
    if (a.s === "hard") b += '<circle r="9.5" fill="' + c + '"/><line y1="-6" y2="6" stroke="#fff" stroke-width="2.6" transform="rotate(' + d + ')"/>';
    else if (a.s === "long") b += '<g transform="rotate(' + d + ')"><rect x="-3.2" y="-16" width="6.4" height="32" fill="#fff" stroke="' + c + '" stroke-width="2.6"/></g><g transform="rotate(' + (d + 60) + ')"><rect x="-3.2" y="-10" width="6.4" height="20" fill="#fff" stroke="' + c + '" stroke-width="2.6"/></g>';
    else if (a.s === "sea") b += '<path d="M0-7V10M-5-3H5M-8 4C-7 9-3 10 0 10S7 9 8 4" fill="none" stroke="' + c + '" stroke-width="2.2"/><circle cy="-9" r="2.4" fill="none" stroke="' + c + '" stroke-width="1.8"/>';
    else { b += '<circle r="9" fill="' + (a.s === "soft" && a.fuel ? "#fff" : "none") + '" stroke="' + c + '" stroke-width="2.2"/>'; if (a.s === "X") b += '<path d="M-8-8L8 8M8-8L-8 8" stroke="' + c + '" stroke-width="1.8"/>'; else if (a.s !== "soft") b += '<text y="4.6" font-size="13" font-weight="600" text-anchor="middle" fill="' + c + '">' + a.s + "</text>"; }
    if (a.beacon) b += star(0, a.fuel ? -19 : a.s === "long" ? -23 : -16, 5.4, c);
    return b;
  }
  /* obstruction. o: tall (1,000 ft AGL or higher), group, rays (high-intensity lights), wt (wind turbine) */
  function mast(x) { return '<path d="M' + (x - 5) + " 8L" + x + "-5L" + (x + 5) + ' 8" fill="none" stroke="' + BLU + '" stroke-width="2.7"/>'; }
  function tower(o) {
    var b = "";
    if (o.wt) b = '<path d="M0 10V-4M0-4L0-15M0-4L-9 1M0-4L9 1" stroke="' + BLU + '" stroke-width="1.9" fill="none"/>';
    else if (o.tall) b = '<path d="M0-16V4M0-2C0 3-3 7-7 9M0-2C0 3 3 7 7 9" stroke="' + BLU + '" stroke-width="2.8" fill="none"/>' + (o.group ? mast(-9) : "");
    else b = o.group ? mast(-4) + mast(4) : mast(0);
    if (!o.wt) (o.group ? (o.tall ? [0, -9] : [-4, 4]) : [0]).forEach(function (x) { b += '<circle cx="' + x + '" cy="8" r="1.7" fill="' + BLU + '"/>'; });
    if (o.rays) { var y = o.tall || o.wt ? -18 : -9; b += '<path d="M0 ' + (y - 2) + "V" + (y - 8) + "M-4 " + y + "L-8 " + (y - 6) + "M4 " + y + "L8 " + (y - 6) + "M-6 " + (y + 4) + "L-12 " + (y + 2) + "M6 " + (y + 4) + "L12 " + (y + 2) + '" stroke="' + BLU + '" stroke-width="1.5"/>'; }
    return b;
  }
  function flag() { return '<rect x="-3" y="-3" width="6" height="6" fill="' + INK + '"/><path d="M0 0L7-22" stroke="' + MAG + '" stroke-width="1.5"/><path d="M7-22Q12-26 20-18Q12-18 5-15Z" fill="' + MAG + '"/>'; }
  function chute() { return '<path d="M-10-3A10 10 0 0 1 10-3Z" fill="#fff" stroke="' + MAG + '" stroke-width="1.7"/><path d="M-10-3L-2 9M10-3L2 9M-3.5-3L-1 9M3.5-3L1 9" stroke="' + MAG + '" stroke-width="1.1"/><rect x="-2.5" y="8" width="5" height="5" fill="' + MAG + '"/>'; }
  function dia(t) { return '<path d="M-25 13Q2 11 26-8Q12 9-1 12L-9 17L-8 12.6Z" fill="' + MAG + '" stroke="' + MAG + '" stroke-width=".8"/><path d="M0-13L11 0L0 13L-11 0Z" fill="#fff" stroke="' + MAG + '" stroke-width="1.6"/><text y="4" font-size="' + (t.length > 1 ? 9 : 12) + '" font-weight="700" text-anchor="middle" fill="' + MAG + '">' + t + "</text>"; }
  function mef(x, y, n, k) { return '<text x="' + f1(x) + '" y="' + f1(y) + '" fill="' + BLU + '" font-weight="800" text-anchor="middle" font-size="' + 30 * k + '">' + Math.floor(n / 10) + '<tspan font-size="' + 20 * k + '" dy="' + -8 * k + '">' + n % 10 + "</tspan></text>"; }
  function teeth(w, h, c) { var i, d = ""; for (i = 2; i < w; i += 4) d += "M" + i + " 0V7M" + i + " " + h + "V" + (h - 7); for (i = 2; i < h; i += 4) d += "M0 " + i + "H7M" + w + " " + i + "H" + (w - 7); return '<rect width="' + w + '" height="' + h + '" fill="none" stroke="' + c + '" stroke-width="1.6"/><path d="' + d + '" stroke="' + c + '" stroke-width=".9"/>'; }
  function cc(x, y, r, c) { return '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + r + '" fill="' + c + '"/><text x="' + f1(x) + '" y="' + f1(y + r * 0.62) + '" font-size="' + f1(r * 1.7) + '" font-weight="800" text-anchor="middle" fill="#fff">C</text>'; }
  function svg(w, h, label, b, bg) { return '<svg viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="' + label + '" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI,Arial,sans-serif"><rect width="' + w + '" height="' + h + '" fill="' + (bg || LAND) + '"/>' + b + "</svg>"; }

  /* ---------------- airport data block, line by line: [text, italic] pieces; {c:1} is the circled C, {s:1} the star */
  function fq(n) { return n.toFixed(3).replace(/0{1,2}$/, ""); }
  var CC = '<span class="sc-cc">C</span>';
  function light(a) { return a.l === 0 ? "-" : a.l === 1 ? "L" : "*L"; }
  function block(a) {
    var L = [], el = [[String(a.el), 1], [light(a)], [String(a.len)]];
    if (a.pvt) L.push([["(Pvt)"]]);
    L.push([[a.n]]);
    if (a.tw) { L.push(a.tw === 2 ? [["CT - " + fq(a.ct)], { s: 1 }, { c: 1 }] : [["CT - " + fq(a.ct)]]); if (a.atis) L.push([["ATIS " + fq(a.atis)]]); }
    else if (a.wx) L.push([["AWOS-3 " + fq(a.wx)]]);
    if (a.uni) el.push([fq(a.uni), 1]);
    if (!a.tw && a.uni) el.push({ c: 1 });
    L.push(el);
    if (a.rp) L.push([["RP " + a.rp]]);
    return L;
  }
  function drawBlock(a, x, y, size) {
    var c = a.tw ? BLU : MAG, b = "", W = function (p) { return p.c || p.s ? size * 1.15 : p[0].length * size * 0.56 + size * 0.34; };
    block(a).forEach(function (l, i) {
      var w = l.reduce(function (s, p) { return s + W(p); }, 0), q = x - w / 2, yy = y + i * size * 1.2;
      l.forEach(function (p) { var m = q + W(p) / 2; b += p.c ? cc(m, yy - size * 0.34, size * 0.48, c) : p.s ? star(m, yy - size * 0.34, size * 0.45, c, 1) : T(m, yy, p[0], size, c, { i: p[1] }); q += W(p); });
    });
    return b;
  }
  /* what each piece of the block says: [as printed, meaning] */
  function readBlock(a) {
    var R = [], rw = a.len * 100;
    if (a.beacon) R.push(["Star above", "The airport beacon, on from sunset to sunrise."]);
    if (a.fuel) R.push(["Marks around", "Four small marks around the circle: fuel is available."]);
    if (a.s === "R") R.push(["R in a circle", "A restricted or private field."]);
    if (a.pvt) R.push(["(Pvt)", "Private: not open to the public, charted as a landmark. Aircraft still use it."]);
    R.push([a.n, "Airport name. " + (a.tw ? "Blue: this airport has a control tower." : "Magenta: this airport has no control tower.")]);
    if (a.tw) R.push(["CT - " + fq(a.ct) + (a.tw === 2 ? " \u2605" : ""), "Control tower frequency." + (a.tw === 2 ? " The star means the tower works part-time." : "")]);
    if (a.tw === 2) R.push([CC, "The frequency before it is the CTAF, used when the tower is closed."]);
    if (a.atis) R.push(["ATIS " + fq(a.atis), "Recorded airport information and weather."]);
    if (a.wx) R.push(["AWOS-3 " + fq(a.wx), "Automated weather report. You listen to it; it is not the CTAF."]);
    R.push([String(a.el), "Airport elevation: " + num(a.el) + " ft MSL, the highest point of the usable landing area."]);
    R.push([light(a), a.l === 0 ? "A dash in this place: no runway edge lights." : a.l === 1 ? "Runway edge lights on from sunset to sunrise." : "Runway lights have a limitation, such as part-time or pilot-controlled. Check the Chart Supplement."]);
    R.push([String(a.len), "Longest runway in hundreds of feet: about " + num(rw) + " ft."]);
    if (a.uni) R.push([fq(a.uni) + (a.tw ? "" : " " + CC), a.tw ? "UNICOM, the airport's advisory station." : "The CTAF: the circled C follows it. Listen here for aircraft near the airport."]);
    if (a.rp) R.push(["RP " + a.rp, "Right traffic pattern for runway " + a.rp + ": aircraft landing on it make right turns. Left turns are the standard when no right pattern is listed."]);
    return R;
  }

  /* ---------------- the quadrangle: 30 minutes each way, one whole-degree label on each axis */
  var GW = 360, GH = 392, X0 = 57, Y0 = 36, MX = 8.2, MY = 10.6, X1 = X0 + 30 * MX, Y1 = Y0 + 30 * MY;
  /* q: {la, lo, top, left}. la = the whole latitude labelled, on the top line if top, otherwise on the bottom line;
     lo = the whole west longitude labelled, on the left line if left, otherwise on the right line. x, y are minutes from the top left corner. */
  function total(q, x, y) { return { la: q.top ? q.la * 60 - y : q.la * 60 + 30 - y, lo: q.left ? q.lo * 60 - x : q.lo * 60 + 30 - x }; }
  function dm(t, h) { return Math.floor(t / 60) + "\u00B0" + ("0" + t % 60).slice(-2) + "'" + h; }
  function co(p) { return dm(p.la, "N") + ", " + dm(p.lo, "W"); }
  function px(x) { return X0 + x * MX; }
  function py(y) { return Y0 + y * MY; }
  function grid(q) {
    var d = "", i, n, b;
    for (i = -7; i <= 37; i++) { n = i % 10 === 0 ? 7 : i % 5 === 0 ? 8 : 4.4; [Y0, Y1].forEach(function (y) { var x = px(i); if (x > 0 && x < GW) d += "M" + f1(x) + " " + f1(y - n) + "V" + f1(i % 10 ? y : y + n); }); }
    for (i = -4; i <= 34; i++) { n = i % 10 === 0 ? 7 : i % 5 === 0 ? 8 : 4.4; [X0, X1].forEach(function (x) { var y = py(i); if (y > 0 && y < GH) d += "M" + f1(i % 10 ? x : x - n) + " " + f1(y) + "H" + f1(x + n); }); }
    b = '<path d="M0 ' + Y0 + "H" + GW + "M0 " + Y1 + "H" + GW + "M" + X0 + " 0V" + GH + "M" + X1 + " 0V" + GH + '" stroke="' + INK + '" stroke-width="1.1"/><path d="' + d + '" stroke="' + INK + '" stroke-width="1"/>';
    b += T(q.left ? 28 : X1 + 39, (q.top ? Y0 : Y1) + 19, q.la + "\u00B0", 18, INK, { w: 600 });
    b += T((q.left ? X0 : X1) + 21, q.top ? 17 : Y1 + 20, q.lo + "\u00B0", q.lo > 99 ? 15 : 17, INK, { w: 600, r: -90 });
    return b;
  }
  /* dashed lines from a point to the labelled lines' ticks, with the minutes counted */
  function readLines(q, x, y) {
    var gx = q.left ? X0 : X1, gy = q.top ? Y0 : Y1, p = total(q, x, y), c = "#b34700";
    return '<path d="M' + f1(px(x)) + " " + f1(py(y)) + "H" + f1(gx) + "M" + f1(px(x)) + " " + f1(py(y)) + "V" + f1(gy) + '" stroke="' + c + '" stroke-width="2" stroke-dasharray="5 3"/>' +
      '<circle cx="' + f1(gx) + '" cy="' + f1(py(y)) + '" r="4" fill="' + c + '"/><circle cx="' + f1(px(x)) + '" cy="' + f1(gy) + '" r="4" fill="' + c + '"/>' +
      T(q.left ? gx - 5 : gx + 9, q.top ? Math.max(py(y) - 7, Y0 + 36) : Math.min(py(y) - 7, Y1 - 4), dm(p.la, "N"), 12, c, { a: q.left ? "end" : "start", bg: "#fff" }) + T(q.left ? Math.max(116, px(x)) : Math.max(34, Math.min(282, px(x))), q.top ? gy - 14 : gy + 22, dm(p.lo, "W"), 12, c, { bg: "#fff" });
  }
  function quadChart(q, show) {
    var b = '<path d="M-5 ' + (Y0 + q.riv) + "C90 " + (Y0 + q.riv + 50) + " 200 " + (Y0 + q.riv - 30) + " 365 " + (Y0 + q.riv + 40) + '" fill="none" stroke="' + WAT + '" stroke-width="4"/>' + grid(q) + mef(px(q.m[0]), py(q.m[1]), q.mef, 0.9);
    q.a.forEach(function (a) { b += G(px(a.x), py(a.y), 0.72, apt(a)) + T(px(a.x), py(a.y) + 20, a.n, 11.5, a.tw ? BLU : MAG); });
    if (show) b += readLines(q, show.x, show.y);
    return svg(GW, GH, "Made-up chart: one 30-minute quadrangle with latitude and longitude lines and three airports", b);
  }

  /* ---------------- single-subject pictures */
  function aptPic(a) { return svg(360, 190, "Chart symbol and data block of a made-up airport", '<path d="M-5 150C80 110 120 185 365 160" fill="none" stroke="' + WAT + '" stroke-width="4"/>' + G(62, 88, 1.9, apt(a)) + drawBlock(a, 228, 100 - block(a).length * 11 + 8, 18)); }
  function towPic(ts) { var n = ts.length, w = 360 / n; return svg(360, 130, "Obstructions on a made-up chart", '<path d="M-5 112L365 94" stroke="#8b8b80" stroke-width="3"/>' + ts.map(function (t, i) { var x = w * i + w / 2; return G(x - 30, 62, 1.9, tower(t)) + T(x + 24, 54, t.m, 18, BLU, { i: 1, w: 600 }) + T(x + 24, 75, "(" + t.h + ")", 16, BLU, { w: 600 }) + (t.uc ? T(x + 24, 94, "UC", 14, BLU) : ""); }).join("")); }

  /* ---------------- symbol cards: id, group, name, meaning, words people type, picture, wrong answers */
  var CARDS = [];
  function C(id, g, name, note, find, pic, bad) { CARDS.push({ id: id, g: g, n: name, t: note, f: find, p: pic, bad: bad }); }
  function big(s, c, o) { return T(0, 7, s, 20, c, o); }
  C("blue", "Airports", "Airport with a control tower", "Blue symbol and blue data mean a control tower. Magenta means none.", "blue airport circle tower", apt({ s: "hard", tw: 1, rw: 9 }), ["Airport without a control tower", "Military airport, closed to civil aircraft", "Airport with a seaplane base"]);
  C("mag", "Airports", "Airport without a control tower", "Magenta symbol and magenta data mean no control tower. Pilots talk to each other on the CTAF.", "magenta airport circle non-towered uncontrolled", apt({ s: "hard", rw: 4 }), ["Airport with a control tower", "Abandoned airport, kept as a landmark", "Private heliport"]);
  C("long", "Airports", "Airport with a hard-surfaced runway longer than 8,069 ft, or some with several shorter ones", "The runways are drawn as a pattern without a circle.", "runway outline no circle long 8069 runway length", apt({ s: "long", tw: 1, rw: 3 }), ["Airport under construction", "Airport whose runways are all closed", "Airport with runways shorter than 1,500 ft"]);
  C("soft", "Airports", "Airport without a hard-surfaced runway of 1,500 ft or more", "An open circle: the runway is not hard-surfaced, or it is hard-surfaced but shorter than 1,500 ft.", "open circle empty grass dirt soft", apt({ s: "soft" }), ["Airport that is permanently closed", "Heliport", "Airport with a hard-surfaced runway longer than 8,069 ft"]);
  C("fuel", "Airports", "Fuel is available at this airport", "Small marks around the symbol mean fuel is available. Check the Chart Supplement for details and hours.", "tick marks fuel ticks around circle", apt({ s: "hard", rw: 9, fuel: 1 }), ["The airport has a control tower", "The airport has four runways", "The runway lights are on all night"]);
  C("beacon", "Airports", "Airport beacon that runs from sunset to sunrise", "An open star by the airport symbol is a rotating or flashing beacon.", "star on airport beacon", apt({ s: "hard", rw: 9, beacon: 1 }), ["Part-time control tower", "Airport with fuel", "Lighted obstruction near the runway"]);
  C("priv", "Airports", "Private airport, shown as a landmark", "An R in a circle is a restricted or private field. Its name carries (Pvt). Aircraft still use it, so stay clear of them.", "r circle private pvt restricted", apt({ s: "R" }), ["Restricted airspace", "Airport with a repair station", "Radio station"]);
  C("heli", "Airports", "Heliport", "An H in a circle. An H in a diamond is hang glider activity.", "h circle helicopter", apt({ s: "H" }), ["Hang glider activity", "Hospital without a landing site", "High-intensity lights"]);
  C("unv", "Airports", "Unverified landing area", "A landing area that needs extra caution, for example because current field information is lacking.", "u circle unverified", apt({ s: "U" }), ["Ultralight activity", "Unmanned aircraft activity", "Underground pipeline"]);
  C("ulp", "Airports", "Ultralight flight park", "An F in a circle. Ultralight activity away from a flight park is a U in a diamond.", "f circle ultralight flight park", apt({ s: "F" }), ["Airport with fuel", "Flight Service Station", "Fire lookout tower"]);
  C("aban", "Airports", "Abandoned airport, kept on the chart as a landmark", "An X through the circle. It is shown as a landmark or so that nobody confuses it with a usable field nearby.", "x circle closed abandoned", apt({ s: "X" }), ["Airport where two runways cross", "Airport where drones are prohibited", "Airport with a control tower"]);
  C("sea", "Airports", "Seaplane base", "An anchor. Aircraft land on the water here.", "anchor water", apt({ s: "sea" }), ["Boat ramp for the public", "Coast Guard station", "Marine light"]);
  C("lstar", "Airport data", "Runway lights have a limitation: check the Chart Supplement", "For example part-time or pilot-controlled lights. A plain L means on from sunset to sunrise.", "*l l star lighting asterisk lights", big("*L", MAG), ["Runway lights are on from sunset to sunrise", "Left traffic pattern on every runway", "The airport has no runway lights"]);
  C("dash", "Airport data", "No runway edge lights", "In the data line, a dash takes the place of L.", "dash hyphen line no lights 44 - 21", T(0, 7, '<tspan font-style="italic" fill-opacity=".45">618</tspan> \u2212 <tspan fill-opacity=".45">27</tspan>', 20, MAG), ["Runway lights are on from sunset to sunrise", "The airport elevation is below sea level", "The runway is 27 ft wide"]);
  C("ctaf", "Airport data", "The frequency before it is the CTAF", "The common traffic advisory frequency, where pilots announce their position when no tower is working.", "c circle circled c ctaf frequency", T(-10, 7, "122.8", 20, MAG, { i: 1 }) + cc(28, 0, 9, MAG), ["Class C airspace", "The frequency of the control tower when it is open", "The airport is closed"]);
  C("ctstar", "Airport data", "The control tower works part-time", "A solid star after the tower frequency. The hours are in the chart's tower table.", "star after frequency ct part-time tower", T(-10, 7, "CT - 118.5", 19, BLU) + star(50, 0, 8, BLU, 1), ["The airport has a rotating beacon", "The frequency is for emergencies only", "The airport has fuel"]);
  C("rp", "Airport data", "Aircraft landing on runway 18 fly a right traffic pattern", "RP is followed by the runway numbers with right turns. Left turns are the standard when no right pattern is listed. *RP means special conditions: check the Chart Supplement.", "rp right pattern runway", big("RP 18", MAG), ["Runway 18 is private", "Runway 18 needs repair", "The reporting point is at 1,800 ft"]);
  C("obj", "Airport data", "The airport may adversely affect airspace use", "An FAA airspace review found an issue, such as a conflicting traffic pattern, runway conditions or nearby obstacles.", "objectionable", T(0, 6, "OBJECTIONABLE", 14, MAG), ["Residents have complained about noise", "Drones are banned at this airport", "The airport is closed to the public"]);
  C("wx", "Airport data", "Weather camera", "WX in a filled circle.", "wx weather camera", '<circle r="12" fill="' + BLU + '"/><text y="4.5" font-size="12" font-weight="800" text-anchor="middle" fill="#fff">WX</text>', ["Automated weather report by radio", "Airport closed in bad weather", "Lightning detector"]);
  C("aoe", "Airport data", "Airport of entry", "An airport where aircraft arriving from another country can clear customs.", "aoe customs entry", big("AOE", BLU), ["Area of extra obstructions", "Approach only from the east", "Aerobatic operations"]);
  C("box", "Airport data", "Special air traffic rules apply at this airport (Part 93)", "A box around the airport name.", "box around name far 93 boxed", '<rect x="-52" y="-13" width="104" height="26" fill="none" stroke="' + BLU + '" stroke-width="1.8"/>' + T(0, 6, "HALDEN", 18, BLU), ["The airport has a control tower that never closes", "The airport is private", "The airport has customs service"]);
  C("tow", "Obstructions", "Obstruction lower than 1,000 ft above the ground", "The top figure is the height of its top in ft MSL. The figure in parentheses is its height above the ground.", "tower antenna obstacle triangle upside v", tower({}), ["Obstruction 1,000 ft or higher above the ground", "Mountain peak", "Campground"]);
  C("tall", "Obstructions", "Obstruction 1,000 ft or higher above the ground", "The taller mast shape. Guy wires can extend far out from it.", "tall tower antenna mast 1000", tower({ tall: 1 }), ["Obstruction lower than 1,000 ft above the ground", "Radio navigation station", "Wind turbine"]);
  C("grp", "Obstructions", "Group of obstructions", "Two or more close together. The figures belong to the highest one.", "group obstruction two towers m", tower({ group: 1 }), ["Mountain range", "Single obstruction with two antennas", "Power line"]);
  C("rays", "Obstructions", "Obstruction with high-intensity lights", "Rays around the top. The lights may work part-time or only when an aircraft comes near. An obstruction without rays can still have lights.", "rays lightning lighted strobe flash", tower({ rays: 1 }), ["Obstruction under construction", "Airport beacon", "Obstruction that gives off dangerous radiation"]);
  C("uc", "Obstructions", "Obstruction under construction, or reported but not verified", "UC beside the figures. The height may not be final.", "uc under construction", G(-26, 2, 1, tower({})) + T(18, 1, "1549", 15, BLU, { i: 1, w: 600 }) + T(18, 17, "UC", 13, BLU), ["Obstruction in uncontrolled airspace", "Obstruction without lights", "Obstruction that has been removed"]);
  C("wt", "Obstructions", "Wind turbine", "A dotted outline with slanted lines is a wind farm. The boxed figure is the top of its highest turbine in ft MSL.", "windmill turbine wind farm", tower({ wt: 1 }), ["Airport windsock", "Obstruction with high-intensity lights", "Weather camera"]);
  C("mef", "Obstructions", "Maximum elevation figure: 2,500 ft MSL for this quadrangle", "The big blue number: the highest known terrain or obstacle in the quadrangle, with a margin added and rounded up. Thousands and hundreds of feet MSL.", "big blue numbers large number mef maximum elevation", mef(0, 10, 25, 1), ["Class B ceiling: 2,500 ft MSL", "Airport elevation: 25 ft MSL", "Highest obstruction: 2,500 ft above the ground"]);
  C("chk", "Landmarks", "VFR checkpoint", "A magenta flag marks a landmark pilots use to report their position. Expect aircraft there.", "flag magenta flag checkpoint visual reporting", G(-4, 9, 1, flag()), ["Golf course", "Police station", "Airport where drones may take off"]);
  C("city", "Landmarks", "Populated place", "Yellow shows the outline of a town or city. A small circle is a place too small to draw.", "yellow city town", '<path d="M-26-9L-8-15L6-9L24-13L27 6L10 14L-12 10L-25 13Z" fill="' + YEL + '" stroke="#5b5b4a" stroke-width="1"/>', ["Desert", "Area where drones may not fly", "Class G airspace"]);
  C("pwr", "Landmarks", "Power transmission line", "A thin black line with small towers on it. Lines are hard to see from the air and from the ground.", "power line transmission telecommunication", '<path d="M-44 0H44" stroke="' + INK + '" stroke-width="1.4"/><path d="M-24 8L-20-10L-16 8M-25-4H-15M16 8L20-10L24 8M15-4H25" stroke="' + INK + '" stroke-width="1.3" fill="none"/>', ["Railroad", "Airway", "State boundary"]);
  C("para", "Activity areas", "Parachute jumping area", "The frequency may be printed beside it.", "parachute jump skydiving", chute(), ["Hang glider activity", "Hot-air balloon launch site", "Weather balloon station"]);
  C("gli", "Activity areas", "Glider operations", "A G in a diamond.", "g diamond glider", dia("G"), ["Golf course", "Ground control point", "Heliport"]);
  C("hang", "Activity areas", "Hang glider activity", "An H in a diamond. An H in a circle is a heliport.", "h diamond hang glider", dia("H"), ["Heliport", "Hospital", "High-intensity lights"]);
  C("ult", "Activity areas", "Ultralight activity", "A U in a diamond.", "u diamond ultralight", dia("U"), ["Unverified landing area", "Unmanned aircraft activity", "Uncontrolled airspace"]);
  C("ua", "Activity areas", "Unmanned aircraft activity", "UA in a diamond. It tells pilots to expect drones. It does not give a drone permission to fly.", "ua diamond drone unmanned", dia("UA"), ["Ultralight activity", "Area where drones are prohibited", "Uncontrolled airport"]);
  C("vr4", "Routes", "Military training route, VFR, with no part above 1,500 ft above the ground", "Four digits: every part is at or below 1,500 ft AGL. Three or fewer digits: at least one part is higher.", "vr four digits military training route gray line", '<path d="M-52 0H52" stroke="#9a9a92" stroke-width="3.4"/>' + T(4, 5, "\u2190VR1257", 15, INK), ["Military training route, IFR, with a part above 1,500 ft above the ground", "Airway between two radio stations", "VFR route recommended for drones"]);
  C("ir3", "Routes", "Military training route, IFR, with a part above 1,500 ft above the ground", "IR is flown under IFR as far as possible. Three or fewer digits: at least one part is above 1,500 ft AGL.", "ir three digits military training route", '<path d="M-52 0H52" stroke="#9a9a92" stroke-width="3.4"/>' + T(4, 5, "\u2190IR214", 15, INK), ["Military training route, VFR, with no part above 1,500 ft above the ground", "Interstate highway 214", "Airway between two radio stations"]);
  C("vic", "Routes", "Federal airway", "A light blue band with a V and a number. Airways are Class E airspace.", "v victor airway blue line", '<path d="M-52 0H52" stroke="#9cc4da" stroke-width="7"/>' + T(0, 5, "V 23", 15, BLU), ["VFR military training route", "River used as a checkpoint", "Limit of Class B airspace"]);
  C("b", "Airspace", "Class B airspace", "A solid blue line. Needs airspace authorization under Part 107 where the class reaches your height.", "solid blue line class b", '<path d="M-52 12Q0-26 52 12" fill="none" stroke="' + BLU + '" stroke-width="5"/>', ["Class C airspace", "Class D airspace", "Class E that starts at the surface"]);
  C("c", "Airspace", "Class C airspace", "A wide solid magenta line. The thin one marked MODE C is something else.", "solid magenta line class c", '<path d="M-52 12Q0-26 52 12" fill="none" stroke="' + MAG + '" stroke-opacity=".55" stroke-width="7"/>', ["Class B airspace", "Class E that starts at the surface", "Class D airspace"]);
  C("d", "Airspace", "Class D airspace", "A dashed blue line.", "dashed blue line class d", '<path d="M-52 12Q0-26 52 12" fill="none" stroke="' + BLU + '" stroke-width="3" stroke-dasharray="10 5"/>', ["Class E that starts at the surface", "Class B airspace", "Class C airspace"]);
  C("es", "Airspace", "Class E that starts at the surface", "A dashed magenta line. Where it is the surface area of an airport, a drone needs authorization (14 CFR 107.41). An area that is only an extension (Class E4) does not require it. The chart does not print which one it is, so check a LAANC app.", "dashed magenta line class e surface", '<path d="M-52 12Q0-26 52 12" fill="none" stroke="' + MAG + '" stroke-width="3" stroke-dasharray="10 5"/>', ["Class E that starts 700 ft above the ground", "Class D airspace", "Class C airspace"]);
  C("e7", "Airspace", "Class E that starts 700 ft above the ground", "A fuzzy magenta band. The 700 ft floor is on the side where the color fades, usually around an airport. Below it is usually Class G.", "shaded magenta fuzzy vignette magenta", [0, 1, 2, 3, 4, 5].map(function (i) { return '<path d="M-52 ' + (10 - i * 3.4) + "Q0 " + (-28 - i * 3.4) + " 52 " + (10 - i * 3.4) + '" transform="translate(0 8)" fill="none" stroke="' + MAG + '" stroke-opacity="' + (0.12 + i * 0.1).toFixed(2) + '" stroke-width="3.6"/>'; }).join(""), ["Class E that starts at the surface", "Class C airspace", "Mode C area"]);
  C("dbox", "Airspace", "Class D ceiling: 2,500 ft MSL", "In hundreds of feet MSL. A minus sign, as in [-25], means up to but not including that height.", "box number brackets class d ceiling 25", '<rect x="-17" y="-14" width="34" height="28" fill="none" stroke="' + BLU + '" stroke-width="2" stroke-dasharray="10 7" stroke-dashoffset="5"/>' + big("25", BLU), ["Class D floor: 2,500 ft MSL", "Maximum elevation figure: 2,500 ft MSL", "Class D ceiling: 2,500 ft above the ground"]);
  C("sfc", "Airspace", "From the surface up to 4,100 ft MSL", "Ceiling over floor, in hundreds of feet MSL. SFC means surface. A T instead of the ceiling means up to the floor of the Class B above it.", "sfc surface fraction t ceiling floor class c", T(0, -3, "41", 19, MAG) + '<path d="M-17 2H17" stroke="' + MAG + '" stroke-width="1.8"/>' + T(0, 19, "SFC", 17, MAG), ["From 4,100 ft MSL up, with no ceiling", "From the surface up to 410 ft MSL", "From the surface up to 4,100 ft above the ground"]);
  C("r", "Airspace", "Restricted area", "A blue hatched edge with R and a number. A drone needs permission from the using or controlling agency (14 CFR 107.45). P is a prohibited area, W a warning area.", "r- restricted blue hatched prohibited p- warning w-", G(-46, -22, 1, teeth(92, 44, BLU)) + T(0, 6, "R-6412", 16, BLU), ["Military operations area (MOA)", "Alert area", "Private airport"]);
  C("moa", "Airspace", "Military operations area", "A magenta hatched edge with MOA in the name. Expect fast military aircraft.", "moa magenta hatched military operations area", G(-50, -22, 1, teeth(100, 44, MAG)) + T(0, 5, "DELL MOA", 14, MAG), ["Restricted area", "Military airport", "Military training route"]);
  C("al", "Airspace", "Alert area", "A magenta hatched edge with A and a number. Many student pilots or an unusual kind of flying.", "alert a- magenta hatched", G(-50, -22, 1, teeth(100, 44, MAG)) + T(0, 5, "ALERT A-631", 13, MAG), ["Restricted area", "Area with frequent storms", "Prohibited area"]);
  C("nsa", "Airspace", "National security area", "A thick broken magenta line. Pilots are asked to stay out, and flight can be prohibited when needed.", "thick broken magenta national security", '<path d="M-50 14Q0-34 50 14" fill="none" stroke="' + MAG + '" stroke-width="7" stroke-dasharray="17 8"/>' + T(0, 16, "NOTICE", 12, MAG), ["Class C airspace", "Military operations area", "National park"]);
  C("modec", "Airspace", "Area where manned aircraft generally need a transponder and ADS-B Out", "The 30 NM ring around the main Class B airports, up to 10,000 ft MSL. Some aircraft are exempt. It adds no authorization rule for a drone, and a small drone under Part 107 may not use either device unless the FAA allows it.", "mode c veil 30 nm ads-b", '<path d="M-54 14Q0-20 54 14" fill="none" stroke="' + MAG + '" stroke-width="2.6"/>' + T(0, -10, "MODE C &amp; ADS-B OUT", 10.5, MAG) + T(0, 17, "30 NM", 11, MAG), ["Area where every drone needs a transponder", "Class C airspace", "Area that needs LAANC approval up to 400 ft"]);
  C("stad", "Airspace", "Stadium with flight restrictions during certain sporting events", "A magenta diamond marked STADIUM. The dates and times are in the NOTAMs.", "stadium diamond sporting event tfr", '<path d="M-38-11L-31 0L-38 11L-45 0Z" fill="' + MAG + '"/>' + T(12, 5, "STADIUM", 15, MAG), ["Stadium used as a landmark, without any restriction", "Large drone show site", "Heliport on a stadium"]);
  var byId = {}; CARDS.forEach(function (c) { byId[c.id] = c; });
  function cardPic(c) { return svg(130, 76, "Chart symbol", G(65, c.id === "beacon" || c.id === "rays" ? 46 : 39, { Airports: 1.5, Obstructions: 1.35, "Activity areas": 1.5, Landmarks: 1.2 }[c.g] || 1, c.p)); }

  /* ---------------- made-up places */
  var NAMES = "ALDEN,BRILL,CORWAY,DUNMORE,ELSTOW,FENWICK,GALT,HARLOW,ISLING,JESSUP,KELTON,LORNE,MARBURY,NORVAL,OAKES,PENROSE,QUILL,RADNOR,SELBY,TARVIN,ULSTER,VARDEN,WESCOT,YORBA".split(",");
  function pick(r, a) { return a[Math.floor(r() * a.length)]; }
  function int(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }
  function shuffle(r, a) { var i, j, t; a = a.slice(); for (i = a.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function makeApt(r, kind) {
    var a = { n: pick(r, NAMES), el: int(r, 120, 1980), len: int(r, 24, 68), l: int(r, 0, 2), rw: int(r, 1, 18), tw: 0, s: "hard", fuel: r() < 0.6, beacon: 0 };
    if (kind === "tower" || kind === "part") { a.tw = kind === "part" ? 2 : 1; a.ct = pick(r, [118.5, 119.3, 120.4, 121.1, 124.6, 126.2]); a.atis = pick(r, [125.3, 127.8, 128.65, 132.05]); a.uni = 122.95; a.l = int(r, 1, 2); a.len = int(r, 45, 78); }
    else if (kind === "pvt") { a.pvt = 1; a.s = "R"; a.l = 0; a.fuel = 0; a.len = int(r, 16, 29); }
    else { a.uni = pick(r, [122.7, 122.8, 123.0, 122.725, 123.05]); if (r() < 0.6) a.wx = pick(r, [118.325, 119.275, 120.625, 125.975, 132.175]); }
    if (a.l) a.beacon = 1;
    if (Math.abs(a.el - a.len * 100) < 300) a.el += a.el > 1200 ? -800 : 800;  /* so that no answer is near another one */
    if (!a.pvt && r() < 0.5) a.rp = String(r() < 0.5 ? a.rw : a.rw + 18).replace(/^(\d)$/, "$1");
    return a;
  }
  function makeTower(r, tall) { var h = tall ? int(r, 1010, 1640) : int(r, 212, 890), g = int(r, 140, 2300); return { h: h, m: g + h, g: g, tall: tall, group: 0 }; }
  function makeQuad(r) {
    var q = { la: int(r, 34, 45), lo: int(r, 84, 116), top: r() < 0.5, left: r() < 0.5, riv: int(r, 40, 250), mef: int(r, 11, 48) }, x, y, n = shuffle(r, NAMES), pts;
    /* three airports: the second and third sit where the first would be if the minutes were counted the wrong way */
    do { x = int(r, 4, 26); y = int(r, 4, 25); } while (Math.abs(x - 15) < 5 || Math.abs(y - 15) < 5);
    pts = shuffle(r, [[x, y], [30 - x, y + (y > 15 ? -2 : 2)], r() < 0.5 ? [x, 29 - y] : [30 - x, 29 - y]]);
    q.a = pts.map(function (p, i) { return { n: n[i], x: p[0], y: p[1], s: "hard", rw: int(r, 1, 18), tw: i === 1 && r() < 0.5 ? 1 : 0, fuel: 1 }; });
    q.m = [15, 16.5];
    return q;
  }

  /* ---------------- questions: {t type, p picture, q text, c [right, wrong, wrong], why, pf picture after the answer} */
  var Q = {
    read: function (r) {
      var q = makeQuad(r), a = q.a[int(r, 0, 2)], p = total(q, a.x, a.y), la = q.la * 60, lo = q.lo * 60, wla = { la: 2 * la - p.la, lo: p.lo }, wlo = { la: p.la, lo: 2 * lo - p.lo }, both = { la: wla.la, lo: wlo.lo }, w = shuffle(r, [wla, wlo, both]).slice(0, 2);
      return { q: "What are the coordinates of " + a.n + "?", p: quadChart(q), pf: quadChart(q, a), c: [co(p), co(w[0]), co(w[1])], why: whyRead(q, a), d: { quad: q, a: a } };
    },
    find: function (r) {
      var q = makeQuad(r), o = shuffle(r, q.a), a = o[0];
      return { q: "Which airport is at " + co(total(q, a.x, a.y)) + "?", p: quadChart(q), pf: quadChart(q, a), c: [a.n, o[1].n, o[2].n], why: whyRead(q, a), d: { quad: q, a: a } };
    },
    elev: function (r) { var a = makeApt(r, pick(r, ["plain", "part", "pvt"])); return { q: "What is the elevation of this airport?", p: aptPic(a), c: [num(a.el) + " ft MSL", num(a.len * 100) + " ft MSL", num(a.el) + " ft AGL"], why: "The first number in the last data line, " + a.el + ", is the airport elevation in feet above sea level. " + a.len + " is the longest runway in hundreds of feet.", d: a }; },
    rwy: function (r) { var a = makeApt(r, pick(r, ["plain", "part", "pvt"])); return { q: "About how long is the longest runway here?", p: aptPic(a), c: [num(a.len * 100) + " ft", num(a.len * 10) + " ft", num(a.el) + " ft"], why: "The number after the lighting code, " + a.len + ", is the longest runway in hundreds of feet: about " + num(a.len * 100) + " ft. " + a.el + " is the elevation in ft MSL.", d: a }; },
    ctaf: function (r) {
      var tw = r() < 0.4, a; do { a = makeApt(r, tw ? "part" : "plain"); } while (!tw && !a.wx);
      return { q: tw ? "The control tower is closed. Which frequency is the CTAF here?" : "Which frequency should you monitor for aircraft talking near this airport?", p: aptPic(a), c: tw ? [fq(a.ct), fq(a.atis), fq(a.uni)] : [fq(a.uni), fq(a.wx), "121.5"],
        why: tw ? "The circled C follows " + fq(a.ct) + ", so that is the CTAF when the part-time tower is closed. " + fq(a.atis) + " is the recorded ATIS, and " + fq(a.uni) + " is UNICOM." : "The circled C follows " + fq(a.uni) + ", so that is the CTAF, where pilots announce their position. " + fq(a.wx) + " is the automated weather report. 121.5 is the emergency frequency.", d: a };
    },
    twr: function (r) { var k = pick(r, ["plain", "part", "tower"]), a = makeApt(r, k), o = ["No control tower", "A tower that is open part of the time", "A tower that is not marked part-time"], i = k === "plain" ? 0 : k === "part" ? 1 : 2; return { q: "What does the chart say about a control tower here?", p: aptPic(a), c: [o[i]].concat(o.filter(function (x, j) { return j !== i; })), why: i === 0 ? "Magenta symbol and data, and no CT line: this airport has no control tower." : "Blue means a control tower, and CT gives its frequency. " + (i === 1 ? "The star after the frequency means it works part-time." : "There is no star after the frequency, so it is not marked part-time. The star above the airport symbol is the beacon."), d: a }; },
    lit: function (r) { var a = makeApt(r, "plain"), o = ["There are no runway edge lights", "They are on from sunset to sunrise", "They have a limitation listed in the Chart Supplement"]; a.beacon = 1; return { q: "What does the chart say about the runway lights here?", p: aptPic(a), c: [o[a.l]].concat(o.filter(function (x, j) { return j !== a.l; })), why: "After the elevation comes the lighting code. Here it is " + (a.l === 0 ? "a dash: no runway edge lights." : a.l === 1 ? "L: runway lights on from sunset to sunrise." : "*L: the lights have a limitation, such as part-time or pilot-controlled.") + " The star above the symbol is the airport beacon, not the runway lights.", d: a }; },
    msl: function (r) { var a = makeApt(r, pick(r, ["plain", "pvt"])); return { q: "Your site is at the same elevation as this airport. You fly at 400 ft AGL. What is your height in MSL?", p: aptPic(a), c: [num(a.el + 400) + " ft MSL", "400 ft MSL", num(a.len * 100 + 400) + " ft MSL"], why: "MSL height = ground elevation + height above the ground: " + num(a.el) + " + 400 = " + num(a.el + 400) + " ft MSL.", d: a }; },
    agl: function (r) { var t = makeTower(r, r() < 0.25); return { q: "How tall is this obstruction, measured from the ground?", p: towPic([t]), c: [num(t.h) + " ft", num(t.m) + " ft", num(t.g) + " ft"], why: "The number in parentheses is the height above the ground (AGL): " + num(t.h) + " ft. The other number, " + num(t.m) + ", is the top in ft MSL.", d: t }; },
    top: function (r) { var t = makeTower(r, r() < 0.25); return { q: "What is the elevation of the top of this obstruction?", p: towPic([t]), c: [num(t.m) + " ft MSL", num(t.h) + " ft MSL", num(t.m + t.h) + " ft MSL"], why: "The number without parentheses is the top in ft MSL: " + num(t.m) + ". The two numbers are not added: " + num(t.h) + " ft is already part of it.", d: t }; },
    base: function (r) { var t = makeTower(r, r() < 0.25); return { q: "What is the ground elevation at the base of this obstruction?", p: towPic([t]), c: [num(t.g) + " ft MSL", num(t.h) + " ft MSL", num(t.m + t.h) + " ft MSL"], why: "Ground = top minus height above the ground: " + num(t.m) + " \u2212 " + num(t.h) + " = " + num(t.g) + " ft MSL.", d: t }; },
    lim: function (r) { var t = makeTower(r, r() < 0.2); return { q: "You inspect this tower under Part 107 and stay within 400 ft of it. Airspace rules aside, what is the highest you may fly?", p: towPic([t]), c: [num(t.m + 400) + " ft MSL", num(t.m) + " ft MSL", num(t.g + 400) + " ft MSL"], why: "Within 400 ft of a structure you may fly up to 400 ft above its top (14 CFR 107.51(b)): " + num(t.m) + " + 400 = " + num(t.m + 400) + " ft MSL. Away from it the limit is 400 ft AGL, which over this ground is " + num(t.g + 400) + " ft MSL.", d: t }; },
    tallest: function (r) {
      var a, b, c, o; do { a = makeTower(r, false); b = makeTower(r, false); c = makeTower(r, false); o = [a, b, c].sort(function (x, y) { return y.h - x.h; }); } while (o[0].h - o[1].h < 60 || o[1].h === o[2].h || o[0].m > o[1].m - 80 || a.m === b.m || b.m === c.m || a.m === c.m);
      var n = function (t) { return "The one marked " + t.m + " (" + t.h + ")"; };
      return { q: "Which obstruction stands tallest above the ground?", p: towPic(shuffle(r, o)), c: [n(o[0]), n(o[1]), n(o[2])], why: "Compare the numbers in parentheses, the heights above the ground: " + num(o[0].h) + " ft is the greatest. The other numbers are MSL, so a shorter tower on a hill can have a higher top.", d: { ts: o } };
    },
    sym: function (r, id) { var c = byId[id], w = shuffle(r, c.bad); return { q: "What does this mark on a sectional chart mean?", p: cardPic(c), small: 1, c: [c.n, w[0], w[1]], why: c.t, d: { id: id } }; }
  };
  function tk(k) { return k + (k === 1 ? " tick" : " ticks"); }
  function whyRead(q, a) {
    var p = total(q, a.x, a.y), dla = Math.abs(p.la - q.la * 60), dlo = Math.abs(p.lo - q.lo * 60);
    return "Latitude grows toward the north. From the " + q.la + "\u00B0 line count " + tk(dla) + (p.la < q.la * 60 ? " down" : " up") + ": " + q.la + "\u00B000' " + (p.la < q.la * 60 ? "\u2212 " : "+ ") + dla + "' = " + dm(p.la, "N") + ". Longitude grows toward the west, to the left. From the " + q.lo + "\u00B0 line count " + tk(dlo) + " to the " + (p.lo < q.lo * 60 ? "right" : "left") + ": " + q.lo + "\u00B000' " + (p.lo < q.lo * 60 ? "\u2212 " : "+ ") + dlo + "' = " + dm(p.lo, "W") + ".";
  }
  var TOPICS = { mix: "Mixed", coord: "Latitude and longitude", apt: "Airports", tow: "Towers", sym: "Symbols" };
  /* the same topic and number give the same 10 questions everywhere */
  function makeSet(topic, n) {
    var r = rng(Math.imul(n, 2654435761) ^ (Object.keys(TOPICS).indexOf(topic) + 1) * 7919), ids = shuffle(r, CARDS.map(function (c) { return c.id; })), k, A = ["elev", "rwy", "ctaf", "twr", "lit", "msl"], W = ["agl", "top", "base", "lim", "tallest"];
    if (topic === "coord") k = ["read", "read", "read", "read", "read", "read", "find", "find", "find", "find"];
    else if (topic === "apt") k = A.concat(shuffle(r, A).slice(0, 4));
    else if (topic === "tow") k = W.concat(W);
    else if (topic === "sym") k = ids.slice(0, 10).map(function () { return "sym"; });
    else k = ["read", "read", "find"].concat(shuffle(r, A).slice(0, 3), shuffle(r, W).slice(0, 2), ["sym", "sym"]);
    return shuffle(r, k).map(function (t) {
      var q, g = 0; do { q = Q[t](r, ids[0]); } while ((q.c[0] === q.c[1] || q.c[0] === q.c[2] || q.c[1] === q.c[2]) && ++g < 50);
      if (t === "sym") ids.shift();
      q.t = t; q.right = int(r, 0, 2); q.o = q.right === 0 ? q.c : q.right === 1 ? [q.c[1], q.c[0], q.c[2]] : [q.c[1], q.c[2], q.c[0]];
      return q;
    });
  }

  /* ---------------- the map to explore: 41 degrees on the top line, 97 on the right line */
  var MAP = { la: 41, lo: 97, top: true, left: false };
  var FIELD = { n: "HALDEN", el: 430, len: 72, l: 1, rw: 17, tw: 2, s: "hard", fuel: 1, beacon: 1, ct: 118.5, atis: 125.3, uni: 122.95, rp: "35", x: 21, y: 8.5 };
  var SMALL = { n: "HARLOW", el: 412, len: 42, l: 2, rw: 4, s: "hard", fuel: 1, beacon: 1, uni: 122.8, wx: 118.325, x: 7, y: 21 };
  var PRIV = { n: "OAKES", pvt: 1, el: 455, len: 19, l: 0, rw: 9, s: "R", x: 24.5, y: 26.5 };
  var OBJ = [
    { id: "halden", n: "Halden airport", x: FIELD.x, y: FIELD.y, a: FIELD }, { id: "harlow", n: "Harlow airport", x: SMALL.x, y: SMALL.y, a: SMALL }, { id: "oakes", n: "Oakes (Pvt)", x: PRIV.x, y: PRIV.y, a: PRIV },
    { id: "tower", n: "Tower 1179 (285)", x: 6, y: 4.5, rows: [["1179", "The top of the tower: 1,179 ft MSL."], ["(285)", "Its height above the ground: 285 ft AGL."], ["1179 \u2212 285", "The ground at its base: 894 ft MSL."], ["1179 + 400", "1,579 ft MSL: the highest a Part 107 flight may go within 400 ft of this tower (14 CFR 107.51(b)), airspace rules aside."]] },
    { id: "mast", n: "Tall tower 1822 (1210)", x: 14, y: 26, rows: [["Taller symbol", "This obstruction is 1,000 ft or higher above the ground."], ["1822", "The top: 1,822 ft MSL."], ["(1210)", "1,210 ft above the ground. Its guy wires can extend far out."]] },
    { id: "mef", n: "Big blue number 2\u2070", x: 14.5, y: 14, rows: [["2\u2070", "Maximum elevation figure: 2,000 ft MSL for this quadrangle. It is the highest known terrain or obstacle, here the tower top at 1,822 ft, plus 100 ft for possible error, rounded up to the next hundred."]] },
    { id: "flag", n: "Magenta flag", x: 9.5, y: 12, rows: [["Flag", byId.chk.t], ["DAM", "The underlined name is the checkpoint's name on the radio."]] },
    { id: "city", n: "Yellow area", x: 4.5, y: 25.8, rows: [["Yellow", byId.city.t], ["People", "Part 107 limits flying over people who are not part of the operation (14 CFR 107.39), so plan around the town."]] },
    { id: "para", n: "Parachute", x: 12.5, y: 20, rows: [["Parachute", "Parachute jumping area. Look and listen for jump aircraft and people under canopies."], ["122.9", "The frequency used there."]] },
    { id: "vr", n: "Gray line VR1257", x: 25.5, y: 18, rows: [["VR", "A military training route flown under VFR."], ["1257", "Four digits: no part of it is above 1,500 ft AGL. Fast, low aircraft can pass here, and the route can extend several miles to each side of the line."]] },
    { id: "ring", n: "Dashed blue circle", x: 24.5, y: 6.6, rows: [["Dashed blue line", "Class D airspace around the towered airport. A drone needs authorization inside it while Class D is in effect."], ["See NOTAMs", "This tower is part-time, so the Class D hours are limited. The NOTAMs and the Chart Supplement give them, and what the airspace becomes at other times."], ["[29]", "Its ceiling: 2,900 ft MSL."]] }
  ];
  /* which mark a tap belongs to when it lands on the mark's label, line or edge instead of its middle */
  function zone(x, y) {
    var hit = null, L = { tower: [25, 5, 20, 13], mast: [25, 5, 22, 13], flag: [-8, 4, 26, 22], para: [24, 2, 20, 12], city: [4, 0, 46, 21], halden: [0, 17, 30, 12], harlow: [0, 17, 30, 12], oakes: [0, 17, 26, 12] }, r, k;
    OBJ.forEach(function (o) { var b = L[o.id]; if (b && !hit && Math.abs(x - px(o.x) - b[0]) < b[2] && Math.abs(y - py(o.y) - b[1]) < b[3]) hit = o.id; });
    if (hit) return hit;
    r = Math.hypot(x - px(FIELD.x), y - py(FIELD.y)); if (r > 36 && r < 57 || (Math.abs(x - px(FIELD.x)) < 54 && y > 44 && y < 72)) return "ring";
    k = (px(37.1) - px(11.1)) / (py(3) - py(37)); return Math.abs(x - px(11.1) - (y - py(37)) * k) < 13 ? "vr" : null;
  }
  function mapPic(sel, pt) {
    var b = '<path d="M-5 120C60 150 100 140 130 175S190 300 365 300" fill="none" stroke="' + WAT + '" stroke-width="5"/>', o = {}, s;
    OBJ.forEach(function (k) { o[k.id] = k; });
    b += '<path d="M' + f1(px(2)) + " " + f1(py(24.5)) + "l18-5 20 4 12-3 3 20-14 12-22-3-14 3z\" fill=\"" + YEL + '" stroke="#5b5b4a"/>';
    b += '<path d="M' + f1(px(37.1)) + " " + f1(py(3)) + "L" + f1(px(11.1)) + " " + f1(py(37)) + '" stroke="#9a9a92" stroke-width="3"/>' + grid(MAP);
    b += '<ellipse cx="' + f1(px(FIELD.x)) + '" cy="' + f1(py(FIELD.y)) + '" rx="' + f1(5.7 * MX * 1.0) + '" ry="' + f1(4.4 * MY) + '" fill="none" stroke="' + BLU + '" stroke-width="2" stroke-dasharray="7 4"/>';
    b += '<rect x="' + f1(px(23.2)) + '" y="' + f1(py(5.9)) + '" width="21" height="16" fill="' + LAND + '" stroke="' + BLU + '" stroke-dasharray="6 4"/>' + T(px(23.2) + 10.5, py(5.9) + 12.5, "29", 12, BLU);
    b += T(px(FIELD.x), 61, "See NOTAMs/Supplement", 8.5, BLU, { w: 600 }) + T(px(FIELD.x), 71, "for Class D eff hrs", 8.5, BLU, { w: 600 });
    [FIELD, SMALL, PRIV].forEach(function (a) { b += G(px(a.x), py(a.y), 0.75, apt(a)) + T(px(a.x), py(a.y) + 21, a.n, 11, a.tw ? BLU : MAG); });
    b += G(px(o.tower.x), py(o.tower.y), 0.95, tower({})) + T(px(o.tower.x) + 25, py(o.tower.y) + 1, "1179", 11, BLU, { i: 1, w: 600 }) + T(px(o.tower.x) + 25, py(o.tower.y) + 13, "(285)", 10.5, BLU, { w: 600 });
    b += G(px(o.mast.x), py(o.mast.y), 0.95, tower({ tall: 1 })) + T(px(o.mast.x) + 25, py(o.mast.y) + 1, "1822", 11, BLU, { i: 1, w: 600 }) + T(px(o.mast.x) + 26, py(o.mast.y) + 13, "(1210)", 10.5, BLU, { w: 600 });
    b += mef(px(14.5), py(14.7), 20, 1) + G(px(o.flag.x), py(o.flag.y) + 8, 0.85, flag()) + T(px(o.flag.x) - 15, py(o.flag.y) + 11, '<tspan text-decoration="underline">DAM</tspan>', 11, INK);
    b += G(px(o.para.x), py(o.para.y), 0.8, chute()) + T(px(o.para.x) + 26, py(o.para.y) + 6, "122.9", 11, MAG) + T(px(25.5) + 2, py(18) + 5, "\u2190VR1257", 11, INK, { r: -58 });
    s = sel && o[sel]; if (s) b += '<circle cx="' + f1(px(s.x)) + '" cy="' + f1(py(s.y)) + '" r="21" fill="none" stroke="#b34700" stroke-width="3"/>';
    if (pt) b += readLines(MAP, pt.x, pt.y) + '<circle cx="' + f1(px(pt.x)) + '" cy="' + f1(py(pt.y)) + '" r="6" fill="#f5a524" stroke="#0a2540" stroke-width="2.4"/>';
    return svg(GW, GH, "Made-up sectional chart: 41 degrees north on the top line, 97 degrees west on the right line", b);
  }

  var api = { CARDS: CARDS, TOPICS: TOPICS, makeSet: makeSet, total: total, dm: dm, co: co, block: block, readBlock: readBlock, OBJ: OBJ, MAP: MAP, quadChart: quadChart, cardPic: cardPic, mapPic: mapPic, px: px, py: py, light: light, fq: fq, apt: apt, aptPic: aptPic, towPic: towPic };
  root.Sectional = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;

  document.addEventListener("DOMContentLoaded", function () {
    var app = document.getElementById("sc-app");
    if (!app) return;
    var $ = function (i) { return document.getElementById(i); };
    var q = function (k) { var m = location.search.match(new RegExp("[?&]" + k + "=([\\w-]*)")); return m ? m[1] : ""; };
    var lim = function (v) { return Math.min(9999, Math.max(1, parseInt(v, 10) || 1)); };
    var mode = q("set") ? "practice" : q("view") === "symbols" ? "symbols" : "map", topic = TOPICS[q("topic")] ? q("topic") : "mix", setNo = q("set") ? lim(q("set")) : 1 + Math.floor(Math.random() * 999);
    var sel = "harlow", pt = null, set = [], pos = 0, score = 0, ans = null, started = false;
    function ga(n, p) { try { if (typeof root.gtag === "function") root.gtag("event", n, { placement: p, source_page: "sectional-chart-symbols-quiz" }); } catch (e) { /* never break the page */ } }
    function used() { if (!started) { started = true; ga("sim_start", mode); } }
    function rows(l) { return '<dl class="sc-dl">' + l.map(function (p) { return "<div><dt>" + p[0] + "</dt><dd>" + p[1] + "</dd></div>"; }).join("") + "</dl>"; }
    function paintMap() {
      var o = null, h = "", p;
      OBJ.forEach(function (k) { if (k.id === sel) o = k; });
      $("sc-map").innerHTML = mapPic(sel, pt);
      if (pt) { p = total(MAP, pt.x, pt.y); h = '<h2 class="sc-h">' + co(p) + "</h2><p class=\"as-note\">" + whyRead(MAP, pt) + "</p>"; $("sc-la").value = 30 - pt.y; $("sc-lo").value = 30 - pt.x; }
      else if (o) h = '<h2 class="sc-h">' + o.n + "</h2>" + (o.a ? '<div class="sc-pic">' + aptPic(o.a) + "</div>" + rows(readBlock(o.a)) : rows(o.rows));
      $("sc-info").innerHTML = h;
      p = total(MAP, 30 - $("sc-lo").value, 30 - $("sc-la").value); $("sc-lal").textContent = dm(p.la, "N"); $("sc-lol").textContent = dm(p.lo, "W");
      $("sc-la").setAttribute("aria-valuetext", dm(p.la, "N")); $("sc-lo").setAttribute("aria-valuetext", dm(p.lo, "W"));
      [].forEach.call($("sc-objs").children, function (b) { b.setAttribute("aria-pressed", String(!pt && b.getAttribute("data-o") === sel)); });
    }
    function hit(c, w) { return !w || w.split(/\s+/).every(function (x) { var h = (" " + c.n + " " + c.f + " " + c.g + " " + c.t + " ").toLowerCase(); return x.length < 3 ? h.replace(/[^a-z0-9*]/g, " ").indexOf(" " + x + " ") >= 0 : h.indexOf(x) >= 0; }); }
    function paintCards() {
      var w = $("sc-find").value.trim().toLowerCase(), g = "", n = 0, h = "";
      CARDS.forEach(function (c) { if (!hit(c, w)) return; n++; if (c.g !== g) { h += (g ? "</ul>" : "") + "<h2 class=\"sc-h\">" + c.g + '</h2><ul class="sc-cards">'; g = c.g; } h += '<li data-c="' + c.id + '">' + cardPic(c) + "<div><b>" + c.n + "</b><p>" + c.t + "</p></div></li>"; });
      $("sc-cards").innerHTML = h ? h + "</ul>" : "";
      $("sc-n").textContent = n ? n + (n === 1 ? " symbol" : " symbols") : "Nothing matches. Try one word, such as flag, star, blue or tower.";
    }
    function paintPractice() {
      var x = set[pos], done = ans !== null;
      $("sc-count").textContent = TOPICS[topic] + " set " + setNo + ", question " + (pos + 1) + " of 10. Score " + score + ".";
      $("sc-ppic").innerHTML = done && x.pf ? x.pf : x.p; $("sc-ppic").className = "sc-pic" + (x.small ? " sc-small" : "");
      $("sc-q").textContent = x.q;
      $("sc-opts").innerHTML = x.o.map(function (t, i) { return '<button type="button" class="sc-opt' + (done ? i === x.right ? " right" : i === ans ? " wrong" : "" : "") + '" data-i="' + i + '"' + (done ? " disabled" : "") + ">" + t + "</button>"; }).join("");
      $("sc-res").hidden = !done;
      if (done) { $("sc-ok").textContent = ans === x.right ? "Correct." : "Not this time. The answer is: " + x.o[x.right] + "."; $("sc-why").textContent = x.why; $("sc-next").textContent = pos < 9 ? "Next question" : "Start a new set"; $("sc-final").textContent = pos === 9 ? "Set " + setNo + " finished: " + score + " of 10." : ""; }
      $("sc-setno").value = setNo; $("sc-url").hidden = true;
      [].forEach.call($("sc-topics").children, function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-t") === topic)); });
    }
    function paint() {
      ["map", "symbols", "practice"].forEach(function (m) { $("sc-" + m + "-view").hidden = m !== mode; }); app.setAttribute("data-mode", mode);
      [].forEach.call($("sc-modes").children, function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-m") === mode)); });
      if (mode === "map") paintMap(); else if (mode === "symbols") paintCards(); else paintPractice();
    }
    function newSet(n) { setNo = n; set = makeSet(topic, n); pos = 0; score = 0; ans = null; }
    function link() { return document.querySelector("link[rel=canonical]").href + "?topic=" + topic + "&set=" + setNo; }
    function sheet(html) { var old = $("as-sheet"), d = document.createElement("div"); if (old) old.remove(); d.id = "as-sheet"; d.innerHTML = html; document.body.appendChild(d); document.body.classList.add("as-printing"); window.print(); }

    $("sc-objs").innerHTML = OBJ.map(function (o) { return '<button type="button" class="as-chip" data-o="' + o.id + '">' + o.n + "</button>"; }).join("");
    $("sc-topics").innerHTML = Object.keys(TOPICS).map(function (k) { return '<button type="button" class="as-chip" data-t="' + k + '">' + TOPICS[k] + "</button>"; }).join("");
    $("sc-modes").addEventListener("click", function (e) { var k = e.target.getAttribute("data-m"); if (!k || k === mode) return; used(); mode = k; ga("mode_change", mode); paint(); });
    $("sc-objs").addEventListener("click", function (e) { var k = e.target.getAttribute("data-o"); if (!k) return; used(); sel = k; pt = null; paintMap(); });
    $("sc-map").addEventListener("click", function (e) {
      var b = this.querySelector("svg").getBoundingClientRect(), x = (e.clientX - b.left) / b.width * GW, y = (e.clientY - b.top) / b.height * GH, best = null, d = 20;
      OBJ.forEach(function (o) { var r = Math.hypot(px(o.x) - x, py(o.y) - y); if (r < d) { d = r; best = o.id; } });
      if (!best) best = zone(x, y);
      used();
      if (best) { sel = best; pt = null; } else { sel = ""; pt = { x: Math.max(-6, Math.min(36, Math.round((x - X0) / MX))), y: Math.max(-3, Math.min(33, Math.round((y - Y0) / MY))) }; }
      paintMap();
    });
    ["sc-la", "sc-lo"].forEach(function (i) { $(i).addEventListener("input", function () { used(); sel = ""; pt = { x: 30 - $("sc-lo").value, y: 30 - $("sc-la").value }; paintMap(); }); });
    $("sc-find").addEventListener("input", function () { used(); paintCards(); });
    $("sc-pcards").addEventListener("click", function () {
      used(); var g = "", h = "<h1>Sectional chart symbols</h1><p>Simplified drawings for study, after the FAA Aeronautical Chart Users' Guide. Not for navigation. " + document.querySelector("link[rel=canonical]").href + '</p><div class="sc-pc">';
      CARDS.forEach(function (c) { if (c.g !== g) { h += "<h2>" + c.g + "</h2>"; g = c.g; } h += "<div>" + cardPic(c) + "<b>" + c.n + "</b></div>"; });
      sheet(h + "</div>");
    });
    $("sc-topics").addEventListener("click", function (e) { var k = e.target.getAttribute("data-t"); if (!k) return; used(); topic = k; newSet(setNo); paintPractice(); });
    $("sc-opts").addEventListener("click", function (e) { var i = e.target.getAttribute("data-i"); if (i === null || ans !== null) return; used(); ans = +i; if (ans === set[pos].right) score++; if (pos === 9) ga("practice_finished", topic); paintPractice(); $("sc-next").focus({ preventScroll: true }); });
    $("sc-next").addEventListener("click", function () { if (pos < 9) { pos++; ans = null; } else newSet(setNo % 9999 + 1); paintPractice(); $("sc-practice-view").scrollIntoView({ block: "start" }); $("sc-q").focus({ preventScroll: true }); });
    $("sc-setno").addEventListener("change", function () { var v = lim(this.value); this.value = v; if (v !== setNo) { used(); newSet(v); paintPractice(); } });
    $("sc-load").addEventListener("click", function () { used(); newSet(lim($("sc-setno").value)); paintPractice(); });
    $("sc-link").addEventListener("click", function () {
      var b = this, box = $("sc-url"); box.hidden = false; box.value = link(); box.focus(); box.select();
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(box.value).then(function () { b.textContent = "Link copied"; setTimeout(function () { b.textContent = "Copy class link"; }, 2500); }, function () { /* stays selected */ });
    });
    $("sc-print").addEventListener("click", function () {
      used(); sheet("<h1>Sectional chart practice: " + TOPICS[topic].toLowerCase() + " set " + setNo + "</h1><p>Name: ______________________ Date: ____________. Circle A, B or C. The charts are made up. Print in color: some answers depend on blue or magenta.</p><div class=\"as-grid\">" +
        set.map(function (x, i) { return '<div class="as-item"><b>' + (i + 1) + ". " + x.q + "</b>" + (x.small ? '<div class="sc-psmall">' + x.p + "</div>" : x.p) + "<ol type=\"A\">" + x.o.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ol></div>"; }).join("") +
        "</div><div class=\"as-key\"><h2>Answer key: " + TOPICS[topic].toLowerCase() + " set " + setNo + "</h2><ol>" + set.map(function (x) { return "<li><b>" + "ABC".charAt(x.right) + ". " + x.c[0] + ".</b> " + x.why + "</li>"; }).join("") + "</ol><p>" + link() + "</p></div>");
    });
    window.addEventListener("afterprint", function () { document.body.classList.remove("as-printing"); });
    newSet(setNo); paint(); app.setAttribute("data-ready", "1");
  });
})(typeof window !== "undefined" ? window : globalThis);
