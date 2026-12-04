import { access, stat } from "node:fs/promises";
import { join } from "node:path";
import { loadGames } from "../games/registry.mjs";

const games = await loadGames();

if (games.length === 0) {
  console.error("Ошибка: не найдено ни одной игры в games/*/game.mjs");
  process.exit(1);
}

for (const game of games) {
  const dirInfo = await stat(game.publicDirPath).catch(() => null);
  if (!dirInfo || !dirInfo.isDirectory()) {
    console.error(`Ошибка: у игры "${game.slug}" не найдена папка publicDir: ${game.publicDirPath}`);
    process.exit(1);
  }
  if (typeof game.renderIndex !== "function") {
    const indexPath = join(game.publicDirPath, "index.html");
    try {
      await access(indexPath);
    } catch {
      console.error(`Ошибка: у игры "${game.slug}" нет ни renderIndex(), ни ${indexPath}`);
      process.exit(1);
    }
  }
  console.log(`✓ ${game.slug.padEnd(14)} -> ${game.href.padEnd(16)} (${game.name})`);
}

console.log(`\nПроверка прошла успешно! Зарегистрировано игр: ${games.length}`);
