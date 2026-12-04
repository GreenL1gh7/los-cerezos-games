import path from "node:path";
import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { Rooms } from "./server/flip-rooms.mjs";

const API = "/api/flip";
const MAX_BODY = 8 * 1024;

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(Error("Слишком большой запрос"), { status: 413 }));
        req.destroy();
      } else {
        chunks.push(chunk);
      }
    });
    req.on("end", () => {
      try {
        resolve(
          chunks.length
            ? JSON.parse(Buffer.concat(chunks).toString("utf8"))
            : {},
        );
      } catch {
        reject(Object.assign(Error("Неверный JSON"), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(data));
}

export default {
  slug: "flip",
  order: 20,
  name: "FLIP'ОПОПИЯ",
  tagline: "Двусторонняя карточная колода — день и ночь",
  description:
    "112 двусторонних карт, 10 пиксельных персонажей и матч до 500 очков. Карта «Переворот» переворачивает всё разом — руки, колоду и сброс. Играйте онлайн по ссылке или с ботами.",
  players: "2–10 игроков",
  modes: ["Онлайн", "С ботами"],
  badge: "Карты",
  accent: "#b5492e",
  icon: "🃏",
  publicDir: new URL("./public/", import.meta.url),
  apiPrefixes: [API],

  async createApi({ dataDir }) {
    const dataFile =
      process.env.FLIP_DATA || path.join(dataDir, "flip-rooms.json");

    let saveTimer = null;
    function saveSoon() {
      if (saveTimer) return;
      saveTimer = setTimeout(async () => {
        saveTimer = null;
        try {
          await mkdir(path.dirname(dataFile), { recursive: true });
          const tmp = dataFile + ".tmp";
          await writeFile(tmp, JSON.stringify(rooms.dump()));
          await rename(tmp, dataFile);
        } catch (e) {
          console.error("[flip] не удалось сохранить комнаты:", e.message);
        }
      }, 1000);
    }

    const rooms = new Rooms({ onChange: saveSoon });
    try {
      rooms.load(JSON.parse(await readFile(dataFile, "utf8")));
    } catch (e) {
      if (e.code !== "ENOENT") {
        console.error("[flip] не удалось прочитать комнаты:", e.message);
      }
    }

    async function handleFlipApi(req, res, url) {
      if (url.pathname !== API && url.pathname !== API + "/") return false;
      let body = {};
      if (req.method === "POST") {
        try {
          body = await readJson(req);
        } catch (e) {
          sendJson(res, e.status || 400, { error: e.message });
          return true;
        }
      }
      const auth = req.headers.authorization || "";
      const out = rooms.handle({
        method: req.method,
        code: url.searchParams.get("room"),
        since: url.searchParams.get("since"),
        key: auth.startsWith("Bearer ") ? auth.slice(7).trim() : null,
        body,
      });
      sendJson(res, out.status, out.body);
      return true;
    }
    handleFlipApi.close = () => {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
    };
    return handleFlipApi;
  },
};
