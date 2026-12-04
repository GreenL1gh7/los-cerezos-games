const grid = document.getElementById("gamesGrid");

function esc(s) {
  return String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}

function renderCard(game) {
  const chips = [game.players, ...(game.modes || [])].filter(Boolean);
  const accent = /^#[0-9a-fA-F]{3,8}$/.test(game.accent || "") ? game.accent : "#174e3d";

  return `
    <a class="game-card" href="${esc(game.href)}" style="--card-accent:${accent}">
      <div class="game-card-top">
        <span class="game-icon" aria-hidden="true">${esc(game.icon || "🎮")}</span>
        ${game.badge ? `<span class="game-badge">${esc(game.badge)}</span>` : ""}
      </div>
      <h2 class="game-title">${esc(game.name)}</h2>
      ${game.tagline ? `<p class="game-tagline">${esc(game.tagline)}</p>` : ""}
      ${game.description ? `<p class="game-desc">${esc(game.description)}</p>` : ""}
      ${
        chips.length
          ? `<div class="game-meta">${chips.map((c) => `<span class="game-chip">${esc(c)}</span>`).join("")}</div>`
          : ""
      }
      <span class="game-cta">Играть →</span>
    </a>
  `;
}

async function loadCatalog() {
  try {
    const res = await fetch("/api/games", { cache: "no-cache" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const { games = [] } = await res.json();
    if (!games.length) {
      grid.innerHTML = `<div class="hub-loading">Пока нет ни одной зарегистрированной игры.</div>`;
      return;
    }
    grid.innerHTML = games.map(renderCard).join("");
  } catch (err) {
    grid.innerHTML = `<div class="hub-loading">Не удалось загрузить список игр. Попробуйте обновить страницу.</div>`;
    console.error("[hub]", err);
  }
}

loadCatalog();
