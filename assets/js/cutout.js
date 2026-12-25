/* Atlas Art Minerals — studio photo clean-up, shared by the admin (new photos) and the batch tool.
   Input: RGBA pixels of a piece on a plain light background. Output: the piece alone, background transparent,
   cropped to the piece. Returns null when the background is not plain enough (scene photos): keep the photo as it is. */
(function (root) {
  "use strict";
  function fitBackground(px, W, H) {           // smooth background: quadratic surface fitted on the border, per channel
    var B = Math.max(4, Math.round(Math.min(W, H) * 0.035)), pts = [], x, y;
    for (y = 0; y < H; y += 3) for (x = 0; x < W; x += 3) if (x < B || y < B || x >= W - B || y >= H - B) pts.push([x, y]);
    var out = [], spread = 0;
    for (var c = 0; c < 3; c++) {
      var keep = pts, co = null;
      for (var it = 0; it < 4; it++) {
        var A = [], b = [], n = 6, i, j;
        for (i = 0; i < n; i++) { A.push([0, 0, 0, 0, 0, 0]); b.push(0); }
        keep.forEach(function (p) { var u = p[0] / W - .5, v = p[1] / H - .5, f = [1, u, v, u * u, v * v, u * v], z = px[(p[1] * W + p[0]) * 4 + c]; for (i = 0; i < n; i++) { for (j = 0; j < n; j++) A[i][j] += f[i] * f[j]; b[i] += f[i] * z; } });
        for (i = 0; i < n; i++) A[i][i] += 1e-3 * keep.length;
        co = solve(A, b);
        var ev = function (p) { var u = p[0] / W - .5, v = p[1] / H - .5; return Math.abs(co[0] + co[1] * u + co[2] * v + co[3] * u * u + co[4] * v * v + co[5] * u * v - px[(p[1] * W + p[0]) * 4 + c]); };
        var es = keep.map(ev).sort(function (a, d) { return a - d; }), cut = Math.max(4, es[Math.floor(es.length * .85)] * 1.4);
        var next = pts.filter(function (p) { return ev(p) <= cut; }); if (next.length < pts.length * .5) break; keep = next;
        if (it === 3) spread = Math.max(spread, es[Math.floor(es.length * .8)]);
      }
      out.push(co);
    }
    return { co: out, spread: spread };
  }
  function solve(A, b) {
    var n = b.length, i, j, k;
    for (i = 0; i < n; i++) {
      var m = i; for (j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j;
      var t = A[i]; A[i] = A[m]; A[m] = t; var s = b[i]; b[i] = b[m]; b[m] = s;
      for (j = i + 1; j < n; j++) { var q = A[j][i] / A[i][i]; for (k = i; k < n; k++) A[j][k] -= q * A[i][k]; b[j] -= q * b[i]; }
    }
    var x = []; for (i = n - 1; i >= 0; i--) { x[i] = b[i]; for (j = i + 1; j < n; j++) x[i] -= A[i][j] * x[j]; x[i] /= A[i][i]; }
    return x;
  }
  function box(a, W, H, r) {                   // separable box blur on a float array
    var t = new Float32Array(W * H), o = new Float32Array(W * H), x, y, s, n = 2 * r + 1;
    for (y = 0; y < H; y++) { s = 0; for (x = -r; x <= r; x++) s += a[y * W + Math.min(W - 1, Math.max(0, x))]; for (x = 0; x < W; x++) { t[y * W + x] = s / n; s += a[y * W + Math.min(W - 1, x + r + 1)] - a[y * W + Math.max(0, x - r)]; } }
    for (x = 0; x < W; x++) { s = 0; for (y = -r; y <= r; y++) s += t[Math.min(H - 1, Math.max(0, y)) * W + x]; for (y = 0; y < H; y++) { o[y * W + x] = s / n; s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x]; } }
    return o;
  }
  function hull(f, W, H) {                     // solid convex pieces whose white faces melt into the background
    var P = [], x, y, i; for (y = 0; y < H; y++) { var a = -1, b = -1; for (x = 0; x < W; x++) if (f[y * W + x]) { if (a < 0) a = x; b = x; } if (a >= 0) { P.push([a, y]); P.push([b, y]); } }
    P.sort(function (p, q) { return p[0] - q[0] || p[1] - q[1]; });
    var cr = function (o, p, q) { return (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]); }, half = function (L) { var h = []; L.forEach(function (p) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); }); h.pop(); return h; };
    var h = half(P).concat(half(P.slice().reverse())), n = h.length;
    for (y = 0; y < H; y++) { var lo = 1e9, hi = -1; for (i = 0; i < n; i++) { var p = h[i], q = h[(i + 1) % n]; if (p[1] === q[1]) { if (p[1] === y) { lo = Math.min(lo, p[0], q[0]); hi = Math.max(hi, p[0], q[0]); } continue; } if (y < Math.min(p[1], q[1]) || y > Math.max(p[1], q[1])) continue; var X = p[0] + (y - p[1]) * (q[0] - p[0]) / (q[1] - p[1]); lo = Math.min(lo, X); hi = Math.max(hi, X); } for (x = Math.ceil(lo); x <= hi; x++) f[y * W + x] = 1; }
  }
  function cutout(px, W, H, opt) {
    opt = opt || {};
    var N = W * H, i, x, y, bg = fitBackground(px, W, H);
    if (bg.spread > 14) return null;
    var d = new Float32Array(N), lum = new Float32Array(N), corner = 0;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      i = y * W + x; var u = x / W - .5, v = y / H - .5, m = 0, dr = [];
      for (var c = 0; c < 3; c++) { var k = bg.co[c], z = k[0] + k[1] * u + k[2] * v + k[3] * u * u + k[4] * v * v + k[5] * u * v; dr[c] = z - px[i * 4 + c]; m = Math.max(m, Math.abs(dr[c])); if (!i) corner += z / 3; }
      var chroma = Math.max(dr[0], dr[1], dr[2]) - Math.min(dr[0], dr[1], dr[2]);
      d[i] = m + chroma * .8; lum[i] = px[i * 4] * .3 + px[i * 4 + 1] * .59 + px[i * 4 + 2] * .11;
    }
    if (corner < 150) return null;
    var ds = box(d, W, H, 1), ls = box(lum, W, H, 1), g = new Float32Array(N);
    for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) { i = y * W + x; g[i] = Math.abs(ls[i + 1] - ls[i - 1]) + Math.abs(ls[i + W] - ls[i - W]); }
    var lo = opt.lo || Math.max(3.5, bg.spread * 1.25), hi = opt.hi || 34, ge = opt.edge || 3.2;
    /* walk in from the border: plain background, or a soft shadow (darker, but without an edge) */
    var out = new Uint8Array(N), st = [], push = function (j) { if (!out[j] && (ds[j] < lo || (ds[j] < hi && g[j] < ge))) { out[j] = 1; st.push(j); } };
    for (x = 0; x < W; x++) { push(x); push((H - 1) * W + x); } for (y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
    while (st.length) { i = st.pop(); x = i % W; if (x) push(i - 1); if (x < W - 1) push(i + 1); if (i >= W) push(i - W); if (i < N - W) push(i + W); }
    /* close small leaks, then keep the big parts */
    var f = new Float32Array(N); for (i = 0; i < N; i++) f[i] = out[i] ? 0 : 1;
    var r = Math.max(2, Math.round(Math.min(W, H) * (opt.close || .008)));
    var b1 = box(f, W, H, r); for (i = 0; i < N; i++) b1[i] = b1[i] > .12 ? 1 : 0;
    var b2 = box(b1, W, H, r); for (i = 0; i < N; i++) f[i] = b2[i] > .88 ? 1 : 0;
    if (opt.open) { var ro = Math.round(Math.min(W, H) * opt.open); b1 = box(f, W, H, ro); for (i = 0; i < N; i++) b1[i] = b1[i] > .85 ? 1 : 0; b2 = box(b1, W, H, ro); for (i = 0; i < N; i++) f[i] = f[i] && b2[i] > .02 ? 1 : 0; }
    var r2 = Math.max(1, Math.round(r / 2)); b1 = box(f, W, H, r2); for (i = 0; i < N; i++) f[i] = b1[i] > .5 ? 1 : 0;
    var lab = new Int32Array(N), sizes = [0], n = 0;
    for (i = 0; i < N; i++) if (f[i] && !lab[i]) { n++; var s = 0; st = [i]; lab[i] = n; while (st.length) { var j = st.pop(); s++; x = j % W; if (x && f[j - 1] && !lab[j - 1]) { lab[j - 1] = n; st.push(j - 1); } if (x < W - 1 && f[j + 1] && !lab[j + 1]) { lab[j + 1] = n; st.push(j + 1); } if (j >= W && f[j - W] && !lab[j - W]) { lab[j - W] = n; st.push(j - W); } if (j < N - W && f[j + W] && !lab[j + W]) { lab[j + W] = n; st.push(j + W); } } sizes[n] = s; }
    var big = Math.max.apply(null, sizes); if (big < N * .008) return null;
    var X0 = W, Y0 = H, X1 = 0, Y1 = 0;
    for (i = 0; i < N; i++) { f[i] = lab[i] && sizes[lab[i]] > big * .12 ? 1 : 0; }
    if (opt.hull) hull(f, W, H);
    var e = Math.max(1, Math.round(Math.min(W, H) * .0022)), er = box(f, W, H, e); for (i = 0; i < N; i++) f[i] = f[i] && er[i] > .97 ? 1 : 0;   // drop the white rim of the studio background
    var a = box(box(f, W, H, 1), W, H, 1), o = new Uint8ClampedArray(N * 4);
    for (i = 0; i < N; i++) { var al = Math.max(0, Math.min(1, (a[i] - .6) * 2.6)); o[i * 4] = px[i * 4]; o[i * 4 + 1] = px[i * 4 + 1]; o[i * 4 + 2] = px[i * 4 + 2]; o[i * 4 + 3] = al * 255; if (al > .05) { x = i % W; y = (i - x) / W; if (x < X0) X0 = x; if (x > X1) X1 = x; if (y < Y0) Y0 = y; if (y > Y1) Y1 = y; } }
    if (X1 <= X0 || Y1 <= Y0) return null;
    var touches = (X0 < 2 ? 1 : 0) + (Y0 < 2 ? 1 : 0) + (X1 > W - 3 ? 1 : 0) + (Y1 > H - 3 ? 1 : 0); if (touches > 1) return null;
    var w = X1 - X0 + 1, h = Y1 - Y0 + 1, res = new Uint8ClampedArray(w * h * 4);
    for (y = 0; y < h; y++) res.set(o.subarray(((Y0 + y) * W + X0) * 4, ((Y0 + y) * W + X0 + w) * 4), y * w * 4);
    tone(res);
    return { data: res, width: w, height: h };
  }
  /* White stone photographed on white comes out grey: bring it to the same brightness as the rest of the catalogue.
     Coloured pieces (onyx, wood) keep their own light. */
  function tone(d) {
    var L = [], C = [], i, l, step = Math.max(4, Math.floor(d.length / 4 / 60000) * 4);
    for (i = 0; i < d.length; i += step) if (d[i + 3] > 240) { L.push((d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255); C.push((Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / 255); }
    if (L.length < 200) return;
    var asc = function (a, b) { return a - b; }; L.sort(asc); C.sort(asc);
    var at = function (a, q) { return a[Math.min(a.length - 1, Math.floor(a.length * q))]; };
    if (at(C, .5) >= .13) return;
    var lo = at(L, .02), hi = at(L, .993), gain = Math.max(1, Math.min(2.1, .585 / Math.max(hi - lo, .05)));
    var mid = Math.max(.2, Math.min(.95, .985 - (hi - at(L, .5)) * gain)), pw = Math.max(.75, Math.min(1.9, Math.log(.78) / Math.log(mid)));
    for (i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      l = Math.max(.02, (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255);
      var k = Math.pow(Math.max(.02, Math.min(1, .985 - (hi - l) * gain)), pw) / l;
      d[i] *= k; d[i + 1] *= k * .965; d[i + 2] *= k * .92;
    }
  }
  if (typeof module !== "undefined" && module.exports) module.exports = cutout; else root.AAM_CUTOUT = cutout;
})(this);
