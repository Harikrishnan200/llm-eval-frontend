// Apply appearance before rendering; kept external for the production CSP.
(() => {
  let mode = "system";
  try {
    const saved = localStorage.getItem("llm-eval.theme");
    if (["light", "dark", "system"].includes(saved)) mode = saved;
  } catch { /* Browser storage may be disabled. */ }
  document.documentElement.dataset.theme = mode === "system"
    ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : mode;
})();
