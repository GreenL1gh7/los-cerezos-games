const paths = {
  moon: '<path d="M20.6 14.3A8.7 8.7 0 0 1 9.7 3.4 8.8 8.8 0 1 0 20.6 14.3Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
  exchange: '<path d="M3 7h17m-4-4 4 4-4 4m5 6H4m4-4-4 4 4 4"/>',
  dice: '<path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10"/><ellipse cx="12" cy="7" rx="1" ry=".6"/><path d="m7 12 .1.1m0 3 .1.1m10-2 .1.1"/>',
  people:
    '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3c3 .5 4 2.5 4 6"/>',
  invite:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 7 0 0 1 14 0m3-14v7m-3.5-3.5h7"/>',
  book: '<path d="M2 5q6-2 10 1 4-3 10-1v14q-6-2-10 1-4-3-10-1zm10 1v14"/>',
  sound:
    '<path d="m3 9 4 0 5-4v14l-5-4H3zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="m3 9 4 0 5-4v14l-5-4H3zm13 0 6 6m0-6-6 6"/>',
  flag: '<path d="M5 21V3m0 1q4-3 8 0t7 0v10q-4 2-7 0t-8 0"/>',
  bank: '<path d="m2 8 10-6 10 6zm2 11h16M2 22h20M6 10v7m6-7v7m6-7v7"/>',
  history: '<path d="M3 11a9 9 0 1 1 2 7M2 5v6h6m4-5v6l4 2"/>',
  chat: '<path d="M21 11a9 8 0 0 1-9 8H8l-5 3 1-6a8 8 0 0 1-1-5 9 8 0 0 1 18 0z"/>',
  pin: '<path d="M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 1 1 14 0Z"/><circle cx="12" cy="9" r="2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/>',
  deed: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M5 8h14m-11 5h8m-8 4h5"/>',
  house: '<path d="m2 11 10-8 10 8m-17-2v12h14V9m-9 12v-7h4v7"/>',
  expand: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.3"/>',
  stack: '<path d="m3 7 9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4"/>',
  send: '<path d="m2 10 20-8-7 20-4-9zM11 13l11-11"/>',
  wallet:
    '<path d="M20 8V6a2 2 0 0 0-2-2H6a3 3 0 0 0-3 3v11a2 2 0 0 0 2 2h15V8H6a2 2 0 0 1 0-4"/><path d="M21 12h-4a2 2 0 0 0 0 4h4z"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  trophy:
    '<path d="M7 3h10v6a5 5 0 0 1-10 0zm0 2H3v3a4 4 0 0 0 5 4m9-7h4v3a4 4 0 0 1-5 4m-4 2v5m-5 2h10"/>',
  leave: '<path d="M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  link: '<path d="m10 14 4-4m-6 6-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m2 1 2-2a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0" transform="translate(1 -1)"/>',
};
export function icon(k, size = 20) {
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
    (paths[k] || paths.flag) +
    "</svg>"
  );
}
const art = {
  hat: '<ellipse cx="24" cy="36" rx="20" ry="6" fill="currentColor" transform="rotate(-8 24 36)"/><path fill="currentColor" d="m11 13 4 20q10 5 21-2l-3-21z"/><ellipse cx="22" cy="12" rx="12" ry="4" fill="currentColor"/><path d="M15 28q9 4 19-3m-18-10 2 10" fill="none" stroke="var(--shine,#faf2d7)" stroke-width="2"/>',
  car: '<path fill="currentColor" d="m4 27 5-3 6-10h14l6 9 7 3 3 6v4H3v-6z"/><path d="m13 23 4-7h5v7zm12 0v-7h3l5 7z" fill="var(--shine,#faf2d7)"/><g fill="currentColor" stroke="var(--shine,#faf2d7)" stroke-width="2"><circle cx="12" cy="35" r="5.5"/><circle cx="36" cy="35" r="5.5"/></g><path d="M5 29h5m25-2 6 2" stroke="var(--shine,#faf2d7)" stroke-width="2.4"/>',
  ship: '<path d="M2 30h44l-8 10H12zm9-11h23l5 9H8zm8-10h6v9h-6zm10 2h5v7h-5z" fill="currentColor"/><path d="M11 32h29M14 23h2m3 0h2m3 0h2m3 0h2" stroke="var(--shine,#faf2d7)" stroke-width="2"/><path d="M5 42q5-3 10 0t10 0t10 0t9 0" stroke="currentColor" fill="none" stroke-width="2"/>',
  dog: '<path d="m4 17 6 4 15-1 5-8 2-6 4 5 4 1 1 5 5 2-3 6-7 1-4 9 1 6h-6l-2-10-8 2-4 8H8l3-14-5-3z" fill="currentColor"/><circle cx="36" cy="16" r="1" fill="var(--shine,#faf2d7)"/><path d="m27 21 7 4" stroke="var(--shine,#faf2d7)" stroke-width="2"/>',
  cat: '<path fill="currentColor" d="M1 11q1-5 4-4 2 1 0 4-2 6 3 10 5-7 14-6l5 2 2-9 5 5 6-4v8q4 4 1 8l-5 3-4-1 5 7 6 2q1 4-5 3l-6-2-7-6-7 1 2 3 6 1q2 3-2 4l-12-1-3-4q-4-3-3-10-8-3-5-14z"/><path d="m29 19 3 1m4-1 3-1m-6 5 2 1 1-2" fill="none" stroke="var(--shine,#faf2d7)" stroke-width="1.7" stroke-linecap="round"/>',
  boot: '<path fill="currentColor" d="M7 7h17l-1 17 15 4q7 1 7 10H5l2-11z"/>',
  thimble:
    '<path d="M8 38 13 12q10-15 22 0l5 26z" fill="currentColor"/><path d="M9 34h29m-20-17h1m5 0h1m5 0h1" stroke="var(--shine,#faf2d7)" stroke-width="3"/>',
  train:
    '<path fill="currentColor" d="M4 29V15h15v5h10v-6h6v9l5 4v6h4v3H3v-6zm1-16V9h15v4z"/><path fill="var(--shine,#faf2d7)" d="M7 18h5v7H7z"/><g fill="currentColor"><circle cx="10" cy="37" r="4"/><circle cx="22" cy="37" r="4"/><circle cx="34" cy="37" r="4"/></g><path d="M31 11q-4-6 2-7t6-2" fill="none" stroke="currentColor" stroke-width="2"/>',
  jail: '<g fill="none" stroke="currentColor" stroke-width="2.5"><rect x="5" y="7" width="38" height="34" rx="2"/><circle cx="24" cy="22" r="7"/><path d="M13 37q3-14 12-11 8 0 11 11M11 8v32m9-32v32m9-32v32m9-32v32"/></g>',
  whistle:
    '<g fill="none" stroke="currentColor" stroke-width="3"><path d="m4 18 34-9 3 7-11 8c3 10-5 17-13 14C6 36 5 25 9 21z"/><circle cx="19" cy="28" r="6"/><path d="m30 8-3-5m10 3 1-4"/></g>',
  start: '<path d="M44 21H18v-8L3 25l15 12v-8h26z" fill="currentColor"/>',
  chest:
    '<g fill="none" stroke="currentColor" stroke-width="2.6"><path d="M5 22q0-11 5-12h26q6 3 6 12v15H5zm0 0h37M14 11v26m19-26v26"/><path d="M20 20h7v7h-7z" fill="currentColor"/></g>',
  chance:
    '<text x="24" y="39" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="46" font-weight="bold" fill="currentColor">?</text>',
  deed: '<g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5h26v37l-4-3-4 3-5-3-5 3-4-3-4 3z"/><path d="M17 13h14m-14 6h14m-14 6h7m2 6 3 3 5-6"/></g>',
  bulb: '<g fill="none" stroke="currentColor" stroke-width="2.5"><path d="M17 29c0-6-7-8-7-16a14 14 0 0 1 28 1c0 7-7 10-7 15l-2 4H18zM18 37h12m-10 4h8m-5-9V20l-4-5m4 5 5-5"/></g>',
  drop: '<path d="M24 5Q13 19 11 25a14 14 0 1 0 26 0Q34 18 24 5z" stroke="currentColor" stroke-width="2.7" fill="none"/><path d="M17 28q-2 6 4 9" stroke="currentColor" stroke-width="2.4" fill="none"/>',
  ring: '<g stroke="currentColor" stroke-width="2.6" fill="none"><circle cx="24" cy="29" r="13"/><path d="m14 11 5-6h10l5 6-10 12zM14 11h20m-13-5 3 16 3-16"/></g>',
};
export function piece(k, size = 40) {
  return (
    '<svg width="' +
    size +
    '" height="' +
    size +
    '" aria-hidden="true" viewBox="0 0 48 48">' +
    (art[k] || art.hat) +
    "</svg>"
  );
}
export function diceArt(a = 3, b = 5) {
  const points = [
    [],
    [[0, 0]],
    [
      [-5, -5],
      [5, 5],
    ],
    [
      [-5, -5],
      [0, 0],
      [5, 5],
    ],
    [
      [-5, -5],
      [5, -5],
      [-5, 5],
      [5, 5],
    ],
    [
      [-5, -5],
      [5, -5],
      [0, 0],
      [-5, 5],
      [5, 5],
    ],
    [
      [-5, -6],
      [5, -6],
      [-5, 0],
      [5, 0],
      [-5, 6],
      [5, 6],
    ],
  ];
  const face = (v, transform, shade) =>
    '<g transform="' +
    transform +
    '"><rect x="-11" y="-11" width="22" height="22" rx="3" fill="' +
    shade +
    '" stroke="#baaf91" stroke-width=".65"/>' +
    points[v]
      .map(
        ([x, y]) =>
          '<circle cx="' + x + '" cy="' + y + '" r="1.9" fill="#254e40"/>',
      )
      .join("") +
    "</g>";
  const die = (x, y, ang, v) =>
    '<g transform="translate(' +
    x +
    " " +
    y +
    ") rotate(" +
    ang +
    ')">' +
    face(v, "matrix(.86 -.31 .57 .53 0 -8)", "#fff5dc") +
    face(v === 2 ? 4 : 2, "matrix(.86 -.31 0 .88 6.27 7.51)", "#e5dbb9") +
    face(v === 4 ? 3 : 4, "matrix(.57 .53 0 .88 -9.46 5.09)", "#c6bc9b") +
    "</g>";
  return (
    '<svg class="dice-art" viewBox="0 0 110 75" aria-hidden="true">' +
    die(34, 28, -19, a) +
    die(71, 37, 12, b) +
    "</svg>"
  );
}
