import React, { useEffect, useRef, useState, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  Moon,
  Sun,
  ArrowRight,
  ArrowUpRight,
  Bell,
  ChartNoAxesColumn,
  Check,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock3,
  Download,
  FileText,
  Globe,
  History,
  Info,
  LayoutDashboard,
  MapPin,
  Monitor,
  Pause,
  Play,
  Printer,
  Radio,
  RefreshCw,
  Router,
  Settings,
  SlidersHorizontal,
  Trash2,
  Wifi,
  X,
  Zap,
} from "lucide-react";
import { siCloudflare, siQuad9 } from "simple-icons";
import {
  day,
  hour,
  hosts,
  spans,
  summary,
  grade,
  diagnose,
  examples,
  incidents,
  toCSV,
  sample,
  value,
} from "./engine.js";
import { Replay, Hour, Stability } from "./Incident.jsx";
import {
  persist,
  historyFor,
  measure,
  recordingRequest,
  mergeRows,
} from "./storage.js";
import {
  Chart,
  Dropdown,
  Metrics,
  metrics,
  number,
  date,
  clock,
} from "./Charts.jsx";
import "./style.css";

const settingsKey =
  import.meta.env.MODE === "pages" ? "netpulse.pages" : "netpulse";
const pages = { Overview: LayoutDashboard, History, Reports: FileText };
const settings = {
  mode: "Demo",
  interval: 15,
  limit: 80,
  notify: false,
  ids: [0, 1, 2, 3],
  name: "My network",
};
function readSettings() {
  try {
    return { ...settings, ...JSON.parse(localStorage[settingsKey]) };
  } catch {
    return settings;
  }
}
function Dialog({ title, close, children, wide }) {
  const ref = useRef();
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      className={wide ? "wide" : ""}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="inside">
        <div className="sectionHead">
          <h2>{title}</h2>
          <button className="iconBtn" onClick={close} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Logo({ id }) {
  if (id === 3)
    return (
      <img
        width="25"
        height="25"
        src={import.meta.env.BASE_URL + "opendns.ico"}
        alt=""
      />
    );
  if (id === 1)
    return (
      <svg width="24" viewBox="0 0 24 24" aria-hidden>
        <path
          fill="#4285F4"
          d="M23.5 12.3q0-1.2-.2-2.3H12v4.6h6.5a5.6 5.6 0 0 1-2.4 3.6l3.9 3a11.7 11.7 0 0 0 3.5-8.9"
        />
        <path
          fill="#34A853"
          d="M12 24q4.9 0 8-2.8l-3.9-3a7.2 7.2 0 0 1-10.8-3.9l-4 3.1A12 12 0 0 0 12 24"
        />
        <path
          fill="#FBBC05"
          d="M5.3 14.3a7 7 0 0 1 0-4.6l-4-3.1a12 12 0 0 0 0 10.8Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.8q2.8 0 4.6 1.8l3.5-3.4a12 12 0 0 0-18.8 3.4l4 3.1A7 7 0 0 1 12 4.8"
        />
      </svg>
    );
  return (
    <svg
      width={id ? 24 : 31}
      viewBox="0 0 24 24"
      fill={id ? "#ce2345" : "#fc8218"}
    >
      <path d={(id ? siQuad9 : siCloudflare).path} />
    </svg>
  );
}
function Servers({ ids, last, browser, show }) {
  return (
    <section className="panel servers">
      <div className="sectionHead">
        <h2>Monitored servers</h2>
        <button
          className="iconBtn"
          aria-label="Manage servers"
          onClick={() => show("Servers")}
        >
          <SlidersHorizontal size={18} />
        </button>
      </div>
      {ids.map((i) => {
        const ms = last?.[i + 1];
        return (
          <button className="server" key={i} onClick={() => show("Target", i)}>
            <span className="brandIcon">
              <Logo id={i} />
            </span>
            <span>
              {hosts[i][0]}
              <small>
                {browser ? new URL(hosts[i][2]).hostname : hosts[i][1]}
              </small>
            </span>
            <span className="response">
              <i
                className={
                  "dot " + (ms === null ? "red" : ms >= 0 ? "green" : "")
                }
              />
              {ms === null ? "Failed" : ms >= 0 ? Math.round(ms) + " ms" : "—"}
            </span>
            <ChevronRight size={16} />
          </button>
        );
      })}
    </section>
  );
}
function Detail({ label, children }) {
  return (
    <div className="detail">
      <span>{label}</span>
      <strong>{children}</strong>
    </div>
  );
}
function Events({ events, show, compact = false }) {
  const [more, setMore] = useState(20);
  return (
    <section className="panel events">
      <div className="sectionHead">
        <h2>Incidents</h2>
        <span className="muted">
          {events.length} recorded
          {events.length > (compact ? 5 : more)
            ? " · showing " + (compact ? 5 : more)
            : ""}
        </span>
      </div>
      {!events.length ? (
        <div className="good">
          <CircleCheck size={18} />
          No incidents recorded in this period
        </div>
      ) : (
        events.slice(0, compact ? 5 : more).map((e) => (
          <button
            key={e.start}
            className="event"
            onClick={() => show("Incident", e)}
          >
            <CircleAlert size={19} />
            <b>{e.kind}</b>
            <span>
              {date(e.start)}, {clock(e.start, true)}
            </span>
            <span>{e.count} checks</span>
            <ChevronRight size={17} />
          </button>
        ))
      )}
      {!compact && more < events.length && (
        <button className="text" onClick={() => setMore((n) => n + 20)}>
          Show more
        </button>
      )}
    </section>
  );
}
function Calendar({ rows, limit, select, now, selected }) {
  const days = useMemo(() => {
    let m = new Map();
    for (let row of rows) {
      const d = new Date(row[0]).toDateString();
      if (!m.has(d)) m.set(d, []);
      m.get(d).push(row);
    }
    return Array.from({ length: 30 }, (_, i) => {
      let d = new Date(now);
      d.setDate(d.getDate() - 29 + i);
      d.setHours(0, 0, 0, 0);
      let r = m.get(d.toDateString()) || [];
      return { t: +d, count: r.length, bad: incidents(r, limit).length };
    });
  }, [rows, limit, now]);
  return (
    <section className="panel calendar">
      <div className="sectionHead">
        <h2>Last 30 days</h2>
        <span className="muted">Select a day to inspect it</span>
      </div>
      <div className="days">
        {days.map((d) => (
          <button
            disabled={!d.count}
            title={date(d.t) + " · " + d.bad + " incidents"}
            key={d.t}
            className={
              (d.bad ? "warn" : "") + (selected === d.t ? " chosen" : "")
            }
            onClick={() => select(d.t)}
          >
            {new Date(d.t).getDate()}
          </button>
        ))}
      </div>
      <div className="key">
        <span>
          <i className="green dot" />
          Stable
        </span>
        <span>
          <i className="orange dot" />
          Incident
        </span>
        <span>
          <i className="dot" />
          No samples
        </span>
      </div>
    </section>
  );
}
function exportFile(data, name) {
  const url = URL.createObjectURL(
    new Blob([data], { type: "text/csv;charset=utf-8;" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
function Report({
  rows,
  stats,
  events,
  start,
  end,
  mode,
  name,
  limit,
  download,
}) {
  return (
    <section className="panel report">
      <div className="sectionHead">
        <h2>Network stability report</h2>
        <div className="actions">
          <button className="btn" onClick={download} disabled={!rows.length}>
            <Download />
            CSV
          </button>
          <button
            className="btn primary"
            onClick={() => window.print()}
            disabled={!rows.length}
          >
            <Printer />
            Print / PDF
          </button>
        </div>
      </div>
      <p>
        {mode === "Demo"
          ? "Simulated network · Demo data"
          : name +
            " · " +
            (mode === "Ping" ? "ICMP ping" : "Browser HTTPS")}{" "}
        · {new Date(start).toLocaleString()} – {new Date(end).toLocaleString()}
      </p>
      <div className="reportCols">
        <div>
          <Detail label="Connection score">{stats.score ?? "—"} / 100</Detail>
          <Detail label="Sampled uptime">{number(stats.uptime, 3)}%</Detail>
          <Detail label="Measurement rounds">{stats.rounds}</Detail>
          <Detail label="Failed probes">
            {stats.lost} / {stats.count}
          </Detail>
        </div>
        <div>
          <Detail label="Average latency">{number(stats.avg)} ms</Detail>
          <Detail label="95th percentile">{number(stats.p95)} ms</Detail>
          <Detail label="Jitter">{number(stats.jitter)} ms</Detail>
          <Detail label="Incidents">{events.length}</Detail>
        </div>
      </div>
      <p>
        Uptime counts rounds with at least one reply. Unsampled time is
        excluded. Incidents flag missing replies or average latency over {limit}{" "}
        ms.{" "}
        {mode === "Browser"
          ? "HTTPS timings include browser and server overhead. Failures may include browser policy blocks."
          : "Ping responses can be filtered or deprioritized."}
      </p>
    </section>
  );
}
function App() {
  const [cfg, set] = useState(readSettings);
  const [recording, setRecording] = useState(null);
  const [connected, setConnected] = useState(false);
  const { limit, mode, notify, name, night } = cfg;
  const background = mode === "Ping" && recording;
  const { ids, interval } = background || cfg;
  useEffect(() => {
    document.documentElement.classList.toggle("night", !!night);
  }, [night]);
  const demo = mode === "Demo",
    browser = mode === "Browser";
  const [now, tick] = useState(Date.now),
    [anchor, reset] = useState(now);
  const [page, go] = useState("Overview"),
    [range, change] = useState("1 hour"),
    [selected, select] = useState(null);
  const [modal, open] = useState(null),
    [server, target] = useState(-1),
    [paused, pause] = useState(false);
  const [live, update] = useState([]),
    [ping, available] = useState(false),
    [error, warn] = useState(""),
    [test, progress] = useState(null);
  const [read, seen] = useState(0);
  const testAbort = useRef(),
    prev = useRef();
  const show = (title, data) => open({ title, data });
  function close() {
    testAbort.current?.abort();
    progress(null);
    open(null);
  }
  const save = (patch) => set((old) => ({ ...old, ...patch }));
  useEffect(() => {
    try {
      localStorage[settingsKey] = JSON.stringify(cfg);
    } catch {
      warn("Preferences cannot be saved.");
    }
  }, [cfg]);
  function syncStatus(status) {
    if (status.recording && mode === "Ping") pause(false);
    available(!!status.available);
    setConnected(true);
    setRecording((prev) =>
      JSON.stringify(prev) === JSON.stringify(status.recording)
        ? prev
        : status.recording,
    );
    if (status.fault)
      warn("Background recording stopped. Check space and file permissions.");
  }
  useEffect(() => {
    const controller = new AbortController();
    if (import.meta.env.MODE === "pages") return;
    let timer;
    async function status() {
      try {
        const response = await fetch("/api/status", {
          signal: controller.signal,
        });
        if (
          !response.headers.get("content-type")?.includes("application/json")
        ) {
          clearInterval(timer);
          return;
        }
        const result = await response.json();
        if (!controller.signal.aborted) {
          syncStatus(result);
          warn((msg) =>
            msg.startsWith("Local recorder unreachable") ? "" : msg,
          );
        }
      } catch {
        if (!controller.signal.aborted && mode === "Ping")
          warn(
            "Local recorder unreachable. Check that the NetPulse server is running.",
          );
      }
    }
    status();
    timer = setInterval(status, 10000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [mode]);
  async function control(action) {
    try {
      const state = await recordingRequest(action, { ids, interval });
      syncStatus(state);
      if (mode === "Ping") pause(false);
      warn("");
      close();
    } catch {
      close();
      warn(
        "Could not change recording. Check the local server and access to your home directory.",
      );
    }
  }
  useEffect(() => {
    if (mode !== "Ping" || !connected || paused) return;
    let since = 0,
      timer;
    const controller = new AbortController();
    async function refresh() {
      try {
        let batch;
        const readings = [];
        do {
          batch = await recordingRequest("read", { since }, controller.signal);
          if (batch.length) {
            since = batch.at(-1)[0];
            readings.push(...batch);
          }
        } while (batch.length === 10000 && !controller.signal.aborted);
        if (readings.length && !controller.signal.aborted) {
          update((old) => mergeRows(old, readings));
          tick(Date.now());
          if (recording && since > Date.now() - 60000)
            announce(readings.at(-1));
        }
      } catch {
        if (!controller.signal.aborted)
          warn("Could not read background history. Check the local server.");
      }
      if (!controller.signal.aborted && recording)
        timer = setTimeout(refresh, 4000);
    }
    refresh();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [mode, connected, recording, notify, limit, paused]);
  const demoRows = useMemo(
    () => (demo ? examples(anchor, ids) : []),
    [demo, anchor, ids],
  );
  const simulated = useMemo(() => {
    if (!demo || now <= anchor) return demoRows;
    const rows = demoRows.filter((r) => r[0] > now - 30 * day);
    for (let t = anchor + 15000; t <= now; t += 15000)
      rows.push(sample(t, anchor, ids));
    return rows;
  }, [now, anchor, demoRows, ids, demo]);
  useEffect(() => {
    let active = true;
    prev.current = null;
    update([]);
    if (!demo)
      historyFor(mode)
        .then((rows) => {
          if (active) update((old) => mergeRows(rows, old));
        })
        .catch(() =>
          warn(
            "Storage unavailable. Readings will last only for this session.",
          ),
        );
    return () => {
      active = false;
    };
  }, [mode]);
  function record(row) {
    tick(Date.now());
    update((old) =>
      [...old.filter((r) => r[0] > Date.now() - day * 30), row].sort(
        (a, b) => a[0] - b[0],
      ),
    );
    persist(mode, row).catch(() =>
      warn("Unable to save history. Check browser storage."),
    );
    announce(row);
  }
  function announce(row) {
    const [message, detail] = diagnose(row, limit);
    if (
      notify &&
      window.Notification?.permission === "granted" &&
      message !== prev.current &&
      (prev.current || message !== "Connection stable")
    ) {
      try {
        new Notification("NetPulse · " + message, { body: detail });
      } catch {}
    }
    prev.current = message;
  }
  useEffect(() => {
    if (
      paused ||
      test?.running ||
      background ||
      (mode === "Ping" && !connected)
    )
      return;
    const controller = new AbortController();
    let timeout;
    async function monitor() {
      if (demo) tick(Date.now());
      else {
        try {
          const row = await measure(mode, ids, controller.signal);
          if (!controller.signal.aborted) {
            record(row);
            warn((msg) => (msg.startsWith("Ping companion") ? "" : msg));
          }
        } catch {
          if (!controller.signal.aborted)
            warn(
              "Ping companion unavailable. Run npm start locally or switch to Browser mode.",
            );
        }
      }
      if (!controller.signal.aborted)
        timeout = setTimeout(monitor, interval * 1000);
    }
    if (demo) timeout = setInterval(monitor, 15000);
    else monitor();
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [
    mode,
    paused,
    interval,
    ids,
    notify,
    limit,
    test?.running,
    background,
    mode === "Ping" && connected,
  ]);
  async function runTest() {
    show("Connection test");
    const ctrl = new AbortController();
    testAbort.current = ctrl;
    const readings = [];
    progress({ running: true, readings });
    for (let i = 0; i < 5; i++) {
      await new Promise((r) => setTimeout(r, 650));
      if (ctrl.signal.aborted) return;
      try {
        const row = demo
          ? sample(Date.now() + i * 15000, Date.now(), ids)
          : await measure(mode, ids, ctrl.signal);
        if (ctrl.signal.aborted) return;
        readings.push(row);
        if (!demo) record(row);
        progress({ running: i < 4, readings: [...readings] });
      } catch {
        if (!ctrl.signal.aborted) progress({ error: true, readings });
        return;
      }
    }
  }
  const all = demo ? simulated : live;
  const until = selected ? new Date(selected) : null;
  if (until) until.setDate(until.getDate() + 1);
  const start = selected || now - spans[range],
    end = selected ? Math.min(now, +until - 1) : now;
  const rows = useMemo(
    () => all.filter((r) => r[0] >= start && r[0] <= end),
    [all, start, end],
  );
  const stats = useMemo(() => summary(rows), [rows]);
  const events = useMemo(() => incidents(rows, limit), [rows, limit]);
  const last = rows.at(-1);
  const chart = { rows, start, end, server, setServer: target, ids };
  const data = modal?.data,
    title = modal?.title;
  const metricNames = [...metrics];
  if (browser) metricNames[2] = "Probe loss";
  const descriptions = [
    "Mean round-trip time of successful replies in each round. Lower is faster.",
    "Mean absolute change between consecutive round averages, excluding missing data and gaps over 125 seconds. Lower is steadier.",
    browser
      ? "Share of HTTPS probes without a response within four seconds. Browser blocks can also cause failures. This does not measure packet loss."
      : "Share of selected ping probes that received no reply within four seconds. Some hosts filter ping traffic.",
    "Percentage of sampled rounds where at least one target responded. Gaps between sessions are excluded.",
  ];
  function switchMode(mode) {
    seen(0);
    target(-1);
    const t = Date.now();
    save({ mode });
    tick(t);
    reset(t);
    pause(false);
    select(null);
    warn("");
    close();
  }
  function navigate(p) {
    go(p);
    select(null);
    window.scrollTo(0, 0);
  }
  const download = () =>
    exportFile(
      toCSV(rows, mode),
      "NetPulse-" +
        mode +
        "-" +
        new Date(end).toISOString().slice(0, 10) +
        ".csv",
    );
  const unread = events.filter((e) => e.start > read);
  const testStats = test && summary(test.readings);
  const overview = page === "Overview";
  const [status, advice] = diagnose(last, limit);
  const issue =
    !demo && !paused && overview && last && status !== "Connection stable";
  useEffect(() => {
    document.title = paused
      ? "Paused · NetPulse"
      : demo || !all.length
        ? "NetPulse · Network monitor"
        : (number(value(all.at(-1))) === "—"
            ? "Unreachable"
            : number(value(all.at(-1))) + " ms") + " · NetPulse";
  }, [paused, demo, all]);
  return (
    <>
      <header>
        <div className="shell nav">
          <button className="brand" onClick={() => navigate("Overview")}>
            <img src={import.meta.env.BASE_URL + "pulse.svg"} alt="" />
            NetPulse
          </button>
          <nav>
            {Object.entries(pages).map(([p, I]) => (
              <button
                key={p}
                className={page === p ? "active" : ""}
                onClick={() => navigate(p)}
              >
                <I size={17} />
                {p}
              </button>
            ))}
          </nav>
          <div className="tools">
            <button className="mode" onClick={() => show("Monitoring mode")}>
              <i
                className={"dot " + (paused ? "" : demo ? "orange" : "green")}
              />
              {paused ? "Paused" : mode + " mode"}
              <ChevronRight size={14} />
            </button>
            <span className="divider" />
            <button
              aria-label={night ? "Light theme" : "Night theme"}
              className="iconBtn theme"
              onClick={() => save({ night: !night })}
            >
              {night ? <Sun /> : <Moon />}
            </button>
            <button
              aria-label="Notifications"
              className="iconBtn"
              onClick={() => {
                seen(Date.now());
                show("Notifications");
              }}
            >
              <Bell />
              {unread.length > 0 && <i className="badge" />}
            </button>
            <button
              className="iconBtn"
              aria-label="Settings"
              onClick={() => show("Settings")}
            >
              <Settings />
            </button>
          </div>
        </div>
      </header>
      <main className="shell">
        <div className="pageHead">
          <div>
            <h1>{overview ? "Network overview" : page}</h1>
            {import.meta.env.MODE === "pages" && demo && (
              <p className="muted">Interactive demo · Simulated data</p>
            )}
          </div>
          <div className="actions">
            <Dropdown
              label={
                <>
                  <Clock3 size={17} />
                  {selected ? date(selected) : "Last " + range}
                </>
              }
            >
              {Object.keys(spans).map((key) => (
                <button
                  className={!selected && key === range ? "selected" : ""}
                  key={key}
                  onClick={() => {
                    change(key);
                    select(null);
                  }}
                >
                  Last {key}
                </button>
              ))}
            </Dropdown>
            {overview && (
              <button className="btn primary" onClick={runTest}>
                <Play size={15} fill="currentColor" />
                Run test
              </button>
            )}
          </div>
        </div>
        {error && (
          <div className="notice">
            {error}
            <button onClick={() => warn("")}>
              <X size={16} />
            </button>
          </div>
        )}
        {recording && (
          <div className="notice recorder">
            <Radio size={18} />
            <span>
              Background ping recording is on · {recording.interval}s interval
            </span>
            <button onClick={() => control("stop")}>Stop recording</button>
          </div>
        )}
        {paused && (
          <div className="notice">
            Monitoring paused
            <button onClick={() => pause(false)}>Resume</button>
          </div>
        )}
        {issue && (
          <div className="notice" role="status">
            <strong>{status}</strong> {advice}
          </div>
        )}
        {overview && (
          <section className="hero">
            <div className="land">
              <span className="beacon" />
            </div>
            <div className="heroCopy">
              <button
                className="scoreTitle"
                onClick={() => show("Connection score")}
              >
                Connection score <Info size={15} />
              </button>
              <div className="score">
                {stats.score ?? "—"}
                <span>/ 100</span>
                <b className={stats.score < 75 ? "fair" : ""}>
                  <ChartNoAxesColumn size={16} strokeWidth={3} />
                  {grade(stats.score)}
                </b>
              </div>
              <div className="meta">
                <span>
                  <Wifi />
                  {demo ? "Home Wi-Fi" : name}
                </span>
                <span>
                  <Globe />
                  {demo
                    ? "Verizon Fios"
                    : browser
                      ? "Browser HTTPS"
                      : "ICMP ping"}
                </span>
                <span>
                  {demo ? (
                    <>
                      <MapPin />
                      Portland, OR
                    </>
                  ) : (
                    <>
                      <Radio />
                      {interval}s interval
                    </>
                  )}
                </span>
              </div>
            </div>
          </section>
        )}
        {page === "History" && (
          <Calendar {...{ now, rows: all, select, selected, limit }} />
        )}
        {page !== "Reports" ? (
          <Metrics
            rows={rows}
            stats={stats}
            browser={browser}
            onSelect={(i) => show(metricNames[i], i)}
          />
        ) : (
          <Report
            {...{
              rows,
              stats,
              events,
              start,
              end,
              mode,
              name,
              limit,
              download,
            }}
          />
        )}
        <div className="columns">
          <Chart {...chart} expand={() => show("Latency details")} />
          <Servers {...{ ids, last, browser, show }} />
        </div>
        {overview ? (
          !issue && (
            <section className="panel insight">
              <div>
                <span className="insightIcon">
                  <Zap size={19} />
                </span>
                <div>
                  <h2>{status}</h2>
                  <p>{advice}</p>
                </div>
              </div>
              <button className="text" onClick={() => navigate("Reports")}>
                View report <ArrowRight size={16} />
              </button>
            </section>
          )
        ) : (
          <Events {...{ events, limit, show }} />
        )}
        {overview && (
          <Stability
            rows={all}
            now={now}
            limit={limit}
            show={show}
            history={() => {
              change("24 hours");
              navigate("History");
            }}
          />
        )}
        <footer>
          <span>
            NetPulse ·{" "}
            {demo
              ? "Simulated data"
              : browser
                ? "Browser measurements"
                : "Local ping measurements"}
          </span>
          <span>
            {last
              ? "Last check " + clock(last[0], true)
              : "Waiting for samples"}
          </span>
        </footer>
      </main>
      {modal && (
        <Dialog title={title} close={close} wide={title === "Latency details"}>
          {title === "Monitoring mode" && (
            <>
              <p>
                Choose where readings come from. Each mode keeps its own
                history.
              </p>
              {["Demo", "Browser", "Ping"].map((m, i) => {
                const Icon = [Activity, Monitor, Router][i];
                return (
                  <button
                    key={m}
                    disabled={i === 2 && !ping}
                    className={"choice " + (m === mode ? "chosen" : "")}
                    onClick={() => switchMode(m)}
                  >
                    <Icon size={21} />
                    <div>
                      <b>{m} mode</b>
                      <p>
                        {
                          [
                            "Explore 30 days of simulated data. No network traffic.",
                            "Measure HTTPS response times from this browser. Sends requests to selected sites while this tab is open.",
                            ping
                              ? "Ping public DNS servers and your gateway from this machine."
                              : "Requires the local NetPulse server and the ping utility. See README for setup.",
                          ][i]
                        }
                      </p>
                    </div>
                    {m === mode && <Check size={18} />}
                  </button>
                );
              })}
              <p>
                Readings stay local for 30 days. In Ping mode, Settings lets you
                keep recording on this computer after closing the tab.
              </p>
            </>
          )}
          {title === "Settings" && (
            <>
              <button
                className="linkRow"
                onClick={() => show("Monitoring mode")}
              >
                Monitoring mode{" "}
                <span>
                  {mode} <ChevronRight size={16} />
                </span>
              </button>
              <button className="linkRow" onClick={() => show("Servers")}>
                Monitored servers{" "}
                <span>
                  {ids.length} targets <ChevronRight size={16} />
                </span>
              </button>
              {mode === "Ping" && ping && (
                <section className="recordOption">
                  <b>Background recording</b>
                  <p>
                    Continue checking these targets after closing the tab. Keep
                    the local server running. Readings stay in your home folder
                    for 30 days. Stop recording before changing targets or
                    interval.
                  </p>
                  <button
                    className="text"
                    onClick={() => control(recording ? "stop" : "start")}
                  >
                    {recording ? "Stop recording" : "Start recording"}
                  </button>
                </section>
              )}
              {!demo && (
                <label>
                  Network label
                  <input
                    maxLength={32}
                    value={name}
                    onChange={(e) => save({ name: e.target.value })}
                    onBlur={() => {
                      if (!name.trim()) save({ name: "My network" });
                    }}
                  />
                </label>
              )}
              <label>
                Live check interval
                <select
                  disabled={!!background}
                  value={interval}
                  onChange={(e) => save({ interval: +e.target.value })}
                >
                  {[10, 15, 30, 60].map((s) => (
                    <option key={s} value={s}>
                      {s} seconds
                    </option>
                  ))}
                </select>
              </label>
              <label>
                High latency alert
                <select
                  value={limit}
                  onChange={(e) => save({ limit: +e.target.value })}
                >
                  {[20, 50, 80, 100, 150, 200, 300, 500].map((s) => (
                    <option key={s} value={s}>
                      {s} ms
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Desktop alerts for live checks
                <input
                  type="checkbox"
                  checked={notify}
                  onChange={async (e) => {
                    if (!e.target.checked) return save({ notify: false });
                    if (
                      window.Notification &&
                      (await Notification.requestPermission()) === "granted"
                    )
                      save({ notify: true });
                    else show("Alerts unavailable");
                  }}
                />
              </label>
              <div className="bottom">
                <button
                  className="btn"
                  disabled={!!background}
                  onClick={() => {
                    pause(!paused);
                    close();
                  }}
                >
                  {paused ? <Play /> : <Pause />}
                  {paused ? "Resume" : "Pause"} monitoring
                </button>
                {!demo && (
                  <button
                    className="iconBtn danger"
                    aria-label="Delete history"
                    onClick={() => show("Clear history?")}
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
            </>
          )}
          {title === "Clear history?" && (
            <>
              <p>
                Delete{" "}
                {mode === "Ping"
                  ? "all background recordings on this server and Ping readings in this browser"
                  : "all Browser readings in this browser"}
                ? This cannot be undone. Monitoring will pause.
              </p>
              <button
                className="btn primary"
                onClick={async () => {
                  pause(true);
                  close();
                  try {
                    if (mode === "Ping")
                      syncStatus(await recordingRequest("clear"));
                    await persist(mode, null);
                    update([]);
                  } catch {
                    warn("Could not clear storage.");
                  }
                }}
              >
                Delete history
              </button>
            </>
          )}
          {title === "Alerts unavailable" && (
            <p>
              Allow notifications in this browser’s site settings and try again.
            </p>
          )}
          {title === "Notifications" && (
            <>
              <p>
                {demo ? "Simulated incidents" : mode + " incidents"} ·{" "}
                {selected ? date(selected) : "Last " + range}
              </p>
              <Events {...{ show, limit, events }} compact />
              <button
                className="text"
                onClick={() => {
                  close();
                  go("History");
                }}
              >
                View history <ArrowRight size={16} />
              </button>
            </>
          )}
          {title === "Servers" && (
            <>
              <p>
                {background
                  ? "Stop background recording before changing targets."
                  : "Choose at least one target. Changes apply to future checks in live modes."}
              </p>
              {hosts.map(([n, ip, url], i) => (
                <label key={n}>
                  <span className="host">
                    <Logo id={i} />
                    <span>
                      {n}
                      <small>{browser ? new URL(url).hostname : ip}</small>
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    disabled={
                      !!background || (ids.length === 1 && ids.includes(i))
                    }
                    checked={ids.includes(i)}
                    onChange={() => {
                      target(-1);
                      save({
                        ids: ids.includes(i)
                          ? ids.filter((n) => n !== i)
                          : [...ids, i].sort(),
                      });
                    }}
                  />
                </label>
              ))}
              <div className="bottom">
                <button className="btn primary" onClick={close}>
                  Done
                </button>
              </div>
            </>
          )}
          {title === "Connection score" && (
            <>
              <p>
                A NetPulse estimate for the selected time range. It starts at
                100 and subtracts points for slow or inconsistent connections.
              </p>
              {[
                "Average latency × 0.1",
                "Jitter × 0.6",
                metricNames[2] + " (%) × 3",
                "Missed rounds (%) × 2",
              ].map((s, i) => (
                <Detail key={s} label={s}>
                  −
                  {number(
                    [
                      stats.avg * 0.1,
                      stats.jitter * 0.6,
                      stats.loss * 3,
                      (100 - stats.uptime) * 2,
                    ][i],
                  )}
                </Detail>
              ))}
              <p>
                Rounded to the nearest point with a minimum of 0. A score of 90
                or more is excellent. This is a heuristic, not a speed test.
              </p>
            </>
          )}
          {metricNames.includes(title) && (
            <>
              <p>{descriptions[data]}</p>
              <Detail label={title}>
                {number(
                  [stats.avg, stats.jitter, stats.loss, stats.uptime][data],
                  2,
                )}{" "}
                {data < 2 ? "ms" : "%"}
              </Detail>
              {ids.map((i) => {
                const s = summary(rows, i);
                return (
                  <Detail key={i} label={hosts[i][0]}>
                    {number([s.avg, s.jitter, s.loss, s.uptime][data], 2)}{" "}
                    {data < 2 ? "ms" : "%"}
                  </Detail>
                );
              })}
            </>
          )}
          {title === "Target" && (
            <>
              <div className="host">
                <Logo id={data} />
                {hosts[data][0]} ·{" "}
                {browser ? new URL(hosts[data][2]).hostname : hosts[data][1]}
              </div>
              {Object.entries({
                avg: "Average latency",
                jitter: "Jitter",
                p95: "95th percentile",
                lost: "Failed checks",
                count: "Total probes",
              }).map(([key, label], i) => (
                <Detail key={key} label={label}>
                  {number(summary(rows, data)[key])}
                  {i < 3 ? " ms" : ""}
                </Detail>
              ))}
              <div className="bottom">
                <button
                  className="btn primary"
                  onClick={() => {
                    target(data);
                    show("Latency details");
                  }}
                >
                  Inspect latency <ArrowUpRight />
                </button>
              </div>
            </>
          )}
          {title === "Latency details" && (
            <>
              <Chart {...chart} />
              <p>
                Each point shows the highest round latency in its time bucket.
                Red marks indicate failed rounds. P95 is the latency at or below
                which 95% of successful rounds fell.
              </p>
            </>
          )}
          {title === "Hour summary" && (
            <Hour bin={data}>
              <Events events={data.events} show={show} />
            </Hour>
          )}
          {title === "Incident" && (
            <Replay
              event={data}
              rows={all}
              limit={limit}
              download={(points) =>
                exportFile(
                  toCSV(points, mode),
                  "NetPulse-incident-" + data.start + ".csv",
                )
              }
            />
          )}
          {title === "Connection test" && test && (
            <>
              <p>
                {demo ? "Simulated test" : mode + " mode"} · {ids.length}{" "}
                servers · {test.readings.length} of 5 rounds
              </p>
              {demo && (
                <button
                  className="text"
                  onClick={() => {
                    close();
                    switchMode("Browser");
                  }}
                >
                  Start live browser checks <ArrowRight size={15} />
                </button>
              )}
              <progress max="5" value={test.readings.length} />
              <h3>
                {test.error
                  ? "Local ping server unavailable"
                  : test.running
                    ? "Checking reachability…"
                    : diagnose(test.readings.at(-1), limit)[0]}
              </h3>
              {!test.running && !test.error && (
                <p>{diagnose(test.readings.at(-1), limit)[1]}</p>
              )}
              {ids.map((i) => {
                const s = summary(test.readings, i);
                return (
                  <Detail label={hosts[i][0]} key={i}>
                    {s.count
                      ? s.up
                        ? number(s.avg) + " ms · " + s.up + "/" + s.count
                        : "No response"
                      : "…"}
                  </Detail>
                );
              })}
              {!test.running && !test.error && (
                <div className="results">
                  <Detail label="Jitter">{number(testStats.jitter)} ms</Detail>
                  <Detail label="Failed probes">
                    {testStats.lost} / {testStats.count}
                  </Detail>
                  <h3>Real-time applications</h3>
                  {[
                    ["Online gaming", 60, 15],
                    ["Video calls", 150, 30],
                  ].map(([label, ms, j]) => (
                    <Detail key={label} label={label}>
                      {testStats.lost
                        ? "Check losses"
                        : testStats.avg <= ms && testStats.jitter <= j
                          ? "Ready"
                          : "Delay risk"}
                    </Detail>
                  ))}
                  <p>
                    Estimates use average delay and jitter limits of 60 / 15 ms
                    for games and 150 / 30 ms for calls. Bandwidth and routes
                    may differ.
                  </p>
                </div>
              )}
              {mode === "Ping" && test.readings.at(-1)?.length > 5 && (
                <Detail label="Gateway (latest)">
                  {test.readings.at(-1)[5] === null
                    ? "No response"
                    : test.readings.at(-1)[5] + " ms"}
                </Detail>
              )}
              <div className="bottom">
                <button className="btn" onClick={close}>
                  {test.running ? "Cancel" : "Done"}
                </button>
                {!test.running && (
                  <button className="btn primary" onClick={runTest}>
                    <RefreshCw />
                    Run again
                  </button>
                )}
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
