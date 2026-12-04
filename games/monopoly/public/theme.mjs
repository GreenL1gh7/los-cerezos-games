// This script runs in the document head so the first paint uses the chosen palette.
(() => {
  const key = "msc:theme";
  const system = matchMedia("(prefers-color-scheme: dark)");
  let choice;
  try { choice = localStorage.getItem(key); } catch {}

  function apply() {
    const dark = choice === "dark" || (choice !== "light" && system.matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.querySelector('meta[name="theme-color"]').content = dark ? "#17211e" : "#fbfbf4";
    const button = document.getElementById("themeToggle");
    if (button) {
      button.setAttribute("aria-pressed", String(dark));
      button.title = dark ? "Включить светлую тему" : "Включить тёмную тему";
    }
  }
  apply();
  document.addEventListener("DOMContentLoaded", apply, { once: true });
  document.addEventListener("click", event => {
    if (!event.target.closest("#themeToggle")) return;
    choice = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem(key, choice); } catch {}
    apply();
  });
  system.addEventListener("change", apply);
  window.addEventListener("storage", event => {
    if (event.key !== key && event.key !== null) return;
    choice = event.newValue;
    apply();
  });
})();
