import { tokenNames, hues, colorNames, portraitPath } from "./game.mjs";

export function picker(taken = { tokens: [], colors: [] }, preferred = {}) {
  function options(key, labels, used) {
    const selected =
      labels[preferred[key]] && !used.includes(preferred[key])
        ? preferred[key]
        : labels.findIndex((_, i) => !used.includes(i));
    return labels
      .map(
        (name, i) =>
          '<label class="appearance-option" title="' +
          name +
          (used.includes(i) ? " · занято" : "") +
          '"><input type="radio" name="' +
          key +
          '" value="' +
          i +
          '" ' +
          (selected === i ? "checked " : "") +
          (used.includes(i) ? "disabled " : "") +
          "required><span>" +
          (key === "token"
            ? '<img data-token="' +
              i +
              '" src="' +
              portraitPath(i, color) +
              '" alt="">'
            : '<i style="--swatch:' + hues[i] + '"></i>') +
          "<small>" +
          name +
          "</small></span></label>",
      )
      .join("");
  }
  const color =
    taken.colors.includes(preferred.color) || preferred.color === undefined
      ? hues.findIndex((_, i) => !taken.colors.includes(i))
      : preferred.color;
  return (
    '<div class="appearance"><fieldset><legend>Фигурка</legend><div class="token-options">' +
    options("token", tokenNames, taken.tokens) +
    '</div></fieldset><fieldset><legend>Цвет</legend><div class="color-options">' +
    options("color", colorNames, taken.colors) +
    "</div></fieldset></div>"
  );
}
export function selection(form) {
  return {
    token: Number(form.elements.token.value),
    color: Number(form.elements.color.value),
  };
}
export function updatePicker(form, taken) {
  if (!form) return;
  for (const [key, used] of [
    ["token", taken.tokens],
    ["color", taken.colors],
  ]) {
    const options = Array.from(
      form.querySelectorAll('input[name="' + key + '"]'),
    );
    for (const input of options) {
      input.disabled = used.includes(Number(input.value));
      if (input.disabled) input.checked = false;
    }
    if (!options.some((input) => input.checked)) {
      const next = options.find((input) => !input.disabled);
      if (next) next.checked = true;
    }
  }
  recolor(form);
}
export function recolor(form) {
  const color = Number(form.elements.color.value);
  for (const img of form.querySelectorAll("[data-token]")) {
    const src = portraitPath(Number(img.dataset.token), color);
    if (img.getAttribute("src") !== src) img.src = src;
  }
}
