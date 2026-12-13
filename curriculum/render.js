/* ============================================================================
 * curriculum/render.js — 공부 커리큘럼 공용 렌더러
 * ----------------------------------------------------------------------------
 * window.CURRICULUM_DATA (data/theater.js 또는 data/film.js)만 읽어서
 * 페이지 전체를 그립니다. 새 파트·모듈·책을 추가할 때 이 파일은 고칠 필요가
 * 없습니다. 외부 네트워크 요청 없음. 진행률은 localStorage에만 저장됩니다.
 * ==========================================================================*/
(function () {
  "use strict";

  var DATA = window.CURRICULUM_DATA;
  var root = document.getElementById("app");
  if (!root) return;

  if (!DATA || !DATA.parts || !DATA.parts.length) {
    root.appendChild(text("div", "empty", "커리큘럼 데이터를 불러오지 못했습니다. data 폴더의 스크립트를 확인하세요."));
    return;
  }

  var META = DATA.meta || {};
  var SUBJECT = META.subject || "curriculum";
  var STORE_KEY = "curriculum." + SUBJECT + ".v1";
  var TYPES = {
    book: "책", play: "희곡", film: "영화", essay: "글",
    reference: "자료", performance: "공연"
  };

  /* ---------------------------------------------------------------- helpers */
  function text(tag, cls, str) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (str !== undefined && str !== null) n.textContent = str;
    return n;
  }
  function node(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        var v = attrs[k];
        if (v === undefined || v === null) continue;
        if (k === "class") n.className = v;
        else n.setAttribute(k, v);
      }
    }
    if (kids) {
      for (var i = 0; i < kids.length; i++) {
        if (kids[i]) n.appendChild(kids[i]);
      }
    }
    return n;
  }
  function clear(n) {
    while (n.firstChild) n.removeChild(n.firstChild);
  }
  function norm(s) {
    return String(s === undefined || s === null ? "" : s)
      .toLowerCase()
      .replace(/\s+/g, "")
      .replace(/[·ㆍ.,;:!?'"“”‘’()\[\]{}<>\/\\|~`^*_+=–—-]/g, "");
  }
  function pad(n) { return n < 10 ? "0" + n : String(n); }

  /* ------------------------------------------------------------------ state */
  var state = { v: 1, checked: {}, open: {} };
  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var p = JSON.parse(raw);
      if (p && p.v === 1) {
        state.checked = p.checked || {};
        state.open = p.open || {};
      }
    } catch (e) { /* 저장소를 쓸 수 없어도 페이지는 동작해야 한다 */ }
  }
  function saveState() {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  var hasStorage = (function () {
    try {
      var k = STORE_KEY + ".probe";
      window.localStorage.setItem(k, "1");
      window.localStorage.removeItem(k);
      return true;
    } catch (e) { return false; }
  })();
  loadState();

  /* ------------------------------------------------------------------ model */
  var mods = [];        // { id, el, body, head, countEl, total, done, hay, part }
  var partRefs = [];    // { id, el, fill, meterEl, total, done }
  var items = [];       // { id, mod, input, li }
  var totalItems = 0;

  var flatParts = [];
  for (var pi = 0; pi < DATA.parts.length; pi++) {
    var part = DATA.parts[pi];
    var partRec = { id: part.id || ("part-" + (pi + 1)), data: part, mods: [], total: 0, done: 0 };
    flatParts.push(partRec);
    var pMods = part.modules || [];
    for (var mi = 0; mi < pMods.length; mi++) {
      var m = pMods[mi];
      var rec = {
        id: m.id || (partRec.id + "-m" + (mi + 1)),
        data: m,
        part: partRec,
        total: 0,
        done: 0,
        index: mi,
        hay: ""
      };
      var rds = m.readings || [];
      rec.total = rds.length;
      partRec.total += rds.length;
      totalItems += rds.length;
      var hayParts = [part.title, part.summary, m.title, m.question, m.overview];
      if (m.tags) hayParts = hayParts.concat(m.tags);
      var cps = m.concepts || [];
      for (var ci = 0; ci < cps.length; ci++) hayParts.push(cps[ci].term, cps[ci].note);
      for (var ri = 0; ri < rds.length; ri++) {
        hayParts.push(rds[ri].title, rds[ri].author, rds[ri].year, rds[ri].why, rds[ri].focus);
      }
      rec.hay = norm(hayParts.join(" "));
      partRec.mods.push(rec);
      mods.push(rec);
    }
  }

  /* ------------------------------------------------------------------- head */
  var fill = text("span", "progress-fill");
  var pctText = text("span", "head-pct", "0%");
  var head = node("header", { class: "site-head" }, [
    node("div", { class: "wrap" }, [
      node("div", { class: "head-left" }, [
        node("a", { class: "back-link", href: "../../", "aria-label": "서재 홈으로" }, [
          document.createTextNode("← 서재 홈")
        ]),
        node("div", { class: "head-title" }, [
          node("span", { class: "emoji", "aria-hidden": "true" }, [document.createTextNode(META.emoji || "📖")]),
          document.createTextNode(META.title || "공부 커리큘럼")
        ])
      ]),
      node("div", { class: "head-right" }, [
        node("span", { class: "head-label" }, [document.createTextNode("진행")]),
        pctText
      ])
    ]),
    node("div", { class: "progress-track", role: "progressbar", "aria-label": "학습 진행률", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": "0" }, [fill])
  ]);
  root.appendChild(node("a", { class: "skip", href: "#main" }, [document.createTextNode("본문으로")]));
  root.appendChild(head);

  var main = node("main", { id: "main" }, []);
  root.appendChild(main);

  /* ------------------------------------------------------------------- hero */
  var stats = node("ul", { class: "stats" }, [
    node("li", {}, [text("strong", null, String(DATA.parts.length)), text("span", null, "PARTS · 파트")]),
    node("li", {}, [text("strong", null, String(mods.length)), text("span", null, "MODULES · 모듈")]),
    node("li", {}, [text("strong", null, String(totalItems)), text("span", null, "READINGS · 읽기")]),
    node("li", {}, [text("strong", null, String(META.weeks || "—")), text("span", null, "WEEKS · 권장 기간")])
  ]);
  var hero = node("section", { class: "hero" }, [
    node("div", { class: "wrap" }, [
      text("p", "kicker", META.kicker || "CURRICULUM"),
      text("h1", null, META.title || "공부 커리큘럼"),
      text("p", "subject-line", META.subtitle || ""),
      text("p", "intro", META.intro || ""),
      stats
    ])
  ]);
  main.appendChild(hero);

  /* ------------------------------------------------------------------ guide */
  if (META.howToUse && META.howToUse.length) {
    var ol = node("ol", {}, []);
    for (var gi = 0; gi < META.howToUse.length; gi++) {
      ol.appendChild(node("li", {}, [document.createTextNode(META.howToUse[gi])]));
    }
    main.appendChild(node("section", { class: "guide" }, [
      node("div", { class: "wrap" }, [
        node("div", { class: "note" }, [
          text("h2", null, "이 커리큘럼 쓰는 법"),
          ol
        ])
      ])
    ]));
  }

  /* ----------------------------------------------------------------- tracks */
  var activeTrack = null;
  var trackBtns = [];
  if (META.tracks && META.tracks.length) {
    var grid = node("div", { class: "track-grid" }, []);
    for (var ti = 0; ti < META.tracks.length; ti++) {
      (function (t, idx) {
        var count = (t.modules || []).length;
        var b = node("button", {
          class: "track",
          type: "button",
          "aria-pressed": "false",
          title: "이 학습 경로의 모듈만 보기"
        }, [
          node("span", { class: "t-top" }, [
            text("span", null, (t.weeks || "—") + "주"),
            text("span", null, count + "개 모듈")
          ]),
          text("span", "t-title", t.title || ("경로 " + (idx + 1))),
          text("span", "t-note", t.note || "")
        ]);
        b.addEventListener("click", function () {
          activeTrack = (activeTrack && activeTrack.id === t.id) ? null : t;
          for (var k = 0; k < trackBtns.length; k++) {
            trackBtns[k].btn.setAttribute("aria-pressed", activeTrack && trackBtns[k].track.id === activeTrack.id ? "true" : "false");
          }
          if (activeTrack) {
            var ids = {};
            for (var n = 0; n < activeTrack.modules.length; n++) ids[activeTrack.modules[n]] = true;
            activeTrack._set = ids;
          }
          updateFilter();
        });
        trackBtns.push({ btn: b, track: t });
        grid.appendChild(b);
      })(META.tracks[ti], ti);
    }
    main.appendChild(node("section", { class: "tracks" }, [
      node("div", { class: "wrap" }, [
        node("div", { class: "tracks-head" }, [
          text("h2", null, "학습 경로"),
          text("span", null, "PRESS A PATH TO FILTER")
        ]),
        grid
      ])
    ]));
  }

  /* ---------------------------------------------------------------- part nav */
  var pillRow = node("div", { class: "partnav-scroll", "aria-label": "파트 바로가기" }, []);
  var pills = [];
  for (var pp = 0; pp < flatParts.length; pp++) {
    (function (rec, idx) {
      var pill = node("button", {
        class: "part-pill",
        type: "button",
        "data-target": rec.id,
        "aria-current": idx === 0 ? "true" : "false"
      }, [
        node("span", { class: "pn" }, [document.createTextNode(rec.data.numeral || String(idx + 1))]),
        document.createTextNode(String(rec.data.title || ("파트 " + (idx + 1))).split("—")[0].trim())
      ]);
      pill.addEventListener("click", function () {
        jumpTo(rec.id);
      });
      pills.push({ btn: pill, rec: rec });
      pillRow.appendChild(pill);
    })(flatParts[pp], pp);
  }
  main.appendChild(node("nav", { class: "partnav" }, [pillRow]));

  /* ---------------------------------------------------------------- controls */
  var searchInput = node("input", {
    id: "search",
    type: "search",
    placeholder: "검색 — 개념, 책, 희곡, 감독, 키워드",
    autocomplete: "off",
    "aria-label": "커리큘럼 검색"
  }, []);
  var clearBtn = node("button", { class: "search-clear", type: "button", "aria-label": "검색어 지우기" }, [document.createTextNode("✕")]);
  var chipAll = node("button", { class: "chip", type: "button", "aria-pressed": "true" }, [document.createTextNode("전체")]);
  var chipUnread = node("button", { class: "chip", type: "button", "aria-pressed": "false" }, [document.createTextNode("안 읽음")]);
  var chipRead = node("button", { class: "chip", type: "button", "aria-pressed": "false" }, [document.createTextNode("다 읽음")]);
  var expandBtn = node("button", { class: "btn", type: "button" }, [document.createTextNode("모두 펼치기")]);
  var nextBtn = node("button", { class: "btn", type: "button" }, [document.createTextNode("다음 미완료 →")]);
  var resetBtn = node("button", { class: "btn ghost", type: "button" }, [document.createTextNode("진행 초기화")]);
  var countNote = text("span", null, "");
  var trackNote = text("span", "track-indicator", "");
  var storageNote = text("span", null, hasStorage ? "이 브라우저에만 저장" : "저장소를 쓸 수 없어 이번 방문만 기록");

  var controls = node("section", { class: "controls", "aria-label": "검색과 필터" }, [
    node("div", { class: "wrap" }, [
      node("div", { class: "control-row" }, [
        node("div", { class: "search-wrap" }, [
          node("span", { class: "icon", "aria-hidden": "true" }, [document.createTextNode("⌕")]),
          searchInput,
          clearBtn
        ]),
        node("div", { class: "chips" }, [chipAll, chipUnread, chipRead]),
        expandBtn,
        nextBtn,
        resetBtn
      ]),
      node("div", { class: "control-note" }, [countNote, node("span", {}, [trackNote, storageNote])])
    ])
  ]);
  main.appendChild(controls);

  /* ------------------------------------------------------------------ parts */
  var partsWrap = node("div", { class: "parts" }, []);
  main.appendChild(partsWrap);

  for (var pj = 0; pj < flatParts.length; pj++) {
    (function (partRec) {
      var meterFill = text("span", "pm-fill");
      var meterText = text("span", "pm-text", "0 / " + partRec.total);
      var modulesHost = node("div", { class: "modules" }, []);
      var partHeader = node("header", { class: "part-head" }, [
        text("div", "part-num", partRec.data.numeral || String(partRefs.length + 1)),
        node("div", {}, [
          text("h2", null, partRec.data.title || ""),
          text("p", null, partRec.data.summary || "")
        ]),
        node("div", { class: "part-meter" }, [
          meterText,
          node("span", { class: "pm-bar" }, [meterFill])
        ])
      ]);
      var partEl = node("section", { class: "part", id: partRec.id }, [
        node("div", { class: "wrap" }, [partHeader, modulesHost])
      ]);
      partRec.el = partEl;
      partRec.fillEl = meterFill;
      partRec.meterText = meterText;
      partRec.host = modulesHost;
      partsWrap.appendChild(partEl);
      partRefs.push(partRec);

      for (var mk = 0; mk < partRec.mods.length; mk++) {
        var rec = partRec.mods[mk];
        rec.el = buildModule(rec, mk);
        rec.partEl = partEl;
        modulesHost.appendChild(rec.el);
      }
    })(flatParts[pj]);
  }

  /* --------------------------------------------------------------- empty msg */
  var emptyMsg = node("div", { class: "empty", hidden: "hidden" }, [
    text("strong", null, "해당하는 모듈이 없습니다"),
    document.createTextNode("검색어를 줄이거나 필터를 ‘전체’로 바꿔 보세요.")
  ]);
  main.appendChild(emptyMsg);

  /* ------------------------------------------------------------------ footer */
  main.appendChild(node("footer", { class: "site-foot" }, [
    node("div", { class: "wrap" }, [
      node("div", {}, [
        document.createTextNode("이 페이지는 "),
        text("code", null, "curriculum/data/" + SUBJECT + ".js"),
        document.createTextNode(" 데이터만 고치면 파트·모듈·책이 늘어납니다. · "),
        node("a", { href: "./" }, [document.createTextNode("맨 위로")])
      ]),
      node("div", { class: "mono" }, [document.createTextNode("CURRICULUM · " + String(SUBJECT).toUpperCase() + " · SINGLE FILE RENDERER")])
    ])
  ]));

  /* ---------------------------------------------------------- build module */
  function buildModule(rec, order) {
    var m = rec.data;
    var countEl = text("span", "m-count", "0/" + rec.total);
    var bodyId = rec.id + "-body";
    var headBtn = node("button", {
      class: "module-head",
      type: "button",
      "aria-expanded": "false",
      "aria-controls": bodyId
    }, [
      text("span", "m-num", pad(order + 1)),
      node("span", { class: "m-headtext" }, [
        text("span", "m-title", m.title || ""),
        text("span", "m-question", m.question || "")
      ]),
      node("span", { class: "m-meta" }, [
        m.est ? text("span", "m-est", m.est) : null,
        countEl,
        text("span", "m-chev")
      ])
    ]);

    var body = node("div", { class: "module-body", id: bodyId }, []);
    if (m.overview) body.appendChild(text("p", "overview", m.overview));

    if (m.tags && m.tags.length) {
      var tagrow = node("div", { class: "tagrow" }, []);
      for (var tg = 0; tg < m.tags.length; tg++) tagrow.appendChild(text("span", "tag", "#" + m.tags[tg]));
      body.appendChild(tagrow);
    }

    if (m.concepts && m.concepts.length) {
      body.appendChild(text("h4", "section-label", "핵심 개념 · CONCEPTS"));
      var dl = node("dl", { class: "concepts" }, []);
      for (var c = 0; c < m.concepts.length; c++) {
        dl.appendChild(node("div", { class: "concept" }, [
          text("dt", null, m.concepts[c].term || ""),
          text("dd", null, m.concepts[c].note || "")
        ]));
      }
      body.appendChild(dl);
    }

    if (m.readings && m.readings.length) {
      body.appendChild(text("h4", "section-label", "읽기 · 감상 체크리스트"));
      var ul = node("ul", { class: "readings" }, []);
      for (var r = 0; r < m.readings.length; r++) {
        (function (reading, idx) {
          var itemId = rec.id + "#" + idx;
          var input = node("input", { type: "checkbox" }, []);
          input.checked = !!state.checked[itemId];
          input.setAttribute("aria-label", (reading.title || "항목") + " 완료 표시");
          var box = text("span", "box");
          var label = node("label", { class: "check" }, [input, box]);

          var badge = text("span", "badge " + (reading.type || "book"), TYPES[reading.type] || "읽기");
          var titleLine = node("p", { class: "r-title" }, [
            badge,
            text("strong", null, reading.title || ""),
            reading.author || reading.year
              ? text("span", "r-meta", [reading.author, reading.year].filter(function (x) { return !!x; }).join(" · "))
              : null
          ]);
          var rb = node("div", { class: "r-body" }, [titleLine]);
          if (reading.why) {
            rb.appendChild(node("p", { class: "r-why" }, [
              text("b", null, "왜"),
              document.createTextNode(" " + reading.why)
            ]));
          }
          if (reading.focus) {
            rb.appendChild(node("p", { class: "r-focus" }, [
              text("b", null, reading.type === "film" || reading.type === "performance" ? "볼 것" : "읽을 것"),
              document.createTextNode(" " + reading.focus)
            ]));
          }
          var li = node("li", { class: "reading" + (input.checked ? " done" : "") }, [label, rb]);
          input.addEventListener("change", function () {
            setItem(itemId, !!input.checked, li);
          });
          ul.appendChild(li);
          items.push({ id: itemId, mod: rec, input: input, li: li });
        })(m.readings[r], r);
      }
      body.appendChild(ul);
    }

    var link = m.interactiveLink;
    if (link && link.href) {
      body.appendChild(node("a", { class: "lab-link", href: link.href }, [
        text("span", "lab-label", link.label || "인터랙티브 교과서에서 보기"),
        text("span", "lab-arrow", "→"),
        link.note ? text("span", "lab-note", link.note) : null
      ]));
    }

    var el = node("article", { class: "module", id: rec.id }, [headBtn, body]);
    headBtn.addEventListener("click", function () {
      var next = !el.classList.contains("open");
      el.classList.remove("force-open");
      setOpen(rec, next, true);
    });
    rec.head = headBtn;
    rec.body = body;
    rec.countEl = countEl;
    rec.el = el;
    rec.open = false;
    return el;
  }

  /* --------------------------------------------------------- state updates */
  function setItem(itemId, checked, li) {
    if (checked) state.checked[itemId] = 1;
    else delete state.checked[itemId];
    if (li) li.classList.toggle("done", checked);
    saveState();
    refreshProgress();
    updateFilter();
  }

  function setOpen(rec, open, persist) {
    rec.open = open;
    rec.el.classList.toggle("open", open);
    rec.head.setAttribute("aria-expanded", open ? "true" : "false");
    if (persist) {
      state.open[rec.id] = open ? 1 : 0;
      saveState();
    }
  }

  function refreshProgress() {
    var done = 0;
    for (var i = 0; i < mods.length; i++) {
      var rec = mods[i];
      var d = 0;
      for (var j = 0; j < items.length; j++) {
        if (items[j].mod === rec && items[j].input.checked) d++;
      }
      rec.done = d;
      done += d;
      if (rec.countEl) {
        rec.countEl.textContent = d + "/" + rec.total;
        rec.countEl.classList.toggle("done", rec.total > 0 && d === rec.total);
      }
    }
    for (var p = 0; p < partRefs.length; p++) {
      var pr = partRefs[p];
      var pd = 0;
      for (var q = 0; q < pr.mods.length; q++) pd += pr.mods[q].done;
      pr.done = pd;
      if (pr.fillEl) pr.fillEl.style.width = (pr.total ? Math.round((pd / pr.total) * 100) : 0) + "%";
      if (pr.meterText) pr.meterText.textContent = pd + " / " + pr.total;
    }
    var pct = totalItems ? Math.round((done / totalItems) * 100) : 0;
    pctText.textContent = pct + "%";
    fill.style.width = pct + "%";
    var bar = head.lastChild;
    if (bar && bar.setAttribute) bar.setAttribute("aria-valuenow", String(pct));
  }

  /* ----------------------------------------------------------------- filter */
  var filterMode = "all";

  function hayOf(rec) { return rec.hay; }

  function updateFilter() {
    var q = searchInput.value || "";
    var nq = norm(q);
    var tokens = q.trim()
      ? q.trim().split(/\s+/).map(norm).filter(function (t) { return t.length > 0; })
      : [];
    var shown = 0;
    var trackIds = activeTrack && activeTrack._set ? activeTrack._set : null;

    for (var i = 0; i < mods.length; i++) {
      var rec = mods[i];
      var visible = true;
      if (trackIds && !trackIds[rec.id]) visible = false;
      if (visible && filterMode === "unread" && rec.total > 0 && rec.done >= rec.total) visible = false;
      if (visible && filterMode === "read" && rec.done < rec.total) visible = false;
      if (visible && tokens.length) {
        var hay = hayOf(rec);
        for (var t = 0; t < tokens.length; t++) {
          if (hay.indexOf(tokens[t]) === -1) { visible = false; break; }
        }
      }
      rec.visible = visible;
      rec.el.classList.toggle("hide", !visible);
      if (visible && nq) {
        rec.el.classList.add("force-open");
        if (rec.head) rec.head.setAttribute("aria-expanded", "true");
      } else {
        rec.el.classList.remove("force-open");
        if (rec.head) rec.head.setAttribute("aria-expanded", rec.open ? "true" : "false");
      }
      if (visible) shown++;
    }

    for (var p = 0; p < partRefs.length; p++) {
      var any = false;
      for (var k = 0; k < partRefs[p].mods.length; k++) {
        if (partRefs[p].mods[k].visible) { any = true; break; }
      }
      partRefs[p].el.classList.toggle("hide", !any);
    }

    if (shown > 0) emptyMsg.setAttribute("hidden", "hidden");
    else emptyMsg.removeAttribute("hidden");

    if (nq || filterMode !== "all" || trackIds) {
      var visParts = [];
      for (var vp = 0; vp < partRefs.length; vp++) {
        for (var vm = 0; vm < partRefs[vp].mods.length; vm++) {
          if (partRefs[vp].mods[vm].visible) { visParts.push(partRefs[vp]); break; }
        }
      }
      if (visParts.length === 1) {
        for (var pk = 0; pk < pills.length; pk++) {
          pills[pk].btn.setAttribute("aria-current", pills[pk].rec === visParts[0] ? "true" : "false");
        }
      }
    }

    var note = shown + " / " + mods.length + " 모듈";
    if (nq) note += " · ‘" + q.trim() + "’ 검색";
    if (filterMode === "unread") note += " · 안 읽은 항목 있음";
    if (filterMode === "read") note += " · 완독";
    countNote.textContent = note;
    trackNote.textContent = activeTrack ? "경로: " + activeTrack.title + " · " : "";
    clearBtn.classList.toggle("on", !!q);

    var anyOpen = false;
    for (var o = 0; o < mods.length; o++) {
      if (mods[o].visible && mods[o].open) { anyOpen = true; break; }
    }
    expandBtn.textContent = anyOpen ? "모두 접기" : "모두 펼치기";
  }

  /* ----------------------------------------------------------------- events */
  searchInput.addEventListener("input", function () { updateFilter(); });
  searchInput.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") {
      searchInput.value = "";
      updateFilter();
    }
  });
  clearBtn.addEventListener("click", function () {
    searchInput.value = "";
    updateFilter();
    if (searchInput.focus) searchInput.focus();
  });

  function setMode(mode) {
    filterMode = mode;
    chipAll.setAttribute("aria-pressed", mode === "all" ? "true" : "false");
    chipUnread.setAttribute("aria-pressed", mode === "unread" ? "true" : "false");
    chipRead.setAttribute("aria-pressed", mode === "read" ? "true" : "false");
    updateFilter();
  }
  chipAll.addEventListener("click", function () { setMode("all"); });
  chipUnread.addEventListener("click", function () { setMode("unread"); });
  chipRead.addEventListener("click", function () { setMode("read"); });

  expandBtn.addEventListener("click", function () {
    var anyOpen = false;
    for (var i = 0; i < mods.length; i++) {
      if (mods[i].visible && mods[i].open) { anyOpen = true; break; }
    }
    for (var j = 0; j < mods.length; j++) {
      if (!mods[j].visible) continue;
      mods[j].el.classList.remove("force-open");
      setOpen(mods[j], !anyOpen, true);
    }
    updateFilter();
  });

  nextBtn.addEventListener("click", function () {
    var moved = false;
    for (var i = 0; i < mods.length; i++) {
      var rec = mods[i];
      if (rec.done < rec.total) {
        moved = true;
        rec.el.classList.remove("force-open");
        setOpen(rec, true, true);
        if (rec.el.scrollIntoView) rec.el.scrollIntoView({ behavior: "smooth", block: "center" });
        if (rec.el.classList) {
          rec.el.classList.add("flash");
          window.setTimeout(function () { rec.el.classList.remove("flash"); }, 1500);
        }
        break;
      }
    }
    if (!moved) countNote.textContent = "모든 항목을 완료했습니다 ✓";
  });

  resetBtn.addEventListener("click", function () {
    var ok = false;
    try {
      ok = window.confirm("이 과목의 진행률과 펼침 상태를 모두 초기화할까요? 되돌릴 수 없습니다.");
    } catch (e) { ok = false; }
    if (!ok) return;
    state.checked = {};
    state.open = {};
    saveState();
    for (var i = 0; i < items.length; i++) {
      items[i].input.checked = false;
      items[i].li.classList.remove("done");
    }
    for (var j = 0; j < mods.length; j++) setOpen(mods[j], mods[j].index === 0, false);
    refreshProgress();
    updateFilter();
  });

  /* ------------------------------------------------------------- navigation */
  function jumpTo(id) {
    var target = null;
    var idx = -1;
    for (var i = 0; i < partRefs.length; i++) {
      if (partRefs[i].id === id) { target = partRefs[i]; idx = i; break; }
    }
    if (!target) return;
    if (target.el.scrollIntoView) target.el.scrollIntoView({ behavior: "smooth", block: "start" });
    else if (target.el.offsetTop !== undefined && window.scrollTo) window.scrollTo(0, target.el.offsetTop);
    for (var k = 0; k < pills.length; k++) {
      pills[k].btn.setAttribute("aria-current", pills[k].rec === target ? "true" : "false");
    }
  }

  /* scroll spy (없는 환경도 있어 방어적으로) */
  var ticking = false;
  function spy() {
    ticking = false;
    var current = partRefs.length ? partRefs[0] : null;
    for (var i = 0; i < partRefs.length; i++) {
      var el = partRefs[i].el;
      var top = null;
      if (typeof el.getBoundingClientRect === "function") top = el.getBoundingClientRect().top;
      else if (typeof el.offsetTop === "number") top = el.offsetTop - (window.pageYOffset || 0);
      if (top !== null && top <= 140) current = partRefs[i];
    }
    for (var k = 0; k < pills.length; k++) {
      pills[k].btn.setAttribute("aria-current", pills[k].rec === current ? "true" : "false");
    }
  }
  if (window.addEventListener) {
    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      if (window.setTimeout) window.setTimeout(spy, 120);
      else spy();
    }, { passive: true });
  }

  /* keyboard: "/" focuses search */
  if (document.addEventListener) {
    document.addEventListener("keydown", function (ev) {
      var tag = (ev.target && ev.target.tagName ? ev.target.tagName : "").toLowerCase();
      if (ev.key === "/" && tag !== "input" && tag !== "textarea") {
        if (ev.preventDefault) ev.preventDefault();
        if (searchInput.focus) searchInput.focus();
      }
    });
  }

  /* ------------------------------------------------------------------ init */
  function initOpenState() {
    for (var i = 0; i < mods.length; i++) {
      var rec = mods[i];
      var open = Object.prototype.hasOwnProperty.call(state.open, rec.id)
        ? !!state.open[rec.id]
        : rec.index === 0; // 저장된 값이 없으면 각 파트의 첫 모듈만 펼친다
      setOpen(rec, open, false);
    }
  }

  refreshProgress();
  initOpenState();
  updateFilter();

  /* deep link */
  var hash = "";
  try { hash = (window.location && window.location.hash ? window.location.hash : "").replace(/^#/, ""); } catch (e) {}
  if (hash) {
    var target = hash;
    try { target = decodeURIComponent(hash); } catch (e2) { target = hash; }
    var found = null;
    for (var hI = 0; hI < mods.length; hI++) {
      if (mods[hI].id === target) { found = mods[hI]; break; }
    }
    if (found) {
      setOpen(found, true, true);
      if (found.el.scrollIntoView) {
        window.setTimeout(function () {
          found.el.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 60);
      }
    }
  }

  /* expose a tiny handle for tests and future pages */
  window.CURRICULUM = {
    subject: SUBJECT,
    storeKey: STORE_KEY,
    total: totalItems,
    modules: mods.length,
    progress: function () {
      var d = 0;
      for (var i = 0; i < items.length; i++) if (items[i].input.checked) d++;
      return { done: d, total: totalItems, pct: totalItems ? Math.round((d / totalItems) * 100) : 0 };
    },
    setOpen: function (id, open) {
      for (var i = 0; i < mods.length; i++) if (mods[i].id === id) { setOpen(mods[i], !!open, true); updateFilter(); }
    },
    filter: function (q) { searchInput.value = q || ""; updateFilter(); }
  };
})();
