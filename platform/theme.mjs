// Общая тема платформы (ключ msc:theme совместим со Слопопопией и FLIP'ОПОПИЕЙ).
(() => {
  const key = "msc:theme";
  const system = matchMedia("(prefers-color-scheme: dark)");
  const apply = () => {
    let choice;
    try {
      choice = localStorage.getItem(key);
    } catch {}
    const dark = choice === "dark" || (choice !== "light" && system.matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? "#17211e" : "#fbfbf4";
  };
  apply();
  system.addEventListener("change", apply);
  addEventListener("storage", (e) => {
    if (e.key === key) apply();
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#themeToggle")) return;
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(key, next);
    } catch {}
    apply();
  });
})();
