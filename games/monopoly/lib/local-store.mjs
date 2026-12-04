import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { tableStore } from "./table-store.mjs";
export function localStore(path) {
  const db = new DatabaseSync(path);
  db.exec(
    "PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY,revision INTEGER NOT NULL,data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS local_migrations(name TEXT PRIMARY KEY)",
  );
  const journal = JSON.parse(
    readFileSync(
      new URL("../drizzle/meta/_journal.json", import.meta.url),
      "utf8",
    ),
  );
  for (const { idx, tag } of journal.entries) {
    if (
      idx === 0 ||
      db.prepare("SELECT 1 FROM local_migrations WHERE name=?").get(tag)
    )
      continue;
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(
        readFileSync(
          new URL("../drizzle/" + tag + ".sql", import.meta.url),
          "utf8",
        ),
      );
      db.prepare("INSERT INTO local_migrations VALUES(?)").run(tag);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  const run = (q, v) => Number(db.prepare(q).run(...v).changes);
  return tableStore({
    one: (q, v) => db.prepare(q).get(...v),
    all: (q, v) => db.prepare(q).all(...v),
    run,
    batch: (commands) => {
      db.exec("BEGIN IMMEDIATE");
      try {
        const result = commands.map(([q, v]) => run(q, v));
        db.exec("COMMIT");
        return result;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    close: () => db.close(),
  });
}
