// Behaviour of the version-2 guide: the scroll story (a pinned mock-up the page's own scroll walks through, region by
// region), the row of highlights, reveal-on-scroll and the journey's entrance. No dependencies; the screenshots stay ordinary images, so they stay sharp.
(function () {
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var wide = matchMedia("(min-width: 961px)").matches;
  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target : e.target.parentElement;
    var nav = t && t.closest(".hl-nav button");
    if (nav) {
      var row = nav.closest(".hl-wrap").querySelector(".hl"), card = row.querySelector(".hcard");
      var rtl = getComputedStyle(row).direction === "rtl";
      row.scrollBy({ left: (card.offsetWidth + 24) * Number(nav.dataset.dir) * (rtl ? -1 : 1), behavior: reduced ? "auto" : "smooth" });
    }
  });

  // hovering a highlight outlines its region on the screenshot
  [].forEach.call(document.querySelectorAll(".hcard"), function (c) {
    function link(on) { var box = c.closest(".ann-view").querySelector('.box[data-i="' + c.dataset.i + '"]'); if (box) box.classList.toggle("hov", on); }
    c.addEventListener("mouseenter", function () { link(true); });
    c.addEventListener("mouseleave", function () { link(false); });
    c.addEventListener("focusin", function () { link(true); });
    c.addEventListener("focusout", function () { link(false); });
  });

  // ── the scroll story ──
  var scenes = [];
  function Scene(view) {
    var s = this;
    s.view = view; s.track = view.querySelector(".track"); s.card = view.querySelector(".shot-card"); s.mock = view.querySelector(".mock"); s.sheet = s.mock.querySelector(".mock-main .mock-sheet"); s.sy = 0;
    s.W = +view.dataset.w; s.H = +view.dataset.h; s.Ch = +view.dataset.ch; s.A = s.W / s.Ch;
    s.boxes = [].map.call(view.querySelectorAll(".box"), function (b) { return b.dataset.b.split(",").map(Number); });
    s.boxEls = [].slice.call(view.querySelectorAll(".box"));
    s.n = s.boxes.length; s.idx = -2;
    view.classList.add("scrolly"); s.track.style.setProperty("--n", String(s.n + 2));
    // a blinking hotspot on the region being explained, with its explanation as a tooltip (positioned in the card, so it is not scaled with the screenshot)
    s.hot = document.createElement("div"); s.hot.className = "hot";
    s.hot.innerHTML = '<i></i><div class="tt" role="tooltip"><strong></strong><span></span></div>';
    s.dots = document.createElement("div"); s.dots.className = "dots";
    for (var i = 0; i < s.n; i++) { var d = document.createElement("i"); d.dataset.i = i; d.addEventListener("click", s.jump.bind(s, i)); s.dots.appendChild(d); }
    s.card.appendChild(s.hot); s.card.appendChild(s.dots);
    s.ro = new ResizeObserver(function () { s.layout(); }); s.ro.observe(s.card);
  }
  Scene.prototype.layout = function () {
    var cw = this.card.clientWidth, ch = this.card.clientHeight;
    if (!cw || !ch) return;
    this.cw = cw; this.ch = ch;
    // the whole screenshot is always in view at the start, however tall the page is
    var bar = 0, A = this.A;
    // side margins: never edge to edge, never wider than the content column
    var side = Math.max(48, cw * 0.07), Fw = Math.min(cw - 2 * side, 1180, (ch * 0.92 - bar) * A);
    this.Fw = Fw; this.bar = bar; this.Fh = Fw / A;
    this.mock.style.width = Fw + "px";
    this.mock.style.transition = "none"; this.apply(); this.mock.offsetWidth; this.mock.style.transition = "";
  };
  Scene.prototype.apply = function () {
    if (!this.cw) return;
    var cw = this.cw, ch = this.ch, s = 1, tx, ty, sy = 0;
    if (this.idx < 0) {
      tx = (cw - this.Fw) / 2; ty = (ch - this.Fh) / 2;
    } else {
      var b = this.boxes[this.idx], k = this.Fw / this.W;
      // the page scrolls inside the canvas so the region sits mid-screen; the sidebar stays where it is
      sy = Math.max(0, Math.min(b[1] + b[3] / 2 - this.Ch / 2, this.H - this.Ch));
      var fx = b[0] * k, fw = b[2] * k, fy = (b[1] - sy) * k, fh = b[3] * k;
      s = Math.max(1, Math.min(cw * 0.36 / fw, ch * 0.6 / fh, 3.5));
      var side = this.idx % 2 ? -1 : 1;
      tx = cw * (0.5 + side * 0.22) - s * (fx + fw / 2); ty = ch * 0.46 - s * (fy + fh / 2);
      var tcx = cw * (0.5 + side * 0.22), tcy = ch * 0.46;
      // the hotspot sits on the region's edge that faces the middle of the stage, so it never covers the content it points at; the tooltip opens away from the region
      var hx = tcx + (side > 0 ? -1 : 1) * s * fw / 2;
      // the hotspot is placed where it will be, without gliding there from the previous region; it is shown once the camera has nearly arrived
      this.hot.style.transition = "none";
      this.hot.style.left = hx.toFixed(1) + "px"; this.hot.style.top = tcy.toFixed(1) + "px";
      void this.hot.offsetWidth; this.hot.style.transition = "";
      // the tooltip opens in a different direction from one region to the next: toward the middle, below, above, toward the middle…
      var toward = side > 0 ? "left" : "right";
      this.hot.dataset.tt = ["toward", "bottom", "top", "toward"][this.idx % 4] === "toward" ? toward : ["toward", "bottom", "top", "toward"][this.idx % 4];
    }
    this.sheet.style.setProperty("--sy", (sy / this.H * 100).toFixed(3));
    this.mock.style.transform = "translate(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px) scale(" + s.toFixed(3) + ")";
  };
  Scene.prototype.set = function (i) {
    if (i === this.idx) return;
    this.idx = i;
    this.boxEls.forEach(function (b, k) { b.classList.toggle("on", k === i); });
    [].forEach.call(this.dots.children, function (d, k) { d.classList.toggle("on", k === i); });
    this.card.classList.toggle("focused", i >= 0);
    this.hot.classList.remove("on"); clearTimeout(this.hotT);
    if (i >= 0) {
      var h = this.view.querySelector('.hcard[data-i="' + i + '"] header'), tt = this.hot.querySelector(".tt");
      tt.children[0].textContent = h.querySelector("strong").textContent;
      var sp = h.querySelector("span"); tt.children[1].textContent = sp ? sp.textContent : "";
    }
    this.apply();
    // shown straight away, as soon as the region changes (not after the scroll stops); each change restarts the fade-in
    if (i >= 0) { void this.hot.offsetWidth; this.hot.classList.add("on"); }
  };
  Scene.prototype.tick = function () {
    var r = this.track.getBoundingClientRect();
    if (!r.height || r.bottom < -200 || r.top > innerHeight + 200) return;
    var st = parseFloat(getComputedStyle(this.card).top) || 0, span = r.height - this.card.offsetHeight;
    var p = span > 0 ? Math.min(0.9999, Math.max(0, (st - r.top) / span)) : 0;
    // the story has one more beat than it has regions: after the last tooltip the screen zooms back out to its whole view, then the page carries on
    var k = Math.floor(p * (this.n + 2)) - 1;
    this.set(k >= this.n ? -1 : k);
  };
  Scene.prototype.jump = function (i) {
    var r = this.track.getBoundingClientRect(), st = parseFloat(getComputedStyle(this.card).top) || 0, span = r.height - this.card.offsetHeight;
    window.scrollTo({ top: scrollY + r.top - st + span * ((i + 1.5) / (this.n + 2)), behavior: reduced ? "auto" : "smooth" });
  };
  if (wide && !reduced) {
    [].forEach.call(document.querySelectorAll(".ann-view"), function (v) { if (v.dataset.w) scenes.push(new Scene(v)); });
    var tk = false;
    var run = function () { tk = false; scenes.forEach(function (s) { s.tick(); }); };
    addEventListener("scroll", function () { if (!tk) { tk = true; requestAnimationFrame(run); } }, { passive: true });
    addEventListener("resize", function () { scenes.forEach(function (s) { s.layout(); }); });
    run();
  }

  var j = document.querySelector(".journey");
  if (j) requestAnimationFrame(function () { requestAnimationFrame(function () { j.classList.add("in"); }); });
  if (reduced || !("IntersectionObserver" in window)) return;
  var els = [].slice.call(document.querySelectorAll(".v2hero > *, .sec-head, .who, .vstep-head, .vstep > p, .hl-wrap, .tip, .faq li"));
  els.forEach(function (e) { e.classList.add("rv"); });
  var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }); }, { rootMargin: "0px 0px -8% 0px" });
  els.forEach(function (e) { io.observe(e); });
})();
