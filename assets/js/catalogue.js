/* Atlas Art Minerals — printable catalogue / line sheet (catalogue.html), built from the live product list. */
(function () {
  "use strict";
  var P = window.AAM_PRODUCTS || [], F = window.AAM_FAMILIES || [], SITE = window.AAM_SITE || {};
  var T = window.AAM_T || function (x) { return x; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var box = document.getElementById("cat-sheet"); if (!box) return;
  var CUR = String(SITE.currency || "MAD").trim();
  var money = function (n) { var v = Number(n); if (!(v > 0)) return ""; var s = (v % 1 ? v.toFixed(2) : String(v)).replace(/\B(?=(\d{3})+(?!\d))/g, " "); return /^[€$£]$/.test(CUR) ? CUR + s : s + " " + CUR; };
  var dim = function (v) { var a = [v.l, v.w, v.h].filter(function (x) { return x !== undefined && x !== ""; }); return a.length ? a.join(" × ") + " cm" : ""; };
  var showPrices = document.getElementById("cat-prices");
  function render() {
    var withPrices = showPrices && showPrices.checked;
    box.innerHTML = F.filter(function (f) { return P.some(function (p) { return p.family === f.id; }); }).map(function (f) {
      var items = P.filter(function (p) { return p.family === f.id; });
      return '<section class="cat-fam"><h2>' + esc(f.name) + ' <span>' + items.length + "</span></h2><div class=\"cat-grid\">" + items.map(function (p) {
        var vs = p.variants && p.variants.length ? p.variants : [{ ref: p.ref, size: p.sizes, price: p.price }];
        var cut = /-cut(-[0-9a-f]{6})?\.(webp|png)$/i.test(p.img || "");
        return '<article class="cat-item"><div class="plate f-' + esc(p.family) + (p.img && !cut ? " is-photo white" : "") + '">' + (!p.img ? '<span class="nophoto">' + T("Photo on request") + "</span>" : cut ? '<span class="stage"><span class="piece"><img src="' + esc(p.img) + '" alt="" loading="lazy"></span></span>' : '<img src="' + esc(p.img) + '" alt="" loading="lazy">') + "</div>" +
          "<h3>" + esc(p.name) + "</h3><p class=\"cat-mat\">" + esc(p.finish) + (p.moq ? ", " + T("minimum") + " " + esc(p.moq) : "") + (p.cartonQty ? ", " + esc(p.cartonQty) + " " + T("per carton") : "") + "</p>" +
          "<table>" + vs.map(function (v) { return "<tr><td>" + esc(v.size || "") + "</td><td>" + esc(v.ref || "") + "</td><td>" + esc(dim(v)) + "</td>" + (withPrices ? "<td>" + esc(money(v.price || p.price) || "—") + "</td>" : "") + "</tr>"; }).join("") + "</table></article>";
      }).join("") + "</div></section>";
    }).join("");
  }
  var d = document.getElementById("cat-date"); if (d) d.textContent = new Date().toLocaleDateString(document.documentElement.lang || "en", { year: "numeric", month: "long" });
  var c = document.getElementById("cat-contact"); if (c) c.textContent = [SITE.phone, SITE.email, SITE.address].filter(Boolean).join(", ");
  if (showPrices && !P.some(function (p) { return Number(p.price) > 0 || (p.variants || []).some(function (v) { return Number(v.price) > 0; }); })) showPrices.closest("label").hidden = true;   // no price entered yet
  if (showPrices) showPrices.addEventListener("change", render);
  var pr = document.getElementById("cat-print"); if (pr) pr.addEventListener("click", function () {
    var ims = Array.prototype.slice.call(box.querySelectorAll("img")); ims.forEach(function (i) { i.loading = "eager"; });
    Promise.all(ims.map(function (i) { return i.complete ? 0 : new Promise(function (ok) { i.onload = i.onerror = ok; }); })).then(function () { window.print(); });
  });
  render();
})();
