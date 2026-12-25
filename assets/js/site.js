/* Atlas Art Minerals — shared behaviour: header, reveal, quote list, collection, quote page. */
(function () {
  "use strict";
  var P = window.AAM_PRODUCTS || [];
  var F = window.AAM_FAMILIES || [];
  var C = window.AAM_CONTACT || {};
  var byId = {};
  P.forEach(function (p) { byId[p.id] = p; });
  var famName = {};
  F.forEach(function (f) { famName[f.id] = f.name; });

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var T = window.AAM_T || function (x) { return x; };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var img = function (id) { var p = byId[id]; return (p && p.img) || "assets/products/" + id + ".webp"; };

  /* ---------- Site settings from /admin (contact, numbers, top bar) ---------- */
  var SITE = window.AAM_SITE || {};
  $$("[data-site]").forEach(function (el) { var v = SITE[el.getAttribute("data-site")]; if (v) el.textContent = v; });
  $$(".topbar").forEach(function (el) {
    var parts = el.textContent.split(/\s+·\s+/); if (parts.length < 2) return;
    el.innerHTML = parts.map(function (t, i) { return '<span class="tb-part' + (i > 0 ? ' tb-more' : '') + '">' + (i ? '<span aria-hidden="true"> · </span>' : '') + esc(t) + '</span>'; }).join("");
  });
  if (SITE.whatsapp) $$("[data-wa]").forEach(function (a) { a.href = "https://wa.me/" + String(SITE.whatsapp).replace(/\D/g, ""); });
  if (SITE.phone) $$("[data-tel]").forEach(function (a) { a.href = "tel:" + String(SITE.phone).replace(/[^\d+]/g, ""); });
  if (SITE.email) $$("[data-mail]").forEach(function (a) { a.href = "mailto:" + SITE.email; });
  if (SITE.logo) $$(".logo img.logo-light").forEach(function (im) { im.src = SITE.logo; });
  $$("[data-total]").forEach(function (el) { el.textContent = P.length; });
  $$("[data-family-n]").forEach(function (el) { var f = el.getAttribute("data-family-n"); el.textContent = P.filter(function (p) { return p.family === f; }).length; });
  var famCount = function (f) { return P.filter(function (p) { return p.family === f; }).length; };

  /* ---------- Quote list store (per-browser convenience; the request itself is sent by WhatsApp or email) ---------- */
  var KEY = "aam-quote-v1";
  var memory = [];
  function load() {
    try { var v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v.filter(function (i) { return byId[i.id]; }) : []; }
    catch (e) { return memory; }
  }
  function save(list) {
    memory = list;
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* storage blocked: keep in memory */ }
    sync();
  }
  /* each line of the quote list: { k: key, id: product id, v: size key (ref or size), qty, note } */
  function keyOf(it) { return it.k || it.id; }
  function find(list, key) { for (var i = 0; i < list.length; i++) if (keyOf(list[i]) === key) return i; return -1; }
  function linesOf(list, id) { return list.filter(function (it) { return it.id === id; }); }
  function variantOf(it) { var p = byId[it.id]; if (!it.v || !p || !p.variants) return null; for (var i = 0; i < p.variants.length; i++) { var x = p.variants[i]; if ((x.ref || x.size) === it.v) return x; } return null; }
  function sizeText(it) { var x = variantOf(it); return x ? [x.size ? T("Size") + " " + x.size : "", x.ref ? "ref. " + x.ref : ""].filter(Boolean).join(", ") : ""; }
  var CUR = String(SITE.currency || "MAD").trim();
  function money(n) {
    var v = Number(n); if (!(v > 0)) return "";
    var s = (v % 1 ? v.toFixed(2) : String(v)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return /^[€$£]$/.test(CUR) ? CUR + s : s + " " + CUR;
  }
  function unitPrice(it) { var x = variantOf(it), p = byId[it.id]; return Number((x && x.price) || (p && p.price) || 0); }
  function priceRange(p) {
    var a = (p.variants || []).map(function (v) { return Number(v.price); }).filter(function (n) { return n > 0; });
    if (!a.length && Number(p.price) > 0) a = [Number(p.price)];
    return a.length ? { min: Math.min.apply(null, a), max: Math.max.apply(null, a) } : null;
  }
  function priceLabel(p) { var r = priceRange(p); if (!r) return ""; return r.min === r.max ? money(r.min) : T("From") + " " + money(r.min); }
  function sizeInfo(p) {
    var vs = p.variants || []; if (vs.length < 2) return "";
    var hs = vs.map(function (v) { return Math.max(Number(v.l) || 0, Number(v.w) || 0, Number(v.h) || 0); }).filter(function (n) { return n > 0; });
    return vs.length + " " + T("sizes") + (hs.length ? ", " + (Math.min.apply(null, hs) === Math.max.apply(null, hs) ? hs[0] : Math.min.apply(null, hs) + " " + T("to") + " " + Math.max.apply(null, hs)) + " cm" : "");
  }
  function multiSize(p) { return (p.variants || []).length > 1; }
  function idOfKey(key) { return String(key).split("~")[0]; }
  function add(id, qty, v) { var l = load(), k = v ? id + "~" + v : id; var i = find(l, k); if (i < 0) l.push({ k: k, id: id, v: v || "", qty: qty || 1, note: "" }); save(l); return k; }
  function setQty(id, qty) { var l = load(); var i = find(l, id); if (i < 0) return; if (qty < 1) l.splice(i, 1); else l[i].qty = Math.min(qty, 99999); save(l); }
  function setNote(id, note) { var l = load(); var i = find(l, id); if (i < 0) return; l[i].note = note; try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) { memory = l; } }
  function remove(id) { var l = load(); var i = find(l, id); if (i >= 0) l.splice(i, 1); save(l); }

  function sync() {
    var l = load(); var n = l.length;
    $$("[data-quote-count]").forEach(function (el) { el.textContent = n; if (n) el.removeAttribute("data-zero"); else el.setAttribute("data-zero", ""); });
    var fl = $(".quote-float"); if (fl) fl.classList.toggle("is-on", n > 0 && !document.body.hasAttribute("data-page-quote"));
    $$("[data-card]").forEach(function (card) { renderControls(card, l); });
    if ($("#qlist")) renderQuote();
  }

  /* ---------- Toast ---------- */
  var toastT;
  function toast(msg) {
    var t = $(".toast"); if (!t) return;
    t.textContent = msg; t.classList.add("is-on");
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("is-on"); }, 2200);
  }

  /* ---------- Plates: a cut-out piece on its family's colour, or a photo ---------- */
  var fams = {}; F.forEach(function (f) { fams[f.id] = f; });
  function isCut(u) { return /-cut(-[0-9a-f]{6})?\.(webp|png)$/i.test(u || ""); }
  function glows(p) { return p.family === "light" || !!(fams[p.family] && fams[p.family].glow); }
  function plateAttrs(p, u) {
    var f = fams[p.family], col = f && /^#[0-9a-f]{6}$/i.test(f.color || "") ? ' style="--plate:' + f.color + '"' : "";
    return 'class="plate f-' + esc(p.family) + (u && !isCut(u) ? " is-photo " + esc(u === p.img ? p.bg : "scene") : glows(p) && u ? " can-light" : "") + '"' + col;
  }
  function plateInner(p, u, alt, eager) {
    var im = '<img src="' + esc(u) + '" alt="' + esc(alt || "") + '"' + (eager ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async">';
    if (!u) return '<span class="nophoto">' + T("Photo on request") + "</span>";
    if (!isCut(u)) return im;
    return '<span class="stage">' + (glows(p) ? '<span class="halo"></span>' : "") + '<span class="piece">' + im + (glows(p) ? '<span class="flame" style="-webkit-mask-image:url(\'' + esc(u) + '\');mask-image:url(\'' + esc(u) + '\')"></span>' : "") + "</span></span>";
  }
  function litAll(root) { $$(".can-light", root).forEach(function (el, i) { el.style.setProperty("--d", (-(i * 1.37) % 4.6) + "s"); }); }

  /* "Light the candles": one switch per section, or for the whole collection */
  var CANDLE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="fl" d="M12 2.5c2 2.3 2.7 3.7 2.7 5a2.7 2.7 0 0 1-5.4 0c0-1.3.7-2.7 2.7-5z"/><path d="M12 10.5v2.5M7.5 13h9v8h-9z"/></svg>';
  function setLit(btn, scope, on) {
    scope.classList.toggle("is-lit", on); btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.innerHTML = CANDLE + "<span>" + (on ? T("Blow them out") : T(btn.hasAttribute("data-one") ? "See it lit" : "Light the candles")) + "</span>";
    if (on && btn.hasAttribute("data-one")) btn.lastChild.textContent = T("Blow it out");
  }
  function lightScope(btn) { return btn.closest("[data-lit]") || $("#catalog") || btn.parentNode; }
  $$("[data-light]").forEach(function (b) { setLit(b, lightScope(b), false); });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-light]"); if (!b) return;
    b.setAttribute("data-touched", ""); setLit(b, lightScope(b), b.getAttribute("aria-pressed") !== "true");
  });

  /* ---------- Product card ---------- */
  function shortName(p) {
    var n = String(p.name || ""), f = String(p.finish || "").trim();
    if (f && n.toLowerCase().indexOf(f.toLowerCase() + " ") === 0 && n.length > f.length + 3) n = n.slice(f.length + 1);
    return n.charAt(0).toUpperCase() + n.slice(1);
  }
  function altOf(p) { return p.name + ", " + String(p.finish || "").toLowerCase(); }
  function cardMeta(p) {
    var s = sizeInfo(p), v = (p.variants || [])[0]; if (s) return s;
    var d = v ? dims([v.l, v.w, v.h]) : ""; return d || p.finish || "";
  }
  function inUse(p) {   // a real photo of the piece in a room, shown when the pointer is on the card
    var s = isCut(p.img) && (p.images || []).filter(function (u) { return u && !isCut(u) && u !== p.img; })[0];
    return s ? '<img class="in-use" src="' + esc(s) + '" alt="" loading="lazy" decoding="async">' : "";
  }
  function cardHTML(p, h) {
    h = h || "h3";
    return '<article class="card" data-card="' + esc(p.id) + '">' +
      '<a href="' + productUrl(p.id) + '" ' + plateAttrs(p, p.img) + ' tabindex="-1" aria-hidden="true">' + plateInner(p, p.img) + inUse(p) + "</a>" +
      '<div class="txt"><' + h + '><a href="' + productUrl(p.id) + '">' + esc(shortName(p)) + "</a></" + h + '><p class="meta">' + esc(cardMeta(p)) + "</p>" + (priceLabel(p) ? '<p class="price">' + esc(priceLabel(p)) + "</p>" : "") + "</div>" +
      '<div class="actions" data-controls></div></article>';
  }
  function dims(a) { a = a.filter(function (x) { return x !== undefined && x !== ""; }); return a.length ? a.join(" × ") + " cm" : ""; }
  function renderControls(card, list) {
    var id = card.getAttribute("data-card"); var box = $("[data-controls]", card); if (!box) return;
    var all = list || load(), i = find(all, id), lines = linesOf(all, id);
    if (i < 0 && lines.length) {   // only sizes of this product are in the list: show them, quantities are set on the quote page
      var many = '<a class="in-list" href="quote.html">' + T("In your basket") + "</a>";
      if (box.getAttribute("data-state") !== "sizes" || box.innerHTML !== many) { box.innerHTML = many; box.setAttribute("data-state", "sizes"); }
      return;
    }
    var state = i < 0 ? "out" : "in";
    if (box.getAttribute("data-state") === state && state === "out") return;
    var p = byId[id];
    if (state === "out") {
      box.innerHTML = multiSize(p)
        ? '<a class="add-btn choose" href="' + productUrl(id) + '" aria-label="' + esc(T("Choose a size") + ": " + p.name) + '">' + T("Choose a size") + '</a>'
        : '<button class="add-btn" type="button" data-add="' + esc(id) + '" aria-label="' + esc(T("Add to basket") + ": " + p.name) + '">' + T("Add to basket") + '</button>';
    } else {
      var q = (list || load())[i].qty;
      if (box.getAttribute("data-state") === "in") { var inp = $("input", box); if (inp && document.activeElement !== inp) inp.value = q; return; }
      box.innerHTML =
        '<div class="qty" role="group" aria-label="Quantity for ' + esc(p.name) + '">' +
          '<button type="button" data-step="-1" data-id="' + esc(id) + '" aria-label="' + T("Decrease quantity") + '"' + (q <= 1 ? ' disabled' : '') + '>−</button>' +
          '<input type="number" inputmode="numeric" min="1" value="' + q + '" data-qty="' + esc(id) + '" aria-label="Quantity">' +
          '<button type="button" data-step="1" data-id="' + esc(id) + '" aria-label="' + T("Increase quantity") + '">+</button>' +
        '</div><a class="in-list" href="quote.html">' + T("In your basket") + '</a>';
    }
    box.setAttribute("data-state", state);
  }

  /* ---------- Global events ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-add],[data-step],[data-remove]"); if (!t) return;
    if (t.hasAttribute("data-add")) {
      var id = t.getAttribute("data-add"); add(id, 1);
      toast(T("Added: ") + byId[id].name);
      var card = t.closest("[data-card]"); if (card) { var inp = $("[data-qty]", card); if (inp) inp.focus(); }
    } else if (t.hasAttribute("data-step")) {
      var sid = t.getAttribute("data-id"); var l = load(); var i = find(l, sid); if (i < 0) return; var spid = l[i].id;
      var stepBy = Number(t.getAttribute("data-step")), nq = l[i].qty + stepBy;
      if (stepBy > -999 && nq < 1) nq = 1;
      setQty(sid, nq);
      if (nq < 1) { toast(T("Removed: ") + byId[spid].name); var c2 = $('[data-card="' + spid + '"] [data-add]'); if (c2) c2.focus(); }
    } else if (t.hasAttribute("data-remove")) {
      var rid = t.getAttribute("data-remove"); remove(rid); toast(T("Removed: ") + byId[idOfKey(rid)].name);
      var first = $("#qlist .note") || $("#quote-form input"); if (first) first.focus();
    }
  });
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.hasAttribute && t.hasAttribute("data-qty")) {
      var v = parseInt(t.value, 10); v = isNaN(v) || v < 1 ? 1 : v; t.value = v; setQty(t.getAttribute("data-qty"), v);
    }
  });
  document.addEventListener("input", function (e) {
    var t = e.target; if (t.hasAttribute && t.hasAttribute("data-note")) setNote(t.getAttribute("data-note"), t.value);
  });

  /* ---------- Header ---------- */
  var header = $(".site-header"), mb = $(".menu-btn"), nav = $("#site-nav");
  if (mb && nav) {
    var setMenu = function (open) { nav.classList.toggle("is-open", open); mb.setAttribute("aria-expanded", open ? "true" : "false"); mb.textContent = T(open ? "Close" : "Menu"); document.documentElement.style.overflow = open ? "hidden" : ""; };
    mb.addEventListener("click", function () { setMenu(!nav.classList.contains("is-open")); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("is-open")) { setMenu(false); mb.focus(); } });
    window.addEventListener("resize", function () { if (innerWidth > 960 && nav.classList.contains("is-open")) setMenu(false); });
  }
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var editing = window.self !== window.top && /[?&]edit=/.test(location.search);

  /* ---------- Home: the three candles of the hero light one after the other ---------- */
  var hp = $("[data-candles]");
  if (hp && !reduce && !editing) (function () {
    var base = $(".base", hp), fit = base.parentNode, hero = hp.closest(".hero");
    var start = function () {
      hp.getAttribute("data-candles").split(";").forEach(function (c, i) {
        var a = c.split(","), im = new Image(); im.src = base.currentSrc || base.src; im.alt = ""; im.className = "fl"; im.style.setProperty("--i", i);
        var m = "radial-gradient(circle at " + a[0] + "% " + a[1] + "%, #000 " + a[2] * .55 + "%, transparent " + a[2] * 1.15 + "%)"; im.style.webkitMaskImage = m; im.style.maskImage = m; fit.appendChild(im);
      });
      hero.classList.add("go");
    };
    if (/selenite-tealights\.webp/.test(base.src)) { if (base.complete) start(); else base.addEventListener("load", start, { once: true }); }
  })();

  /* ---------- Home: featured pieces, lit when they come into view ---------- */
  var feat = $("#featured");
  if (feat) {
    var picks = P.filter(function (p) { return p.featured; }).sort(function (a, b) { return a.featured - b.featured; });
    if (!picks.length) picks = P.filter(function (p) { return p.img && glows(p); });
    feat.innerHTML = picks.slice(0, 8).map(function (p) { return cardHTML(p); }).join(""); litAll(feat);
    var fs = feat.closest("section"), fb0 = $("[data-light]", fs); fs.hidden = !picks.length;
    if (fb0 && !reduce && !editing && "IntersectionObserver" in window) {
      var fo = new IntersectionObserver(function (es) { if (!es[0].isIntersecting) return; fo.disconnect(); setTimeout(function () { if (!fb0.hasAttribute("data-touched")) setLit(fb0, fs, true); }, 900); }, { rootMargin: "-35% 0px -35% 0px" });
      fo.observe(feat);
    }
  }

  /* ---------- Pieces side by side at true relative size ---------- */
  function bigSide(v) { return Math.max(Number(v.l) || 0, Number(v.w) || 0, Number(v.h) || 0); }
  function toScale(box, items, opt) {   // items: { img, cm, html(ph) }
    var ims = items.map(function (it) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { it.w = i.naturalWidth; it.h = i.naturalHeight; ok(it); }; i.onerror = function () { ok(null); }; i.src = it.img; }); });
    Promise.all(ims).then(function (r) {
      r = r.filter(Boolean); if (!r.length) { box.hidden = true; return; }
      r.forEach(function (it) { var k = it.cm / Math.max(it.w, it.h); it.cw = it.w * k; it.ch = it.h * k; });
      var draw = function () {
        var cs = getComputedStyle(box), W = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), gap = innerWidth < 700 ? (opt.fit ? 14 : 24) : opt.gap || 32;
        var sum = r.reduce(function (a, it) { return a + it.cw; }, 0), top = Math.max.apply(null, r.map(function (it) { return it.ch; }));
        var maxH = innerWidth < 700 ? 230 : opt.max || 340;
        var px = Math.min(maxH / top, (W - gap * (r.length - 1)) / sum, opt.pxMax || 30); px = Math.max(px, opt.fit ? 3 : innerWidth < 700 ? 9 : 7);
        box.innerHTML = '<div class="in"><ul style="--gap:' + gap + 'px">' + r.map(function (it, i) { return '<li class="scale-item">' + it.html('<span class="ph"><img src="' + esc(it.img) + '" alt="" style="width:' + (it.cw * px).toFixed(1) + "px;height:" + (it.ch * px).toFixed(1) + 'px"></span>', i) + "</li>"; }).join("") + '</ul><div class="ruler" style="--cm:' + px.toFixed(3) + '"></div><ul class="names" style="--gap:' + gap + 'px" aria-hidden="' + (opt.namesHidden ? "true" : "false") + '">' + r.map(function (it) { return '<li class="scale-item" style="width:' + (it.cw * px).toFixed(1) + 'px;display:grid;justify-items:center;text-align:center;font-size:14px;line-height:1.3">' + it.name + "</li>"; }).join("") + '</ul><p class="ruler-key">' + T("One mark on the line is 5 cm.") + "</p></div>";
        if (opt.after) opt.after();
      };
      draw(); var rt, lw = innerWidth; window.addEventListener("resize", function () { if (innerWidth === lw) return; lw = innerWidth; clearTimeout(rt); rt = setTimeout(draw, 150); });
    });
  }
  var shelf = $("[data-shelf]");
  if (shelf) (function () {
    var items = shelf.getAttribute("data-shelf").split(",").map(function (s) {
      var a = s.trim().split(":"), p = byId[a[0]]; if (!p) return null;
      var v = (p.variants || []).filter(function (x) { return x.size === a[1]; })[0] || (p.variants || [])[0];
      return v && isCut(v.img) && bigSide(v) ? { img: v.img, cm: bigSide(v), name: '<span class="scale-names"><span>' + bigSide(v) + " cm</span></span>", html: function (ph) { return '<a href="' + productUrl(p.id) + '" aria-label="' + esc(p.name + ", " + bigSide(v) + " cm") + '" title="' + esc(p.name) + '">' + ph + "</a>"; } } : null;
    }).filter(Boolean);
    if (items.length < 3) shelf.closest("section").hidden = true; else toScale(shelf, items, { max: 380, gap: 34, namesHidden: true });
  })();

  /* ---------- Collection ---------- */
  var cat = $("#catalog");
  var state = { family: "all", q: "", sort: "" };
  function readUrl() {
    var h = new URLSearchParams(location.search).get("f") || (location.hash || "").replace("#", "");
    state.family = F.some(function (f) { return f.id === h; }) ? h : "all";
  }
  function haystack(p) { return (p.name + " " + p.finish + " " + (famName[p.family] || "") + " " + (p.description || "") + " " + (p.variants || []).map(function (v) { return [v.ref, bigSide(v) ? bigSide(v) + " cm " + bigSide(v) + "cm" : ""].join(" "); }).join(" ")).toLowerCase(); }
  function renderCatalog() {
    var words = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var list = P.filter(function (p) { if (state.family !== "all" && p.family !== state.family) return false; var h = words.length ? haystack(p) : ""; return words.every(function (w) { return h.indexOf(w) > -1; }); });
    list = list.map(function (p, i) { return [p, i]; }).sort(function (a, b) { return (a[0].img ? 0 : 1) - (b[0].img ? 0 : 1) || a[1] - b[1]; }).map(function (x) { return x[0]; });
    var pmin = function (p) { var r = priceRange(p); return r ? r.min : Infinity; }, tall = function (p) { return Math.max.apply(null, [0].concat((p.variants || []).map(bigSide))); };
    if (state.sort === "price-up") list.sort(function (a, b) { return pmin(a) - pmin(b); });
    if (state.sort === "price-down") list.sort(function (a, b) { return (pmin(b) === Infinity ? -1 : pmin(b)) - (pmin(a) === Infinity ? -1 : pmin(a)); });
    if (state.sort === "name") list.sort(function (a, b) { return shortName(a).localeCompare(shortName(b)); });
    if (state.sort === "big") list.sort(function (a, b) { return tall(b) - tall(a); });
    if (state.sort === "small") list.sort(function (a, b) { return tall(a) - tall(b); });
    if (state.family === "all" && !words.length && !state.sort) {
      cat.innerHTML = F.map(function (f) { var l = list.filter(function (p) { return p.family === f.id; }); return l.length ? '<section class="fam-group" aria-labelledby="fg-' + esc(f.id) + '"><div class="fam-head"><h2 class="h2" id="fg-' + esc(f.id) + '">' + esc(f.name) + "</h2>" + (f.blurb ? '<p class="lede">' + esc(f.blurb) + "</p>" : "") + '</div><div class="grid">' + l.map(function (p) { return cardHTML(p); }).join("") + "</div></section>" : ""; }).join("");
    } else cat.innerHTML = list.length ? '<div class="fam-group"><div class="grid">' + list.map(function (p) { return cardHTML(p, "h2").replace(/<h2>/, '<h2 class="h3" style="font-weight:400;font-size:17px">'); }).join("") + "</div></div>" : "";
    litAll(cat);
    var empty = $("#empty"); if (empty) empty.hidden = list.length > 0;
    var rc = $("#result-count"); if (rc) rc.textContent = list.length + " " + T(list.length === 1 ? "piece" : "pieces");
    var fam = fams[state.family], ti = $("#coll-title"), bl = $("#family-blurb");
    if (ti) { if (!ti._all) { ti._all = ti.getAttribute("data-all") || ti.innerHTML; bl._all = bl.getAttribute("data-all") || bl.innerHTML; } if (fam) { ti.textContent = fam.name; bl.textContent = fam.blurb || ""; } else { ti.innerHTML = ti._all; bl.innerHTML = bl._all; } }
    $$(".chip[data-family]").forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-family") === state.family ? "true" : "false"); });
    var lb = $(".filters-right [data-light]"); if (lb) lb.hidden = !$(".can-light", cat);
    sync();
  }
  if (cat) {
    var chips = $("#chips");
    chips.innerHTML = '<button class="chip" type="button" data-family="all">' + T("All") + ' <span class="n">' + P.length + "</span></button>" +
      F.filter(function (f) { return famCount(f.id); }).map(function (f) { return '<button class="chip f-' + esc(f.id) + '" type="button" data-family="' + esc(f.id) + '"' + (/^#[0-9a-f]{6}$/i.test(f.color || "") ? ' style="--plate:' + f.color + '"' : "") + ">" + esc(f.name) + ' <span class="n">' + famCount(f.id) + "</span></button>"; }).join("");
    chips.addEventListener("click", function (e) {
      var c = e.target.closest(".chip"); if (!c) return;
      state.family = c.getAttribute("data-family");
      history.replaceState(null, "", location.pathname + (state.family === "all" ? "" : "?f=" + encodeURIComponent(state.family)));
      renderCatalog();
    });
    var fr = $(".filters-right"), sd = document.createElement("div"), anyPrice = P.some(function (p) { return priceRange(p); });
    sd.className = "field-inline";
    sd.innerHTML = '<label class="sr-only" for="sort">' + T("Sort") + '</label><select id="sort"><option value="">' + T("By family") + '</option><option value="small">' + T("Smallest first") + '</option><option value="big">' + T("Largest first") + "</option>" + (anyPrice ? '<option value="price-up">' + T("Price: low to high") + '</option><option value="price-down">' + T("Price: high to low") + "</option>" : "") + '<option value="name">' + T("Name A–Z") + "</option></select>";
    fr.insertBefore(sd, $("[data-light]", fr));
    $("select", sd).addEventListener("change", function () { state.sort = this.value; renderCatalog(); });
    var qs = $("#search"), deb;
    qs.addEventListener("input", function () { clearTimeout(deb); deb = setTimeout(function () { state.q = qs.value; renderCatalog(); }, 120); });
    $("#reset").addEventListener("click", function () { state = { family: "all", q: "", sort: "" }; qs.value = ""; $("#sort").value = ""; history.replaceState(null, "", location.pathname); renderCatalog(); qs.focus(); });
    window.addEventListener("hashchange", function () { readUrl(); renderCatalog(); });
    readUrl(); renderCatalog();
    if (location.hash === "#search") qs.focus();
  }

  /* ---------- Quote page ---------- */
  function renderQuote() {
    var ul = $("#qlist"); var l = load();
    var a = document.activeElement, hasFocus = null;
    if (a && ul.contains(a)) {
      if (a.hasAttribute("data-note")) hasFocus = '[data-note="' + a.getAttribute("data-note") + '"]';
      else if (a.hasAttribute("data-qty")) hasFocus = '[data-qty="' + a.getAttribute("data-qty") + '"]';
      else if (a.hasAttribute("data-step")) hasFocus = '[data-id="' + a.getAttribute("data-id") + '"][data-step="' + a.getAttribute("data-step") + '"]';
    }
    $("#qempty").hidden = l.length > 0; var qm = $("#q-more"); if (qm) qm.hidden = !l.length; ul.hidden = l.length === 0;
    var sum = $("#qsum"); if (sum) sum.textContent = l.length ? l.length + " " + T(l.length === 1 ? "piece" : "pieces") + ", " + (function (n) { return n + " " + T(n === 1 ? "unit" : "units"); })(l.reduce(function (a, i) { return a + i.qty; }, 0)) : "";
    var tot = $("#qtotal");
    if (tot) {
      var priced = l.filter(function (it) { return unitPrice(it) > 0; }), total = priced.reduce(function (a, it) { return a + unitPrice(it) * it.qty; }, 0);
      tot.hidden = !priced.length;
      tot.innerHTML = priced.length ? '<span>' + T("Total") + '</span><b>' + esc(money(Math.round(total * 100) / 100)) + '</b><small class="muted">' + (priced.length < l.length ? T("Some pieces are priced on request.") + " " : "") + esc(SITE.shippingNote || T("Shipping is confirmed with you before payment.")) + "</small>" : "";
    }
    var sig = l.map(function (i) { return keyOf(i) + ":" + i.qty; }).join(",") + "|" + CUR;
    if (ul.getAttribute("data-sig") === sig) return;
    ul.innerHTML = l.map(function (it, n) {
      var p = byId[it.id], k = keyOf(it), x = variantOf(it), st = sizeText(it), nid = "n-" + n;
      var pic = (x && x.img) || p.img; return '<li class="qitem"><a href="' + productUrl(p.id) + '" ' + plateAttrs(p, pic) + ' tabindex="-1" aria-hidden="true">' + plateInner(p, pic) + '</a>' +
        '<div><h3><a href="' + productUrl(p.id) + '">' + esc(p.name) + '</a></h3><p class="util" style="margin:2px 0 0">' + esc(st || p.finish) + '</p>' + (unitPrice(it) ? '<p class="q-price">' + esc(money(unitPrice(it))) + (it.qty > 1 ? ' <span class="muted">× ' + it.qty + " = " + esc(money(Math.round(unitPrice(it) * it.qty * 100) / 100)) + "</span>" : "") + "</p>" : "") +
        '<div class="row"><div class="qty" role="group" aria-label="Quantity for ' + esc(p.name + (st ? " " + st : "")) + '">' +
          '<button type="button" data-step="-1" data-id="' + esc(k) + '" aria-label="' + T("Decrease quantity") + '"' + (it.qty <= 1 ? ' disabled' : '') + '>−</button>' +
          '<input type="number" inputmode="numeric" min="1" value="' + it.qty + '" data-qty="' + esc(k) + '" aria-label="Quantity">' +
          '<button type="button" data-step="1" data-id="' + esc(k) + '" aria-label="' + T("Increase quantity") + '">+</button></div>' +
          '<label class="sr-only" for="' + nid + '">Note for ' + esc(p.name) + '</label>' +
          '<input class="note" id="' + nid + '" data-note="' + esc(k) + '" value="' + esc(it.note || "") + '" placeholder="' + (x ? T("Colour, packing, label…") : T("Size, colour, packing…")) + '" maxlength="140">' +
          '<button class="remove" type="button" data-remove="' + esc(k) + '">' + T("Remove") + '</button></div></div></li>';
    }).join("");
    ul.setAttribute("data-sig", sig);
    if (hasFocus) { var back = $(hasFocus, ul); if (back) back.focus(); }
  }

  var form = $("#quote-form");
  if (form) {
    document.body.setAttribute("data-page-quote", "");
    var mbq = $(".mobile-bar .btn-primary"); if (mbq) { mbq.setAttribute("href", "#contact"); mbq.textContent = T("Add your details"); }
    // one simple form for everyone: name + email or phone; address and company only if the buyer wants
    var addr = document.createElement("div");
    addr.innerHTML = '<div class="field"><label for="f-address">' + T("Delivery address") + ' <span class="opt">(' + T("optional") + ')</span></label><input id="f-address" name="address" autocomplete="street-address" placeholder="' + esc(T("Street, city")) + '"></div>';
    var countryRow = form.elements.country.closest(".field").parentNode; countryRow.parentNode.insertBefore(addr, countryRow.nextSibling);
    var typeField = form.elements.type.closest(".field"); if (typeField) typeField.hidden = true;
    function kind() { return form.elements.company.value.trim() ? "trade" : "retail"; }
    function check() {
      var ok = true, firstBad = null;
      var mark = function (inp, bad) { var f = inp.closest(".field"); f.classList.toggle("invalid", bad); inp.setAttribute("aria-invalid", bad ? "true" : "false"); if (bad && !firstBad) firstBad = inp; if (bad) ok = false; };
      mark(form.elements.name, !form.elements.name.value.trim());
      var em = form.elements.email.value.trim(), ph = form.elements.phone.value.trim();
      mark(form.elements.email, (!em && !ph) || (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)));
      if (firstBad) firstBad.focus();
      return ok;
    }
    function message() {
      var l = load(); var v = function (n) { return form.elements[n].value.trim(); };
      var retail = kind() === "retail";
      var lines = ["Hello Atlas Art Minerals,", "", l.length ? (retail ? "I'd like to order:" : "I'd like to order (trade prices and minimums, please):") : "I have a question.", ""];
      var total = 0, missing = 0;
      l.forEach(function (it, i) {
        var p = byId[it.id], st = sizeText(it), u = unitPrice(it);
        var priceTxt = u ? " — " + money(u) + (it.qty > 1 ? " × " + it.qty + " = " + money(Math.round(u * it.qty * 100) / 100) : "") : "";
        if (u) total += u * it.qty; else missing++;
        lines.push((i + 1) + ". " + p.name + " (" + p.finish + ")" + (st ? " — " + st : "") + " × " + it.qty + priceTxt + (it.note ? " — " + it.note : ""));
      });
      if (l.length) lines.push("");
      if (total) lines.push("Total: " + money(Math.round(total * 100) / 100) + (missing ? " (+ pieces priced on request)" : "") + " — shipping to confirm", "");
      if (v("message")) { lines.push(v("message"), ""); }
      lines.push("Name: " + v("name"));
      if (v("company")) lines.push("Company: " + v("company"));
      var where = [v("address"), v("country")].filter(Boolean).join(", "); if (where) lines.push((v("address") ? "Delivery address: " : "Country: ") + where);
      if (v("email")) lines.push("Email: " + v("email"));
      if (v("phone")) lines.push("Phone / WhatsApp: " + v("phone"));
      return lines.join("\n");
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!check()) return;
      var via = (e.submitter && e.submitter.value) || "email";
      var text = message();
      try {
        var fv = function (n) { return form.elements[n] ? form.elements[n].value.trim() : ""; };
        if (!window.AAM_STATIC) fetch("/api/leads", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: kind(), address: fv("address"), city: fv("city"), zip: fv("zip"), samples: !!(form.elements.samples && form.elements.samples.checked), videoCall: !!(form.elements.videoCall && form.elements.videoCall.checked), name: fv("name"), company: kind() === "trade" ? fv("company") : "", country: fv("country"), email: fv("email"), phone: fv("phone"), type: fv("type"), message: fv("message"), website: fv("website"), via: via, lang: window.AAM_LANG || "en", items: load().map(function (i) { return { id: i.id, v: i.v || "", qty: i.qty, note: i.note }; }) }) }).catch(function () {});
      } catch (err) { /* offline: WhatsApp / email still opens */ }
      if (via === "whatsapp") {
        window.open("https://wa.me/" + C.whatsapp + "?text=" + encodeURIComponent(text), "_blank", "noopener");
      } else {
        location.href = "mailto:" + C.email + "?subject=" + encodeURIComponent(kind() === "retail" ? "Order — " + form.elements.name.value.trim() : "Trade price request — " + (form.elements.company.value.trim() || form.elements.name.value.trim())) + "&body=" + encodeURIComponent(text);
      }
      Array.prototype.forEach.call(form.querySelectorAll("button[type=submit], button:not([type])"), function (b) { b.disabled = true; setTimeout(function () { b.disabled = false; }, 4000); });
      var done = $("#sent");
      if (done) {
        done.hidden = false; done.focus();
        if (!$("[data-clear-list]", done) && load().length) {
          var cb = document.createElement("button"); cb.type = "button"; cb.className = "btn btn-quiet btn-sm"; cb.setAttribute("data-clear-list", ""); cb.style.marginTop = "10px";
          cb.textContent = T("Message sent? Empty my basket");
          cb.addEventListener("click", function () { save([]); cb.remove(); toast(T("Your basket is empty.")); });
          done.appendChild(document.createElement("br")); done.appendChild(cb);
        }
      }
    });
    form.addEventListener("input", function (e) { var f = e.target.closest(".field.invalid"); if (f && e.target.value.trim()) f.classList.remove("invalid"); });
  }


  /* ---------- Product page (product.html?p=<id>) ---------- */
  function productUrl(id) { return "product.html?p=" + encodeURIComponent(id); }
  var pd = $("#pd");
  if (pd) (function () {
    var pid = new URLSearchParams(location.search).get("p"), p = byId[pid] || byId[String(pid || "").replace(/-\d$/, "")];
    // in the admin visual editor the page opens without ?p= : show a real product as preview
    if (!p && window.self !== window.top) p = P.filter(function (x) { return x.featured; })[0] || P[0];
    if (!p) { pd.hidden = true; var miss = $("#pd-missing"); if (miss) miss.hidden = false; return; }
    var vs = p.variants || [], cur = 0;
    document.title = p.name + ", " + String(p.finish || "").toLowerCase() + " | Atlas Art Minerals";
    var famA = $("#pd-fam"); famA.textContent = famName[p.family] || ""; famA.href = "collection.html?f=" + p.family;
    $("#pd-name").textContent = p.name; $("#pd-finish").textContent = p.finish;
    var desc = $("#pd-desc"); if (p.description) desc.textContent = p.description; else desc.remove();

    /* gallery */
    var pics = []; [p.img].concat(p.images || []).concat(vs.map(function (v) { return v.img; })).forEach(function (u) { if (u && pics.indexOf(u) < 0) pics.push(u); });
    var main = $("#pd-main"), lit = false;
    function show(u, eager) {
      main.innerHTML = "<div " + plateAttrs(p, u) + ">" + plateInner(p, u, altOf(p), eager) + "</div>" + (isCut(u) && glows(p) ? '<button class="light-btn" type="button" data-light data-one aria-pressed="false"></button>' : "");
      var b = $("[data-light]", main); if (b) setLit(b, main, lit); else main.classList.remove("is-lit");
      $$("#pd-thumbs button").forEach(function (t, k) { t.setAttribute("aria-pressed", pics[k] === u ? "true" : "false"); });
    }
    main.addEventListener("click", function (e) { if (e.target.closest("[data-light]")) lit = !lit; });
    $("#pd-thumbs").innerHTML = pics.length > 1 ? pics.map(function (u, i) { return '<button type="button" data-pic="' + i + '" aria-label="' + T("Photo") + " " + (i + 1) + '"><span ' + plateAttrs(p, u) + ">" + plateInner(p, u) + "</span></button>"; }).join("") : "";
    $("#pd-thumbs").addEventListener("click", function (e) { var b = e.target.closest("[data-pic]"); if (b) show(pics[+b.getAttribute("data-pic")]); });
    show(pics[0] || "", true);

    /* buy box */
    var buy = $("#pd-buy");
    function vKey(v) { return v ? (v.ref || v.size || "") : ""; }
    function curV() { return vs[cur]; }
    function curKey() { var vk = vs.length > 1 ? vKey(curV()) : vKey(vs[0]); return vk ? p.id + "~" + vk : p.id; }
    function kg(g) { g = Number(g); return g >= 1000 ? (Math.round(g / 100) / 10) + " kg" : g >= 10 ? g + " g" : ""; }
    var wa = String(C.whatsapp || SITE.whatsapp || "").replace(/\D/g, "");
    var reassure = String(SITE.reassure || "").split(";").map(function (x) { return x.trim(); }).filter(Boolean);
    buy.innerHTML = '<div class="pd-price-row" id="pd-price"></div>' +
      (vs.length > 1 ? '<fieldset class="sizes-pick"><legend>' + T("Size") + "</legend>" + vs.map(function (v, k) { return '<label><input type="radio" name="size" value="' + k + '"' + (k ? "" : " checked") + "><b>" + esc(v.size || k + 1) + "</b><span>" + esc(dims([v.l, v.w, v.h])) + "</span><small>" + esc(money(v.price) || kg(v.weight)) + "</small></label>"; }).join("") + "</fieldset>" : "") +
      '<div class="pd-row"><div class="qty" role="group" aria-label="' + T("Quantity") + '"><button type="button" data-q="-1" aria-label="' + T("Decrease quantity") + '">−</button><input id="pd-q" type="number" inputmode="numeric" min="1" value="1" aria-label="' + T("Quantity") + '"><button type="button" data-q="1" aria-label="' + T("Increase quantity") + '">+</button></div><button class="btn" type="button" id="pd-add"></button></div>' +
      '<div id="pd-in"></div>' +
      (wa ? '<a class="link-accent" id="pd-wa" style="justify-self:start" target="_blank" rel="noopener">' + T("Ask about this piece on WhatsApp") + "</a>" : "") +
      (reassure.length ? '<ul class="pd-reassure">' + reassure.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ul>" : "");
    function refresh(keepQty) {
      var l = load(), i = find(l, curKey()), item = i > -1 ? l[i] : null, lines = linesOf(l, p.id), v = curV(), cp = Number((v && v.price) || p.price || 0);
      $("#pd-price").innerHTML = cp ? '<span class="pd-price">' + esc(money(cp)) + "</span>" + (SITE.shippingNote ? '<small class="muted">' + esc(SITE.shippingNote) + "</small>" : "") : '<span class="muted">' + T("Add it to your basket and we reply with the price and shipping to your country.") + "</span>";
      if (!keepQty) $("#pd-q").value = item ? item.qty : 1;
      $("#pd-add").textContent = item ? T("Update basket") : T("Add to basket");
      $("#pd-in").innerHTML = lines.length ? '<div class="pd-in"><b>' + T("In your basket") + "</b><ul>" + lines.map(function (it) { return "<li>" + esc(sizeText(it) || p.name) + " × " + it.qty + (unitPrice(it) ? ", " + esc(money(unitPrice(it) * it.qty)) : "") + '</li>'; }).join("") + '</ul><a href="quote.html">' + T("View basket") + "</a></div>" : "";
      if (wa) $("#pd-wa").href = "https://wa.me/" + wa + "?text=" + encodeURIComponent("Hello Atlas Art Minerals, I'm interested in: " + p.name + " (" + p.finish + ")" + (v && v.size && vs.length > 1 ? ", size " + v.size : "") + (v && v.ref ? ", ref. " + v.ref : "") + ". " + location.href.split("#")[0]);
      $$("#pd-lineup button").forEach(function (b) { b.setAttribute("aria-pressed", +b.getAttribute("data-v") === cur ? "true" : "false"); });
    }
    function pick(k, scroll) { cur = k; var r = $('input[name="size"][value="' + k + '"]', buy); if (r) r.checked = true; if (vs[k].img) show(vs[k].img); refresh(); if (scroll) pd.scrollIntoView(); }
    buy.addEventListener("change", function (e) { if (e.target.name === "size") pick(+e.target.value); if (e.target.id === "pd-q") { var n = parseInt(e.target.value, 10); e.target.value = isNaN(n) || n < 1 ? 1 : Math.min(n, 99999); } });
    buy.addEventListener("click", function (e) {
      var s = e.target.closest("[data-q]"), inp = $("#pd-q"); if (s) { inp.value = Math.max(1, (parseInt(inp.value, 10) || 1) + Number(s.getAttribute("data-q"))); return; }
      if (!e.target.closest("#pd-add")) return;
      var q = parseInt(inp.value, 10); q = isNaN(q) || q < 1 ? 1 : Math.min(q, 99999);
      var v = curV(), key = curKey(), had = find(load(), key) > -1;
      add(p.id, q, vKey(v)); setQty(key, q);
      toast((had ? T("Updated: ") : T("Added: ")) + p.name + (v && v.size && vs.length > 1 ? ", " + v.size : ""));
      refresh(true);
    });

    /* details, folded */
    var f = String(p.finish || "").toLowerCase(), care = null;
    if (/selenite/.test(f)) care = [T("Keep it dry: water dulls and slowly dissolves selenite"), T("Dust with a soft, dry cloth"), T("For indoor use, and not for food"), T("Soft stone (Mohs 2): it scratches easily"), T("Never leave a burning candle unattended")].slice(0, glows(p) ? 5 : 4);
    else if (/onyx|calcite/.test(f)) care = [T("Wipe with a slightly damp cloth"), T("Avoid acidic cleaners (vinegar, lemon)"), T("Natural banding varies from piece to piece")];
    var v0 = vs[0] || {}, dl = function (rows) { return '<dl class="spec">' + rows.filter(function (r) { return r[1]; }).map(function (r) { return "<dt>" + r[0] + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join("") + "</dl>"; };
    $("#pd-more").innerHTML =
      "<details open><summary>" + T("Details") + "</summary><div>" + dl([[T("Material"), p.finish], [T("Made"), T("By hand, Agadir workshop")], [T("Ref."), vs.length < 2 ? (v0.ref || p.ref) : ""], [T("Dimensions"), vs.length < 2 ? dims([v0.l, v0.w, v0.h]) : ""], [T("Weight"), vs.length < 2 ? kg(v0.weight) : ""], [T("Sizes"), vs.length ? "" : (p.sizes || T("Ask us"))]]) + '<p style="margin:14px 0 0">' + T("Each piece is cut by hand from natural stone, so grain, tone and size vary slightly from the photo.") + "</p></div></details>" +
      (care ? "<details><summary>" + T("Looking after the stone") + "</summary><div><ul>" + care.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul></div></details>" : "") +
      "<details><summary>" + T("Buying for a shop, hotel or brand?") + "</summary><div>" + dl([[T("Trade minimum"), p.moq || T("Varies by piece, confirmed in your quote")], [T("Per carton"), p.cartonQty], [T("Lead time"), p.leadTime || SITE.leadTime], [T("Trade delivery"), SITE.incoterms], [T("Samples"), SITE.samples === "yes" ? T("Available on request") : ""], [T("Private label"), T("Available")]]) + '<p style="margin:14px 0 0">' + T("Add the pieces to your basket and write your company name: we reply with trade prices.") + "</p></div></details>";

    /* sizes at the same scale, then the full table */
    var lu = vs.map(function (v, k) { return isCut(v.img) && bigSide(v) ? { img: v.img, cm: bigSide(v), name: '<span class="scale-names"><b>' + esc(v.size) + "</b><span>" + bigSide(v) + " cm</span></span>", html: function (ph) { return '<button type="button" data-v="' + k + '" aria-label="' + esc(T("Size") + " " + v.size + ", " + dims([v.l, v.w, v.h])) + '">' + ph + "</button>"; } } : null; }).filter(Boolean);
    if (vs.length > 1) {
      if (lu.length > 1) {
        var box = $("#pd-lineup"); box.hidden = false; box.className = "lineup f-" + p.family; if (fams[p.family] && /^#[0-9a-f]{6}$/i.test(fams[p.family].color || "")) box.style.setProperty("--plate", fams[p.family].color);
        toScale(box, lu, { fit: true, max: 320, gap: 56, pxMax: 24, namesHidden: true, after: function () { refresh(true); } });
        box.addEventListener("click", function (e) { var b = e.target.closest("[data-v]"); if (b) pick(+b.getAttribute("data-v"), true); });
      }
      var has = function (k) { return vs.some(function (v) { return v[k] !== undefined && v[k] !== ""; }); };
      var cols = [[T("Size"), function (v) { return esc(v.size || "—"); }, true], [T("Ref."), function (v) { return esc(v.ref || "—"); }, has("ref")],
        [T("Dimensions") + " (L × W × H)", function (v) { return dims([v.l, v.w, v.h]) || "—"; }, has("l")], [T("Weight"), function (v) { return kg(v.weight) || "—"; }, has("weight")],
        [T("Box") + " (L × W × H)", function (v) { return dims([v.pl, v.pw, v.ph]) || "—"; }, has("pl")], [T("Packed weight"), function (v) { return kg(v.packWeight) || "—"; }, has("packWeight")],
        [T("Price"), function (v) { return esc(money(v.price) || "—"); }, has("price")]].filter(function (c) { return c[2]; });
      $("#pd-sizes").innerHTML = "<table><thead><tr>" + cols.map(function (c) { return '<th scope="col">' + c[0] + "</th>"; }).join("") + "</tr></thead><tbody>" + vs.map(function (v) { return "<tr>" + cols.map(function (c) { return "<td>" + c[1](v) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
      $("#pd-sizes-sec").hidden = false;
    }
    if (p.longDescription) { $("#pd-long").innerHTML = esc(p.longDescription).split(/\n{2,}/).map(function (para) { return "<p>" + para.replace(/\n/g, "<br>") + "</p>"; }).join(""); $("#pd-long-sec").hidden = false; }

    /* complete the set (same "set" word in the admin) */
    if (p.set) {
      var mates = P.filter(function (x) { return x.id !== p.id && x.set && x.set.toLowerCase() === p.set.toLowerCase(); });
      if (mates.length) {
        var setSec = document.createElement("section"); setSec.className = "pd-sec";
        setSec.innerHTML = '<div class="shead"><h2 class="h2">' + T("Complete the set") + ": " + esc(p.set) + '</h2><button class="btn btn-secondary" type="button" id="pd-addset">' + T("Add the whole set") + '</button></div><div class="grid">' + mates.map(function (x) { return cardHTML(x); }).join("") + "</div>";
        var relSec = $("#pd-rel-sec"); relSec.parentNode.insertBefore(setSec, relSec);
        setSec.querySelector("#pd-addset").addEventListener("click", function () {
          [p].concat(mates).forEach(function (x) { var vk = vKey((x.variants || [])[0]); if (find(load(), vk ? x.id + "~" + vk : x.id) < 0) add(x.id, 1, vk); });
          toast(T("Set added to your basket")); refresh();
        });
      }
    }
    /* related pieces: the next ones in the same family */
    var same = P.filter(function (x) { return x.family === p.family && (x.img || x.id === p.id); }), at = same.indexOf(p), rel = same.slice(at + 1).concat(same.slice(0, at)).slice(0, 4);
    if (rel.length < 4) rel = rel.concat(P.filter(function (x) { return x.family !== p.family && x.featured; }).slice(0, 4 - rel.length));
    if (rel.length) { $("#pd-related").innerHTML = rel.map(function (x) { return cardHTML(x); }).join(""); $("#pd-rel-sec").hidden = false; }
    window.AAM_PRODUCT_ID = p.id;
    refresh();
  })();

  /* the clicked photo travels to the product page (browsers with view transitions) */
  document.addEventListener("click", function (e) { var a = e.target.closest(".card a[href*='product.html']"); if (!a || $("#pd")) return; var im = $(".piece img", a.closest(".card")); if (im) im.style.viewTransitionName = "piece"; });

  /* trade clients (only names entered in the admin) */
  var cl = $("[data-clients]"), names = String(SITE.clients || "").split(";").map(function (x) { return x.trim(); }).filter(Boolean);
  if (cl && names.length) { cl.hidden = false; $(".clients-list", cl).innerHTML = names.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join(""); }
  /* company identity in the footer */
  var fb = $(".foot-base span"); if (fb) { var idt = [SITE.legalName, SITE.rc ? "RC " + SITE.rc : "", SITE.ice ? "ICE " + SITE.ice : ""].filter(Boolean).join(" · "); if (idt) fb.textContent += " · " + idt; }
  sync();
})();
