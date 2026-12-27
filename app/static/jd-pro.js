// JD Pro layer: reusable behaviours for jd-pro.css (no innerHTML; works under a strict CSP).
// Exposes window.JDPro and auto-wires: theme toggle ([data-pro-theme]), tab ink (.pro-tabs),
// panel entrances ([role=tabpanel]), card spotlight (.pro-card) and status popovers (details.pro-status).
"use strict";

(() => {
  const root = document.documentElement;
  const SVG = "http://www.w3.org/2000/svg";
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function icon(name, cls = "pro-i") {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", cls);
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const use = document.createElementNS(SVG, "use");
    use.setAttribute("href", `#i-${name}`);
    svg.append(use);
    return svg;
  }

  // Count every number inside a formatted string up from zero ("12.3 ms", "$0.0004", "120 / 45").
  function countUp(node, text, duration = 900) {
    node._count = Symbol("count");
    const token = node._count;
    const matches = [...String(text).matchAll(/\d[\d,]*(?:\.\d+)?/g)];
    if (reduced() || !matches.length) { node.textContent = text; return; }
    const parts = [];
    let last = 0;
    for (const m of matches) {
      parts.push(text.slice(last, m.index));
      const raw = m[0];
      parts.push({ value: Number(raw.replaceAll(",", "")), dec: (raw.split(".")[1] || "").length, comma: raw.includes(",") });
      last = m.index + raw.length;
    }
    parts.push(text.slice(last));
    const fmt = (p, t) => {
      const v = p.value * t;
      return p.comma ? v.toLocaleString("en-US", { minimumFractionDigits: p.dec, maximumFractionDigits: p.dec }) : v.toFixed(p.dec);
    };
    const start = performance.now();
    const step = (now) => {
      if (node._count !== token) return;
      const k = Math.min(1, (now - start) / duration);
      const t = 1 - (1 - k) ** 3;
      node.textContent = k < 1 ? parts.map((p) => (typeof p === "string" ? p : fmt(p, t))).join("") : text;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Stream text in word by word (about a second whatever the length). Resolves when done.
  function typeText(node, text) {
    node._type = Symbol("type");
    const token = node._type;
    node.classList.remove("is-typing");
    if (reduced() || !text || text.length < 3) { node.textContent = text; return Promise.resolve(); }
    const words = text.split(/(\s+)/);
    const per = Math.max(1, Math.ceil(words.length / 55));
    node.textContent = "";
    node.classList.add("is-typing");
    return new Promise((resolve) => {
      let i = 0;
      const tick = () => {
        if (node._type !== token) return resolve();
        i = Math.min(words.length, i + per);
        node.textContent = words.slice(0, i).join("");
        if (i < words.length) setTimeout(tick, 22);
        else { node.classList.remove("is-typing"); resolve(); }
      };
      tick();
    });
  }

  // Restart a CSS entrance animation by toggling a class.
  function replay(node, cls) {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  }

  // Keep an AI "thinking" state on screen long enough to read (min ms since `since`).
  async function settle(since, min = 450) {
    if (reduced()) return;
    const left = min - (performance.now() - since);
    if (left > 0) await wait(left);
  }

  function meter(fraction, variant = "") {
    const box = document.createElement("span");
    box.className = `pro-meter${variant ? ` pro-meter--${variant}` : ""}`;
    box.setAttribute("aria-hidden", "true");
    const fill = document.createElement("span");
    fill.style.setProperty("--v", String(Math.max(0, Math.min(1, Number(fraction) || 0))));
    box.append(fill);
    return box;
  }

  function sparkline(values, width = 100, height = 30) {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "pro-spark");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    const data = values.length > 1 ? values : [values[0] || 0, values[0] || 0];
    const max = Math.max(...data);
    const min = Math.min(...data, 0);
    const span = max - min || 1;
    const pts = data.map((v, i) => [(i / (data.length - 1)) * width, height - 2 - ((v - min) / span) * (height - 4)]);
    const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
    const area = document.createElementNS(SVG, "path");
    area.setAttribute("class", "pro-spark__area");
    area.setAttribute("d", `M0,${height} L${line.replaceAll(" ", " L")} L${width},${height} Z`);
    const poly = document.createElementNS(SVG, "polyline");
    poly.setAttribute("class", "pro-spark__line");
    poly.setAttribute("points", line);
    poly.setAttribute("pathLength", "1");
    const [lx, ly] = pts[pts.length - 1];
    const dot = document.createElementNS(SVG, "circle");
    dot.setAttribute("class", "pro-spark__dot");
    dot.setAttribute("cx", lx.toFixed(1));
    dot.setAttribute("cy", ly.toFixed(1));
    dot.setAttribute("r", "2.2");
    svg.append(area, poly, dot);
    return svg;
  }

  // ---- theme: icon toggle with a circular reveal (View Transitions) or a cross-fade ----
  const dark = () => (root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";
  const syncMode = () => { root.dataset.mode = dark() ? "dark" : "light"; };

  function themeToggle(button) {
    const key = button.dataset.proTheme || "jd-theme";
    try { const saved = localStorage.getItem(key); if (saved) root.dataset.theme = saved; } catch { /* private mode */ }
    syncMode();
    const title = () => button.setAttribute("title", dark() ? "Switch to light theme" : "Switch to dark theme");
    title();
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { syncMode(); title(); });
    button.addEventListener("click", () => {
      const next = dark() ? "light" : "dark";
      const apply = () => {
        root.dataset.theme = next;
        syncMode();
        title();
        try { localStorage.setItem(key, next); } catch { /* private mode */ }
      };
      if (document.startViewTransition && !reduced()) {
        const r = button.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        root.style.setProperty("--vt-x", `${x}px`);
        root.style.setProperty("--vt-y", `${y}px`);
        root.style.setProperty("--vt-r", `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
        document.startViewTransition(apply);
      } else {
        root.classList.add("pro-theming");
        apply();
        setTimeout(() => root.classList.remove("pro-theming"), 450);
      }
    });
  }

  // ---- tabs: sliding ink under the selected tab ----
  function tabsInk(list) {
    const ink = list.querySelector(".pro-tabs__ink");
    if (!ink) return;
    const place = () => {
      const tab = list.querySelector('[role="tab"][aria-selected="true"]');
      if (!tab || tab.hidden) return;
      ink.style.setProperty("--x", `${tab.offsetLeft}px`);
      ink.style.setProperty("--w", `${tab.offsetWidth}px`);
      requestAnimationFrame(() => ink.classList.add("is-ready"));
    };
    new MutationObserver(place).observe(list, { subtree: true, attributes: true, attributeFilter: ["aria-selected", "hidden"] });
    addEventListener("resize", place);
    place();
  }

  function panelEntrances(panels) {
    const observer = new MutationObserver((records) => {
      for (const { target } of records) if (!target.hidden) replay(target, "pro-enter");
    });
    for (const panel of panels) observer.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
  }

  // ---- cards: a soft light that follows the pointer ----
  function spotlight(selector) {
    if (!matchMedia("(pointer: fine)").matches) return;
    let frame = 0;
    let last = null;
    document.addEventListener("pointermove", (event) => {
      last = event;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const card = last.target instanceof Element ? last.target.closest(selector) : null;
        if (!card) return;
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${last.clientX - r.left}px`);
        card.style.setProperty("--my", `${last.clientY - r.top}px`);
      });
    }, { passive: true });
  }

  // ---- status popovers: close on outside click and Escape ----
  function popovers(list) {
    document.addEventListener("click", (event) => {
      for (const d of list) if (d.open && !d.contains(event.target)) d.open = false;
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      for (const d of list) if (d.open) { d.open = false; d.querySelector("summary").focus(); }
    });
  }

  window.JDPro = { icon, countUp, typeText, replay, settle, meter, sparkline, reduced };

  document.addEventListener("DOMContentLoaded", () => {
    for (const button of document.querySelectorAll("[data-pro-theme]")) themeToggle(button);
    for (const list of document.querySelectorAll(".pro-tabs")) tabsInk(list);
    panelEntrances(document.querySelectorAll('[role="tabpanel"]'));
    spotlight(".pro-card");
    popovers([...document.querySelectorAll("details.pro-status")]);
  });
})();
