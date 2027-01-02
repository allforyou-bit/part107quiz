/* ============================================================
   Part 107 Quiz — shared quiz engine
   Reads:
     window.P107_BANK  (bank.js — full question bank, topic-tagged)
     window.P107_CHARTS (chart-bank.js, mock page only: chart image questions)
     window.QUIZ_PAGE  (set inline per page):
       { mode: "topic", topics: ["regulations"], title: "..." }
       { mode: "mock",  title: "..." }   // 60-Q weighted, 120-min timer
   Renders into #quiz-root.
   Options are re-shuffled every attempt (no positional memorization).
   The mock runs like the test (2027-01-01): three choices per question, some
   questions on sectional chart images, flags, moving back and forth, changing
   answers, and a review list before the exam is submitted. Topic tests keep
   four choices and instant feedback.
   ============================================================ */
(function () {
  "use strict";

  var PASS_PCT = 70;

  /* FAA UAG test blueprint -> 60-question mock.
     Source: PSI "Unmanned Aircraft General - Small" Applicant Information
     Bulletin, effective 2025-09-29. The FAA points candidates to it in place
     of the older percentage ranges printed in FAA-S-ACS-10B:
     Regulations 48%, Airspace 20%, Weather 5%, Loading & Performance 2%,
     Operations 25%  ->  29 / 12 / 3 / 1 / 15 of 60.
     Each bank question carries the ACS area it tests in q.acs ("I".."V");
     questions without it fall back to their topic's usual area. */
  var MOCK_PLAN = [
    { area: "Regulations",             acs: "I",   n: 29 },
    { area: "Airspace & Requirements", acs: "II",  n: 12 },
    { area: "Weather",                 acs: "III", n: 3  },
    { area: "Loading & Performance",   acs: "IV",  n: 1  },
    { area: "Operations",              acs: "V",   n: 15 }
  ];
  var TOPIC_ACS = {
    "regulations": "I", "remote-id": "I", "airspace": "II", "weather": "III",
    "loading-performance": "IV", "operations": "V", "night-operations": "V"
  };
  var MOCK_MINUTES = 120;
  /* Chart image questions inside the 29/12/3/1/15 plan, not on top of it.
     The FAA has not published how many its test uses: six is our choice, and
     mock-exam.html says so. */
  var MOCK_CHARTS = { "II": 4, "V": 2 };

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function acsOf(q) {
    return q.acs || TOPIC_ACS[q.topic] || "V";
  }

  function areaOf(q) {
    var code = acsOf(q);
    for (var i = 0; i < MOCK_PLAN.length; i++) {
      if (MOCK_PLAN[i].acs === code) return MOCK_PLAN[i].area;
    }
    return "Operations";
  }

  function buildQuestionSet(page, bank) {
    var qs;
    if (page.mode === "mock") {
      qs = [];
      var used = {};
      /* charts first, in every area, so that a text question which asks the
         same thing as a drawn chart question (q.clash) stays out */
      var charts = window.P107_CHARTS || [], picsOf = {};
      MOCK_PLAN.forEach(function (plan) {
        picsOf[plan.acs] = shuffle(charts.filter(function (q) { return q.acs === plan.acs; }))
          .slice(0, MOCK_CHARTS[plan.acs] || 0);
        picsOf[plan.acs].forEach(function (q) {
          qs.push(q);
          (q.clash || []).forEach(function (id) { used[id] = 1; });
        });
      });
      MOCK_PLAN.forEach(function (plan) {
        var pics = picsOf[plan.acs];
        var pool = shuffle(bank.filter(function (q) {
          return acsOf(q) === plan.acs && !used[q.id];
        }));
        pool.slice(0, plan.n - pics.length).forEach(function (q) { used[q.id] = 1; qs.push(q); });
      });
      /* backfill if any pool ran short */
      if (qs.length < 60) {
        var rest = shuffle(bank.filter(function (q) { return !used[q.id]; }));
        qs = qs.concat(rest.slice(0, 60 - qs.length));
      }
      qs = shuffle(qs);
    } else {
      qs = shuffle(bank.filter(function (q) {
        return page.topics.indexOf(q.topic) !== -1;
      }));
    }
    /* per-attempt option shuffle, remap answer index */
    return qs.map(function (q) {
      var idx = shuffle(q.options.map(function (o, k) { return k; }));
      if (page.mode === "mock" && idx.length > 3) {
        /* three choices, like the test: leave out one wrong one at random */
        var drop = idx.filter(function (k) { return k !== q.answer; })[0];
        idx = idx.filter(function (k) { return k !== drop; });
      }
      return {
        id: q.id, topic: q.topic, area: areaOf(q),
        q: q.q,
        options: idx.map(function (k) { return q.options[k]; }),
        answer: idx.indexOf(q.answer),
        exp: q.exp, ref: q.ref,
        img: q.img, w: q.w, h: q.h, alt: q.alt, cap: q.cap
      };
    });
  }

  /* ---------- state ---------- */
  var root, page, set, cur, picks, flags, running = false, feedbackMode, timerId, deadline;

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  }

  /* chart excerpt of an image question; opens full size in a new tab, so the
     exam and its clock stay where they are */
  function figure(q, n) {
    var f = el("figure", "quiz-fig"), a = el("a"), im = el("img");
    var src = (page.base || ".") + "/" + q.img;
    a.href = src;
    a.target = "_blank"; a.rel = "noopener";
    a.setAttribute("aria-label", "Open the question " + n + " chart excerpt full size");
    im.src = src; im.width = q.w; im.height = q.h; im.alt = q.alt;
    a.appendChild(im); f.appendChild(a);
    f.appendChild(el("figcaption", null, q.cap + " Tap or click the chart to open it full size."));
    return f;
  }

  function letter(i) { return ["A", "B", "C", "D"][i]; }

  function storageKey() {
    return "p107-best-" + (page.mode === "mock" ? "mock" : page.topics.join("-"));
  }

  /* A double click must not act twice: each click replaces the screen, and
     the second one landed on whatever came up in its place - a skipped
     question, or after Submit the Ko-fi button, which lost the whole result.
     Mouse and touch clicks within half a second of a new screen are ignored;
     keyboard clicks (detail 0) are not. */
  var shownAt = 0;
  function guardClicks(e) {
    var since = Date.now() - shownAt;
    if (e.detail > 0 && since >= 0 && since < 500) { e.preventDefault(); e.stopPropagation(); }
  }

  /* ---------- screen position ---------- */
  /* Each question and the result start with the quiz card at the top of the
     screen, just under the sticky header (the offset goTo() uses on
     chart-image-practice.html). Until 2026-10-07 they scrolled to the top of
     the PAGE, so the page heading and intro came back above every question:
     at 375x812 the question text started 559-710 px down and no question had
     all its options on screen, and every result screen opened with its
     Premium Pack button off screen (810-922 px down at 1280x800, 1287-1394 px
     at 375x812). */
  function toQuiz() {
    var hdr = document.querySelector(".site-header");
    var off = hdr ? hdr.getBoundingClientRect().height : 0;
    var y = root.getBoundingClientRect().top + (window.pageYOffset || 0) - off - 12;
    shownAt = Date.now();
    /* the mock jumps: a tap on a screen that is still gliding can miss */
    try { window.scrollTo({ top: y, behavior: page.mode === "mock" ? "instant" : "smooth" }); } catch (e) { window.scrollTo(0, y); }
  }

  /* The analytics notice (#cookieBanner) is fixed to the bottom of the screen,
     above everything, until OK is pressed. On a first visit it sat on the
     lower answer options and the Next / Finish button: with real clicks it
     took 15-30 of the 74-120 option and Next clicks in a full test at 375x812,
     and 31 of 120 in the mock at 1280x800. Once a test starts it is hidden for
     the rest of this page view. Nothing is stored, so it shows again on the
     next page until OK is pressed. */
  function hideNotice() {
    var b = document.getElementById("cookieBanner");
    if (b) b.hidden = true;
  }

  /* ---------- screens ---------- */
  function renderStart() {
    root.innerHTML = "";
    var shell = el("div", "quiz-shell");
    var n = set.length;
    var best = null;
    try { best = localStorage.getItem(storageKey()); } catch (e) {}
    shell.appendChild(el("h2", null, page.title));
    var pics = set.filter(function (q) { return q.img; }).length;
    var info = page.mode === "mock"
      ? "60 questions, 3 choices each &middot; " + MOCK_MINUTES + "-minute timer &middot; " + (pics ? pics + " on sectional chart images &middot; " : "") + "current FAA area weighting &middot; pass mark " + PASS_PCT + "%"
      : n + " questions &middot; instant feedback with explanations &middot; pass mark " + PASS_PCT + "%";
    shell.appendChild(el("p", "quiz-note", info + (best ? " &middot; Your best: <strong>" + best + "%</strong>" : "")));
    var acts = el("div", "quiz-actions");
    var b = el("button", "btn btn-primary", page.mode === "mock" ? "Start Mock Exam" : "Start Practice Test");
    b.onclick = start;
    acts.appendChild(b);
    shell.appendChild(acts);
    if (page.mode === "mock") shell.appendChild(el("p", "quiz-note", "Skip a question, flag it, go back and change answers until you submit or time runs out. Keep this page open: closing or reloading it ends the attempt."));
    shell.appendChild(el("p", "quiz-note", "Free forever. No sign-up needed. Answer choices are shuffled on every attempt so you learn the concept, not the letter position."));
    root.appendChild(shell);
  }

  function start() {
    hideNotice();
    set = buildQuestionSet(page, window.P107_BANK);
    cur = 0; picks = new Array(set.length).fill(null);
    flags = new Array(set.length).fill(false);
    feedbackMode = page.mode !== "mock";
    if (page.mode === "mock") {
      running = true;
      if (timerId) clearInterval(timerId);
      deadline = Date.now() + MOCK_MINUTES * 60 * 1000;
      timerId = setInterval(tick, 1000);
    }
    renderQ();
  }

  function tick() {
    var left = deadline - Date.now();
    if (left <= 0) { clearInterval(timerId); finish(); return; }
    var t = document.getElementById("qtimer");
    if (t) {
      var m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000);
      t.textContent = (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
      if (left < 10 * 60 * 1000) t.classList.add("low");
    }
  }

  function renderQ() {
    root.innerHTML = "";
    var q = set[cur];
    var mock = page.mode === "mock";
    var shell = el("div", "quiz-shell");

    var top = el("div", "quiz-topbar");
    top.appendChild(el("span", "qcount", "Question " + (cur + 1) + " / " + set.length));
    if (page.mode === "mock") {
      var t = el("span", "qtimer", "--:--");
      t.id = "qtimer";
      top.appendChild(t);
    } else {
      top.appendChild(el("span", "qcount", q.area));
    }
    shell.appendChild(top);

    var prog = el("div", "progress"); var bar = el("div");
    bar.style.width = ((mock ? answered() : cur) / set.length * 100).toFixed(1) + "%";
    prog.appendChild(bar); shell.appendChild(prog);

    if (q.img) shell.appendChild(figure(q, cur + 1));
    var qt = el("div", "qtext", q.q);
    shell.appendChild(qt);

    var opts = el("div", "opts");
    q.options.forEach(function (o, i) {
      var b = el("button", "opt");
      b.appendChild(el("span", "letter", letter(i) + "."));
      b.appendChild(el("span", null, o));
      if (mock) {
        b.setAttribute("aria-pressed", picks[cur] === i ? "true" : "false");
        if (picks[cur] === i) b.classList.add("sel");
      }
      b.onclick = function () { pick(i, b, opts); };
      opts.appendChild(b);
    });
    shell.appendChild(opts);

    var acts = el("div", "quiz-actions");
    acts.id = "q-acts";
    shell.appendChild(acts);
    if (mock) {
      mockActions(acts);
      qt.tabIndex = -1;
    }
    root.appendChild(shell);
    if (mock) {
      tick();
      if (!running) return; /* time ran out on this very step */
      focusQuietly(qt);
      var nx = set[cur + 1];
      if (nx && nx.img) { new Image().src = (page.base || ".") + "/" + nx.img; }
    }
    toQuiz();
  }

  /* ---------- mock exam: move around, flag, review, submit ---------- */
  function answered() {
    return picks.filter(function (p) { return p !== null; }).length;
  }

  function focusQuietly(node) {
    try { node.focus({ preventScroll: true }); } catch (e) { /* old browser: leave focus */ }
  }

  function button(cls, label, fn) {
    var b = el("button", "btn " + cls, label);
    b.type = "button"; b.onclick = fn;
    return b;
  }

  function mockActions(acts) {
    acts.classList.add("mock-acts");
    var back = button("btn-outline", "Back", function () { cur--; renderQ(); });
    back.disabled = cur === 0;
    acts.appendChild(back);
    var fl = button("btn-outline mock-flag", "", function () { flags[cur] = !flags[cur]; paint(); });
    function paint() {
      fl.textContent = flags[cur] ? "Flagged" : "Flag";
      fl.setAttribute("aria-pressed", flags[cur] ? "true" : "false");
    }
    paint();
    acts.appendChild(fl);
    acts.appendChild(button("btn-outline", "Review", renderReview));
    acts.appendChild(button("btn-blue", cur === set.length - 1 ? "Review and submit" : "Next", next));
  }

  function renderReview() {
    root.innerHTML = "";
    var shell = el("div", "quiz-shell");
    var top = el("div", "quiz-topbar");
    top.appendChild(el("span", "qcount", "Review"));
    var t = el("span", "qtimer", "--:--");
    t.id = "qtimer";
    top.appendChild(t);
    shell.appendChild(top);
    var left = set.length - answered();
    var nf = flags.filter(function (f) { return f; }).length;
    var h = el("h2", null, answered() + " of " + set.length + " answered");
    h.tabIndex = -1;
    shell.appendChild(h);
    shell.appendChild(el("p", "quiz-note", (left
      ? left + " still unanswered. An unanswered question counts as wrong here, so a guess costs nothing. "
      : "Every question has an answer. ") + nf + " flagged. Choose a number to go to that question."));
    var grid = el("div", "mock-grid");
    set.forEach(function (q, k) {
      var c = el("button", "mock-cell" + (picks[k] !== null ? " done" : "") + (flags[k] ? " flag" : ""), String(k + 1));
      c.type = "button";
      c.setAttribute("aria-label", "Question " + (k + 1) + (picks[k] !== null ? ", answered" : ", not answered") + (flags[k] ? ", flagged" : ""));
      c.onclick = function () { cur = k; renderQ(); };
      grid.appendChild(c);
    });
    shell.appendChild(grid);
    shell.appendChild(el("p", "mock-key", '<span><i class="mock-cell done"></i> answered</span> <span><i class="mock-cell"></i> not answered</span> <span><i class="mock-cell flag"></i> flagged</span>'));
    var acts = el("div", "quiz-actions");
    acts.appendChild(button("btn-outline", "Back to question " + (cur + 1), renderQ));
    acts.appendChild(button("btn-blue", left ? "Submit with " + left + " unanswered" : "Submit exam", finish));
    shell.appendChild(acts);
    root.appendChild(shell);
    tick();
    if (!running) return;
    focusQuietly(h);
    toQuiz();
  }

  function pick(i, btn, optsEl) {
    var q = set[cur];
    if (feedbackMode) {
      if (picks[cur] !== null) return; /* already answered */
      picks[cur] = i;
      var buttons = optsEl.querySelectorAll(".opt");
      buttons.forEach(function (b, k) {
        b.disabled = true;
        if (k === q.answer) b.classList.add("correct");
        else if (k === i) b.classList.add("wrong");
      });
      var ex = el("div", "explain",
        (i === q.answer ? "<strong>Correct.</strong> " : "<strong>Not quite.</strong> The answer is " + letter(q.answer) + ". ") +
        q.exp + '<span class="ref">Reference: ' + q.ref + "</span>");
      optsEl.parentNode.insertBefore(ex, document.getElementById("q-acts"));
      var acts = document.getElementById("q-acts");
      var nb = el("button", "btn btn-blue", cur === set.length - 1 ? "See Results" : "Next Question");
      nb.onclick = next;
      acts.appendChild(nb);
    } else {
      picks[cur] = i;
      var bs = optsEl.querySelectorAll(".opt");
      bs.forEach(function (b) { b.classList.remove("sel"); b.setAttribute("aria-pressed", "false"); });
      btn.classList.add("sel");
      btn.setAttribute("aria-pressed", "true");
      root.querySelector(".progress > div").style.width = (answered() / set.length * 100).toFixed(1) + "%";
    }
  }

  function next() {
    if (cur === set.length - 1) {
      if (page.mode === "mock") renderReview(); else finish();
      return;
    }
    cur++; renderQ();
  }

  function finish() {
    if (timerId) clearInterval(timerId);
    running = false;
    var right = 0, byArea = {};
    set.forEach(function (q, k) {
      var a = byArea[q.area] || { n: 0, ok: 0 };
      a.n++;
      if (picks[k] === q.answer) { right++; a.ok++; }
      byArea[q.area] = a;
    });
    var pct = Math.round(right / set.length * 100);
    var pass = pct >= PASS_PCT;
    try {
      var prev = parseInt(localStorage.getItem(storageKey()) || "0", 10);
      if (pct > prev) localStorage.setItem(storageKey(), String(pct));
    } catch (e) {}

    root.innerHTML = "";
    var shell = el("div", "quiz-shell");
    var ring = el("div", "score-ring");
    ring.appendChild(el("div", "score-big " + (pass ? "pass" : "fail"), pct + "%"));
    ring.appendChild(el("div", "verdict " + (pass ? "pass" : "fail"),
      pass ? "PASS — at or above the FAA " + PASS_PCT + "% pass mark" : "Below the " + PASS_PCT + "% pass mark — keep practicing"));
    ring.appendChild(el("p", "quiz-note", "You answered " + right + " of " + set.length + " correctly."));
    shell.appendChild(ring);

    var bd = el("div", "breakdown");
    var pics = set.filter(function (q) { return q.img; });
    if (pics.length) {
      byArea["Chart image questions (already counted above)"] = {
        n: pics.length,
        ok: set.filter(function (q, k) { return q.img && picks[k] === q.answer; }).length
      };
    }
    Object.keys(byArea).forEach(function (area) {
      var a = byArea[area];
      var row = el("div", "row");
      row.appendChild(el("span", "area", area));
      row.appendChild(el("span", null, a.ok + " / " + a.n + " (" + Math.round(a.ok / a.n * 100) + "%)"));
      bd.appendChild(row);
    });

    /* CTA — free lead magnet always; the Premium Pack whenever the store URL
       (products.premiumUrl) is configured. The button links to premium.html,
       which says what is in the pack before anyone reaches the checkout.
       Until 2026-09-29 this read products.bankPdfUrl, a key config.js never
       filled, so no quiz or mock result ever showed the paid option. */
    var cfg = window.P107_CONFIG || {};
    var base = page.base || ".";
    var hasPremium = !!(cfg.products && cfg.products.premiumUrl);
    var premiumFirst = hasPremium && page.mode === "mock"; /* just finished a full-length rehearsal */
    var cta = el("div", "cta-box");
    cta.appendChild(el("h3", null, premiumFirst
      ? (pass ? "Want more full-length rehearsals before test day?" : "Want more full-length practice to close the gap?")
      : (pass ? "Ready to lock it in before test day?" : "Want a structured way to close the gap?")));
    var freeText = "Download the free 50-question practice exam PDF with a full answer key and explanations — study anywhere, no internet needed.";
    var paidText = "<strong>Premium Pack:</strong> 5 full 60-question mocks + 385-question bank (212 not on this site) + 56 sectional chart image questions, CA$29 (≈ US$20). Printable PDFs, one-time purchase.";
    var dl = el("a", "btn " + (premiumFirst ? "btn-ghost" : "btn-primary"), "Get the Free 50-Question PDF");
    dl.href = base + "/free-mock-exam-pdf.html";
    var buy = null;
    if (hasPremium) {
      buy = el("a", "btn " + (premiumFirst ? "btn-primary" : "btn-ghost"), "See the Premium Pack — CA$29");
      buy.href = base + "/premium.html";
      /* placement for track.js: a mock result and a topic-test result are
         different moments and are reported separately */
      buy.setAttribute("data-cta", page.mode === "mock" ? "mock_result" : "quiz_result");
    }
    var wrap = el("div");
    if (premiumFirst) {
      cta.appendChild(el("p", null, paidText));
      cta.appendChild(el("p", null, "Or start with the free 50-question practice exam PDF — full answer key and explanations, no internet needed."));
      wrap.appendChild(buy);
      wrap.appendChild(dl);
    } else {
      cta.appendChild(el("p", null, freeText));
      /* On a topic result the Premium button is the second of the two, and on
         phones it started at the bottom edge of the first screen (773-855 px
         at 375x812, 39 of its 82 px showing), so offer_view(quiz_result) never
         fired there without a scroll (2026-10-22). The pack's name in the
         sentence above the buttons, which is on the first screen, now links to
         premium.html too: same placement, same copy, same buttons. */
      if (buy) cta.appendChild(el("p", null, paidText.replace("<strong>Premium Pack:</strong>",
        '<strong><a data-cta="quiz_result" data-price="29" href="' + base +
        '/premium.html" style="color:#fff">Premium Pack</a>:</strong>')));
      wrap.appendChild(dl);
      if (buy) wrap.appendChild(buy);
    }
    cta.appendChild(wrap);
    /* Direct Ko-fi button on the mock result (gate
       p107-mock-result-kofi-direct, decided 2026-11-04). Every other offer
       on the site goes to premium.html first and the Ko-fi product page is a
       second step; here someone who has just finished a full-length
       rehearsal can go straight to it. It goes under the two buttons above,
       which keep their copy, order and placement (mock_result), so the
       premium.html route stays exactly as it was.
       Reading it: this GA4 property has no placement dimension (W7), so it
       is read by page path. This is the only Ko-fi link on /mock-exam.html,
       so buy_click on that page / mock_finished users is this button.
       Cannibalisation: page_view and buy_click on /premium.html, and
       premium_click on /mock-exam.html (which also counts the nav, footer
       and mock_page links) / mock_finished users, before vs after the ship
       time. Page-level offer_view on /mock-exam.html gains this placement at
       the ship time, so it is never compared across it. The placement
       mock_result_kofi still goes with offer_view and buy_click (track.js)
       for when W7 is registered.
       The CA$29 in the button and the line under it (the Ko-fi shop name,
       Canadian dollars, card or PayPal - premium.html also names Apple Pay and Google Pay) are true of one
       listing only, so the button shows only when products.premiumUrl is
       that listing (b74b8f7ec3, the id track.js maps to p107_premium). With
       any other URL - a closed store, a price test, a v2 listing - the card
       is exactly as before, until this check, the price and the line are
       changed together. Topic results do not get it. */
    var kofiUrl = (cfg.products && cfg.products.premiumUrl) || "";
    if (premiumFirst && /^https:\/\/ko-fi\.com\/s\/b74b8f7ec3\/?$/i.test(kofiUrl)) {
      var direct = el("div", "kofi-direct");
      /* the no-break spaces keep the dash and the dots off the start of a line */
      var kofi = el("a", "btn btn-kofi", "Buy the Premium Pack on Ko-fi\u00a0— CA$29");
      kofi.href = kofiUrl;
      kofi.setAttribute("data-cta", "mock_result_kofi");
      direct.appendChild(kofi);
      direct.appendChild(el("p", "buy-note", "Ko-fi shop: Red Seal Exam Prep\u00a0· Prices in CAD\u00a0· Card or PayPal"));
      cta.appendChild(direct);
    }
    /* The offer comes straight after the score, then the per-area breakdown
       and the review of misses (2026-10-07). Below the breakdown, its Premium
       button opened 920-1009 px down at 375x812: off the first screen of
       every phone result. */
    shell.appendChild(cta);
    shell.appendChild(bd);

    /* review of misses */
    var wrong = [];
    set.forEach(function (q, k) { if (picks[k] !== q.answer) wrong.push({ q: q, you: picks[k] }); });
    if (wrong.length) {
      shell.appendChild(el("h3", null, "Review your " + wrong.length + " missed question" + (wrong.length > 1 ? "s" : "")));
      wrong.forEach(function (w) {
        var it = el("div", "review-item");
        if (w.q.img) it.appendChild(figure(w.q, set.indexOf(w.q) + 1));
        it.appendChild(el("div", "rq", w.q.q));
        if (w.you !== null && w.you !== undefined) {
          it.appendChild(el("div", "ra you", "Your answer: " + letter(w.you) + ". " + w.q.options[w.you]));
        } else {
          it.appendChild(el("div", "ra you", "Your answer: (not answered)"));
        }
        it.appendChild(el("div", "ra key", "Correct: " + letter(w.q.answer) + ". " + w.q.options[w.q.answer]));
        it.appendChild(el("div", "rx", w.q.exp + (w.q.ref ? " — " + w.q.ref : "")));
        shell.appendChild(it);
      });
    }

    var acts = el("div", "quiz-actions");
    var again = el("button", "btn btn-blue", "Try Again (new shuffle)");
    again.onclick = function () { start(); }; /* renderQ() brings question 1 to the top */
    acts.appendChild(again);
    shell.appendChild(acts);
    root.appendChild(shell);

    /* Announce the finished attempt (added 2026-10-03). track.js turns this
       into mock_finished / quiz_finished; nothing listens when it is not
       loaded, and a browser without CustomEvent simply skips it. Fired once
       per finish(), after the result screen is in the DOM. */
    try {
      document.dispatchEvent(new CustomEvent("p107:finished", { detail: {
        mode: page.mode, topics: page.topics || [], pct: pct, right: right,
        total: set.length, pass: pass
      } }));
    } catch (e) { /* analytics must never break the quiz */ }

    if (page.mode === "mock") {
      ring.tabIndex = -1;
      focusQuietly(ring); /* a screen reader hears the score, also on a timeout */
    }
    toQuiz();
  }

  /* ---------- boot ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    root = document.getElementById("quiz-root");
    page = window.QUIZ_PAGE;
    if (!root || !page || !window.P107_BANK) return;
    root.addEventListener("click", guardClicks, true);
    set = buildQuestionSet(page, window.P107_BANK); /* for count on start screen */
    if (page.mode === "mock") {
      /* the attempt lives only in this page: ask before a reload loses it */
      window.addEventListener("beforeunload", function (e) {
        if (running && answered()) { e.preventDefault(); e.returnValue = ""; }
      });
    }
    renderStart();
  });
})();
