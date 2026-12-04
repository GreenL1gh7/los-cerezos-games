import { act, activeTrade, money, newGame, note, player, visitDiscounts, visitStamp } from "./game.mjs";
import { escapeHtml } from "./player-identity.mjs";

export const scenarios = [
  {
    id: "rent",
    group: "Деньги",
    name: "Оплата аренды",
    hint: "Бросьте 2 и 3. На Рижском вокзале София выставит счёт на 25 ₽. Оплатите его и сравните оба баланса.",
    dice: [2, 3],
  },
  {
    id: "visit",
    group: "За столом",
    name: "Тапочки и выходки",
    hint: "Бросьте 1 и 2 и оплатите аренду. Над Нагатинской появится выбор выходки. Это второй визит Алисы подряд на эту улицу. Нажмите «Оставить тапочки», чтобы поставить её пару на поле. След останется до оплаты уборки.",
    dice: [1, 2],
  },
  {
    id: "mess",
    group: "За столом",
    name: "Попасть на чужой след",
    hint: "Макс оставил след у отеля Софии на Нагатинской. Бросьте кубики за Алису: она попадёт к отелю, и откроется чек со скидкой от аренды в 200 ₽.",
    dice: [1, 2],
  },
  {
    id: "cleaning",
    group: "За столом",
    name: "Последний ход на уборку",
    hint: "Лужа осталась на Нагатинской, а Алиса уже на вокзале. Оплатите уборку до броска или дождитесь обязательного счёта в конце хода.",
    dice: [2, 3],
  },
  {
    id: "debt",
    group: "Деньги",
    name: "Аренда при нехватке денег",
    hint: "У Алисы 10 ₽, аренда стоит 25 ₽. После броска заложите Житную улицу в окне счёта и оплатите долг.",
    dice: [2, 3],
  },
  {
    id: "offer",
    group: "Сделки",
    name: "Входящее и встречное предложение",
    hint: "София предложила Алисе обмен. Измените доплату. Стол переключится на Софию для ответа.",
  },
  {
    id: "trade",
    group: "Сделки",
    name: "Обмен и повтор после отказа",
    hint: "Выберите улицы и отправьте предложение. Стол перейдёт к получателю. Отклоните сделку и попробуйте изменить условия.",
  },
  {
    id: "auction",
    group: "Сделки",
    name: "Аукцион и комиссия",
    hint: "Выставьте свободный вокзал на торги. Делайте ставки или пасуйте. Управление переходит к следующему участнику, а инициатор получает 10%.",
  },
  {
    id: "upgrader",
    group: "Владения",
    name: "Апгрейдер",
    hint: "У Алисы две монополии и деньги на счёте. Выберите «Улица» или «Деньги» в апгрейдере и подтвердите ставку. «Шаг назад» вернёт состояние до ставки.",
  },
  {
    id: "roster",
    group: "Владения",
    name: "Карточки и цвета владельцев",
    hint: "Наведите на шкалу Алисы или коснитесь её, чтобы увидеть состав активов. У Алисы собраны две монополии, а у игроков есть владения со всех четырёх сторон поля.",
  },
  {
    id: "hotel",
    group: "Владения",
    name: "Постройка и продажа отеля",
    hint: "На обеих коричневых улицах по четыре дома. Откройте Житную, постройте отель, затем продайте его и проверьте подтверждение.",
  },
  {
    id: "mortgage",
    group: "Владения",
    name: "Последний ход залога",
    hint: "Залог истекает в конце хода Алисы. Выкупите вокзал до броска или бросьте кубики и дождитесь передачи хода.",
    dice: [2, 3],
  },
  {
    id: "arrest",
    group: "Поле",
    name: "Арест и падение решётки",
    hint: "Бросьте 2 и 3 с Казанского вокзала. Алиса попадёт на клетку ареста, а решётка упадёт вокруг её фигурки.",
    dice: [2, 3],
  },
  {
    id: "bail",
    group: "Поле",
    name: "Выкуп из тюрьмы",
    hint: "Алиса только что попала в тюрьму. Попробуйте бросок на дубль или выкуп за 50 ₽. В проверке можно выбрать одинаковые значения кубиков.",
    dice: [2, 3],
  },
  {
    id: "jailLast",
    group: "Поле",
    name: "Третья попытка в тюрьме",
    hint: "Два броска уже не дали дубля. Бросьте 2 и 3 и сыграйте ходы соперников. Счёт на 50 ₽ появится в начале следующего хода Алисы.",
    dice: [2, 3],
  },
  {
    id: "slamPurchase",
    group: "Поле",
    name: "Покупка без удара по столу",
    hint: "Купите вокзал за 200 ₽. Клетка станет вашей, а ход автоматически перейдёт дальше.",
  },
  {
    id: "pass",
    group: "Поле",
    name: "Проход через старт",
    hint: "Бросьте 1 и 3 с Улицы Арбат. Банк начислит за проход 200 ₽.",
    dice: [1, 3],
  },
  {
    id: "start",
    group: "Поле",
    name: "Точное попадание на старт",
    hint: "Бросьте 1 и 2 с Улицы Арбат. Проверьте конфетти, звук и единственное поступление 400 ₽.",
    dice: [1, 2],
  },
  {
    id: "card",
    group: "Поле",
    name: "Карта «Шанс»",
    hint: "Бросьте 3 и 4. На клетке «Шанс» откроется «Билет до старта», фишка переместится на старт и получит 400 ₽.",
    dice: [3, 4],
    card: 3,
  },
  {
    id: "slam",
    group: "Поле",
    name: "Удар по столу",
    hint: "Алиса только что заплатила налог 200 ₽. Ударьте по столу, затем извинитесь и проверьте, что оба соперника получили по 1 ₽.",
  },
  {
    id: "final",
    group: "Деньги",
    name: "Банкротство и итоги партии",
    hint: "Бросьте 1 и 2. На Малой Бронной аренда превысит весь остаток Алисы. Объявите банкротство, чтобы открыть финальный отчёт.",
    dice: [1, 2],
  },
  {
    id: "free",
    group: "Свободная игра",
    name: "Свободный стол",
    hint: "Играйте за любого из трёх участников. В инструментах можно задать кубики, проверить чат или посмотреть последнее действие.",
  },
];
const phases = {
  roll: "Бросок",
  buy: "Покупка",
  payment: "Оплата счёта",
  auction: "Торги",
  end: "Завершение хода",
  won: "Финал",
  lobby: "Сбор игроков",
};

