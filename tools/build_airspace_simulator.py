"""Builds airspace-simulator.html. The header, footer and cookie script are taken from metar-taf-decoder.html,
so a site-wide change there is picked up on the next run. Usage: python -X utf8 tools/build_airspace_simulator.py"""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
URL = "https://part107quiz.com/airspace-simulator.html"
TITLE = "Airspace Simulator: Class B, C, D, E and G for Part 107"
DESC = "Move a drone through Class B, C, D, E and G airspace, seen on a chart and from the side. See the class, the limits and when Part 107 needs authorization. Free."
assert len(TITLE) <= 60 and 120 <= len(DESC) <= 165, (len(TITLE), len(DESC))

FAQ = [
    ("What are the classes of airspace for the Part 107 test?",
     "Class A, B, C, D and E are controlled airspace, and Class G is uncontrolled. Class A starts at 18,000 ft MSL, far above a drone. B, C and D surround airports with control towers, and E fills most of the space between and above them."),
    ("Which airspace needs authorization under Part 107?",
     "Class B, C and D, and the surface area of Class E designated for an airport (14 CFR 107.41). Class G does not, and neither does Class E that starts at 700 or 1,200 ft above the ground."),
    ("Can I fly a drone under a Class B or Class C shelf without authorization?",
     "Under a shelf whose floor is above you, you are not in that Class B or C airspace. At or below 400 ft AGL you are usually in Class G there, which needs no authorization. Check that no other surface area, such as a smaller airport's Class D, covers the same spot."),
    ("What happens to Class D when the tower closes?",
     "It changes to Class E that starts at the surface, or to Class G, depending on the airport. The Chart Supplement says which. If it becomes a Class E surface area, a drone still needs authorization, so a closed tower alone does not mean you are clear to fly."),
    ("Why does a chart give ceilings in MSL when drone limits are in AGL?",
     "Pilots set altimeters to read height above sea level, so charts print airspace floors and ceilings in MSL. The Part 107 height limit is measured from the ground. To compare them, add the ground elevation to your height above the ground."),
    ("Can a teacher use the simulator in class?",
     "Yes, free and with no account. Pick a set number, share the link so every student gets the same 10 points, or print the set with an answer key. The embed code puts the simulator on a class page."),
]

CSS = """
.as-card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:14px;box-shadow:var(--shadow);margin:14px 0}
.as-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}
.as-chip,.as-k{min-height:44px;min-width:44px;padding:8px 14px;border:2px solid var(--line-2);border-radius:10px;background:#fff;color:var(--navy);font:inherit;font-weight:700;font-size:.93rem;cursor:pointer}
.as-chip[aria-pressed="true"]{background:var(--navy);border-color:var(--navy);color:#fff}
.as-chip:focus-visible,.as-k:focus-visible{outline:3px solid var(--sky);outline-offset:2px}
.as-two{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
.as-two figure{margin:0}
.as-two figcaption{font-size:.84rem;font-weight:700;color:var(--ink-2);margin:0 0 3px}
.as-pic svg{display:block;width:100%;height:auto;border:1px solid var(--line-2);border-radius:10px}
#as-side{cursor:crosshair}
.as-card label{font-weight:700;color:var(--navy);display:flex;flex-wrap:wrap;gap:0 10px;margin-top:8px;font-size:.95rem}
.as-card label span{font-weight:600;color:var(--ink-2)}
.as-card input[type=range]{width:100%;height:44px;margin:0;accent-color:#0a2540}
.as-class{font-size:1.5rem;font-weight:800;color:var(--navy);margin:8px 0 2px}
.as-rule{border-left:5px solid var(--sky);background:var(--sky-soft);border-radius:0 10px 10px 0;padding:9px 12px;margin:8px 0;font-size:.95rem}
.as-rule.stop{border-color:var(--red);background:var(--red-soft)}
.as-rule.go{border-color:var(--green);background:var(--green-soft)}
.as-rule.warn{border-color:var(--orange-dark);background:#fff7ec}
.as-note{font-size:.95rem;margin:6px 0}
.as-k{flex:1 1 52px;font-size:1.05rem;padding:8px 4px;white-space:nowrap}
.as-k:disabled{cursor:default;color:var(--ink-2)}
.as-k.right{border-color:var(--green);background:var(--green-soft);color:#0f5a2c}
.as-k.wrong{border-color:var(--red);background:var(--red-soft);color:#8c1f1f}
.as-k.right::after{content:" \\2713"}
.as-k.wrong::after{content:" \\2717"}
.as-q{font-weight:700;color:var(--navy);margin:10px 0 8px}
.as-cnt{font-weight:700;color:var(--ink-2);margin:0 0 8px}
.as-class-set{border-top:1px solid var(--line);margin-top:14px;padding-top:10px}
.as-class-set input{font:inherit;min-height:44px;padding:8px 10px;border:2px solid var(--line-2);border-radius:10px;min-width:0}
#as-setno{width:96px}
#as-url{width:100%}
.as-embed textarea{width:100%;min-height:5rem;font:.8rem/1.4 ui-monospace,Menlo,Consolas,monospace;border:1px solid var(--line);border-radius:10px;padding:10px}
.as-embed-bar{display:none}
html.as-embedded .site-header,html.as-embedded .site-footer,html.as-embedded .as-page-only,html.as-embedded .cookie-note{display:none!important}
html.as-embedded .as-embed-bar{display:block;text-align:center;margin:10px 0}
html.as-embedded .as-embed-bar a{display:inline-flex;align-items:center;min-height:44px}
#as-practice{scroll-margin-top:76px}
#as-sheet{display:none}
[hidden]{display:none!important}
@media(min-width:760px){.as-two{grid-template-columns:1fr 1fr}}
@media(max-width:560px){.as-card{padding:10px}.as-wrap{padding-left:10px;padding-right:10px}}
@media print{
@page{margin:12mm}
body.as-printing>*{display:none!important}
body.as-printing>#as-sheet{display:block!important;color:#000;background:#fff;font-size:10.5pt}
#as-sheet h1{font-size:15pt}
.as-grid{display:grid;grid-template-columns:1fr 1fr;gap:8pt 14pt;margin-top:8pt}
.as-item{break-inside:avoid}
.as-item svg{width:100%;height:auto;border:1px solid #888}
.as-key{break-before:page}
.as-key ol{list-style:decimal;padding-left:22pt}
.as-key li{margin:3pt 0}
#as-sheet svg *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
"""

