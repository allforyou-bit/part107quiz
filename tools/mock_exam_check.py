#!/usr/bin/env python3
"""Drive the 60-question mock exam in real browsers.

  python tools/mock_exam_check.py [base-url] [screenshot-dir]

Default base is the working tree (file://). Checks the draw over many attempts,
the three-choice cut, chart images, flag / back / change / review / submit, the
timeout, the score against an independent count, and that topic tests keep four
choices. GA4 and every other outside request is blocked.
"""
import html
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
BASE = (sys.argv[1] if len(sys.argv) > 1 else ROOT.as_uri()).rstrip("/")
SHOTS = Path(sys.argv[2]) if len(sys.argv) > 2 else None
PLAN = {"Regulations": 29, "Airspace & Requirements": 12, "Weather": 3, "Loading & Performance": 1, "Operations": 15}


def bank():
    b = (ROOT / "bank.js").read_text(encoding="utf-8")
    d = json.JSONDecoder()
    qs = [d.raw_decode(b[m.start():])[0] for m in re.finditer(r'\{"id":"', b)]
    c = (ROOT / "chart-bank.js").read_text(encoding="utf-8")
    qs += json.loads(c[c.index("["):c.rindex("]") + 1])
    # the page writes question text as HTML but options as it finds them
    plain = lambda t: html.unescape(re.sub(r"<[^>]+>", "", t))
    for q in qs:
        q["options"] = [plain(o) for o in q["options"]]
    return {(plain(q["q"]), q.get("img", "")): q for q in qs}


BANK = bank()


