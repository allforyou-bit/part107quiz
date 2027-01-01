"""Browser check of airspace-simulator.html. Usage: python -X utf8 tools/airspace_sim_check.py [--live] [--engine webkit] [--shots DIR]
Plays whole sets with answers worked out here from a separate rule table, not from the page's own answer."""
import functools
import http.server
import re
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ENG = sys.argv[sys.argv.index("--engine") + 1] if "--engine" in sys.argv else "chromium"
SHOTS = Path(sys.argv[sys.argv.index("--shots") + 1]) if "--shots" in sys.argv else None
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
ELEV = dict(g=900, e7=650, es=1250, d=400, c=1000, b=600)


def truth(k, r, h):
    m, r = ELEV[k] + h, abs(r)
    if k == "b" and m <= 10000 and (r <= 6 or (r <= 13 and m >= 2500) or (r <= 20 and m >= 4000)):
        return "B"
    if k == "c" and m <= 5000 and (r <= 5 or (r <= 10 and m >= 2200)):
        return "C"
    if k == "d" and r <= 4.5 and m <= 2900:
        return "D"
    if k == "es" and r <= 4:
        return "E"
    seven = {"b": 22.5, "c": 13, "d": 8, "es": 7.5, "e7": 6, "g": -1}[k]
    return "E" if h >= (700 if r <= seven else 1200) else "G"


def auth(k, r, c):
    return c in "BCD" or (c == "E" and k == "es" and abs(r) <= 4)


with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    for w, h in ((360, 740), (390, 844), (1280, 900)):
        ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, reduced_motion="reduce")
        pg = ctx.new_page()
        pg.goto(base + "privacy.html", wait_until="domcontentloaded")
        pg.evaluate("localStorage.setItem('cookieOk','1')")
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        if "--live" not in sys.argv:
            pg.route(re.compile("googletagmanager|google-analytics"), lambda r: r.abort())
        pg.goto(base + "airspace-simulator.html", wait_until="load")
        pg.wait_for_selector("#as-app[data-ready]")
        ok(pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), w, "sideways scroll")
        for k in ELEV:
            pg.locator(f'#as-scenes [data-s="{k}"]').click()
            for frac in (0.15, 0.45, 0.8):
                for alt in (300, 1000, 2500):
                    r = pg.evaluate("""([f,a])=>{const R=document.getElementById('as-r'),H=document.getElementById('as-h');
                        R.value=f*R.max;R.dispatchEvent(new Event('input'));H.value=a;H.dispatchEvent(new Event('input'));return [+R.value,+H.value]}""", [frac, alt])
                    c = truth(k, *r)
                    ok(pg.locator("#as-class").inner_text() == "Class " + c, w, k, r, "class", pg.locator("#as-class").inner_text(), "want", c)
                    t = pg.locator("#as-rules").inner_text()
                    ok(("Airspace authorization needed" in t) == auth(k, r[0], c) and ("Above 400 ft" in t) == (r[1] > 400), w, k, r, t[:80])
            if SHOTS and ENG == "chromium" and w == 390:
                pg.locator("#as-explore .as-two").screenshot(path=str(SHOTS / f"scene_{k}.png"))
        pg.locator('#as-scenes [data-s="c"]').click()
        # a tap on the side view moves the drone there
        box = pg.locator("#as-side svg").bounding_box()
        pg.mouse.click(box["x"] + box["width"] * 0.5, box["y"] + box["height"] * 0.5) if box["y"] + box["height"] * 0.5 < h else pg.locator("#as-side svg").click()
        ok(pg.locator("#as-class").inner_text() == "Class C", w, "tap on the side view")
        pg.locator("#as-near").click()
        ok(int(pg.locator("#as-h").input_value()) <= 1500, w, "low view")
        if SHOTS and ENG == "chromium":
            pg.evaluate("scrollTo(0,0)")
            pg.screenshot(path=str(SHOTS / f"as_{w}.png"), full_page=(w == 390))
        pg.locator('#as-modes [data-m="practice"]').click()
        for setno in (7, 42, 301):
            pg.locator("#as-setno").fill(str(setno))
            pg.locator("#as-load").click()
            data = pg.evaluate("(s)=>Airspace.makeSet(s)", setno)
            good = 0
            for i, q in enumerate(data):
                c = truth(q["s"], q["r"], q["h"])
                a = auth(q["s"], q["r"], c)
                bad = i == 3
                pick = ("G" if c != "G" else "E") if bad else c
                pg.locator(f'#as-pk [data-k="{pick}"]').click()
                if q["h"] <= 400:
                    pg.locator(f'#as-pa [data-v="{int(a)}"]').click()
                ok(pg.locator("#as-p1f").inner_text().startswith("Not this time" if bad else "Correct"), w, "set", setno, i + 1, q, c)
                ok(pg.locator("#as-pa .wrong").count() == 0, w, "set", setno, i + 1, "authorization", q, c)
                good += not bad
                if i < 9:
                    pg.locator("#as-pnext").click()
                    ok(f"point {i + 2} of 10" in pg.locator("#as-pcount").inner_text(), w, "set", setno, i + 1, "next button")
            ok(f"finished: {good} of 10" in pg.locator("#as-pfinal").inner_text(), w, "score", pg.locator("#as-pfinal").inner_text())
            if SHOTS and setno == 42 and w == 390 and ENG == "chromium":
                pg.locator("#as-practice").screenshot(path=str(SHOTS / "practice.png"))
        small = pg.evaluate("[...document.querySelectorAll('#as-app button,#as-app input')].filter(e=>e.offsetParent&&(e.offsetHeight<43.5||e.offsetWidth<43.5)).map(e=>e.id||e.textContent)")
        ok(not small, w, "small targets", small)
        ok(pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), w, "sideways scroll in practice")
        pg.goto(base + "airspace-simulator.html?set=42", wait_until="load")
        ok("Set 42, point 1" in pg.locator("#as-pcount").inner_text(), w, "class link")
        pg.evaluate("window.print=()=>{}")
        pg.locator("#as-print").click()
        pg.emulate_media(media="print")
        ok(pg.locator("#as-sheet .as-item svg").count() == 10 and pg.locator("#as-sheet").is_visible() and not pg.locator(".site-footer").is_visible(), w, "print sheet")
        if SHOTS and ENG == "chromium" and w == 1280:
            pg.pdf(path=str(SHOTS / "sheet.pdf"), format="Letter")
        pg.emulate_media(media="screen")
        pg.goto(base + "airspace-simulator.html?embed=1", wait_until="load")
        ok(pg.locator("#as-side svg").is_visible() and not pg.locator(".site-footer").is_visible() and not pg.locator("#cookieBanner").is_visible() and pg.locator(".as-embed-bar a").is_visible(), w, "embed")
        ok(not errs, w, "script errors", errs)
        ctx.close()
    b.close()
print(ENG, n, "checks,", len(fails), "failures")
sys.exit(1 if fails else 0)