function buyFor(g, p, i) {
  g.turn = g.players.indexOf(p);
  p.position = i;
  g.phase = "buy";
  act(g, p.id, "buy");
  g.phase = "roll";
}
function setOpeningCash(g, p, target) {
  const amount = p.balance - target;
  p.balance = target;
  note(g, [p, " платит банку при подготовке сценария."], "bank", {
    from: p.id,
    to: null,
    payer: p.name,
    payee: "Банк",
    amount,
    reason: "Подготовка сценария",
  });
}

function prepareBuildings(g, p, tiles, levels) {
  // These are buildings from before the scenario. Keep their costs and journal entries.
  for (let level = 0; level < levels; level++) {
    for (const index of tiles) {
      g.builtGroups = [];
      act(g, p.id, "build", { index });
    }
  }
}

export function createLab(id, mark) {
  const scenario = scenarios.find((s) => s.id === id) || scenarios[0];
  const mess = mark === "pile" ? "pile" : "puddle";
  const names =
    scenario.id === "final" ? ["Алиса", "София"] : ["Алиса", "София", "Макс"];
  const g = newGame(
    names.map((name, i) => player(name, i)),
    true,
  );
  const [a, b, c] = g.players;
  switch (scenario.id) {
    case "rent":
    case "debt":
      buyFor(g, b, 5);
      if (scenario.id === "debt") {
        buyFor(g, a, 1);
        setOpeningCash(g, a, 10);
      }
      break;
    case "visit":
      buyFor(g, b, 3);
      g.turn = 0;
      g.phase = "roll";
      a.position = 0;
      {
        let face = 0;
        act(g, a.id, "roll", {}, () => (face++ === 0 ? 0.05 : 0.2));
      }
      act(g, a.id, "payDebt", { bill: g.debt.id });
      act(g, a.id, "end");
      b.position = 3;
      c.position = 3;
      break;
    case "cleaning":
      buyFor(g, b, 3);
      g.turn = 0;
      a.position = 3;
      g.phase = "end";
      act(g, a.id, "prank", {
        tile: 3,
        host: b.id,
        visit: visitStamp(g),
        kind: "puddle",
      });
      g.cleaningBills[0].left = 1;
      g.cleaningBills[0].opened = -1;
      break;
    case "mess":
      for (const tile of [1, 3]) buyFor(g, b, tile);
      prepareBuildings(g, b, [1, 3], 5);
      g.phase = "end";
      act(g, b.id, "end");
      c.position = 3;
      g.phase = "end";
      act(g, c.id, "prank", { tile: 3, host: b.id, visit: visitStamp(g), kind: mess });
      act(g, c.id, "end");
      break;
    case "offer":
    case "trade":
      buyFor(g, b, 3);
      buyFor(g, b, 11);
      buyFor(g, a, 5);
      buyFor(g, a, 8);
      if (scenario.id === "offer") act(g, b.id, "offer", { to: a.id,
        give: { cash: 60, tiles: [3, 11] }, take: { cash: 10, tiles: [5] } });
      break;
    case "upgrader":
    case "roster":
      for (const i of [1, 3, 6, 8, 9]) buyFor(g, a, i);
      act(g, a.id, "build", { index: 1 });
      for (const i of [11, 23, 31]) buyFor(g, b, i);
      buyFor(g, c, 5);
      act(g, c.id, "mortgage", { index: 5 });
      break;
    case "hotel":
      buyFor(g, a, 1);
      buyFor(g, a, 3);
      prepareBuildings(g, a, [1, 3], 4);
      break;
    case "mortgage":
      buyFor(g, a, 5);
      act(g, a.id, "mortgage", { index: 5 });
      g.mortgageClock[5].left = 1;
      g.mortgageClock[5].opened = -1;
      break;
    case "slam":
      for (const i of [1, 3]) buyFor(g, a, i);
      act(g, a.id, "build", { index: 1 });
      buyFor(g, a, 35);
      act(g, a.id, "mortgage", { index: 35 });
      buyFor(g, a, 5);
      g.phase = "roll";
      a.position = 0;
      {
        const dice = [0, 0.4];
        act(g, a.id, "roll", {}, () => dice.shift());
      }
      act(g, a.id, "payDebt", { bill: g.debt.id });
      c.position = 10;
      c.jail = 3;
      break;
    case "final":
      buyFor(g, b, 37);
      buyFor(g, b, 39);
      act(g, b.id, "build", { index: 39 });
      setOpeningCash(g, a, 20);
      g.phase = "end";
      act(g, b.id, "end");
      break;
  }
  g.turn = 0;
  const end = scenario.id === "slam";
  g.builtGroups = [];
  g.phase = end
    ? "end"
    : ["auction", "slamPurchase"].includes(scenario.id)
      ? "buy"
      : "roll";
  a.position =
    {
      auction: 5,
      mortgage: 5,
      cleaning: 5,
      slam: 4,
      arrest: 25,
      bail: 10,
      jailLast: 10,
      slamPurchase: 5,
      pass: 37,
      start: 37,
      final: 36,
    }[scenario.id] ?? 0;
  if (scenario.id === "bail" || scenario.id === "jailLast") {
    a.jail = 1;
    a.jailFailures = scenario.id === "jailLast" ? 2 : 0;
  }
  if ((end || g.phase === "buy") && scenario.id !== "slam") g.dice = [2, 3];
  if (scenario.id !== "slam") g.slamOffer = null;
  return {
    scenario: scenario.id,
    ...(scenario.id === "mess" && { mark: mess }),
    g,
    you: a.id,
    dice: scenario.dice ? [...scenario.dice] : [0, 0],
    steps: [],
    last: "",
  };
}
export function playLab(lab, action, payload = {}) {
  const { g, you } = lab,
    p = g.players.find((p) => p.id === you);
  const previous = {
    g: structuredClone(g),
    you,
    dice: [...lab.dice],
    last: lab.last,
  };
  const previousEvent = g.log[0],
    balances = g.players.map((p) => p.balance);
  const scenario = scenarios.find((s) => s.id === lab.scenario);
  let count = 0;
  function random() {
    const i = count++;
    if (i < 2 && lab.dice[i]) return (lab.dice[i] - 0.5) / 6;
    if (i === 2 && scenario.card !== undefined)
      return (scenario.card + 0.5) / 6;
    return Math.random();
  }
  act(g, you, action, payload, action === "roll" ? random : Math.random);
  lab.steps.push(previous);
  if (lab.steps.length > 20) lab.steps.shift();
  if (["offer", "acceptOffer", "declineOffer"].includes(action)) {
    lab.you = activeTrade(g)?.to ?? g.players[g.turn].id;
  } else if (g.phase === "auction") lab.you = g.auction.bidder;
  else if (
    g.phase === "won" ||
    previous.g.turn !== g.turn ||
    previous.g.phase === "auction"
  )
    lab.you = g.players[g.turn].id;
  const delta = g.players.flatMap((p, i) =>
    p.balance === balances[i]
      ? []
      : [
          p.name +
            " " +
            (p.balance > balances[i] ? "+" : "−") +
            money(Math.abs(p.balance - balances[i])) +
            " ₽",
        ],
  );
  const event =
    g.log[0] !== previousEvent
      ? g.log[0].text
      : action === "chat"
        ? "Сообщение отправлено."
        : p.name + " завершает действие.";
  lab.last = event + (delta.length ? " · " + delta.join(", ") : "");
}
export function undoLab(lab) {
  const previous = lab.steps.pop();
  if (!previous) return false;
  Object.assign(lab, previous);
  return true;
}
export function labSeatSelect(lab) {
  return (
    "<label>Играю за<select data-lab-seat>" +
    lab.g.players
      .map(
        (p) =>
          '<option value="' +
          escapeHtml(p.id) +
          '"' +
          (p.id === lab.you ? " selected" : "") +
          ">" +
          escapeHtml(p.name) +
          (p.out ? " · выбыл" : "") +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
export function labPanel(lab) {
  const scenario = scenarios.find((s) => s.id === lab.scenario);
  const groups = [...new Set(scenarios.map((s) => s.group))];
  const options = groups
    .map(
      (group) =>
        '<optgroup label="' +
        group +
        '">' +
        scenarios
          .filter((s) => s.group === group)
          .map(
            (s) =>
              '<option value="' +
              s.id +
              '"' +
              (s === scenario ? " selected" : "") +
              ">" +
              s.name +
              "</option>",
          )
          .join("") +
        "</optgroup>",
    )
    .join("");
  const die = (i) =>
    "<label>Кубик " +
    (i + 1) +
    '<select data-lab-die="' +
    i +
    '">' +
    [0, 1, 2, 3, 4, 5, 6]
      .map(
        (n) =>
          '<option value="' +
          n +
          '"' +
          (n === lab.dice[i] ? " selected" : "") +
          ">" +
          (n || "Случайный") +
          "</option>",
      )
      .join("") +
    "</select></label>";
  const shortcut = {
    trade: ["labTrades", "Открыть обмен"],
    hotel: ["labHotel", "Открыть Житную"],
    mortgage: ["labMortgage", "Открыть вокзал"],
  }[scenario.id];
  const firstMessRoll = scenario.id === "mess" && !lab.steps.length;
  const markPicker = scenario.id === "mess"
    ? '<div class="lab-visit"><fieldset><legend>След на Нагатинской</legend>' +
      [["puddle", "Лужа"], ["pile", "Кучка"]].map(([kind, name]) =>
        '<label><input type="radio" name="lab-mark" data-lab-mark value="' + kind + '"' +
        (lab.mark === kind ? " checked" : "") + '><span><img alt="" src="/monopoly/miniatures/' +
        kind + '.webp">' + name + ' · −' + visitDiscounts[kind] + '%</span></label>'
      ).join("") + '</fieldset>' +
      (firstMessRoll && lab.you === lab.g.players[lab.g.turn].id
        ? '<button type="button" class="modal-primary" data-do="roll">Бросить за Алису</button>' : "") +
      '</div>'
    : "";
  return (
    '<div class="lab-top"><h1>Проверка механик</h1><span class="lab-phase">' +
    (phases[lab.g.phase] || "") +
    "</span></div>" +
    '<div class="lab-commands"><label>Сценарий<select data-lab-scenario>' +
    options +
    "</select></label>" +
    labSeatSelect(lab) +
    '<button data-do="labUndo"' +
    (lab.steps.length ? "" : " disabled") +
    '>Шаг назад</button><button data-do="labReset">Заново</button></div>' +
    '<p class="lab-hint">' +
    scenario.hint +
    (shortcut
      ? ' <button data-do="' + shortcut[0] + '">' + shortcut[1] + "</button>"
      : "") +
    "</p>" +
    markPicker +
    '<details class="lab-tools"><summary>' +
    (firstMessRoll ? "Последнее действие" : "Кубики и последнее действие") +
    '</summary><div class="lab-tools-body">' +
    (firstMessRoll ? "" : die(0) + die(1)) +
    "<output>" +
    escapeHtml(lab.last || "Сценарий готов к проверке.") +
    "</output></div></details>"
  );
}
