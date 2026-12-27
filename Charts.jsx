import React, { useState, useMemo, useId } from "react";
import {
  ChevronDown,
  Maximize2,
  Activity,
  AudioLines,
  ArrowDownUp,
  Clock3,
  Info,
  ArrowDown,
  ArrowUp,
  Minus,
} from "lucide-react";
import { day, hosts, value, summary } from "./engine.js";
export function number(n, d = 1) {
  return n == null ? "—" : +n.toFixed(d);
}
export function clock(ts, sec = false) {
  return new Date(ts).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: sec ? "2-digit" : undefined,
  });
}
export function date(ts) {
  return new Date(ts).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
export function Dropdown({ label, children, className = "", title }) {
  const [open, toggle] = useState(false);
  return (
    <div
      className={"dropdown " + className}
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
      }}
    >
      <button
        aria-label={title}
        className="btn"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        {label}
        <ChevronDown size={15} />
      </button>
      {open && (
        <div
          className="menu"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggle(false)}
        >
          {children}
        </div>
      )}
    </div>
  );
}
function Spark({ series, color, index }) {
  const uid = useId();
  let data = series.filter((x) => x != null);
  if (data.length < 2) return null;
  const min = Math.min(...data),
    range = Math.max(...data) - min || 1;
  if (index === 3)
    return (
      <svg
        className="spark"
        viewBox="0 0 102 44"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {data.map((n, i) => (
          <rect
            key={i}
            rx=".8"
            width={66 / data.length}
            height={Math.max(2, n * 0.31)}
            x={(i * 102) / data.length}
            y={39 - Math.max(2, n * 0.31)}
            fill={n === 100 ? color : "#f69b39"}
            opacity=".85"
          />
        ))}
      </svg>
    );
  const p = data.map((n, i) => [
    (100 * i) / (data.length - 1),
    index === 2 ? 32 - Math.min(n, 100) * 0.29 : 34 - (29 * (n - min)) / range,
  ]);
  let line = "M" + p[0];
  p.slice(1).forEach(([x, y], i) => {
    let mid = (p[i][0] + x) / 2;
    line +=
      " C" + mid + "," + p[i][1] + " " + mid + "," + y + " " + x + "," + y;
  });
  return (
    <svg
      className="spark"
      viewBox="0 0 104 44"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={uid} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={line + " L100,44 0,44 Z"} fill={"url(#" + uid + ")"} />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="1.9"
        vectorEffect="non-scaling-stroke"
        strokeLinecap="round"
      />
      <circle cx="100" cy={p.at(-1)[1]} r="2.4" fill={color} />
    </svg>
  );
}
export const metrics = ["Latency", "Jitter", "Packet loss", "Uptime"];
export function Metrics({ stats, rows, browser, onSelect }) {
  const data = useMemo(() => {
    let parts = [];
    const step = Math.max(1, Math.ceil(rows.length / 36));
    for (let i = 0; i < rows.length; i += step)
      parts.push(summary(rows.slice(i, i + step)));
    return parts;
  }, [rows]);
  return (
    <section className="cards">
      {[Activity, AudioLines, ArrowDownUp, Clock3].map((Icon, i) => {
        const color = ["#ff6527", "#8a5cf6", "#178cf2", "#0bb384"][i],
          k = ["avg", "jitter", "loss", "uptime"][i];
        return (
          <button
            key={i}
            className="metric panel"
            style={{ "--color": color }}
            onClick={() => onSelect(i)}
          >
            <div className="metricTitle">
              <span>
                <Icon size={18} strokeWidth={2.2} />
              </span>
              {i === 2 && browser ? "Probe loss" : metrics[i]}
              <Info size={14} />
            </div>
            <div className="metricBody">
              <div>
                {number(stats[k], i > 1 ? 2 : 1)}
                <small>{i > 1 ? "%" : "ms"}</small>
              </div>
              <Spark index={i} color={color} series={data.map((s) => s[k])} />
            </div>
          </button>
        );
      })}
    </section>
  );
}
export function Chart({ rows, start, end, server, setServer, ids, expand }) {
  const stats = useMemo(() => summary(rows, server), [rows, server]);
  const [hover, focus] = useState(null),
    uid = useId();
  const points = useMemo(() => {
    const bins = new Map();
    for (const row of rows) {
      if (server !== -1 && row[server + 1] === -1) continue;
      const x = Math.round((240 * (row[0] - start)) / Math.max(1, end - start));
      const y = value(row, server);
      const old = bins.get(x);
      if (!old || y === null || (old.y !== null && old.y < y))
        bins.set(x, { x, y, t: row[0] });
    }
    return [...bins.values()];
  }, [rows, server, start, end]);
  const max = stats.max || 20;
  const step =
    [
      5, 7.5, 10, 15, 20, 25, 40, 50, 75, 100, 150, 200, 250, 500, 1000, 2000,
      5000,
    ].find((v) => v * 4 >= max) || Math.ceil(max / 4);
  const Y = (y) => 200 - ((y ?? 0) * 50) / step;
  let paths = [];
  for (const [i, p] of points.entries()) {
    if (p.y === null) continue;
    if (
      !i ||
      points[i - 1].y === null ||
      p.t - points[i - 1].t > Math.max(125000, (end - start) / 100)
    )
      paths.push("M" + p.x * 4 + "," + Y(p.y));
    else paths[paths.length - 1] += " L" + p.x * 4 + "," + Y(p.y);
  }
  const last = points.at(-1);
  const active = points[hover];
  const label = (t) => (end - start > day ? date(t) : clock(t));
  return (
    <section className="panel chart">
      <div className="sectionHead">
        <h2>Latency over time</h2>
        <div className="actions">
          <Dropdown
            className="small"
            label={
              <>
                <i className="orange dot" />
                {server === -1 ? "All servers" : hosts[server][0]}
              </>
            }
          >
            {[-1, ...ids].map((i) => (
              <button
                key={i}
                className={server === i ? "selected" : ""}
                onClick={() => setServer(i)}
              >
                {i === -1 ? "All servers" : hosts[i][0]}
              </button>
            ))}
          </Dropdown>
          {expand && (
            <button
              aria-label="Expand chart"
              className="iconBtn"
              onClick={expand}
            >
              <Maximize2 size={17} />
            </button>
          )}
        </div>
      </div>
      <div
        className="plot"
        aria-label="Latency graph. Use arrow keys to inspect points"
        tabIndex={0}
        onPointerMove={(e) => {
          if (!points.length) return;
          const b = e.currentTarget.getBoundingClientRect(),
            x = ((e.clientX - b.left) / b.width) * 240;
          focus(
            points.reduce(
              (a, v, i) =>
                Math.abs(v.x - x) < Math.abs(points[a].x - x) ? i : a,
              0,
            ),
          );
        }}
        onPointerLeave={() => focus(null)}
        onBlur={() => focus(null)}
        onKeyDown={(e) => {
          if (e.key.startsWith("Arrow")) {
            e.preventDefault();
            focus(
              Math.min(
                points.length - 1,
                Math.max(
                  0,
                  (hover ?? points.length) + (e.key === "ArrowLeft" ? -1 : 1),
                ),
              ),
            );
          }
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="grid" style={{ bottom: i * 25 + "%" }}>
            <span>{i * step} ms</span>
          </div>
        ))}
        <svg className="trace" viewBox="0 0 960 200" preserveAspectRatio="none">
          <defs>
            <linearGradient id={uid} x2="0" y2="1">
              <stop stopColor="#ff7738" stopOpacity=".30" />
              <stop offset="1" stopColor="#ff7738" stopOpacity=".025" />
            </linearGradient>
          </defs>
          {paths.map((p, i) => {
            const a = p.slice(1).split(",")[0],
              b = p.split(/L|M/).at(-1).split(",")[0];
            return (
              <g key={i}>
                <path
                  fill={"url(#" + uid + ")"}
                  d={p + " L" + b + ",200 " + a + ",200Z"}
                />
                <path
                  fill="none"
                  stroke="#ff6827"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  strokeWidth="2.1"
                  d={p}
                />
              </g>
            );
          })}
        </svg>
        {points.map((p, i) =>
          p.y === null ? (
            <i className="miss" key={i} style={{ left: p.x / 2.4 + "%" }} />
          ) : null,
        )}
        {!points.length && (
          <div className="emptyPlot">Waiting for measurements</div>
        )}
        {last && last.y !== null && (
          <i
            className="point"
            style={{ left: last.x / 2.4 + "%", top: Y(last.y) / 2 + "%" }}
          />
        )}
        {Array.from({ length: 7 }, (_, i) => (
          <span
            key={i}
            className={i % 2 ? "tick odd" : "tick"}
            style={{ left: (i * 100) / 6 + "%" }}
          >
            {label(start + ((end - start) * i) / 6)}
          </span>
        ))}
        {active && (
          <div className="cross" style={{ left: active.x / 2.4 + "%" }}>
            <i className="point" style={{ top: Y(active.y) / 2 + "%" }} />
            <div
              className="tooltip"
              style={active.x > 135 ? { right: 8 } : { left: 8 }}
            >
              {date(active.t)} · {clock(active.t, true)}
              <strong>
                {active.y === null ? "No response" : number(active.y) + " ms"}
              </strong>
            </div>
          </div>
        )}
      </div>
      <div className="stats">
        {[
          ["Avg", stats.avg, Minus],
          ["Min", stats.min, ArrowDown],
          ["Max", stats.max, ArrowUp],
          ["P95", stats.p95, Activity],
        ].map(([label, n, Icon]) => (
          <span key={label}>
            <Icon size={14} />
            {label} <b>{number(n)} ms</b>
          </span>
        ))}
      </div>
    </section>
  );
}
