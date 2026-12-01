(function () {
  "use strict";

  var stage = document.getElementById("stage");
  var track = document.getElementById("track");
  var slides = Array.prototype.slice.call(document.querySelectorAll(".slide"));
  var fill = document.getElementById("hudFill");
  var chapterLabel = document.getElementById("chapterLabel");
  var hudCount = document.getElementById("hudCount");
  var hudTicks = document.getElementById("hudTicks");
  var startBtn = document.getElementById("startBtn");
  var prevBtn = document.getElementById("prevBtn");
  var nextBtn = document.getElementById("nextBtn");
  var curtainEl = document.getElementById("curtain");
  var bands = curtainEl ? Array.prototype.slice.call(curtainEl.querySelectorAll(".curtain-band")) : [];
  var curtainShape = curtainEl ? curtainEl.querySelector(".curtain-shape") : null;
  var transitionMap = {
    cover: "iris", reveal: "vertical", flip: "diagonal", drop: "shutter",
    beam: "wedge", focus: "iris", chain: "slats", pulse: "horizontal",
    slash: "diagonal", freeze: "triangle", interrogate: "vertical",
    domino: "shutter", draw: "wedge", shutter: "slats", finale: "iris"
  };
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var N = slides.length;
  var current = 0;
  var animating = false;
  var inputLockUntil = 0;
  var WHEEL_QUIET = 420;
  var wheelArmed = true;
  var wheelAccum = 0;
  var lastWheelAt = 0;
  var wheelRearmTimer = null;
  var touchStartY = null;
  var touchHandled = false;
  var entranceTls = [];
  var microTweens = {};

  if (!window.gsap || !stage || !track) return;

  function toArr(x) {
    if (!x) return [];
    return x.length !== undefined ? x : [x];
  }
  function first(slide, sel) { return slide.querySelector(sel); }
  function all(slide, sel) { return slide.querySelectorAll(sel); }
  function inject(slide, html) { slide.insertAdjacentHTML("afterbegin", html); }

  function add(tl, els, from, to, at, opts) {
    els = toArr(els);
    if (!els.length) return;
    tl.fromTo(els, from, Object.assign(
      { duration: 0.8, ease: "power3.out", immediateRender: true, overwrite: "auto" },
      to || {}, opts || {}
    ), at);
  }

  function canStep() {
    return !animating && performance.now() >= inputLockUntil;
  }

  function requestStep(dir) {
    if (!canStep()) return;
    goTo(current + dir);
  }

  function scheduleWheelRearm(delay) {
    clearTimeout(wheelRearmTimer);
    wheelRearmTimer = setTimeout(function () {
      var quietLeft = WHEEL_QUIET - (performance.now() - lastWheelAt);
      if (quietLeft > 0) {
        scheduleWheelRearm(quietLeft);
        return;
      }
      if (!canStep()) {
        scheduleWheelRearm(60);
        return;
      }
      wheelAccum = 0;
      wheelArmed = true;
    }, delay || WHEEL_QUIET);
  }

  function revealTitle(tl, slide, at, mode) {
    var from = { y: 42, autoAlpha: 0, clipPath: "inset(100% 0 0 0)" };
    if (mode === "flip") from = { rotationX: 78, transformOrigin: "50% 100%", autoAlpha: 0 };
    if (mode === "pop") from = { scale: 0.82, autoAlpha: 0 };
    if (mode === "slide") from = { x: -56, autoAlpha: 0 };
    add(tl, first(slide, ".content-title"), from, {
      y: 0, x: 0, scale: 1, rotationX: 0, autoAlpha: 1,
      clipPath: "inset(0% 0 0 0)", duration: 0.9,
      ease: mode === "pop" ? "back.out(1.7)" : "power4.out"
    }, at);
  }

  function revealQuote(tl, slide, at, stepped) {
    add(tl, first(slide, ".quote-block"),
      { clipPath: "inset(0 100% 0 0)", autoAlpha: 0.45 },
      { clipPath: "inset(0 0% 0 0)", autoAlpha: 1,
        duration: stepped ? 1.05 : 0.85, ease: stepped ? "steps(16)" : "power2.out" }, at);
  }

  function revealFoot(tl, slide, at) {
    add(tl, first(slide, ".content-foot"), { y: 18, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.6 }, at);
  }

  function revealNum(tl, slide, at, mode) {
    var from = { yPercent: 46, autoAlpha: 0, scale: 0.94 };
    if (mode === "stamp") from = { scale: 1.8, rotation: 18, autoAlpha: 0 };
    add(tl, first(slide, ".slide-no"), from, {
      yPercent: 0, scale: 1, rotation: 0, autoAlpha: 1,
      duration: 1, ease: mode === "stamp" ? "back.out(1.6)" : "expo.out"
    }, at);
  }

  function buildMotion(slide, i, tl) {
    var type = slide.getAttribute("data-motion") || "reveal";
    var lead = first(slide, ".content-lead");
    var facts = all(slide, ".fact-row span");
    var details = all(slide, ".detail-list span");
    var cards = all(slide, ".detail-card");
    var strip = all(slide, ".timeline-strip span");
    var split = all(slide, ".split-row > div");

    switch (type) {
      case "reveal":
        inject(slide, '<span class="motion-line"></span>');
        add(tl, first(slide, ".motion-line"), { scaleX: 0 }, { scaleX: 1, duration: 0.85, ease: "power3.inOut" }, 0.08);
        tl.to(first(slide, ".motion-line"), { autoAlpha: 0, duration: 0.3 }, 0.9);
        revealTitle(tl, slide, 0.16);
        add(tl, lead, { x: -30, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.7 }, 0.28);
        add(tl, facts, { y: 42, rotationX: -18, transformPerspective: 700, autoAlpha: 0 },
          { y: 0, rotationX: 0, autoAlpha: 1, duration: 0.72, stagger: 0.07 }, 0.38);
        revealQuote(tl, slide, 0.68, true);
        revealFoot(tl, slide, 0.92);
        break;

      case "flip":
        inject(slide, '<span class="motion-stamp">59</span>');
        revealNum(tl, slide, 0.06, "stamp");
        revealTitle(tl, slide, 0.14, "flip");
        add(tl, first(slide, ".motion-stamp"), { scale: 1.9, rotation: -30, autoAlpha: 0 },
          { scale: 1, rotation: -14, autoAlpha: 1, duration: 0.8, ease: "back.out(1.8)" }, 0.2);
        add(tl, facts, { rotationY: 88, transformPerspective: 800, autoAlpha: 0 },
          { rotationY: 0, autoAlpha: 1, duration: 0.78, stagger: 0.08 }, 0.34);
        add(tl, first(slide, ".object-tag"), { x: 48, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.65 }, 0.6);
        revealQuote(tl, slide, 0.72);
        revealFoot(tl, slide, 0.96);
        break;

      case "drop":
        inject(slide, '<span class="motion-line" style="top:14%"></span>');
        add(tl, first(slide, ".motion-line"), { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: "power3.inOut" }, 0.04);
        revealTitle(tl, slide, 0.1, "slide");
        add(tl, cards, { y: -130, rotation: 3, autoAlpha: 0 },
          { y: 0, rotation: 0, autoAlpha: 1, duration: 0.9, stagger: 0.12, ease: "back.out(1.35)" }, 0.24);
        revealFoot(tl, slide, 0.9);
        break;

      case "beam":
        inject(slide, '<span class="motion-beam"></span>');
        revealTitle(tl, slide, 0.12);
        add(tl, first(slide, ".motion-beam"), { xPercent: -260 },
          { xPercent: 420, duration: 1.25, ease: "power2.inOut" }, 0.1);
        add(tl, strip, { clipPath: "inset(0 100% 0 0)", autoAlpha: 0.4 },
          { clipPath: "inset(0 0% 0 0)", autoAlpha: 1, duration: 0.75, stagger: 0.16, ease: "steps(10)" }, 0.3);
        revealQuote(tl, slide, 0.82, true);
        add(tl, first(slide, ".object-tag"), { scaleX: 0, transformOrigin: "left center" },
          { scaleX: 1, duration: 0.7 }, 0.86);
        revealFoot(tl, slide, 1.02);
        break;

      case "focus":
        inject(slide, '<span class="motion-ring"></span>');
        add(tl, first(slide, ".motion-ring"), { scale: 0, autoAlpha: 0.8 },
          { scale: 3.4, autoAlpha: 0, duration: 1.2, ease: "power2.out" }, 0.16);
        revealTitle(tl, slide, 0.08);
        add(tl, lead, { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7 }, 0.24);
        add(tl, details, { scale: 0.86, autoAlpha: 0, transformOrigin: "50% 50%" },
          { scale: 1, autoAlpha: 1, duration: 0.8, stagger: { from: "center", amount: 0.5 } }, 0.36);
        revealQuote(tl, slide, 0.78, true);
        revealFoot(tl, slide, 1);
        break;

      case "chain":
        inject(slide, '<span class="motion-dot"></span>');
        revealTitle(tl, slide, 0.08);
        add(tl, first(slide, ".motion-dot"), { x: 0, autoAlpha: 0 },
          { x: function () { return window.innerWidth * 0.62; }, autoAlpha: 1, duration: 1, ease: "power1.inOut" }, 0.2);
        tl.to(first(slide, ".motion-dot"), { autoAlpha: 0, duration: 0.25 }, 1.12);
        add(tl, all(slide, ".chain-card"), { x: -60, autoAlpha: 0 },
          { x: 0, autoAlpha: 1, duration: 0.72, stagger: 0.24, ease: "back.out(1.2)" }, 0.22);
        add(tl, all(slide, ".chain-arrow"), { scaleX: 0, autoAlpha: 0 },
          { scaleX: 1, autoAlpha: 1, duration: 0.5, stagger: 0.24 }, 0.4);
        add(tl, all(slide, ".chain-meter__bar"), { scaleX: 0, transformOrigin: "left center" },
          { scaleX: 1, duration: 0.85, stagger: 0.12 }, 0.7);
        revealQuote(tl, slide, 0.86);
        revealFoot(tl, slide, 1.08);
        break;

      case "pulse":
        inject(slide, '<span class="motion-ring"></span>');
        revealTitle(tl, slide, 0.06, "pop");
        add(tl, all(slide, ".face-ring"), { scale: 0, autoAlpha: 0 },
          { scale: 1, autoAlpha: 1, duration: 0.8, stagger: 0.14, ease: "back.out(1.7)" }, 0.16);
        add(tl, first(slide, ".motion-ring"), { scale: 0, autoAlpha: 0.7 },
          { scale: 2.8, autoAlpha: 0, duration: 1.1 }, 0.28);
        add(tl, facts, { y: 36, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.08 }, 0.34);
        revealQuote(tl, slide, 0.74);
        revealFoot(tl, slide, 0.96);
        break;

      case "slash":
        inject(slide, '<span class="motion-blade"></span>');
        add(tl, first(slide, ".motion-blade"), { scaleY: 0, transformOrigin: "top center" },
          { scaleY: 1, duration: 0.75, ease: "expo.out" }, 0.06);
        tl.to(first(slide, ".motion-blade"), { autoAlpha: 0, duration: 0.3 }, 0.8);
        revealTitle(tl, slide, 0.18, "slide");
        add(tl, details, { x: 60, clipPath: "inset(0 0 0 100%)", autoAlpha: 0 },
          { x: 0, clipPath: "inset(0 0 0 0%)", autoAlpha: 1, duration: 0.75, stagger: 0.12 }, 0.34);
        revealQuote(tl, slide, 0.82, true);
        revealFoot(tl, slide, 1.04);
        break;

      case "freeze":
        inject(slide, '<span class="motion-flash"></span>');
        add(tl, first(slide, ".motion-flash"), { autoAlpha: 0.85 }, { autoAlpha: 0, duration: 0.5, ease: "steps(3)" }, 0);
        revealTitle(tl, slide, 0.1, "pop");
        add(tl, facts, { scale: 1.12, autoAlpha: 0 },
          { scale: 1, autoAlpha: 1, duration: 0.75, stagger: 0.08, ease: "steps(4)" }, 0.24);
        add(tl, first(slide, ".violence-slash"), { scaleY: 0, transformOrigin: "top center" },
          { scaleY: 1, duration: 0.9, ease: "expo.out" }, 0.3);
        revealQuote(tl, slide, 0.7, true);
        revealFoot(tl, slide, 0.94);
        break;

      case "interrogate":
        inject(slide, '<span class="motion-beam" style="width:22%;background:rgba(255,255,255,.14)"></span>');
        add(tl, first(slide, ".motion-beam"), { xPercent: -300, rotation: -18 },
          { xPercent: 520, rotation: 12, duration: 1.4, ease: "sine.inOut" }, 0.08);
        revealTitle(tl, slide, 0.14);
        add(tl, lead, { x: -30, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.7 }, 0.26);
        add(tl, details, { clipPath: "inset(0 100% 0 0)", autoAlpha: 0.5 },
          { clipPath: "inset(0 0% 0 0)", autoAlpha: 1, duration: 0.7, stagger: 0.15, ease: "steps(12)" }, 0.38);
        revealQuote(tl, slide, 0.9, true);
        revealFoot(tl, slide, 1.12);
        break;

      case "domino":
        inject(slide, '<span class="motion-line" style="top:20%"></span>');
        add(tl, first(slide, ".motion-line"), { scaleX: 0 }, { scaleX: 1, duration: 0.8 }, 0.04);
        revealTitle(tl, slide, 0.1, "slide");
        add(tl, strip, { rotationX: 82, transformOrigin: "50% 0%", autoAlpha: 0 },
          { rotationX: 0, autoAlpha: 1, duration: 0.8, stagger: 0.11, ease: "back.out(1.4)" }, 0.22);
        add(tl, split, { x: function (idx) { return idx ? 60 : -60; }, autoAlpha: 0 },
          { x: 0, autoAlpha: 1, duration: 0.75, stagger: 0.14 }, 0.62);
        revealFoot(tl, slide, 1.02);
        break;

      case "draw":
        inject(slide, '<span class="motion-blade motion-blade--vertical"></span>');
        add(tl, first(slide, ".motion-blade"), { scaleY: 0, transformOrigin: "top center" },
          { scaleY: 1, duration: 0.9, ease: "expo.out" }, 0.04);
        revealTitle(tl, slide, 0.16, "slide");
        add(tl, details, { x: 52, clipPath: "inset(0 0 0 100%)", autoAlpha: 0 },
          { x: 0, clipPath: "inset(0 0 0 0%)", autoAlpha: 1, duration: 0.75, stagger: 0.13 }, 0.32);
        revealQuote(tl, slide, 0.82, true);
        revealFoot(tl, slide, 1.04);
        break;

      case "shutter":
        for (var s = 0; s < 4; s++) {
          inject(slide, '<span class="motion-shutter" style="top:' + (s * 25) + '%"></span>');
        }
        add(tl, all(slide, ".motion-shutter"), { scaleY: 1 },
          { scaleY: 0, duration: 0.72, stagger: 0.09, ease: "power3.inOut",
            transformOrigin: function (idx) { return idx % 2 ? "bottom center" : "top center"; } }, 0.04);
        revealTitle(tl, slide, 0.2);
        add(tl, facts, { y: 36, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.07 }, 0.4);
        revealQuote(tl, slide, 0.78, true);
        revealFoot(tl, slide, 1);
        break;

      case "finale":
        inject(slide, '<span class="motion-flash"></span><span class="motion-ring"></span>');
        add(tl, first(slide, ".motion-flash"), { autoAlpha: 0.9 }, { autoAlpha: 0, duration: 0.6, ease: "steps(4)" }, 0);
        add(tl, first(slide, ".motion-ring"), { scale: 0, autoAlpha: 0.7 },
          { scale: 4, autoAlpha: 0, duration: 1.3, ease: "power2.out" }, 0.16);
        revealTitle(tl, slide, 0.18, "pop");
        add(tl, lead, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7 }, 0.32);
        add(tl, details, { y: 30, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.14, ease: "steps(6)" }, 0.44);
        revealQuote(tl, slide, 0.92, true);
        revealFoot(tl, slide, 1.16);
        break;

      default:
        revealTitle(tl, slide, 0.1);
        revealFoot(tl, slide, 0.7);
    }
  }

  function getRange() { return Math.max(0, (N - 1) * window.innerHeight); }

  var master = gsap.to(track, {
    y: function () { return -getRange(); },
    ease: "none",
    paused: true
  });

  var breakSets = [
    [
      { cls: "break-shape--a", left: "5%", top: "14%", w: 300, h: 240, rot: -12 },
      { cls: "break-shape--b", right: "7%", bottom: "12%", w: 360, h: 210, rot: 9 },
      { cls: "break-shape--speck", left: "42%", top: "64%", w: 120, h: 120, rot: 0 }
    ],
    [
      { cls: "break-shape--c", right: "12%", top: "10%", w: 280, h: 260, rot: 14 },
      { cls: "break-shape--torn", left: "4%", bottom: "16%", w: 420, h: 90, rot: -6 },
      { cls: "break-shape--b", left: "24%", top: "42%", w: 150, h: 110, rot: 14 }
    ],
    [
      { cls: "break-shape--b", left: "8%", top: "18%", w: 330, h: 250, rot: -20 },
      { cls: "break-shape--a", right: "10%", bottom: "9%", w: 300, h: 220, rot: 16 },
      { cls: "break-shape--speck", left: "68%", top: "38%", w: 90, h: 90, rot: 0 }
    ],
    [
      { cls: "break-shape--c", left: "2%", bottom: "20%", w: 380, h: 180, rot: -10 },
      { cls: "break-shape--torn", right: "8%", top: "18%", w: 360, h: 76, rot: 12 },
      { cls: "break-shape--a", left: "52%", top: "72%", w: 150, h: 110, rot: -22 }
    ]
  ];

  slides.forEach(function (slide, i) {
    var shapes = breakSets[i % breakSets.length];
    shapes.forEach(function (cfg, j) {
      var el = document.createElement("span");
      el.className = "break-shape " + cfg.cls;
      if (cfg.left) el.style.left = cfg.left;
      if (cfg.right) el.style.right = cfg.right;
      if (cfg.top) el.style.top = cfg.top;
      if (cfg.bottom) el.style.bottom = cfg.bottom;
      el.style.width = cfg.w + "px";
      el.style.height = cfg.h + "px";
      el.style.setProperty("--br", cfg.rot + "deg");
      el.style.animationDelay = (j * 1.6).toFixed(1) + "s";
      slide.insertBefore(el, slide.firstChild);
    });

    var tl = gsap.timeline({ paused: true });
    buildMotion(slide, i, tl);
    slide.querySelectorAll("[data-count]").forEach(function (el, j) {
      var target = parseInt(el.getAttribute("data-count"), 10) || 0;
      var state = { v: 0 };
      tl.to(state, {
        v: target, duration: 0.9, ease: "power2.out", snap: { v: 1 },
        onUpdate: function () { el.textContent = Math.round(state.v); }
      }, 0.6 + j * 0.08);
    });
    entranceTls.push(tl);
  });

  microTweens[1] = gsap.to(".face-dot", { scale: 1.35, duration: 0.9, repeat: -1, yoyo: true, ease: "sine.inOut" });
  microTweens[6] = gsap.to(".chain-card--c em", { autoAlpha: 0.25, duration: 0.7, repeat: -1, yoyo: true, ease: "sine.inOut" });
  Object.keys(microTweens).forEach(function (k) { microTweens[k].pause(); });

  function setActive(i) {
    current = i;
    slides.forEach(function (s, idx) { s.classList.toggle("is-active", idx === i); });
    if (chapterLabel) chapterLabel.textContent = slides[i].getAttribute("data-chapter") || "";
    if (hudCount) hudCount.textContent = i + 1 + " / " + N;
    if (fill) gsap.set(fill, { scaleX: N > 1 ? i / (N - 1) : 1 });
    if (hudTicks) {
      Array.prototype.forEach.call(hudTicks.children, function (tick, j) {
        tick.classList.toggle("is-active", j === i);
      });
    }
    Object.keys(microTweens).forEach(function (k) {
      if (Number(k) === i) microTweens[k].play(); else microTweens[k].pause();
    });
    if (prevBtn) prevBtn.disabled = i === 0;
    if (nextBtn) nextBtn.disabled = i === N - 1;
  }

  function showInstant(i) {
    i = Math.max(0, Math.min(N - 1, i));
    if (curtainEl) gsap.set(curtainEl, { autoAlpha: 0 });
    master.progress(N > 1 ? i / (N - 1) : 0);
    entranceTls.forEach(function (tl, idx) {
      tl.progress(reduce || idx === i ? 1 : 0).pause();
    });
    slides.forEach(function (slide, idx) {
      var inner = first(slide, ".slide__inner");
      if (inner) gsap.set(inner, { clearProps: "transform" });
    });
    setActive(i);
  }

  function runTransition(kind, dir, swap, onComplete) {
    if (!curtainEl) { swap(); onComplete(); return gsap.timeline(); }

    curtainEl.className = "curtain curtain--" + kind;
    gsap.set(curtainEl, { autoAlpha: 1 });
    gsap.set(bands, {
      xPercent: 0, yPercent: 0, x: 0, y: 0, rotation: 0, skewY: 0, autoAlpha: 1
    });
    if (curtainShape) gsap.set(curtainShape, { autoAlpha: 0, clipPath: "circle(0% at 50% 50%)" });

    var tl = gsap.timeline({ defaults: { ease: "power2.inOut" }, onComplete: onComplete });

    if (kind === "iris" && curtainShape) {
      tl.fromTo(curtainShape,
        { clipPath: "circle(0% at 50% 50%)", autoAlpha: 1 },
        { clipPath: "circle(78% at 50% 50%)", duration: 0.26 })
        .add(swap)
        .to(curtainShape, { clipPath: "circle(0% at 50% 50%)", duration: 0.3 }, "+=0.02");
      return tl;
    }

    var forward = dir > 0;

    if (kind === "shutter") {
      gsap.set(bands, { yPercent: forward ? 115 : -115 });
      tl.to(bands, { yPercent: 0, duration: 0.22, stagger: 0.035, ease: "power3.in" })
        .add(swap)
        .to(bands, { yPercent: forward ? -115 : 115, duration: 0.3, stagger: 0.035, ease: "power3.out" }, "+=0.02");
      return tl;
    }

    if (kind === "slats") {
      gsap.set(bands, { xPercent: forward ? 115 : -115, skewY: forward ? -8 : 8 });
      tl.to(bands, { xPercent: 0, duration: 0.22, stagger: 0.035, ease: "power3.in" })
        .add(swap)
        .to(bands, { xPercent: forward ? -115 : 115, skewY: 0, duration: 0.3, stagger: 0.035, ease: "power3.out" }, "+=0.02");
      return tl;
    }

    if (kind === "wedge") {
      gsap.set(bands, {
        xPercent: forward ? 125 : -125,
        yPercent: forward ? -30 : 30,
        skewY: forward ? -10 : 10
      });
      tl.to(bands, { xPercent: 0, yPercent: 0, duration: 0.24, stagger: 0.035, ease: "power3.inOut" })
        .add(swap)
        .to(bands, {
          xPercent: forward ? -125 : 125,
          yPercent: forward ? 30 : -30,
          skewY: 0, duration: 0.3, stagger: 0.035, ease: "power3.inOut"
        }, "+=0.02");
      return tl;
    }

    if (kind === "triangle") {
      gsap.set(bands, {
        xPercent: forward ? 115 : -115,
        yPercent: forward ? -60 : 60,
        rotation: forward ? -6 : 6
      });
      tl.to(bands, { xPercent: 0, yPercent: 0, rotation: 0, duration: 0.24, stagger: 0.035, ease: "power3.in" })
        .add(swap)
        .to(bands, {
          xPercent: forward ? -115 : 115,
          yPercent: forward ? 60 : -60,
          rotation: forward ? 6 : -6,
          duration: 0.3, stagger: 0.035, ease: "power3.out"
        }, "+=0.02");
      return tl;
    }

    var vertical = kind === "vertical";
    var diagonal = kind === "diagonal";
    if (diagonal) gsap.set(bands, { skewY: forward ? -12 : 12 });

    var start = forward ? 115 : -115;
    var end = forward ? -115 : 115;
    gsap.set(bands, vertical ? { yPercent: start } : { xPercent: start });
    tl.to(bands, Object.assign({ duration: 0.22, stagger: 0.035 },
        vertical ? { yPercent: 0 } : { xPercent: 0 }))
      .add(swap)
      .to(bands, Object.assign({ duration: 0.3, stagger: 0.035 },
        vertical ? { yPercent: end } : { xPercent: end }), "+=0.02");
    return tl;
  }

  function goTo(i, instant) {
    i = Math.max(0, Math.min(N - 1, i));
    if (i === current) return;
    if (instant || reduce) {
      showInstant(i);
      inputLockUntil = performance.now() + 180;
      return;
    }
    if (animating) return;
    animating = true;
    inputLockUntil = performance.now() + 2400;

    var from = current;
    var dir = i > from ? 1 : -1;
    var outInner = first(slides[from], ".slide__inner");
    var inInner = first(slides[i], ".slide__inner");

    if (outInner) {
      gsap.to(outInner, {
        x: dir * -70, rotateY: dir * 12, scale: 0.94,
        transformPerspective: 1500, duration: 0.34, ease: "power2.in", overwrite: "auto"
      });
    }

    var kind = transitionMap[slides[i].getAttribute("data-motion")] || "horizontal";
    var tl = runTransition(kind, dir, function () {
      master.progress(N > 1 ? i / (N - 1) : 0);
      if (outInner) gsap.set(outInner, { clearProps: "transform" });
      if (inInner) {
        gsap.killTweensOf(inInner);
        gsap.set(inInner, {
          transformPerspective: 1500, rotateY: dir * 24, x: dir * 110, scale: 1.05
        });
        gsap.to(inInner, {
          rotateY: 0, x: 0, scale: 1, duration: 0.55, ease: "expo.out", overwrite: "auto"
        });
      }
      entranceTls[i].restart();
      setActive(i);
    }, function () {
      if (curtainEl) gsap.set(curtainEl, { autoAlpha: 0 });
      if (curtainShape) gsap.set(curtainShape, { autoAlpha: 0 });
      animating = false;
      inputLockUntil = performance.now() + 200;
    });

  }

  function step(dir) { requestStep(dir); }

  if (startBtn) startBtn.addEventListener("click", function () { requestStep(1); });
  if (prevBtn) prevBtn.addEventListener("click", function () { requestStep(-1); });
  if (nextBtn) nextBtn.addEventListener("click", function () { requestStep(1); });

  // 手势级状态机：一次连续滚轮/触控板滑动，只在第一个有效 delta 翻一页。
  // 只有「停止滚动 WHEEL_QUIET 毫秒」且动画结束后，才重新允许下一次翻页。
  window.addEventListener("wheel", function (e) {
    e.preventDefault();
    lastWheelAt = performance.now();
    scheduleWheelRearm();

    if (!wheelArmed) return;
    if (!canStep()) {
      wheelArmed = false;
      return;
    }

    var delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    wheelAccum += delta;
    if (Math.abs(wheelAccum) < 10) return;

    var dir = wheelAccum > 0 ? 1 : -1;
    wheelAccum = 0;
    wheelArmed = false;
    requestStep(dir);
  }, { passive: false });

  document.addEventListener("keydown", function (e) {
    if (e.repeat) return;
    if (["ArrowDown", "ArrowRight", "PageDown", " "].indexOf(e.key) >= 0) { e.preventDefault(); requestStep(1); }
    else if (["ArrowUp", "ArrowLeft", "PageUp"].indexOf(e.key) >= 0) { e.preventDefault(); requestStep(-1); }
    else if (e.key === "Home") { e.preventDefault(); goTo(0, true); }
    else if (e.key === "End") { e.preventDefault(); goTo(N - 1, true); }
  });

  document.addEventListener("click", function (e) {
    if (e.target.closest("button")) return;
    var y = e.clientY / window.innerHeight;
    if (y > 0.76) requestStep(1);
    else if (y < 0.24) requestStep(-1);
  });

  window.addEventListener("touchstart", function (e) {
    touchStartY = e.touches[0] ? e.touches[0].clientY : null;
    touchHandled = false;
  }, { passive: true });
  window.addEventListener("touchmove", function (e) {
    e.preventDefault();
    if (touchStartY === null || touchHandled) return;
    var y = e.touches[0] ? e.touches[0].clientY : touchStartY;
    var diff = touchStartY - y;
    if (Math.abs(diff) < 48) return;
    touchHandled = true;
    requestStep(diff > 0 ? 1 : -1);
  }, { passive: false });

  window.addEventListener("resize", function () {
    master.invalidate();
    master.progress(N > 1 ? current / (N - 1) : 0);
  });

  showInstant(0);
  window.__goTo = showInstant;
  window.__debug = function () {
    var now = performance.now();
    return {
      animating: animating,
      wheelArmed: wheelArmed,
      wheelGesture: !wheelArmed,
      wheelAccum: wheelAccum,
      lock: inputLockUntil,
      lockLeft: Math.round(inputLockUntil - now),
      now: now,
      current: current
    };
  };
})();
