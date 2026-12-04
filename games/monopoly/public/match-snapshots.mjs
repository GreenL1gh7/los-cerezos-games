import { tableForecast } from "./forecast.mjs";

export function matchSnapshot(g, label) {
  const forecast = tableForecast(g);
  return {
    label,
    upto: g.log.length,
    round: g.round,
    values: Object.fromEntries(
      g.players.map((p) => [
        p.id,
        [
          Math.round(forecast[p.id].chance * 10) / 10,
          forecast[p.id].capital || 0,
        ],
      ]),
    ),
  };
}
export function snapshotSeries(g) {
  const saved = g.graphHistory?.length ? [...g.graphHistory] : [];
  if (!saved.length || (g.phase === "won" && saved.at(-1).label !== "Финиш"))
    saved.push(matchSnapshot(g, "Финиш"));
  const column = (index) =>
    saved.map((s) => ({
      label: s.label,
      values: Object.fromEntries(
        Object.entries(s.values).map(([id, pair]) => [id, pair[index]]),
      ),
    }));
  return { chance: column(0), capital: column(1), paid: [], received: [] };
}
