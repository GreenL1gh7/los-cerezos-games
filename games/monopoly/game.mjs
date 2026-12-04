import { join } from "node:path";
import { mkdir } from "node:fs/promises";
import { html } from "./lib/document.mjs";
import { localStore } from "./lib/local-store.mjs";
import { accountRequest } from "./lib/accounts.mjs";
import { roomRequest } from "./lib/room-service.mjs";

const MAX_BODY = 6000;

export default {
  slug: "monopoly",
  order: 10,
  name: "Слопопопия",
  tagline: "Настольная экономическая битва за улицы Москвы",
  description:
    "Бросайте кубики, скупайте районы, стройте дома и отели, торгуйтесь на аукционах и разоряйте соперников. Есть онлайн-комнаты, аккаунты с историей партий и тренировка с ботами.",
  players: "2–6 игроков",
  modes: ["Онлайн", "С ботами"],
  badge: "Настольная",
  accent: "#174e3d",
  icon: "🎲",
  publicDir: new URL("./public/", import.meta.url),
  apiPrefixes: ["/api/table", "/api/account"],

  renderIndex(req, res, url) {
    const returning =
      !url.search &&
      /(?:^|;\s*)awardReturn=([A-Z2-9]{8})(?:;|$)/.exec(req.headers.cookie || "");
    if (returning) {
      res
        .writeHead(302, {
          Location: "/monopoly/?room=" + returning[1],
          "Cache-Control": "no-store",
          "Set-Cookie":
            "awardReturn=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict",
        })
        .end();
      return;
    }
    res
      .writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      })
      .end(html);
  },

  async createApi({ dataDir }) {
    await mkdir(dataDir, { recursive: true });
    const store = localStore(join(dataDir, "rooms.sqlite"));

    async function handleMonopolyApi(req, res, url) {
      if (url.pathname !== "/api/table" && url.pathname !== "/api/account") {
        return false;
      }
      const chunks = [];
      let len = 0;
      for await (const chunk of req) {
        len += chunk.length;
        if (len > MAX_BODY) {
          res.writeHead(413).end();
          return true;
        }
        chunks.push(chunk);
      }
      const handle =
        url.pathname === "/api/account" ? accountRequest : roomRequest;
      const response = await handle(
        new Request(url, {
          method: req.method,
          headers: req.headers,
          body: req.method === "POST" ? Buffer.concat(chunks) : undefined,
        }),
        store,
      );
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
      return true;
    }
    handleMonopolyApi.close = () => store.close();
    return handleMonopolyApi;
  },
};
