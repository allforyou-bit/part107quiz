"""Builds sectional-chart-symbols-quiz.html. The header, footer and cookie script are taken from metar-taf-decoder.html
and the shared card styles from build_airspace_simulator.py, so a change there is picked up on the next run.
Usage: python -X utf8 tools/build_sectional_practice.py"""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SLUG = "sectional-chart-symbols-quiz"
URL = "https://part107quiz.com/%s.html" % SLUG
TITLE = "Sectional Chart Symbols Quiz and Lat/Long Practice"
DESC = "Tap a sectional chart to see what each symbol and number means, look up any mark, and practice latitude, longitude, airport data and tower heights. Free."
assert len(TITLE) <= 60 and 120 <= len(DESC) <= 165, (len(TITLE), len(DESC))

FAQ = [
    ("What are the big blue numbers on a sectional chart?",
     "They are maximum elevation figures, one for each quadrangle of 30 by 30 minutes. A large 2 with a smaller 5 means 2,500 ft MSL: the highest known terrain or obstacle there, with a margin added and rounded up."),
    ("What does the flag mean on a sectional chart?",
     "A magenta flag marks a VFR checkpoint, a landmark pilots use to report where they are. Expect aircraft near it."),
    ("What does the star mean on a sectional chart?",
     "It depends on where it is. An open star by an airport symbol is the airport beacon, which runs from sunset to sunrise. A solid star after a tower frequency means the control tower works part-time."),
    ("What does *L mean on a sectional chart?",
     "L means the runway edge lights are on from sunset to sunrise. *L means there is a limitation, such as part-time or pilot-controlled lights, and the Chart Supplement has the details. A dash means no runway edge lights."),
    ("What does yellow mean on a sectional chart?",
     "Yellow shows populated places, drawn in the shape of the town or city. A small circle marks a place too small to draw in yellow."),
    ("How do you find latitude and longitude on a sectional chart?",
     "The ticked lines are 30 minutes apart and each small tick is 1 minute. Find a line with its degrees printed, then count ticks to your point. In the United States latitude grows toward the north and west longitude grows toward the left."),
    ("Are tower heights on a sectional chart MSL or AGL?",
     "Both. The top number is the top of the tower in feet MSL. The number in parentheses is its height above the ground (AGL). Subtract them to get the elevation of the ground at its base."),
    ("How do you find the runway length on a sectional chart?",
     "Read the last data line under the airport name. In 412 *L 42 122.8, the 42 is the longest runway in hundreds of feet, about 4,200 ft. The 412 is the airport elevation."),
]

