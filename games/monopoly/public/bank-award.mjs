import { escapeHtml, playerLabel } from "./player-identity.mjs";
import { money } from "./game.mjs";

const presented = new Set();

export function presentBankAward(room, you, game, sound) {
  const award = game.bankAward;
  const player = game.players.find(p => p.id === award.to);
  const key = JSON.stringify(["bank-award", room, you, award.id]);
  if (!player || document.hidden || presented.has(key)) return;
  try { if (localStorage.getItem(key)) return; } catch {}
  const dialog = document.createElement("dialog");
  dialog.className = "bank-award";
  dialog.setAttribute("aria-labelledby", "bank-award-title");
  dialog.setAttribute("aria-describedby", "bank-award-decree");
  dialog.innerHTML = '<div class="award-paper"><span class="award-issuer">Банк Слопопопии</span>' +
    '<h2 id="bank-award-title">Золотая двадцатка</h2>' +
    '<div class="award-seal" aria-hidden="true"><b>20</b></div>' +
    '<p id="bank-award-decree">За выдающуюся способность оказаться за нужным столом в нужное время награждается</p>' +
    '<div class="award-laureate">' + playerLabel(player, award.name) + '</div>' +
    '<p class="award-amount">Премия зачислена <b>+' + escapeHtml(money(award.amount)) + ' ₽</b></p>' +
    '<button type="button" autofocus>Аплодировать</button></div>';
  presented.add(key);
  dialog.addEventListener("close", () => {
    try { localStorage.setItem(key, "1"); } catch {}
    dialog.remove();
  }, { once: true });
  dialog.querySelector("button").addEventListener("click", () => dialog.close());
  document.body.append(dialog);
  dialog.showModal();
  sound("start-land");
}
