export const hour = 3600000,
  day = 24 * hour;
export const spans = {
  "15 minutes": hour / 4,
  "1 hour": hour,
  "6 hours": 6 * hour,
  "24 hours": day,
  "7 days": day * 7,
  "30 days": day * 30,
};
export const hosts = [
  ["Cloudflare", "1.1.1.1", "https://www.cloudflare.com/favicon.ico"],
  ["Google", "8.8.8.8", "https://www.google.com/generate_204"],
  ["Quad9", "9.9.9.9", "https://quad9.net/favicon.svg"],
  ["OpenDNS", "208.67.222.222", "https://www.opendns.com/favicon.ico"],
];
const valid = (x) => Number.isFinite(x);
export const mean = (arr) =>
  arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
export function quantile(arr, p) {
  if (!arr.length) return null;
  const a = arr.slice().sort((a, b) => a - b);
  return a[Math.ceil(p * a.length) - 1];
}
// Rows are [time, ...server round trips]. null = timeout, -1 = disabled.
export function value(row, server = -1) {
  if (server >= 0) return row[server + 1] >= 0 ? row[server + 1] : null;
  return mean(row.slice(1, 5).filter((x) => valid(x) && x >= 0));
}
export function summary(rows, server = -1) {
  let lost = 0,
    count = 0,
    up = 0,
    rounds = 0,
    previous = null,
    delays = [],
    changes = [];
  for (let row of rows) {
    const list = (server < 0 ? row.slice(1, 5) : [row[server + 1]]).filter(
      (x) => x !== -1 && x !== undefined,
    );
    if (!list.length) continue;
    count += list.length;
    lost += list.filter((x) => x === null).length;
    rounds++;
    const latency = value(row, server);
    if (latency !== null) {
      up++;
      delays.push(latency);
      if (previous !== null && row[0] - previous[0] < 125000)
        changes.push(Math.abs(latency - previous[1]));
      previous = [row[0], latency];
    } else previous = null;
  }
  const avg = mean(delays),
    jitter = mean(changes),
    loss = count ? (lost / count) * 100 : null,
    uptime = rounds ? (up / rounds) * 100 : null;
  const score = !rounds
    ? null
    : !up
      ? 0
      : Math.max(
          0,
          Math.round(
            100 -
              avg * 0.1 -
              (jitter || 0) * 0.6 -
              loss * 3 -
              (100 - uptime) * 2,
          ),
        );
  return {
    avg,
    jitter,
    loss,
    uptime,
    score,
    count,
    rounds,
    up,
    lost,
    min: delays.length ? delays.reduce((a, b) => Math.min(a, b)) : null,
    max: delays.length ? delays.reduce((a, b) => Math.max(a, b)) : null,
    p95: quantile(delays, 0.95),
  };
}
export function grade(score) {
  return score === null
    ? "No data"
    : score >= 90
      ? "Excellent"
      : score >= 75
        ? "Good"
        : score >= 50
          ? "Fair"
          : score > 0
            ? "Poor"
            : "Critical";
}
export function diagnose(row, limit) {
  if (!row)
    return [
      "Waiting for data",
      "Run a test or start monitoring to check connectivity.",
    ];
  const list = row.slice(1, 5),
    n = list.filter((x) => x !== -1).length,
    bad = list.filter((x) => x === null).length;
  if (!n) return ["No targets", "Enable at least one server."];
  if (n === bad)
    return row[5] === null
      ? [
          "Gateway unreachable",
          "Check Wi-Fi or Ethernet first. The router may also block ping.",
        ]
      : row[5] > 0
        ? [
            "Gateway responds",
            "All external checks failed. Check the modem, ISP status and firewall.",
          ]
        : [
            "No targets responded",
            "Check your connection and any firewall or browser restrictions.",
          ];
  if (bad)
    return [
      "Partial reachability",
      hosts
        .filter((_, i) => list[i] === null)
        .map((h) => h[0])
        .join(", ") +
        " failed while other targets responded. Check the target or route before assuming an outage.",
    ];
  if (value(row) > limit)
    return [
      "High latency",
      row[5] > 20
        ? "Local gateway delay is elevated. Try a wired connection."
        : "Try pausing large transfers and testing again.",
    ];
  return [
    "Connection stable",
    "All selected targets responded within the average latency limit.",
  ];
}
// Seeded data is isolated from real measurements and never saved.
function rand(k) {
  const x = Math.sin(k * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}
export function sample(t, anchor, ids) {
  let k = Math.floor(t / 15000),
    elapsed = (anchor - t) / hour;
  let peak =
    18 * Math.max(0, 1 - Math.abs(elapsed - 0.78) * 65) +
    12 * Math.max(0, 1 - Math.abs(elapsed - 0.31) * 48) +
    8 * Math.max(0, 1 - Math.abs(elapsed - 0.52) * 82);
  let base =
    11.8 +
    Math.sin(k * 0.2) * 1.15 +
    Math.sin(k * 0.07) * 0.7 +
    (rand(k) - 0.5) * 3 +
    Math.pow(rand(k + 147), 12) * 6 +
    peak * (0.8 + rand(k - 17) * 0.2);
  const outage =
    (elapsed > 3.1 && elapsed < 3.15) ||
    (elapsed > 55 && elapsed < 55.2) ||
    (elapsed > 277 && elapsed < 277.3);
  return [
    t,
    ...[-2, 1, 3, -2].map((d, i) =>
      !ids.includes(i)
        ? -1
        : outage
          ? null
          : +(
              base +
              d +
              rand(k + 11 * i) * 1.8 -
              0.9 +
              (elapsed > 7 && elapsed < 7.15 ? 100 : 0)
            ).toFixed(1),
    ),
  ];
}
export function examples(anchor, ids) {
  const rows = [];
  for (
    let t = anchor - 30 * day;
    t <= anchor;
    t += anchor - t > day ? 120000 : 15000
  )
    rows.push(sample(t, anchor, ids));
  return rows;
}
export function incidents(rows, threshold) {
  const events = [];
  let active;
  for (const row of rows) {
    const v = value(row);
    const kind =
      v === null
        ? "Outage"
        : row.slice(1, 5).includes(null)
          ? "Partial loss"
          : v > threshold
            ? "High latency"
            : null;
    if (!kind) {
      active = null;
      continue;
    }
    if (!active || kind !== active.kind || row[0] - active.end > 125000) {
      active = { kind, start: row[0], end: row[0], row, count: 0 };
      events.push(active);
    }
    active.count++;
    active.end = row[0];
  }
  return events.reverse();
}
export function toCSV(rows, mode) {
  return [
    "Time (UTC),Mode,Cloudflare ms,Google ms,Quad9 ms,OpenDNS ms,Gateway ms",
    ...rows.map(([t, ...v]) =>
      [
        new Date(t).toISOString(),
        mode,
        ...v.map((x) => (x === -1 ? "disabled" : x === null ? "failed" : x)),
        ...(v.length < 5 ? [""] : []),
      ].join(","),
    ),
  ].join("\r\n");
}

// Keep adjacent evidence only when the recorder was sampling continuously.
export function incidentWindow(rows, event, limit) {
  // Resolve the full event even when the selected hour cuts through it.
  const full = incidents(rows, limit).find(
    (e) =>
      e.kind === event.kind && e.start <= event.start && event.start <= e.end,
  );
  if (!full) return null;
  const start = rows.findIndex((r) => r[0] === full.start);
  const end = start + full.count - 1;
  let first = start,
    last = end;
  while (
    first > 0 &&
    start - first < 6 &&
    rows[first][0] - rows[first - 1][0] <= 125000
  )
    first--;
  while (
    last + 1 < rows.length &&
    last - end < 6 &&
    rows[last + 1][0] - rows[last][0] <= 125000
  )
    last++;
  const next = last > end ? rows[end + 1] : null;
  const recovered = next && !incidents([next], limit).length ? next[0] : null;
  return {
    event: full,
    rows: rows.slice(first, last + 1),
    from: start - first,
    to: end - first,
    recovered,
  };
}
export function timeline(rows, now, limit) {
  const bins = Array.from({ length: 24 }, (_, i) => ({
    start: now - day + i * hour,
    rows: [],
  }));
  for (let row of rows) {
    const i = Math.min(23, Math.floor((row[0] - now + day) / hour));
    if (i >= 0 && row[0] <= now) bins[i].rows.push(row);
  }
  return bins.map((bin) => {
    const events = incidents(bin.rows, limit);
    return {
      ...bin,
      events,
      level: !bin.rows.length
        ? "empty"
        : events.some((e) => e.kind === "Outage")
          ? "down"
          : events.length
            ? "slow"
            : "ok",
    };
  });
}
