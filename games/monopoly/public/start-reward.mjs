export function startCelebration(stage, reward, sound, reduced) {
  const exact = reward.kind !== "pass";
  const node = document.createElement("div");
  node.className = "start-celebration" + (exact ? " exact" : "");
  const label = document.createElement("strong");
  label.textContent = exact ? "Старт! +400 ₽" : "Через старт · +200 ₽";
  node.append(label);
  if (exact && !reduced.matches) {
    const colors = ["#c67b43", "#e6bd57", "#88b59b", "#c65d48", "#739ab0"];
    for (let i = 0; i < 30; i++) {
      const flake = document.createElement("i"),
        angle = Math.PI + (i / 29) * Math.PI;
      const radius = 12 + ((i * 13) % 15);
      flake.style.setProperty(
        "--dx",
        (Math.cos(angle) * radius).toFixed(2) + "cqw",
      );
      flake.style.setProperty(
        "--dy",
        (Math.sin(angle) * radius - 1).toFixed(2) + "cqw",
      );
      flake.style.setProperty(
        "--spin",
        (i % 2 ? 1 : -1) * (80 + i * 11) + "deg",
      );
      flake.style.setProperty("--paper", colors[i % colors.length]);
      flake.style.setProperty("--delay", (i % 5) * 24 + "ms");
      node.append(flake);
    }
  }
  stage.append(node);
  sound(exact ? "start-land" : "start-pass");
  setTimeout(() => node.remove(), exact ? 2000 : 1600);
}
