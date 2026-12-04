// Both adapters expose prepared statements and an atomic batch on one database.
export function tableStore(adapter) {
  const { one, all, batch, run } = adapter;
  async function save(command, code, link) {
    if (!link) return (await run(...command)) === 1;
    const path = '$.keys."' + link.key + '"';
    const membership = link.remove
      ? [
          "DELETE FROM room_members WHERE account_id=? AND code=? AND NOT EXISTS (SELECT 1 FROM rooms WHERE code=? AND json_extract(data,?)=?)",
          [link.account, code, code, path, link.seat],
        ]
      : [
          "INSERT INTO room_members(account_id,code,seat,joined) SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM rooms WHERE code=? AND json_extract(data,?)=?) ON CONFLICT(account_id,code) DO UPDATE SET seat=excluded.seat",
          [link.account, code, link.seat, Date.now(), code, path, link.seat],
        ];
    const changes = await batch([command, membership]);
    return changes[0] === 1;
  }
  async function lobbies() {
    return all(
      `SELECT code,json_extract(data,'$.game.lobby.title') title,json_extract(data,'$.game.lobby.capacity') capacity,
      json_array_length(data,'$.game.players') occupied FROM rooms
      WHERE json_extract(data,'$.game.phase')='lobby' AND json_extract(data,'$.game.lobby.visibility')='open'
      AND json_array_length(data,'$.game.players') BETWEEN 1 AND json_extract(data,'$.game.lobby.capacity')-1
      ORDER BY json_extract(data,'$.game.lobby.created') DESC LIMIT 60`,
      [],
    );
  }
  async function history(account, offset) {
    const rows = await all(
      `SELECT m.code,m.joined,m.seat,json_extract(r.data,'$.game.lobby.title') title,
      json_extract(r.data,'$.game.phase') phase,json_extract(r.data,'$.game.round') round,
      json_extract(r.data,'$.game.turn') turn,json_extract(r.data,'$.game.players') players,
      json_extract(r.data,'$.game.results.players."' || m.seat || '".received') received,
      json_extract(r.data,'$.game.results.players."' || m.seat || '".paid') paid
      FROM room_members m JOIN rooms r ON r.code=m.code WHERE m.account_id=?
      ORDER BY m.joined DESC,m.code DESC LIMIT 21 OFFSET ?`,
      [account, offset],
    );
    const games = rows.slice(0, 20).map((row) => {
      const players = JSON.parse(row.players),
        self = players.find((p) => p.id === row.seat),
        winner = row.phase === "won" ? players[row.turn] : null;
      return {
        code: row.code,
        title: row.title || "Стол " + row.code,
        joined: row.joined,
        round: row.round,
        phase: row.phase,
        status: winner
          ? winner.id === row.seat
            ? "Победа"
            : "Поражение"
          : self?.out
            ? "Выбыл"
            : row.phase === "lobby"
              ? "Сбор игроков"
              : "Идёт игра",
        winner: winner?.name,
        others: players.filter((p) => p.id !== row.seat).map((p) => p.name),
        balance: self?.balance,
        received: row.received,
        paid: row.paid,
      };
    });
    const totals = await one(
      `SELECT COUNT(*) games,
      COALESCE(SUM(CASE WHEN json_extract(data,'$.game.phase')='won' THEN 1 ELSE 0 END),0) finished,
      COALESCE(SUM(CASE WHEN json_extract(data,'$.game.phase')='won' AND json_extract(data,'$.game.players['||json_extract(data,'$.game.turn')||'].id')=m.seat THEN 1 ELSE 0 END),0) wins
      FROM room_members m JOIN rooms r ON r.code=m.code WHERE m.account_id=?`,
      [account],
    );
    return { games, more: rows.length > 20, totals };
  }
  return {
    ...adapter,
    lobbies,
    history,
    read: (code) => one("SELECT revision,data FROM rooms WHERE code=?", [code]),
    insert: (code, data, link) =>
      save(
        [
          "INSERT OR IGNORE INTO rooms(code,revision,data) VALUES(?,1,?)",
          [code, data],
        ],
        code,
        link,
      ),
    update: (code, rev, data, link) =>
      save(
        [
          "UPDATE rooms SET data=?, revision=revision+1 WHERE code=? AND revision=?",
          [data, code, rev],
        ],
        code,
        link,
      ),
  };
}
