"""Browser check of sectional-chart-symbols-quiz.html.
Usage: python -X utf8 tools/sectional_sim_check.py [--live] [--engine webkit] [--width 390] [--shots DIR]"""
import functools
import http.server
import re
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
arg = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
ENG, SHOTS = arg("--engine", "chromium"), arg("--shots")
SIZES = [(360, 740), (390, 844), (1280, 900)]
if arg("--width"):
    SIZES = [s for s in SIZES if s[0] == int(arg("--width"))]
PAGE = "sectional-chart-symbols-quiz.html"
fails, n = [], 0


def ok(c, *why):
    global n
    n += 1
    if not c:
        fails.append(why)
        print("FAIL", *why)


class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


if "--live" in sys.argv:
    base = "https://part107quiz.com/"
else:
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d/" % srv.server_port

# texts of a picture that overlap each other, or leave the picture
OVER = """sel=>{const s=document.querySelector(sel+' svg');if(!s)return ['no picture'];const R=s.getBoundingClientRect(),out=[];
const t=[...s.querySelectorAll('text')].filter(e=>!e.hasAttribute('transform')&&e.parentNode.tagName!=='g').map(e=>[e.textContent,e.getBBox()]);
for(let i=0;i<t.length;i++){const a=t[i][1];if(a.x<-1||a.y<-3||a.x+a.width>361||a.y+a.height>394)out.push('outside '+t[i][0]);
for(let j=i+1;j<t.length;j++){const b=t[j][1],w=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x),h=Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y);
if(w>2&&h>a.height*.35)out.push(t[i][0]+' over '+t[j][0]);}}return out}"""

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    for w, h in SIZES:
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, reduced_motion="reduce")
        pg = ctx.new_page()
        pg.goto(base + "privacy.html", wait_until="domcontentloaded")
        pg.evaluate("localStorage.setItem('cookieOk','1')")
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        if "--live" not in sys.argv:
            pg.route(re.compile("googletagmanager|google-analytics"), lambda r: r.abort())
        pg.goto(base + PAGE, wait_until="load")
        pg.wait_for_selector("#sc-app[data-ready]")
        shot = lambda name, sel: pg.locator(sel).screenshot(path=f"{SHOTS}/{name}_{w}.png") if SHOTS and ENG == "chromium" else None
        wide = lambda what: ok(pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), w, "sideways scroll", what)

        def small(what):
            t = pg.evaluate("[...document.querySelectorAll('#sc-app button,#sc-app input')].filter(e=>e.offsetParent&&(e.offsetHeight<43.5||e.offsetWidth<43.5)).map(e=>e.id||e.textContent)")
            ok(not t, w, "small targets", what, t)
        # map: every mark by its button and by a tap on the drawing
        objs = pg.evaluate("Sectional.OBJ.map(o=>[o.id,o.n,Sectional.px(o.x)/360,Sectional.py(o.y)/392])")
        for oid, name, fx, fy in objs:
            pg.locator(f'#sc-objs [data-o="{oid}"]').click()
            ok(pg.locator("#sc-info h2").inner_text() == name, w, "button", name)
            pg.locator('#sc-objs [data-o="mef"]').click() if oid != "mef" else pg.locator('#sc-objs [data-o="vr"]').click()
            bx = pg.locator("#sc-map svg").bounding_box()
            pg.locator("#sc-map svg").click(position={"x": bx["width"] * fx, "y": bx["height"] * fy})
            ok(pg.locator("#sc-info h2").inner_text() == name, w, "tap", name, pg.locator("#sc-info h2").inner_text())
            o = [x for x in pg.evaluate(OVER, "#sc-map")]
            ok(not o, w, "map text", oid, o)
            if oid in ("halden", "harlow", "oakes"):
                o = pg.evaluate(OVER, "#sc-info .sc-pic")
                ok(not o, w, "data block", oid, o)
                shot("info_" + oid, "#sc-info")
        shot("map", "#sc-map-view")
        # empty spots: the coordinates counted here from the 41 and 97 degree lines
        for x, y in ((9, 7), (3, 16), (28, 20), (0, 0), (30, 30), (18, 19), (34, 20), (-4, 9), (8, -2), (6, 33)):
            bx = pg.locator("#sc-map svg").bounding_box()
            pg.locator("#sc-map svg").click(position={"x": bx["width"] * (57 + x * 8.2) / 360, "y": bx["height"] * (36 + y * 10.6) / 392})
            la, lo = 41 * 60 - y, 97 * 60 + 30 - x
            want = "%d°%02d'N, %d°%02d'W" % (la // 60, la % 60, lo // 60, lo % 60)
            ok(pg.locator("#sc-info h2").inner_text() == want, w, "spot", x, y, pg.locator("#sc-info h2").inner_text(), want)
        shot("spot", "#sc-map")
        # taps on a label, a line or an edge still find the mark
        for name, fx, fy in (("Tower 1179 (285)", 133, 89), ("Dashed blue circle", 185, 126), ("Dashed blue circle", 229, 66), ("Gray line VR1257", 262, 213), ("Yellow area", 78, 308), ("Halden airport", 229, 146), ("Tall tower 1822 (1210)", 197, 320)):
            bx = pg.locator("#sc-map svg").bounding_box()
            pg.locator("#sc-map svg").click(position={"x": bx["width"] * fx / 360, "y": bx["height"] * fy / 392})
            ok(pg.locator("#sc-info h2").inner_text() == name, w, "tap near", name, pg.locator("#sc-info h2").inner_text())
        pg.evaluate("[['sc-la',5],['sc-lo',22]].forEach(a=>{const e=document.getElementById(a[0]);e.value=a[1];e.dispatchEvent(new Event('input'))})")
        ok(pg.locator("#sc-info h2").inner_text() == "40°35'N, 97°22'W", w, "sliders", pg.locator("#sc-info h2").inner_text())
        wide("map"), small("map")
        # symbols: what people type finds the card
        pg.locator('#sc-modes [data-m="symbols"]').click()
        ok(pg.locator("#sc-cards li").count() == pg.evaluate("Sectional.CARDS.length"), w, "all cards")
        for word, card in (("flag", "chk"), ("star", "beacon"), ("star", "ctstar"), ("*L", "lstar"), ("yellow", "city"), ("big blue numbers", "mef"), ("dashed blue", "d"), ("dashed magenta", "es"), ("RP", "rp"), ("wx", "wx"),
                           ("objectionable", "obj"), ("aoe", "aoe"), ("pvt", "priv"), ("sfc", "sfc"), ("moa", "moa"), ("vr", "vr4"), ("T", "sfc"), ("parachute", "para"), ("anchor", "sea"), ("ua", "ua"), ("class e", "e7"), ("tower", "blue")):
            pg.locator("#sc-find").fill(word)
            ok(pg.locator(f'#sc-cards li[data-c="{card}"]').count() == 1, w, "find", word, card)
        pg.locator("#sc-find").fill("zzz")
        ok(pg.locator("#sc-cards li").count() == 0 and "Nothing matches" in pg.locator("#sc-n").inner_text(), w, "no match")
        pg.locator("#sc-find").fill("")
        wide("symbols"), small("symbols")
        shot("symbols", "#sc-symbols-view")
        # practice: whole sets, one question wrong on purpose
        pg.locator('#sc-modes [data-m="practice"]').click()
        for topic, setno in (("mix", 42), ("coord", 7), ("apt", 12), ("tow", 3), ("sym", 88)):
            pg.locator(f'#sc-topics [data-t="{topic}"]').click()
            pg.locator("#sc-setno").fill(str(setno))
            pg.locator("#sc-load").click()
            data = pg.evaluate("([t,s])=>Sectional.makeSet(t,s).map(q=>[q.right,q.t,!!q.small])", [topic, setno])
            for i, (right, kind, sm) in enumerate(data):
                if not sm:
                    o = pg.evaluate(OVER, "#sc-ppic")
                    ok(not o, w, topic, setno, i + 1, kind, "picture text", o)
                if topic != "sym" and w == 390 and i < 7:
                    shot(f"q_{topic}{i}", "#sc-ppic")
                k = (right + 1) % 3 if i == 4 else right
                pg.locator(f'#sc-opts [data-i="{k}"]').click()
                ok(pg.locator("#sc-ok").inner_text().startswith("Not this time" if i == 4 else "Correct"), w, topic, i + 1, "verdict")
                ok(pg.locator("#sc-opts .right").count() == 1 and pg.locator("#sc-opts .wrong").count() == (i == 4), w, topic, i + 1, "marks")
                if kind in ("read", "find"):
                    ok(pg.locator("#sc-ppic svg path[stroke='#b34700']").count() == 1, w, topic, i + 1, "answer lines")
                    if i < 4:
                        shot(f"a_{topic}{i}", "#sc-practice-view")
                if i < 9:
                    pg.locator("#sc-next").click()
                    ok(pg.evaluate("document.activeElement.id") == "sc-q", w, topic, i + 1, "focus on the question")
            ok(pg.locator("#sc-final").inner_text() == f"Set {setno} finished: 9 of 10.", w, topic, "score", pg.locator("#sc-final").inner_text())
        wide("practice"), small("practice")
        pg.goto(base + PAGE + "?topic=tow&set=42", wait_until="load")
        ok("Towers set 42, question 1" in pg.locator("#sc-count").inner_text(), w, "class link")
        pg.evaluate("window.print=()=>{}")
        pg.locator("#sc-link").click()
        ok(pg.locator("#sc-url").input_value().endswith("?topic=tow&set=42"), w, "copied link")
        pg.locator("#sc-setno").fill("50")
        pg.locator("#sc-link").click()
        ok(pg.locator("#sc-url").input_value().endswith("&set=50") and "set 50" in pg.locator("#sc-count").inner_text(), w, "typed number reaches the link")
        pg.locator("#sc-setno").fill("42")
        pg.locator("#sc-setno").press("Enter")
        ok("set 42" in pg.locator("#sc-count").inner_text(), w, "Enter opens the set")
        pg.locator('#sc-topics [data-t="mix"]').click()
        pg.locator("#sc-print").click()
        pg.emulate_media(media="print")
        ok(pg.locator("#as-sheet .as-item svg").count() == 10 and pg.locator("#as-sheet .as-key li").count() == 10 and not pg.locator(".site-footer").is_visible(), w, "print sheet")
        if SHOTS and ENG == "chromium" and w == 1280:
            pg.pdf(path=f"{SHOTS}/sheet.pdf", format="Letter")
        pg.emulate_media(media="screen")
        pg.evaluate("window.dispatchEvent(new Event('afterprint'))")
        pg.locator('#sc-modes [data-m="symbols"]').click()
        pg.locator("#sc-pcards").click()
        pg.emulate_media(media="print")
        ok(pg.locator("#as-sheet .sc-pc svg").count() == pg.evaluate("Sectional.CARDS.length"), w, "symbol sheet")
        if SHOTS and ENG == "chromium" and w == 1280:
            pg.pdf(path=f"{SHOTS}/symbols.pdf", format="Letter")
        pg.emulate_media(media="screen")
        pg.goto(base + PAGE + "?embed=1", wait_until="load")
        ok(pg.locator("#sc-map svg").is_visible() and not pg.locator(".site-footer").is_visible() and not pg.locator("#cookieBanner").is_visible() and pg.locator(".as-embed-bar a").is_visible(), w, "embed")
        ok(not errs, w, "script errors", errs)
        ctx.close()
    b.close()
print(ENG, [s[0] for s in SIZES], n, "checks,", len(fails), "failures")
sys.exit(1 if fails else 0)
