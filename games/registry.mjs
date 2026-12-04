import { readdir, access } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";

const GAMES_DIR = fileURLToPath(new URL("./", import.meta.url));
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,31}$/;
const RESERVED_SLUGS = new Set(["api", "platform", "assets", "static", "games"]);

export function validateGame(manifest, folderName) {
  if (!manifest || typeof manifest !== "object") {
    throw new Error(`games/${folderName}/game.mjs должен экспортировать объект по умолчанию`);
  }
  const { slug, name, publicDir } = manifest;
  if (!slug || !SLUG_RE.test(slug)) {
    throw new Error(`Некорректный slug "${slug}" в games/${folderName}/game.mjs (только a-z, 0-9, -)`);
  }
  if (RESERVED_SLUGS.has(slug)) {
    throw new Error(`Slug "${slug}" зарезервирован платформой`);
  }
  if (!name || typeof name !== "string") {
    throw new Error(`У игры "${slug}" не указано поле name`);
  }
  if (!publicDir) {
    throw new Error(`У игры "${slug}" не указано поле publicDir`);
  }
}

export async function loadGames() {
  const entries = await readdir(GAMES_DIR, { withFileTypes: true });
  const games = [];
  const seenSlugs = new Set();
  const seenApis = new Set();

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const manifestPath = join(GAMES_DIR, entry.name, "game.mjs");
    try {
      await access(manifestPath);
    } catch {
      continue;
    }

    const mod = await import(pathToFileURL(manifestPath).href);
    const manifest = mod.default;
    validateGame(manifest, entry.name);

    if (seenSlugs.has(manifest.slug)) {
      throw new Error(`Дублирующийся slug "${manifest.slug}"`);
    }
    seenSlugs.add(manifest.slug);

    const apiPrefixes = Array.isArray(manifest.apiPrefixes) ? manifest.apiPrefixes : [];
    for (const prefix of apiPrefixes) {
      if (seenApis.has(prefix)) {
        throw new Error(`Конфликт API-префикса "${prefix}" у игры "${manifest.slug}"`);
      }
      seenApis.add(prefix);
    }

    const publicDirPath =
      manifest.publicDir instanceof URL
        ? fileURLToPath(manifest.publicDir)
        : manifest.publicDir;

    games.push({
      order: 100,
      tagline: "",
      description: "",
      players: "",
      modes: [],
      badge: "Игра",
      accent: "#174e3d",
      icon: "🎮",
      ...manifest,
      folderName: entry.name,
      href: `/${manifest.slug}/`,
      apiPrefixes,
      publicDirPath,
    });
  }

  games.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "ru"));
  return games;
}

export function publicGameInfo(game) {
  return {
    slug: game.slug,
    name: game.name,
    tagline: game.tagline,
    description: game.description,
    players: game.players,
    modes: game.modes,
    badge: game.badge,
    accent: game.accent,
    icon: game.icon,
    href: game.href,
  };
}
