#!/usr/bin/env python3
"""
build_page_questions_pdf.py - printable PDF of the free questions on a page.

Reads the page itself (the li.qa blocks, the top offer box and the legal line),
so the PDF never says anything the page does not: same questions, same answers,
same references, same pack description and price. Rebuild after any edit to
those blocks:

    python tools/build_page_questions_pdf.py            # all pages in PAGES
    python tools/build_page_questions_pdf.py --check    # fail if a PDF is stale

Pages: the private pilot (PAR) and EPA 608 pages (growth lab 2026-12-05,
ledger growth-free-pdf-to-paid-path-1124).
"""
import hashlib, html, os, re, sys

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (KeepTogether, PageBreak, Paragraph,
                                SimpleDocTemplate, Spacer)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "part107quiz.com"
PAGES = {
    "private-pilot-knowledge-test.html":
        "private-pilot-free-practice-questions.pdf",
    "epa-608-practice-test.html":
        "epa-608-free-practice-questions.pdf",
}

NAVY = colors.HexColor("#0b2545")
MUTED = colors.HexColor("#5b6b82")


def text(fragment):
    """HTML fragment -> plain text (entities decoded, comments and tags gone)."""
    fragment = re.sub(r"<!--.*?-->", "", fragment, flags=re.S)
    fragment = re.sub(r"<[^>]+>", "", fragment)
    return re.sub(r"\s+", " ", html.unescape(fragment)).strip()


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def parse(page):
    s = open(os.path.join(ROOT, page), encoding="utf-8").read()
    title = text(re.search(r"<h1[^>]*>(.*?)</h1>", s, re.S).group(1))
    qs = []
    for b in re.findall(r'<li class="qa" id="q\d+">(.*?)</details>\s*</li>',
                        s, re.S):
        q = text(re.search(r'<p class="qa-q">(.*?)</p>', b, re.S).group(1))
        opts = [text(o) for o in re.findall(
            r'<li><span class="qa-l">.*?</span>(.*?)</li>', b, re.S)]
        letters = [text(l) for l in re.findall(
            r'<span class="qa-l">(.*?)</span>', b, re.S)]
        ans = text(re.search(r"<strong>Answer:</strong>(.*?)</p>", b, re.S).group(1))
        why = text(re.search(r"<strong>Why:</strong>(.*?)</p>", b, re.S).group(1))
        ref = text(re.search(r'<p class="qa-ref">(.*?)</p>', b, re.S).group(1))
        hit = [l for l, o in zip(letters, opts) if o == ans]
        if len(hit) != 1:
            raise SystemExit(f"{page}: answer does not match exactly one option: {q[:60]}")
        qs.append(dict(q=q, opts=list(zip(letters, opts)), key=hit[0],
                       ans=ans, why=why, ref=ref))
    box = re.search(r'<div class="cta-box">(.*?)</div>', s, re.S).group(1)
    offer = dict(
        h=text(re.search(r"<h3>(.*?)</h3>", box, re.S).group(1)),
        items=[text(i).replace(" as in the table above", "")  # no table in the PDF
               for i in re.findall(r"<li>(.*?)</li>", box, re.S)],
        button=text(re.search(r'<a class="btn[^"]*"[^>]*>(.*?)</a>', box, re.S).group(1)),
        url=re.search(r'href="(https://ko-fi\.com/s/[0-9a-f]+)"', box).group(1),
        notes=[text(n) for n in re.findall(r'<p class="buy-note[^"]*">(.*?)</p>', box, re.S)],
    )
    legal = text(re.search(r'<p class="legal">(.*?)</p>', s, re.S).group(1))
    return title, qs, offer, legal


def build(page, out_name):
    title, qs, offer, legal = parse(page)
    out = os.path.join(ROOT, "assets", "downloads", out_name)
    st = getSampleStyleSheet()
    H1 = ParagraphStyle("h1", parent=st["Title"], textColor=NAVY, fontSize=17, leading=21)
    H2 = ParagraphStyle("h2", parent=st["Heading2"], textColor=NAVY)
    B = ParagraphStyle("b", parent=st["BodyText"], fontSize=10, leading=13.5)
    O = ParagraphStyle("o", parent=B, leftIndent=14)
    S = ParagraphStyle("s", parent=B, fontSize=8.5, leading=11, textColor=MUTED)
    url = f"https://{SITE}/{page}"

    flow = [Paragraph(esc(title), H1),
            Paragraph(f"{len(qs)} free practice questions from "
                      f'<link href="{url}" color="blue">{SITE}/{page}</link>, '
                      "the same questions as on the page. Answer key with "
                      "reasons and references starts after the last question.", B),
            Spacer(1, 10)]
    for i, q in enumerate(qs, 1):
        block = [Paragraph(f"<b>{i}.</b> {esc(q['q'])}", B)]
        block += [Paragraph(f"{esc(l)} {esc(o)}", O) for l, o in q["opts"]]
        block.append(Spacer(1, 8))
        flow.append(KeepTogether(block))

    flow += [PageBreak(), Paragraph("Answer key", H2)]
    for i, q in enumerate(qs, 1):
        flow.append(KeepTogether([
            Paragraph(f"<b>{i}. {esc(q['key'])} {esc(q['ans'])}</b>", B),
            Paragraph(f"<i>Why:</i> {esc(q['why'])}", B),
            Paragraph(esc(q["ref"]), S), Spacer(1, 7)]))

    flow += [PageBreak(), Paragraph(esc(offer["h"]), H2)]
    flow += [Paragraph("&bull; " + esc(i), O) for i in offer["items"]]
    flow += [Spacer(1, 8),
             Paragraph(f'<b>{esc(offer["button"])}:</b> '
                       f'<link href="{offer["url"]}" color="blue">{offer["url"]}</link>', B)]
    flow += [Paragraph(esc(n), B) for n in offer["notes"]]
    flow += [Spacer(1, 14), Paragraph(esc(legal), S)]

    def footer(c, d):
        c.saveState(); c.setFont("Helvetica", 8); c.setFillColor(MUTED)
        c.drawString(0.75 * inch, 0.5 * inch, f"{SITE}/{page}")
        c.drawRightString(letter[0] - 0.75 * inch, 0.5 * inch, f"Page {d.page}")
        c.restoreState()

    doc = SimpleDocTemplate(out, pagesize=letter, title=title, author=SITE,
                            creator=SITE, producer=SITE,
                            leftMargin=0.75 * inch, rightMargin=0.75 * inch,
                            topMargin=0.7 * inch, bottomMargin=0.75 * inch,
                            invariant=1)
    doc.build(flow, onFirstPage=footer, onLaterPages=footer)
    return out, len(qs)


def main():
    check = "--check" in sys.argv
    bad = 0
    for page, name in PAGES.items():
        path = os.path.join(ROOT, "assets", "downloads", name)
        before = hashlib.sha1(open(path, "rb").read()).hexdigest() if os.path.exists(path) else None
        out, n = build(page, name)
        after = hashlib.sha1(open(out, "rb").read()).hexdigest()
        stale = before != after
        print(f"{name}: {n} questions, {os.path.getsize(out)} B, sha1 {after[:12]}"
              + (" (CHANGED)" if stale else ""))
        bad += check and stale
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
