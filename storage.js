import { day, hosts } from "./engine.js";
let database;
function db() {
  return (database ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("NetPulse", 1);
    req.onupgradeneeded = () => {
      for (let mode of ["Browser", "Ping"]) req.result.createObjectStore(mode);
    };
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  }));
}
export async function historyFor(mode) {
  const base = await db();
  return new Promise((resolve, reject) => {
    const store = base.transaction(mode, "readwrite").objectStore(mode);
    store.delete(IDBKeyRange.upperBound(Date.now() - 30 * day));
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function persist(mode, row) {
  const base = await db();
  return new Promise((resolve, reject) => {
    const tx = base.transaction(mode, "readwrite");
    const store = tx.objectStore(mode);
    if (row) {
      store.put(row, row[0]);
      store.delete(IDBKeyRange.upperBound(Date.now() - 30 * day));
    } else store.clear();
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
}
export async function measure(mode, ids, signal) {
  const t = Date.now();
  if (mode === "Ping") {
    const res = await fetch("/api/ping", {
      method: "POST",
      headers: { "X-NetPulse": "1" },
      body: ids.join(","),
      signal,
    });
    if (!res.ok) throw Error("Ping unavailable");
    return [t, ...(await res.json())];
  }
  return [
    t,
    ...(await Promise.all(
      hosts.map(async ([, , url], i) => {
        if (!ids.includes(i)) return -1;
        const start = performance.now();
        try {
          await fetch(url, {
            mode: "no-cors",
            credentials: "omit",
            cache: "no-store",
            referrerPolicy: "no-referrer",
            signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
          });
          return Math.round((performance.now() - start) * 10) / 10;
        } catch {
          return null;
        }
      }),
    )),
  ];
}

export async function recordingRequest(action, options = {}, signal) {
  const res = await fetch("/api/recording", {
    method: "POST",
    headers: { "X-NetPulse": "1" },
    body: JSON.stringify({ action, ...options }),
    signal,
  });
  if (!res.ok) throw Error("Recorder unavailable");
  return res.json();
}
export function mergeRows(existing, incoming, cutoff = Date.now() - 30 * day) {
  const byTime = new Map();
  for (const rows of [existing, incoming])
    for (const row of rows) if (row[0] >= cutoff) byTime.set(row[0], row);
  return [...byTime.values()].sort((a, b) => a[0] - b[0]);
}
