// Keep the modal's controls outside the turning sheet so they stay usable on either side.
export function liftCard(dialog, origin, color, title, emblem) {
  const head = dialog.querySelector(".modal-head"),
    close = head.querySelector("button");
  close.classList.add("card-close");
  close.remove();
  const front = document.createElement("div");
  front.className = "paper-face";
  while (dialog.firstChild) front.append(dialog.firstChild);
  const back = document.createElement("div");
  back.className = "paper-back";
  back.inert = true;
  const seal = document.createElement("div");
  seal.className = "paper-seal";
  seal.innerHTML = emblem;
  const stamp = document.createElement("b");
  stamp.textContent = "СЛОПОПОПИЯ";
  back.append(seal, stamp);
  const type = document.createElement("span");
  type.textContent = title;
  back.append(type);
  const paper = document.createElement("div");
  paper.className = "paper-sheet";
  paper.append(front, back);
  const tilt = document.createElement("div");
  tilt.className = "paper-tilt";
  tilt.append(paper);
  const lift = document.createElement("div");
  lift.className = "paper-lift";
  lift.append(tilt);
  const flip = document.createElement("button");
  flip.type = "button";
  flip.className = "flip-sheet";
  flip.textContent = "Перевернуть";
  flip.setAttribute("aria-pressed", "false");
  function turn() {
    const showingBack = paper.classList.toggle("flipped");
    front.inert = showingBack;
    back.inert = !showingBack;
    flip.setAttribute("aria-pressed", String(showingBack));
    flip.textContent = showingBack ? "Лицевая сторона" : "Перевернуть";
  }
  flip.addEventListener("click", turn);
  dialog.classList.add("physical-card");
  dialog.style.setProperty("--card-ink", color);
  dialog.append(lift, close, flip);
  // Measure at its real final position, before enabling the draw animation.
  const end = dialog.getBoundingClientRect(),
    from = origin?.getBoundingClientRect() || end;
  lift.style.setProperty(
    "--draw-x",
    from.left + from.width / 2 - end.left - end.width / 2 + "px",
  );
  lift.style.setProperty(
    "--draw-y",
    from.top + from.height / 2 - end.top - end.height / 2 + "px",
  );
  lift.classList.add("draw-in");
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    tilt.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch" && !event.buttons) return;
      const rect = dialog.getBoundingClientRect();
      tilt.style.setProperty(
        "--tilt-x",
        (0.5 - (event.clientY - rect.top) / rect.height) * 12 + "deg",
      );
      tilt.style.setProperty(
        "--tilt-y",
        ((event.clientX - rect.left) / rect.width - 0.5) * 15 + "deg",
      );
    });
    const rest = () => {
      tilt.style.removeProperty("--tilt-x");
      tilt.style.removeProperty("--tilt-y");
    };
    tilt.addEventListener("pointerleave", rest);
    tilt.addEventListener("pointerup", rest);
  }
  close.focus({ preventScroll: true });
}
