import { auctionStep, auctionFee, board, money } from "./game.mjs";
import { playerLabel, escapeHtml } from "./player-identity.mjs";
const rub = (n) => money(n) + " ₽";
const labels = {
  open: "открывает торги",
  bid: "делает ставку",
  pass: "пасует",
  timeout: "пасует по таймеру",
  reset: "покидает торги. Ставки начинаются заново",
  leave: "покидает торги",
  won: "выигрывает участок",
  unsold: "Торги завершены без ставок",
  cancel: "Партия завершена",
};
export function auctionCard(g, you, a = g.auction) {
  const find = (id) => g.players.find((p) => p.id === id),
    owner = find(a.initiator),
    bidder = find(a.bidder),
    me = find(you),
    finished = !!a.finished;
  const minimum = a.price + auctionStep,
    yourTurn = !finished && bidder?.id === you;
  const fee = finished ? a.commission : !owner?.out ? auctionFee(a.price) : 0;
  const items = a.events || [
    { kind: "open", actor: a.initiator },
    ...(a.leader ? [{ kind: "bid", actor: a.leader, amount: a.price }] : []),
    ...a.passed.map((actor) => ({ kind: "pass", actor })),
  ];
  const step = (event, i) => {
    const p = find(event.actor),
      when = event.at
        ? new Date(event.at).toLocaleTimeString("ru-RU", {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "";
    return (
      '<li class="auction-event ' +
      event.kind +
      '"><time>' +
      when +
      "</time><span>" +
      (p ? playerLabel(p) + " " : "") +
      labels[event.kind] +
      "</span>" +
      (event.amount ? "<b>" + rub(event.amount) + "</b>" : "") +
      "</li>"
    );
  };
  return (
    '<div class="auction-lot"><h3>' +
    escapeHtml(board[a.tile].name) +
    "</h3><span>Цена у банка " +
    rub(board[a.tile].price) +
    '</span></div><div class="auction-score"><div><small>' +
    (finished ? "Итоговая ставка" : "Текущая ставка") +
    "</small><b>" +
    rub(a.price) +
    "</b></div><div><small>Комиссия 10% · " +
    playerLabel(owner) +
    "</small><b>" +
    rub(fee) +
    "</b></div></div>" +
    '<ol class="auction-stream" role="log" aria-label="Лента торгов" aria-live="polite">' +
    items.map(step).join("") +
    "</ol>" +
    (finished
      ? '<button class="modal-primary" data-do="close">Вернуться к столу</button>'
      : '<p class="auction-next">' +
        (yourTurn
          ? "Ваша очередь · на счёте " + rub(me.balance)
          : "Очередь · " + playerLabel(bidder)) +
        "</p>" +
        (yourTurn
          ? '<form id="auctionForm" data-lot="' +
            a.id +
            '"><label for="bidAmount">Ваша ставка, ₽</label><div class="auction-entry"><input id="bidAmount" name="amount" type="number" inputmode="numeric" min="' +
            minimum +
            '" max="' +
            me.balance +
            '" step="' +
            auctionStep +
            '" required value="' +
            minimum +
            '"><button class="modal-primary">Сделать ставку</button></div><div class="auction-chips" aria-label="Прибавить к текущей ставке">' +
            [10, 50, 100, 500]
              .map(
                (n) =>
                  '<button type="button" data-bid-add="' +
                  n +
                  '" aria-label="Текущая ставка плюс ' +
                  n +
                  ' рублей" ' +
                  (a.price + n > me.balance ? "disabled" : "") +
                  ">+" +
                  n +
                  " ₽</button>",
              )
              .join("") +
            '</div></form><button class="modal-secondary" data-do="auctionPass" data-lot="' +
            a.id +
            '">Пас до конца торгов</button>'
          : me && !me.out && Date.now() - a.since > 180000
            ? '<button class="modal-secondary" data-do="auctionTimeout" data-lot="' +
              a.id +
              '">Пропустить ставку по таймеру</button>'
            : ""))
  );
}
