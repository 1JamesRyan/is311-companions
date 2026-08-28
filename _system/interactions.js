/*!
 * IS 311 · S5-Beta interaction kit
 * Small, dependency-free helpers shared across every S5-Beta page so each
 * page's own script stays focused on ITS mechanic instead of re-inventing
 * reveal/announce/drag/tabs boilerplate. No GSAP required for anything here —
 * plain IntersectionObserver + CSS transitions + pointer events.
 *
 * Usage: <script src="_system/interactions.js"></script> then `IS311.xxx(...)`.
 */
(function (global) {
  "use strict";
  // Progressive enhancement: reveal-hiding in components.css is scoped to
  // html.is311-js, so content is fully visible anywhere scripts can't run
  // (sandboxed previews, saved copies). This line arms the reveal system.
  document.documentElement.classList.add("is311-js");
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- reveal-once: fade/slide an element in the FIRST time it's seen ---- */
  function reveal(selector, opts) {
    var root = (opts && opts.root) || document;
    var els = typeof selector === "string" ? root.querySelectorAll(selector) : [selector];
    if (reduceMotion || !("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("is-in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: .2, rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (el) { el.setAttribute("data-reveal", ""); io.observe(el); });
  }

  /* ---- a11y-live announcer: for feedback that must reach screen readers ---- */
  var liveRegion;
  function announce(msg) {
    if (!liveRegion) {
      liveRegion = document.createElement("div");
      liveRegion.className = "sr-only";
      liveRegion.setAttribute("aria-live", "polite");
      liveRegion.setAttribute("role", "status");
      document.body.appendChild(liveRegion);
    }
    liveRegion.textContent = "";
    window.setTimeout(function () { liveRegion.textContent = msg; }, 40);
  }

  /* ---- countUp: animate a number, respects reduced motion ---- */
  function countUp(el, to, opts) {
    opts = opts || {};
    var from = opts.from != null ? opts.from : 0;
    var duration = (reduceMotion || document.hidden) ? 0 : (opts.duration || 700);
    var fmt = opts.format || function (n) { return Math.round(n).toLocaleString(); };
    if (duration === 0) { el.textContent = fmt(to); return; }
    var start = null;
    function ease(t) { return 1 - Math.pow(1 - t, 3); }
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / duration);
      el.textContent = fmt(from + (to - from) * ease(p));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ---- pulseOnce: a short, single, purposeful "this changed" flash ---- */
  function pulseOnce(el) {
    el.classList.remove("is-pulsing");
    void el.offsetWidth; // restart animation
    el.classList.add("is-pulsing");
    el.addEventListener("animationend", function handler() {
      el.classList.remove("is-pulsing");
      el.removeEventListener("animationend", handler);
    });
  }

  /* ---- tabs: minimal accessible tabs (roving tabindex, arrow keys) ---- */
  function tabs(root) {
    var tablist = root.querySelector('[role="tablist"]');
    var tabEls = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
    function select(tab) {
      tabEls.forEach(function (t) {
        var selected = t === tab;
        t.setAttribute("aria-selected", selected ? "true" : "false");
        t.tabIndex = selected ? 0 : -1;
        var panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !selected;
      });
      tab.focus();
    }
    tabEls.forEach(function (t, i) {
      t.addEventListener("click", function () { select(t); });
      t.addEventListener("keydown", function (e) {
        var next = null;
        if (e.key === "ArrowRight") next = tabEls[(i + 1) % tabEls.length];
        if (e.key === "ArrowLeft") next = tabEls[(i - 1 + tabEls.length) % tabEls.length];
        if (next) { e.preventDefault(); select(next); }
      });
    });
    if (tablist && !tabEls.some(function (t) { return t.getAttribute("aria-selected") === "true"; }) && tabEls[0]) {
      select(tabEls[0]);
    }
  }

  /* ---- switch: accessible on/off toggle button ---- */
  function initSwitch(el, onChange) {
    el.setAttribute("role", "switch");
    if (!el.hasAttribute("aria-checked")) el.setAttribute("aria-checked", "false");
    el.addEventListener("click", function () {
      var next = el.getAttribute("aria-checked") !== "true";
      el.setAttribute("aria-checked", String(next));
      if (onChange) onChange(next);
    });
  }

  /* ---- dragDrop: pointer-events drag with a keyboard fallback (Enter/Space
     to "pick up", arrow keys or a target list to place). Built for the
     sorter/classifier/builder family so every page doesn't hand-roll this. ---- */
  function dragDrop(item, opts) {
    opts = opts || {};
    var onDrop = opts.onDrop || function () {};
    var dropZoneSelector = opts.dropZoneSelector || "[data-dropzone]";
    item.setAttribute("draggable", "false"); // we do pointer-based DnD, not HTML5 DnD (better touch support)
    item.setAttribute("tabindex", "0");
    item.setAttribute("role", "button");
    var pointerId = null, offsetX = 0, offsetY = 0, startParent = null;

    function zones() { return Array.prototype.slice.call(document.querySelectorAll(dropZoneSelector)); }
    function zoneUnder(x, y) {
      return zones().find(function (z) {
        var r = z.getBoundingClientRect();
        return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      });
    }

    item.addEventListener("pointerdown", function (e) {
      pointerId = e.pointerId;
      item.setPointerCapture(pointerId);
      var r = item.getBoundingClientRect();
      offsetX = e.clientX - r.left; offsetY = e.clientY - r.top;
      startParent = item.parentElement;
      item.classList.add("is-dragging");
      item.style.position = "fixed";
      item.style.zIndex = 999;
      item.style.width = r.width + "px";
      moveTo(e.clientX, e.clientY);
    });
    function moveTo(x, y) { item.style.left = (x - offsetX) + "px"; item.style.top = (y - offsetY) + "px"; }
    item.addEventListener("pointermove", function (e) {
      if (e.pointerId !== pointerId) return;
      moveTo(e.clientX, e.clientY);
      zones().forEach(function (z) { z.classList.remove("is-drop-hover"); });
      var z = zoneUnder(e.clientX, e.clientY);
      if (z) z.classList.add("is-drop-hover");
    });
    item.addEventListener("pointerup", function (e) {
      if (e.pointerId !== pointerId) return;
      item.releasePointerCapture(pointerId);
      item.classList.remove("is-dragging");
      item.style.position = ""; item.style.zIndex = ""; item.style.left = ""; item.style.top = ""; item.style.width = "";
      zones().forEach(function (z) { z.classList.remove("is-drop-hover"); });
      var z = zoneUnder(e.clientX, e.clientY);
      onDrop(z || null, item, startParent);
    });

    /* Keyboard: Enter/Space arms the item; while armed, number keys 1-9 drop
       into the Nth zone, Enter puts it back down, Escape cancels. Item-scoped
       only — zones need no listeners or tabindex, so pages that built their
       own keyboard paths on top are unaffected. */
    item.addEventListener("keydown", function (e) {
      var armed = item.getAttribute("data-armed") === "true";
      if (armed && /^[1-9]$/.test(e.key)) {
        e.preventDefault();
        var z = zones()[Number(e.key) - 1];
        if (!z) { announce("There is no drop zone " + e.key + "."); return; }
        item.removeAttribute("data-armed");
        onDrop(z, item, startParent || item.parentElement);
        return;
      }
      if (armed && e.key === "Escape") {
        item.removeAttribute("data-armed");
        announce("Cancelled.");
        return;
      }
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      if (armed) { item.removeAttribute("data-armed"); announce("Put down."); return; }
      startParent = startParent || item.parentElement;
      item.setAttribute("data-armed", "true");
      announce(opts.armedMessage ||
        ("Picked up. Press 1 through " + zones().length + " to drop into a zone, Enter to put down, Escape to cancel."));
    });
  }

  /* ---- recall: the end-of-page "say it before you peek" retrieval list.
     Pass the .recall list (or an ancestor). Each li = a prompt button + a
     .recall__a answer; toggling stays allowed so students can re-quiz. ---- */
  function recall(root) {
    Array.prototype.forEach.call(root.querySelectorAll("li"), function (li) {
      var btn = li.querySelector("button");
      if (!btn) return;
      btn.setAttribute("aria-expanded", "false");
      btn.addEventListener("click", function () {
        var open = li.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", String(open));
      });
    });
  }

  global.IS311 = { reveal: reveal, announce: announce, countUp: countUp, pulseOnce: pulseOnce, tabs: tabs, initSwitch: initSwitch, dragDrop: dragDrop, recall: recall, reduceMotion: reduceMotion };
})(window);
