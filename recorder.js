import { homedir } from "node:os";
import { join } from "node:path";
import { mkdirSync, existsSync } from "node:fs";
import { day } from "./engine.js";

// Open a database only when a user explicitly records or reads existing data.
const directory = join(homedir(), ".netpulse");
const file = join(directory, "history.sqlite");
let database;
async function openStore(create = false) {
  if (database) return database;
  if (!create && !existsSync(file)) return null;
  const { DatabaseSync } = await import("node:sqlite");
  if (database) return database;
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const store = new DatabaseSync(file);
  store.exec(
    "CREATE TABLE IF NOT EXISTS samples(t INTEGER PRIMARY KEY, body TEXT NOT NULL)",
  );
  database = store;
  return store;
}
export class Recorder {
  constructor(probe) {
    this.probe = probe;
    this.active = null;
    this.fault = false;
  }
  async start(ids, interval) {
    if (
      ![10, 15, 30, 60].includes(interval) ||
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > 4 ||
      !ids.every((id) => [0, 1, 2, 3].includes(id))
    )
      throw Error("Invalid recording options");
    const store = await openStore(true);
    if (this.active) throw Error("Already recording");
    this.fault = false;
    const session = (this.active = { ids, interval });
    const sample = async () => {
      const t = Date.now();
      try {
        const results = await this.probe(ids);
        if (session !== this.active) return;
        store
          .prepare("INSERT OR REPLACE INTO samples VALUES (?,?)")
          .run(t, JSON.stringify([t, ...results]));
        store.prepare("DELETE FROM samples WHERE t < ?").run(t - 30 * day);
        this.timer = setTimeout(sample, interval * 1000);
      } catch {
        if (session === this.active) {
          this.stop();
          this.fault = true;
        }
      }
    };
    sample();
  }
  stop() {
    this.active = null;
    clearTimeout(this.timer);
  }
  async clear() {
    const store = await openStore();
    this.stop();
    store?.exec("DELETE FROM samples");
    this.fault = false;
  }
  async read(since) {
    const store = await openStore();
    if (!store) return [];
    const cutoff = Date.now() - 30 * day;
    if (!since) store.prepare("DELETE FROM samples WHERE t < ?").run(cutoff);
    return store
      .prepare("SELECT body FROM samples WHERE t > ? ORDER BY t LIMIT 10000")
      .all(Math.max(since, cutoff))
      .map((r) => JSON.parse(r.body));
  }
}