shared = (ROOT / "tools" / "build_airspace_simulator.py").read_text(encoding="utf-8")
SHARED_CSS = shared[shared.index('CSS = """') + 9:shared.index('"""\n\nsrc =')].replace("\\\\", "\\")
assert ".as-chip" in SHARED_CSS and "@media print" in SHARED_CSS
CSS = SHARED_CSS + """.sc-pic svg{display:block;width:100%;height:auto;border:1px solid var(--line-2);border-radius:10px}
.sc-map svg{max-width:560px;margin:0 auto;cursor:crosshair}
#sc-ppic{max-width:560px;margin:0 auto}
#sc-ppic.sc-small{max-width:260px}
.sc-h{font-size:1.15rem;margin:14px 0 6px;color:var(--navy)}
.sc-dl{margin:8px 0}
.sc-dl div{display:grid;grid-template-columns:110px minmax(0,1fr);gap:10px;padding:7px 0;border-top:1px solid var(--line)}
.sc-dl dt{font-weight:800;color:var(--navy)}
.sc-dl dd{margin:0;font-size:.95rem}
.sc-opt{display:block;width:100%;min-height:48px;margin:0 0 8px;padding:10px 14px;text-align:left;border:2px solid var(--line-2);border-radius:10px;background:#fff;color:var(--navy);font:inherit;font-weight:600;cursor:pointer}
.sc-opt:focus-visible{outline:3px solid var(--sky);outline-offset:2px}
.sc-opt:disabled{cursor:default;color:var(--ink-2)}
.sc-opt.right{border-color:var(--green);background:var(--green-soft);color:#0f5a2c}
.sc-opt.wrong{border-color:var(--red);background:var(--red-soft);color:#8c1f1f}
.sc-opt.right::after{content:" \\2713"}
.sc-opt.wrong::after{content:" \\2717"}
#sc-find{width:100%;font:inherit;min-height:48px;padding:8px 12px;border:2px solid var(--line-2);border-radius:10px}
#sc-setno{width:96px}
#sc-url{width:100%}
.prose .sc-cards{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
.sc-cards li{display:grid;grid-template-columns:118px minmax(0,1fr);gap:12px;align-items:center;margin:0;padding:8px;border:1px solid var(--line);border-radius:10px}
.sc-cards svg{display:block;width:118px;height:auto;border-radius:6px}
.sc-cards p{margin:3px 0 0;font-size:.9rem}
#sc-practice-view{scroll-margin-top:76px}
#sc-q:focus{outline:none}
.sc-cc{display:inline-flex;align-items:center;justify-content:center;width:1.15em;height:1.15em;border-radius:50%;background:#7d1f4b;color:#fff;font-size:.9em;font-weight:800;line-height:1}
@media(min-width:900px){.prose .sc-cards{grid-template-columns:1fr 1fr}.sc-split{display:grid;grid-template-columns:1fr 1fr;gap:18px;align-items:start}.sc-split #sc-info .sc-h{margin-top:0}}
@media print{
#as-sheet svg{box-sizing:border-box}
#as-sheet .sc-psmall svg{width:45%}
#as-sheet ol[type=A]{margin:3pt 0 0;padding-left:18pt}
.sc-pc{display:grid;grid-template-columns:repeat(5,1fr);gap:4pt 7pt;font-size:7.5pt;line-height:1.2}
.sc-pc h2{grid-column:1/-1;font-size:10pt;margin:3pt 0 0}
.sc-pc div{break-inside:avoid}
.sc-pc svg{display:block;width:62%;height:auto;border:1px solid #999}
.sc-pc b{font-weight:600}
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
    {"@type": "WebApplication", "name": "Sectional Chart Practice", "url": URL, "applicationCategory": "EducationalApplication",
     "operatingSystem": "Any (runs in the browser)", "isAccessibleForFree": True, "description": DESC},
    {"@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Home", "item": "https://part107quiz.com/"},
        {"@type": "ListItem", "position": 2, "name": "Sectional Chart Symbols Quiz", "item": URL}]},
    {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]}]}

MAIN = """<main class="container narrow as-wrap">
  <p class="breadcrumb as-page-only"><a href="./">Home</a> &rsaquo; <a href="./study-guide/how-to-read-a-sectional-chart.html">Sectional charts</a> &rsaquo; Symbols quiz</p>
  <article class="prose">
  <h1>Sectional Chart Symbols Quiz and Map Practice</h1>
  <p class="as-page-only">Tap the map to see what each mark means, look up a symbol, or answer 10 questions at a time on coordinates, airport data, tower heights and symbols.</p>

  <section class="as-card" id="sc-app" aria-label="Sectional chart practice" data-mode="map">
    <div class="as-row" id="sc-modes" role="group" aria-label="Mode"><button type="button" class="as-chip" data-m="map" aria-pressed="true">Map</button><button type="button" class="as-chip" data-m="symbols" aria-pressed="false">Symbols</button><button type="button" class="as-chip" data-m="practice" aria-pressed="false">Practice</button></div>
    <div id="sc-map-view">
      <p class="as-note">Tap a symbol to read it. Tap an empty spot to read its latitude and longitude.</p>
      <div class="sc-split">
        <div>
          <div class="sc-pic sc-map" id="sc-map"></div>
          <label for="sc-la">Latitude <span id="sc-lal"></span></label><input type="range" id="sc-la" min="-3" max="33" step="1" value="12">
          <label for="sc-lo">Longitude <span id="sc-lol"></span></label><input type="range" id="sc-lo" min="-6" max="36" step="1" value="12" dir="rtl">
        </div>
        <div id="sc-info" aria-live="polite"></div>
      </div>
      <p class="as-note"><strong>On this map:</strong></p>
      <div class="as-row" id="sc-objs" role="group" aria-label="Marks on the map"></div>
    </div>
    <div id="sc-symbols-view" hidden>
      <label for="sc-find">What do you see on the chart?</label>
      <input type="search" id="sc-find" placeholder="flag, star, *L, yellow, dashed blue" autocomplete="off">
      <p class="as-cnt" id="sc-n" aria-live="polite"></p>
      <div class="as-row"><button type="button" class="as-chip" id="sc-pcards">Print the symbol sheet</button></div>
      <div id="sc-cards"></div>
    </div>
    <div id="sc-practice-view" hidden>
      <div class="as-row" id="sc-topics" role="group" aria-label="Topic"></div>
      <p class="as-cnt" id="sc-count"></p>
      <div class="sc-pic" id="sc-ppic"></div>
      <p class="as-q" id="sc-q" tabindex="-1"></p>
      <div id="sc-opts" role="group" aria-label="Answers"></div>
      <div id="sc-res" hidden>
        <p class="as-q" id="sc-ok" role="status"></p>
        <p class="as-note" id="sc-why"></p>
        <p class="as-q" id="sc-final"></p>
        <button type="button" class="btn btn-primary" id="sc-next">Next question</button>
      </div>
      <div class="as-class-set">
        <p class="as-note"><strong>For a class:</strong> everyone who opens the same topic and set number gets the same 10 questions. Share the link, or print the set with its answer key on a separate page. Print in color, because some answers depend on blue or magenta.</p>
        <div class="as-row"><label for="sc-setno" style="margin:0">Set number</label><input type="number" id="sc-setno" min="1" max="9999" inputmode="numeric"><button type="button" class="as-chip" id="sc-load">Open set</button><button type="button" class="as-chip" id="sc-link">Copy class link</button><button type="button" class="as-chip" id="sc-print">Print worksheet</button></div>
        <input type="text" id="sc-url" aria-label="Class link" readonly hidden>
      </div>
    </div>
    <noscript><p class="as-rule warn">The map and quiz need JavaScript. The guide below works without it.</p></noscript>
  </section>
  <p class="as-note">The charts are made up and the symbols are simplified drawings. Do not use them for flight planning.<span class="as-page-only"> Real charts are more crowded, so practice on <a href="./chart-image-practice.html">25 real FAA chart excerpts</a> too.</span></p>
  <p class="as-embed-bar"><a href="@@URL@@" target="_blank" rel="noopener">Sectional chart practice &middot; Part 107 Quiz</a></p>

  <div class="as-page-only">
  <h2>How to read latitude and longitude on a sectional chart</h2>
  <ol>
    <li><strong>Find a line with degrees printed on it.</strong> Lines across the chart are latitude. Lines up and down are longitude.</li>
    <li><strong>Know the spacing.</strong> The ticked lines are 30 minutes apart, so the next line north of 41&deg; is 41&deg;30', not 42&deg;. Each small tick is 1 minute, with longer ticks at 5 and 10.</li>
    <li><strong>Count toward your point.</strong> Going north adds minutes of latitude. Going left (west) adds minutes of longitude.</li>
    <li><strong>Going the other way, subtract.</strong> 8 ticks below 41&deg; is 40&deg;52'N. 9 ticks to the right of 97&deg; is 96&deg;51'W.</li>
  </ol>
  <p>The usual slip is counting longitude to the right, like a ruler. In the United States, west longitude grows to the left.</p>
  <h2>How to read the airport data</h2>
  <div class="table-scroll"><table>
    <thead><tr><th>On the chart</th><th>Meaning</th></tr></thead>
    <tbody>
      <tr><td>Blue or magenta</td><td>Blue: control tower. Magenta: no control tower</td></tr>
      <tr><td>CT - 118.5</td><td>Control tower frequency. A solid star after it: part-time</td></tr>
      <tr><td><span class="sc-cc">C</span> after a frequency</td><td>That frequency is the CTAF</td></tr>
      <tr><td>AWOS-3 118.325</td><td>Automated weather report</td></tr>
      <tr><td>412</td><td>Airport elevation: 412 ft MSL</td></tr>
      <tr><td>L, *L or a dash</td><td>Runway lights from sunset to sunrise, lights with a limitation, or none</td></tr>
      <tr><td>42</td><td>Longest runway: about 4,200 ft</td></tr>
      <tr><td>RP 18</td><td>Right traffic pattern for runway 18</td></tr>
      <tr><td>Star above the symbol</td><td>Airport beacon</td></tr>
      <tr><td>Four marks around the circle</td><td>Fuel is available</td></tr>
      <tr><td>(Pvt)</td><td>Private airport</td></tr>
    </tbody>
  </table></div>
  <h2>How to read a tower: 1179 (285)</h2>
  <ul>
    <li><strong>1179</strong> is the top, in feet MSL.</li>
    <li><strong>(285)</strong> is the height above the ground.</li>
    <li><strong>1179 &minus; 285 = 894</strong> ft MSL is the ground at its base.</li>
    <li><strong>1179 + 400 = 1,579</strong> ft MSL is the highest a Part 107 flight may go while it stays within 400 ft of the tower (14 CFR 107.51(b)). Airspace rules still apply.</li>
  </ul>
  <p>Sectionals typically show obstructions taller than 200 ft above the ground, or taller than 299 ft inside yellow city areas. Lower towers and wires may not be on the chart, so look at the site itself.</p>
  <h2>Keep practicing</h2>
  <p><a href="./chart-image-practice.html">25 questions on real sectional chart images</a> &middot; <a href="./airspace-simulator.html">Airspace simulator</a> &middot; <a href="./study-guide/how-to-read-a-sectional-chart.html">How to read a sectional chart</a> &middot; <a href="./airspace.html">38 airspace questions</a></p>
  <p>Ready for the whole test? Take the free <a href="./mock-exam.html">60-question mock exam</a>, or see what the <a data-cta="topic_page" href="./premium.html">Premium Pack</a> adds.</p>
  <h2>Use it in a class</h2>
  <div class="as-embed"><p>Paste this code into a page in Canvas, Moodle, Google Sites or another site to show the practice there. It is free for teaching, with the link back kept.</p>
  <label for="as-embed">Embed code</label>
  <textarea id="as-embed" readonly>&lt;iframe src="@@URL@@?embed=1" title="Sectional chart practice" style="border:0;width:100%;height:1100px" loading="lazy"&gt;&lt;/iframe&gt;
&lt;p&gt;&lt;a href="@@URL@@"&gt;Sectional chart practice&lt;/a&gt; from Part107Quiz.com&lt;/p&gt;</textarea></div>
  <h2>Questions</h2>
  @@FAQ@@
  <p class="as-note">Sources: FAA Aeronautical Chart Users' Guide (effective July 9, 2026); 14 CFR 107.39, 107.45, 107.51, 107.52 and 107.53. Checked January 1, 2027.</p>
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
       + "<style>%s</style>\n" % CSS + '<script src="./sectional-sim.js?v=1" defer></script>\n'
       + '<script type="application/ld+json">\n%s\n</script>\n</head>\n<body>\n' % json.dumps(ld, ensure_ascii=False, indent=1)
       + header + "\n" + MAIN.replace("@@URL@@", URL).replace("@@FAQ@@", faq) + "\n" + footer + "\n" + cookie + "</body>\n</html>\n")
(ROOT / (SLUG + ".html")).write_text(out, encoding="utf-8", newline="\n")
print("wrote", SLUG, len(out))
