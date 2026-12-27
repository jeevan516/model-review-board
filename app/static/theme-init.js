// Apply the saved light/dark choice before first paint (jd-pro.js wires the toggle button).
try {
  var saved = localStorage.getItem("mrb-theme");
  if (saved === "light" || saved === "dark") document.documentElement.dataset.theme = saved;
} catch (e) { /* private mode */ }
