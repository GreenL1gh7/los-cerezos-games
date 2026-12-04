// Шаблон манифеста игры для Los Cerezos Games.
// Скопируйте папку templates/game-starter в games/<ваш-slug>/ и поменяйте поля ниже.

export default {
  slug: "starter", // URL игры будет /<slug>/ (только латиница, цифры и дефис)
  order: 50, // Порядок на главной витрине (меньше = выше)
  name: "Новая игра",
  tagline: "Короткий слоган в одну строку",
  description: "Пара предложений о правилах и фишках игры — отображается в карточке на главной.",
  players: "1–4 игрока",
  modes: ["Соло"], // например: ["Онлайн", "С ботами"]
  badge: "Аркада",
  accent: "#2d5a88", // Цвет акцента карточки на витрине (hex)
  icon: "✨", // Эмодзи для карточки и меню переключения игр
  publicDir: new URL("./public/", import.meta.url),

  // Если игре нужен серверный API (например, онлайн-комнаты), раскомментируйте строки ниже:
  // apiPrefixes: ["/api/starter"],
  // async createApi({ dataDir }) {
  //   // Все данные (JSON/SQLite) сохраняйте внутрь dataDir — эта папка переживает деплои.
  //   return async function handleApi(req, res, url) {
  //     if (url.pathname !== "/api/starter") return false;
  //     res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
  //     res.end(JSON.stringify({ ok: true }));
  //     return true;
  //   };
  // },
};