src = (ROOT / "metar-taf-decoder.html").read_text(encoding="utf-8")
head_top = src[:src.index("<title>")]
header = re.search(r'<header class="site-header">.*?</header>', src, re.S).group(0)
footer = src[src.index('<footer class="site-footer">'):]
footer = footer[:footer.index("</footer>") + 9]
cookie = re.search(r'<div[^>]*id="cookieBanner".*?</div>', src, re.S).group(0)
js = src[src.rindex("(function () {"):src.rindex("</script>")]      # the cookie note's own script, last on the page
assert "cookieOkBtn" in js and len(js) < 700, "cookie script moved on the decoder page"
cookie += "\n<script>\n" + js.replace("wx-embedded", "as-embedded") + "</script>\n"

E = lambda s: html.escape(s, quote=False)
ld = {"@context": "https://schema.org", "@graph": [
    {"@type": "WebApplication", "name": "Airspace Simulator for Part 107", "url": URL, "applicationCategory": "EducationalApplication",
     "operatingSystem": "Any (runs in the browser)", "isAccessibleForFree": True, "description": DESC},
    {"@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Home", "item": "https://part107quiz.com/"},
        {"@type": "ListItem", "position": 2, "name": "Airspace Simulator", "item": URL}]},
    {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]}]}

MAIN = """<main class="container narrow as-wrap">
  <p class="breadcrumb as-page-only"><a href="./">Home</a> &rsaquo; <a href="./airspace.html">Airspace</a> &rsaquo; Airspace simulator</p>
  <article class="prose">
  <h1>Airspace Simulator for Part 107</h1>
  <p class="as-page-only">Pick an airport, move the drone, and see which class of airspace it is in, on the chart and from the side. Then practice reading the class from the chart alone.</p>

  <section class="as-card" id="as-app" aria-label="Airspace simulator" data-mode="explore">
    <div class="as-row" id="as-modes" role="group" aria-label="Mode"><button type="button" class="as-chip" data-m="explore" aria-pressed="true">Explore</button><button type="button" class="as-chip" data-m="practice" aria-pressed="false">Practice</button></div>
    <div id="as-explore">
      <div class="as-row" id="as-scenes" role="group" aria-label="Airport"></div>
      <div class="as-two">
        <figure><figcaption>Chart view, from above</figcaption><div class="as-pic" id="as-chart"></div></figure>
        <figure><figcaption>Side view: tap to move the drone</figcaption><div class="as-pic" id="as-side"></div></figure>
      </div>
      <p class="as-class" id="as-class" aria-live="polite"></p>
      <label for="as-h">Height <span id="as-hl"></span></label>
      <input type="range" id="as-h" min="0" max="3000" step="50" value="300">
      <label for="as-r"><b id="as-rt">Distance from the airport</b> <span id="as-rl"></span></label>
      <input type="range" id="as-r" min="-10" max="10" step="0.25" value="2">
      <div class="as-row"><button type="button" class="as-chip" id="as-near" aria-pressed="false">Zoom in on the lowest 1,500 ft</button></div>
      <p class="as-note" id="as-why"></p>
      <div id="as-rules"></div>
      <p class="as-note"><strong>On the chart:</strong> <span id="as-note"></span></p>
    </div>
    <div id="as-practice" hidden>
      <p class="as-cnt" id="as-pcount"></p>
      <div class="as-pic" id="as-pchart"></div>
      <p class="as-q" id="as-pq"></p>
      <div class="as-row" id="as-pk" role="group" aria-label="Class of airspace"><button type="button" class="as-k" data-k="B">B</button><button type="button" class="as-k" data-k="C">C</button><button type="button" class="as-k" data-k="D">D</button><button type="button" class="as-k" data-k="E">E</button><button type="button" class="as-k" data-k="G">G</button></div>
      <p class="as-note" id="as-p1f" aria-live="polite"></p>
      <div id="as-p2" hidden>
        <p class="as-q">Does Part 107 require airspace authorization to fly a drone at this point?</p>
        <div class="as-row" id="as-pa" role="group" aria-label="Authorization needed"><button type="button" class="as-k" data-v="1">Yes</button><button type="button" class="as-k" data-v="0">No</button></div>
      </div>
      <div id="as-pf" hidden>
        <p class="as-note" id="as-pwhy"></p>
        <div class="as-pic" id="as-pside"></div>
        <div id="as-prules"></div>
        <p class="as-q" id="as-pfinal"></p>
        <button type="button" class="btn btn-primary" id="as-pnext">Next point</button>
      </div>
      <div class="as-class-set">
        <p class="as-note"><strong>For a class:</strong> everyone who opens the same set number gets the same 10 points. Share the link, or print the set with its answer key on a separate page.</p>
        <div class="as-row"><label for="as-setno" style="margin:0">Set number</label><input type="number" id="as-setno" min="1" max="9999" inputmode="numeric"><button type="button" class="as-chip" id="as-load">Open set</button><button type="button" class="as-chip" id="as-link">Copy class link</button><button type="button" class="as-chip" id="as-print">Print worksheet</button></div>
        <input type="text" id="as-url" aria-label="Class link" readonly hidden>
      </div>
    </div>
    <noscript><p class="as-rule warn">The simulator needs JavaScript. The tables below work without it.</p></noscript>
  </section>
  <p class="as-note">The airports are made up for teaching, and their shapes and symbols are simplified. Do not use this for flight planning: real airspace has other shapes, sizes, extensions and part-time hours, shown on the current chart and in the Chart Supplement.</p>
  <p class="as-embed-bar"><a href="@@URL@@" target="_blank" rel="noopener">Airspace simulator &middot; Part 107 Quiz</a></p>

  <div class="as-page-only">
  <h2>How each class looks on a sectional chart</h2>
  <div class="table-scroll"><table>
    <thead><tr><th>Class</th><th>Line on the chart</th><th>Typical size</th><th>Part 107 authorization</th></tr></thead>
    <tbody>
      <tr><td>B</td><td>Solid blue</td><td>Usually the surface to 10,000 ft MSL, in layers shaped for each airport</td><td>Needed</td></tr>
      <tr><td>C</td><td>Solid magenta</td><td>Usually the surface to 4,000 ft above the airport within 5 NM, and a shelf from 1,200 ft above the airport out to 10 NM</td><td>Needed</td></tr>
      <tr><td>D</td><td>Dashed blue, ceiling in a box</td><td>Usually the surface to 2,500 ft above the airport</td><td>Needed</td></tr>
      <tr><td>E, from the surface</td><td>Dashed magenta</td><td>From the surface up to the airspace above</td><td>Needed where it is the surface area of an airport</td></tr>
      <tr><td>E, from 700 ft AGL</td><td>Fuzzy magenta band; the floor is 700 ft on the fuzzy side</td><td>From 700 ft AGL up</td><td>Not needed</td></tr>
      <tr><td>E, from 1,200 ft AGL</td><td>Usually no line; a fuzzy blue band only where it borders Class G</td><td>From 1,200 ft AGL up</td><td>Not needed</td></tr>
      <tr><td>G</td><td>No line of its own</td><td>From the surface up to the floor of Class E</td><td>Not needed</td></tr>
    </tbody>
  </table></div>
  <h2>How to read the numbers</h2>
  <ul>
    <li><strong>Class B and C</strong> print a ceiling over a floor, in hundreds of feet MSL. 100 over 40 means from 4,000 up to 10,000 ft MSL. SFC means the floor is the surface.</li>
    <li><strong>Class D</strong> prints only its ceiling, in a box. [29] means 2,900 ft MSL. A minus sign, as in [-29], means up to but not including 2,900 ft.</li>
    <li><strong>Your drone's height</strong> is above the ground, so add the ground elevation before you compare. 300 ft AGL over ground at 400 ft MSL is 700 ft MSL.</li>
  </ul>
  <h2>Three mistakes this simulator catches</h2>
  <ul>
    <li><strong>"I am inside the circle, so I need authorization."</strong> Under the outer shelf of Class B or C, a drone at 300 ft AGL is usually below that airspace. Try the Class C airport at 7 NM.</li>
    <li><strong>"No tower means no authorization."</strong> Class E that starts at the surface of an airport needs it too. Try "No tower, Class E to the surface".</li>
    <li><strong>"Magenta means authorization."</strong> The fuzzy magenta band only lowers the Class E floor to 700 ft AGL, still above a drone at 400 ft AGL.</li>
  </ul>
  <p>The Part 107 weather minimums do not change with the class: at least 3 statute miles of visibility, 500 ft below clouds and 2,000 ft horizontally from them (14 CFR 107.51).</p>
  <h2>Keep practicing</h2>
  <p><a href="./airspace.html">38 airspace questions</a> &middot; <a href="./chart-image-practice.html">25 questions on real sectional chart images</a> &middot; <a href="./study-guide/airspace-classes-explained.html">Airspace classes explained</a> &middot; <a href="./study-guide/laanc-guide.html">How to get LAANC authorization</a></p>
  <p>Ready for the whole test? Take the free <a href="./mock-exam.html">60-question mock exam</a>, or see what the <a data-cta="topic_page" href="./premium.html">Premium Pack</a> adds.</p>
  <h2>Use this simulator in a class</h2>
  <div class="as-embed"><p>Paste this code into a page in Canvas, Moodle, Google Sites or another site to show the simulator there. It is free for teaching, with the link back kept.</p>
  <label for="as-embed">Embed code</label>
  <textarea id="as-embed" readonly>&lt;iframe src="@@URL@@?embed=1" title="Airspace simulator" style="border:0;width:100%;height:1100px" loading="lazy"&gt;&lt;/iframe&gt;
&lt;p&gt;&lt;a href="@@URL@@"&gt;Airspace simulator&lt;/a&gt; from Part107Quiz.com&lt;/p&gt;</textarea></div>
  <h2>Questions</h2>
  @@FAQ@@
  <p class="as-note">Sources: 14 CFR 107.41 and 107.51; FAA Aeronautical Information Manual, chapter 3; FAA Aeronautical Chart Users' Guide. Checked January 1, 2027.</p>
  </div>
  </article>
</main>
"""
faq = "\n  ".join('<details class="faq"><summary>%s</summary><p>%s</p></details>' % (E(q), E(a)) for q, a in FAQ)
out = (head_top + "<title>%s</title>\n" % E(TITLE)
       + '<meta name="description" content="%s">\n<link rel="canonical" href="%s">\n' % (html.escape(DESC), URL)
       + '<meta property="og:title" content="%s">\n<meta property="og:description" content="%s">\n<meta property="og:url" content="%s">\n<meta property="og:type" content="website">\n' % (html.escape(TITLE), html.escape(DESC), URL)
       + '<link rel="icon" href="./favicon.svg" type="image/svg+xml">\n<link rel="stylesheet" href="./styles.css">\n'
       + '<script>if(/[?&]embed=1(&|$)/.test(location.search))document.documentElement.classList.add("as-embedded");</script>\n'
       + "<style>%s</style>\n" % CSS + '<script src="./airspace-sim.js?v=1" defer></script>\n'
       + '<script type="application/ld+json">\n%s\n</script>\n</head>\n<body>\n' % json.dumps(ld, ensure_ascii=False, indent=1)
       + header + "\n" + MAIN.replace("@@URL@@", URL).replace("@@FAQ@@", faq) + "\n" + footer + "\n" + cookie + "</body>\n</html>\n")
(ROOT / "airspace-simulator.html").write_text(out, encoding="utf-8", newline="\n")
print("wrote airspace-simulator.html", len(out))
