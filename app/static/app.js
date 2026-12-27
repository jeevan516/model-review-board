// Model Review Board page behaviours on top of jd-pro.js (window.JDPro).
// The server renders every final number, so without JavaScript (or with reduced motion) the page simply shows them.
"use strict";

(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const JD = window.JDPro;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // ---- count-up: stat tiles, hero ring value, confidence values ----
  function countUps() {
    if (!JD) return;
    for (const node of $$(".jd-stat__value, [data-count]")) JD.countUp(node, node.textContent.trim(), 1000);
  }

  // ---- filter tabs: amber ink slides under the current filter (links with aria-current) ----
  function filterInk() {
    const list = $(".filter-tabs");
    const ink = list && $(".filter-ink", list);
    if (!ink) return;
    const place = () => {
      const tab = $('[aria-current="page"]', list);
      if (!tab) { ink.classList.remove("is-ready"); list.classList.remove("has-ink"); return; }
      list.classList.add("has-ink");
      ink.style.setProperty("--x", `${tab.offsetLeft}px`);
      ink.style.setProperty("--w", `${tab.offsetWidth}px`);
      ink.style.top = `${tab.offsetTop}px`;
      ink.style.height = `${tab.offsetHeight}px`;
      requestAnimationFrame(() => ink.classList.add("is-ready"));
    };
    addEventListener("resize", place);
    place();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  }

  // ---- confidence trend sparkline (values from the listed reviews) ----
  function sparks() {
    if (!JD) return;
    for (const box of $$("[data-spark]")) {
      const values = box.dataset.spark.split(",").map(Number).filter((v) => !Number.isNaN(v));
      if (values.length > 1) box.append(JD.sparkline(values, 240, 40));
    }
  }

  // ---- status pill: live /health check with a details popover ----
  async function health() {
    const box = $("#health");
    if (!box) return;
    const dot = $(".dot", box);
    const show = (state, label, rows, raw) => {
      dot.dataset.state = state;
      $("#health-label").textContent = label;
      $("#health-text").textContent = raw;
      const dl = $("#health-rows");
      dl.replaceChildren(...rows.flatMap(([k, v]) => [el("dt", "", k), el("dd", "", v)]));
    };
    const checked = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    try {
      const res = await fetch($('a', $(".pro-status__raw", box)).getAttribute("href"), { headers: { Accept: "application/json" } });
      const body = await res.json();
      if (res.ok && body.status === "ok") {
        show("ok", "Healthy", [["Service", body.status], ["Database", body.database], ["Checked", checked()]], `status ${body.status} · database ${body.database}`);
      } else {
        show("bad", "Degraded", [["Service", body.status || String(res.status)], ["Database", body.database || "unknown"], ["Checked", checked()]], `HTTP ${res.status} · database ${body.database || "unknown"}`);
      }
    } catch {
      show("bad", "Unreachable", [["Service", "unreachable"], ["Checked", checked()]], "The health endpoint did not answer.");
    }
  }

  // ---- form: live character counters and a confidence preview meter ----
  function formHelpers() {
    for (const field of $$(".review-form textarea[maxlength], .review-form input[maxlength]")) {
      const max = Number(field.getAttribute("maxlength"));
      const wrap = field.closest(".field");
      if (!wrap || !max) continue;
      wrap.classList.add("pro-field", "has-count");
      const count = el("span", "pro-field__count");
      count.setAttribute("aria-hidden", "true");
      const update = () => {
        count.textContent = `${field.value.length.toLocaleString("en-US")} / ${max.toLocaleString("en-US")}`;
        count.classList.toggle("is-near", field.value.length > max * 0.9);
      };
      field.after(count);
      field.addEventListener("input", update);
      update();
    }
    const conf = $("#confidence");
    if (conf) {
      const meter = el("span", "pro-meter conf-preview");
      meter.setAttribute("aria-hidden", "true");
      const fill = el("span");
      meter.append(fill);
      conf.after(meter);
      const update = () => {
        const v = Number(conf.value);
        fill.style.setProperty("--v", String(conf.value === "" || Number.isNaN(v) ? 0 : Math.max(0, Math.min(1, v))));
      };
      conf.addEventListener("input", update);
      update();
    }
    // the picked decision card pops once
    for (const radio of $$('.choice input[type="radio"]')) {
      radio.addEventListener("change", () => {
        const body = radio.nextElementSibling;
        if (body && JD && !JD.reduced()) JD.replay(body, "is-picked");
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    countUps();
    filterInk();
    sparks();
    formHelpers();
    health();
  });
})();
