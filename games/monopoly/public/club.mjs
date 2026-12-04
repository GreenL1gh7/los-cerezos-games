const api = async (view = "", body) => {
  const response = await fetch("/api/account" + view, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : {},
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw Error("Сервер аккаунтов не ответил.");
  }
  if (!response.ok) throw Error(data.error || "Не удалось загрузить данные.");
  return data;
};
export function createClub({
  open,
  modal,
  esc,
  create,
  toast,
  authenticate,
  logout,
  importGuestGames,
}) {
  let user = null,
    page = 0,
    afterAuth = "hall",
    reading = 0;
  const btn = (label, action, style = "modal-secondary") =>
    '<button type="button" class="' +
    style +
    '" data-do="' +
    action +
    '">' +
    label +
    "</button>";
  const link = (code, text) =>
    '<a class="club-link" href="?room=' +
    encodeURIComponent(code) +
    '">' +
    text +
    "</a>";
  const authNav = () =>
    user
      ? '<div class="club-account"><strong>' +
        esc(user.login) +
        "</strong>" +
        btn("Мои партии", "clubHistory") +
        "</div>"
      : '<div class="club-account"><span>Играете как гость</span>' +
        btn("Войти", "clubLogin") +
        "</div>";
  async function hall() {
    const seq = ++reading;
    open("hall", "Лобби", '<p role="status">Загружаем столы…</p>');
    try {
      const [me, list] = await Promise.all([api(), api("?view=lobbies")]);
      if (seq !== reading || modal() !== "hall") return;
      user = me.user;
      const rows = list.rooms
        .map(
          (r) =>
            "<div><div><strong>" +
            esc(r.title) +
            "</strong><small>" +
            r.occupied +
            " из " +
            r.capacity +
            " игроков</small></div>" +
            link(r.code, "За стол") +
            "</div>",
        )
        .join("");
      open(
        "hall",
        "Лобби",
        '<div class="club-panel">' +
          authNav() +
          btn("Создать лобби", "clubCreate", "modal-primary") +
          '<form class="club-code" id="clubCode"><label for="club-code">Приглашение по коду</label><div><input id="club-code" name="code" maxlength="8" autocapitalize="characters" autocomplete="off" placeholder="Код комнаты" required><button>Войти за стол</button></div></form>' +
          '<div class="club-section"><h3>Открытые столы</h3>' +
          btn("Обновить", "clubHall") +
          '</div><div class="club-list">' +
          (rows ||
            "<p>Пока нет открытых столов. Можно создать свой или войти по коду.</p>") +
          "</div></div>",
      );
    } catch (e) {
      if (modal() === "hall")
        open(
          "hall",
          "Лобби",
          "<p>" +
            esc(e.message) +
            "</p>" +
            btn("Попробовать снова", "clubHall"),
        );
    }
  }
  async function history(offset = 0) {
    const seq = ++reading;
    page = offset;
    open(
      "clubHistory",
      "Мои партии",
      '<p role="status">Загружаем ваши партии…</p>',
    );
    try {
      const me = await api();
      if (seq !== reading || modal() !== "clubHistory") return;
      user = me.user;
      if (!user) {
        afterAuth = "history";
        return auth(false);
      }
      const { games, more, totals } = await api("?view=games&offset=" + offset);
      if (seq !== reading || modal() !== "clubHistory") return;
      const rows = games
        .map(
          (g) =>
            '<article><div class="club-section"><strong>' +
            esc(g.title) +
            "</strong><b>" +
            esc(g.status) +
            "</b></div><small>" +
            esc(new Date(g.joined).toLocaleDateString("ru-RU")) +
            " · Раунд " +
            g.round +
            (g.others.length ? " · " + esc(g.others.join(", ")) : "") +
            "</small>" +
            (g.phase === "won"
              ? "<p>Победитель — " +
                esc(g.winner) +
                ". Ваш баланс " +
                g.balance +
                " ₽" +
                (g.paid != null
                  ? " · Получено " +
                    g.received +
                    " ₽ · Выплачено " +
                    g.paid +
                    " ₽"
                  : "") +
                "</p>"
              : "") +
            link(
              g.code,
              g.phase === "won" ? "Посмотреть итоги" : "Открыть стол",
            ) +
            "</article>",
        )
        .join("");
      open(
        "clubHistory",
        "Мои партии",
        '<div class="club-panel"><div class="club-account"><strong>' +
          esc(user.login) +
          "</strong>" +
          btn("Выйти из аккаунта", "clubLogout") +
          '</div><div class="club-totals"><span><b>' +
          totals.games +
          "</b> Всего партий</span><span><b>" +
          totals.finished +
          "</b> Завершено</span><span><b>" +
          totals.wins +
          '</b> Победы</span></div><div class="club-history">' +
          (rows ||
            "<p>Здесь появятся онлайн-партии, в которых вы займёте место под этим логином.</p>") +
          '</div><div class="club-section">' +
          (offset ? btn("Назад", "clubPrev") : "") +
          (more ? btn("Ещё партии", "clubNext") : "") +
          "</div>" +
          btn("К лобби", "clubHall") +
          btn("Добавить гостевые партии этого браузера", "clubImport") +
          "</div>",
      );
    } catch (e) {
      if (modal() === "clubHistory")
        open(
          "clubHistory",
          "Мои партии",
          "<p>" + esc(e.message) + "</p>" + btn("Повторить", "clubHistory"),
        );
    }
  }
  function auth(register) {
    const action = register ? "register" : "login";
    open(
      "clubAuth",
      register ? "Создать аккаунт" : "Вход в игру",
      '<form class="club-form" id="clubAuth" data-mode="' +
        action +
        '"><label for="club-login">Логин</label><input id="club-login" name="login" maxlength="32" autocomplete="username" required><label for="club-pass">Пароль</label><input id="club-pass" name="password" type="password" maxlength="512" autocomplete="' +
        (register ? "new-password" : "current-password") +
        '" required>' +
        (register
          ? "<p>Сохраните логин и пароль, чтобы открыть свои партии с другого устройства.</p>"
          : "") +
        '<button class="modal-primary">' +
        (register ? "Зарегистрироваться" : "Войти") +
        "</button></form>" +
        btn(
          register ? "Уже есть аккаунт" : "Создать аккаунт",
          register ? "clubLogin" : "clubRegister",
        ),
    );
  }
  async function click(a) {
    switch (a) {
      case "clubHall":
        await hall();
        break;
      case "clubHistory":
        await history();
        break;
      case "clubPrev":
        await history(Math.max(0, page - 20));
        break;
      case "clubNext":
        await history(page + 20);
        break;
      case "clubImport": {
        try {
          const count = await importGuestGames();
          await history();
          toast(
            count
              ? "Добавлено партий: " + count
              : "Доступных гостевых партий не найдено.",
          );
        } catch (e) {
          toast(e.message);
        }
        break;
      }
      case "clubCreate":
        create();
        break;
      case "clubLogin":
        if (modal() !== "clubAuth")
          afterAuth =
            modal() === "join"
              ? "join"
              : modal() === "hall"
                ? "hall"
                : "history";
        auth(false);
        break;
      case "clubRegister":
        auth(true);
        break;
      case "clubLogout":
        try {
          await api("", { action: "logout" });
          user = null;
          logout();
        } catch (e) {
          toast(e.message);
        }
        break;
      default:
        return false;
    }
    return true;
  }
  async function submit(form) {
    const fields = new FormData(form);
    if (form.id === "clubCode") {
      const code = String(fields.get("code") || "")
        .trim()
        .toUpperCase();
      if (!/^[A-Z2-9]{8}$/.test(code)) {
        toast("Введите восемь букв и цифр из приглашения.");
        return true;
      }
      location.assign("?room=" + encodeURIComponent(code));
      return true;
    }
    if (form.id !== "clubAuth") return false;
    const submit = form.querySelector("button");
    if (submit.disabled) return true;
    submit.disabled = true;
    try {
      const data = await api("", {
        action: form.dataset.mode,
        login: fields.get("login"),
        password: fields.get("password"),
      });
      form.reset();
      user = data.user;
      await authenticate(user, afterAuth);
      if (afterAuth !== "join") {
        if (afterAuth === "hall") await hall();
        else await history();
      }
    } catch (e) {
      toast(e.message);
    } finally {
      submit.disabled = false;
    }
    return true;
  }
  return {
    hall,
    click,
    submit,
    authNav,
    get login() {
      return user?.login || "";
    },
    async init() {
      try {
        user = (await api()).user;
      } catch {}
    },
  };
}
