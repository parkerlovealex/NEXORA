// Presentation-only glue (2026-12-06, polish stage P1): keeps each quantity
// slider's copper fill proportional to its value. Reads the range inputs only;
// never changes any value, and plays no part in generation.
(function () {
  function syncOne(range) {
    var min = Number(range.min || 0);
    var max = Number(range.max || 100);
    var value = Number(range.value || 0);
    var pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
    range.style.setProperty("--p", Math.round(pct * 100) / 100 + "%");
  }
  function syncAll() {
    document.querySelectorAll(".qty-range").forEach(syncOne);
  }
  document.addEventListener("input", function (event) {
    if (event.target && event.target.classList && event.target.classList.contains("qty-range")) syncOne(event.target);
    else syncAll();
  });
  document.addEventListener("change", syncAll);
  document.addEventListener("click", function () { setTimeout(syncAll, 0); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", syncAll);
  else syncAll();
})();