def run(engine, width):
    fails, n = [], 0

    def ok(cond, what):
        nonlocal n
        n += 1
        if not cond:
            fails.append(f"{engine} {width}: {what}")

    with sync_playwright() as p:
        br = getattr(p, engine).launch()
        pg = br.new_context(viewport={"width": width, "height": 800}).new_page()
        pg.route("**/*", lambda r: r.continue_() if r.request.url.startswith(BASE) else r.abort())
        pg.set_default_timeout(8000)
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        # everything but the double-click part runs faster than a person: lift the
        # half-second guard by handing clicks on as keyboard clicks (detail 0)
        pg.add_init_script("addEventListener('click', e => { if (!window.__guard) Object.defineProperty(e, 'detail', {value: 0}); }, true)")
        pg.add_init_script("document.addEventListener('p107:finished', e => window.__fin = e.detail)")

        def shot(name):
            if SHOTS and engine == "chromium":
                pg.screenshot(path=str(SHOTS / f"{name}-{width}.png"))

        def sideways(where):
            ok(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{where}: page scrolls sideways")

        def current():
            return pg.evaluate("""() => ({q: document.querySelector('.qtext').textContent,
              img: (document.querySelector('.quiz-fig img') || {getAttribute: () => ''}).getAttribute('src').replace(/^\\.\\//, ''),
              o: [...document.querySelectorAll('.opt span:last-child')].map(e => e.textContent)})""")

        def click(name):
            pg.get_by_role("button", name=name, exact=True).click()

        def start():
            pg.goto(BASE + "/mock-exam.html")
            shot("start")
            sideways("start")
            click("Start Mock Exam")

        # one full attempt: right on two of three, wrong on the rest, one left blank
        start()
        ok(pg.get_by_role("button", name="Back", exact=True).is_disabled(), "Back is off on question 1")
        seen, areas, expect_right, expect_area = set(), {}, 0, {}
        for k in range(60):
            c = current()
            q = BANK.get((c["q"], c["img"]))
            ok(q is not None, f"question {k + 1} is in the bank: {c}")
            if q is None:
                br.close()
                return n, fails
            ok(len(c["o"]) == 3 == len(set(c["o"])), f"question {k + 1} has three different choices")
            right = q["options"][q["answer"]]
            ok(right in c["o"] and all(o in q["options"] for o in c["o"]), f"question {k + 1} keeps its right answer")
            seen.add((c["q"], c["img"]))
            if c["img"]:
                areas["img"] = areas.get("img", 0) + 1
                pg.wait_for_function("(() => { const i = document.querySelector('.quiz-fig img'); return i.complete && i.naturalWidth > 0; })()", timeout=8000)
                if areas["img"] == 1:
                    shot("chart")
                    sideways("chart question")
            if k == 5:
                click("Flag")
                ok(pg.get_by_role("button", name="Flagged", exact=True).get_attribute("aria-pressed") == "true", "flag is on")
            if k != 7:
                good = k % 3 != 0
                pg.locator(".opt").nth(c["o"].index(right) if good else next(i for i, o in enumerate(c["o"]) if o != right)).click()
                expect_right += good
            if k == 9:  # go back two, answer kept, change it, return
                click("Back")
                ok(pg.locator(".opt.sel").count() == 1, "an answer is kept on Back")
                click("Next")
                ok(pg.locator(".opt.sel").count() == 1, "an answer is kept on Next")
                pg.locator(".opt").nth(c["o"].index(right)).click()
                ok(pg.locator(".opt.sel").count() == 1 and pg.locator('.opt[aria-pressed="true"]').count() == 1, "only the new answer is selected")
                expect_right += 1  # k=9 was wrong, now right
            if k == 0:
                box = pg.locator(".mock-acts").bounding_box()
                ok(box["x"] >= 0 and box["x"] + box["width"] <= width, "buttons fit")
            if k < 59:
                click("Next")
        ok(len(seen) == 60, f"60 different questions, got {len(seen)}")
        ok(areas.get("img") == 6, f"6 chart questions, got {areas.get('img')}")
        ok(pg.locator(".qcount").first.text_content() == "Question 60 / 60", "sixty steps reach question 60: " + pg.locator("#quiz-root").inner_text()[:200])
        click("Review and submit")
        shot("review")
        sideways("review")
        ok(pg.locator("button.mock-cell").count() == 60, "60 numbers in the review")
        ok(pg.locator("button.mock-cell.done").count() == 59, "59 answered")
        ok(pg.locator("button.mock-cell.flag").all_text_contents() == ["6"], "question 6 is flagged")
        pg.locator("button.mock-cell").nth(7).click()
        ok(pg.locator(".qcount").first.text_content() == "Question 8 / 60", "review opens question 8")
        ok(pg.locator(".opt.sel").count() == 0, "question 8 is still blank")
        click("Review")
        ok(pg.evaluate("window.__fin === undefined"), "nothing is finished before submit")
        click("Submit with 1 unanswered")
        shot("result")
        sideways("result")
        fin = pg.evaluate("window.__fin")
        ok(fin and fin["right"] == expect_right and fin["total"] == 60, f"score {fin} vs {expect_right}")
        rows = {r.split("|")[0]: r.split("|")[1] for r in pg.evaluate(
            "[...document.querySelectorAll('.breakdown .row')].map(r => r.children[0].textContent + '|' + r.children[1].textContent)")}
        for a, cnt in PLAN.items():
            ok(f"/ {cnt} (" in rows.get(a, ""), f"{a}: {rows.get(a)}")
        ok(sum(int(rows[a].split("/")[0]) for a in PLAN if a in rows) == expect_right, "area rows add up to the score")
        ok(any(k.startswith("Chart image") and "/ 6 (" in v for k, v in rows.items()), f"chart row: {rows}")
        ok(pg.locator(".review-item").count() == 60 - expect_right, "every miss is listed")
        ok(pg.locator(".review-item", has_text="(not answered)").count() == 1, "the blank one is listed")
        ok("undefined" not in pg.locator("#quiz-root").inner_text(), "no 'undefined' on the result")
        pg.locator("button", has_text="Try Again").click()
        ok(pg.locator(".qcount").first.text_content() == "Question 1 / 60" and pg.locator(".opt.sel, .mock-flag[aria-pressed=true]").count() == 0, "a new attempt starts clean")

        # the clock: two hours later the attempt is scored by itself
        pg.evaluate("() => { const d = Date.now; Date.now = () => d() + 7200001; window.__fin = undefined; }")
        pg.wait_for_function("window.__fin !== undefined", timeout=5000)
        ok(pg.evaluate("window.__fin.right") == 0, "timeout scores the blank attempt 0")
        ok(pg.evaluate("document.activeElement.className") == "score-ring", "focus is on the score after a timeout")

        # the draw, many times
        for _ in range(25):
            pg.locator("button", has_text="Try Again").click()
            got = pg.evaluate("""() => { const b = n => [...document.querySelectorAll('#quiz-root .btn')].find(x => x.textContent === n);
              const out = []; for (let i = 0; i < 60; i++) { out.push([document.querySelector('.qtext').textContent,
                (document.querySelector('.quiz-fig img') || {getAttribute: () => ''}).getAttribute('src').replace(/^\\.\\//, ''),
                [...document.querySelectorAll('.opt span:last-child')].map(e => e.textContent)]); if (i < 59) b('Next').click(); }
              b('Review').click(); [...document.querySelectorAll('#quiz-root .btn')].pop().click(); return out; }""")
            keys = {(g[0], g[1]) for g in got}
            ok(len(keys) == 60 and all(k in BANK for k in keys), "draw: 60 different known questions")
            ok(sum(1 for g in got if g[1]) == 6, "draw: 6 charts")
            ids = {BANK[k]["id"] for k in keys}
            ok(not any(c in ids for k in keys for c in BANK[k].get("clash", [])), "draw: no text question repeats a chart question")
            ok(all(len(set(g[2])) == 3 and BANK[(g[0], g[1])]["options"][BANK[(g[0], g[1])]["answer"]] in g[2] for g in got), "draw: three choices with the right one")

        # a real double click acts once, wherever the second click lands
        pg.evaluate("window.__guard = true")
        pg.wait_for_timeout(600)
        pg.locator("button", has_text="Try Again").click()
        pg.wait_for_timeout(600)
        for name, want in (("Next", "Question 2 / 60"), ("Review", "Review")):
            pg.get_by_role("button", name=name, exact=True).dblclick()
            ok(pg.locator(".qcount").first.text_content() == want, f"double click on {name}")
            pg.wait_for_timeout(600)
        pg.locator("button", has_text="Submit with").dblclick()
        pg.wait_for_timeout(400)
        ok(pg.url.endswith("/mock-exam.html") and pg.locator(".score-big").count() == 1, "double click on Submit keeps the result")

        # large text on a small phone: the buttons wrap
        if width == 360:
            pg.set_viewport_size({"width": 320, "height": 800})
            pg.wait_for_timeout(600)
            pg.locator("button", has_text="Try Again").click()
            pg.wait_for_timeout(600)
            pg.evaluate("document.documentElement.style.fontSize = '200%'")
            click("Flag")
            box = pg.evaluate("(() => { const a = document.querySelector('.mock-acts'); return [...a.children].every(b => b.getBoundingClientRect().right <= a.getBoundingClientRect().right + 1); })()")
            ok(box, "buttons fit at 320 px with 200% text")
            pg.evaluate("window.onbeforeunload = null")

        # topic tests are unchanged
        pg.goto(BASE + "/weather.html")
        ok(pg.locator("#quiz-root").count() == 1, "topic page opens")
        click("Start Practice Test")
        ok(pg.locator(".opt").count() == 4, "topic test keeps four choices")
        pg.locator(".opt").first.click()
        ok(pg.locator(".explain").count() == 1 and pg.locator(".opt.correct").count() == 1, "topic test gives feedback")
        click("Next Question")
        ok(pg.locator(".qcount").first.text_content().startswith("Question 2"), "topic test moves on")
        ok(not errs, f"script errors: {errs}")
        br.close()
    return n, fails


def safe(job):
    try:
        return run(*job)
    except Exception as e:  # report the browser that broke, keep the others
        return 0, [f"{job}: stopped: {str(e)[:300]}"]


if __name__ == "__main__":
    if SHOTS:
        SHOTS.mkdir(parents=True, exist_ok=True)
    jobs = [(e, w) for e in ("chromium", "webkit") for w in (360, 390, 1280)]
    bad = 0
    with ThreadPoolExecutor(6) as ex:
        for (e, w), (n, fails) in zip(jobs, ex.map(safe, jobs)):
            print(e, w, n, "checks,", len(fails), "failed")
            for f in fails[:12]:
                print("  FAIL", f)
            bad += len(fails)
    sys.exit(1 if bad else 0)
