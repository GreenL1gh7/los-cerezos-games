import path from "node:path";
import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { MafiaRooms } from "./server/mafia-rooms.mjs";

const API = "/api/mafia";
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
  slug: "mafia",
  order: 25,
  name: "Мафия: Нуар 3D",
  tagline: "3D-стол закрытого клуба, роковые красотки, блеф и расследования",
  description:
    "Интерактивный 3D-стол с гламурными персонажами, сменой дня и ночи, живым чатом и классическими ролями: Дон Мафии, Красотка, Комиссар, Доктор и Маньяк. Играйте с друзьями по ссылке или сразу с умными ботами.",
  players: "4–10 игроков",
  modes: ["Онлайн", "С ботами", "3D"],
  badge: "3D Нуар",
  accent: "#b52846",
  icon: "💋",
  publicDir: new URL("./public/", import.meta.url),
  apiPrefixes: [API],

  async createApi({ dataDir }) {
    const dataFile =
      process.env.MAFIA_DATA || path.join(dataDir, "mafia-rooms.json");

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
          console.error("[mafia] не удалось сохранить комнаты:", e.message);
        }
      }, 1000);
    }

    const rooms = new MafiaRooms({ onChange: saveSoon });
    try {
      rooms.load(JSON.parse(await readFile(dataFile, "utf8")));
    } catch (e) {
      if (e.code !== "ENOENT") {
        console.error("[mafia] не удалось прочитать комнаты:", e.message);
      }
    }

    async function handleMafiaApi(req, res, url) {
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
        key: auth.startsWith("Bearer ") ? auth.slice(7).trim() : null,
        body,
      });
      sendJson(res, out.status, out.body);
      return true;
    }

    handleMafiaApi.close = () => {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
    };

    return handleMafiaApi;
  },
};
