import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  CircleCheck,
  CircleAlert,
} from "lucide-react";
import { clock, date, number } from "./Charts.jsx";
import {
  diagnose,
  hosts,
  incidentWindow,
  timeline,
  summary,
  hour,
} from "./engine.js";

function duration(ms) {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return seconds + "s";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes + "m " + (seconds % 60) + "s";
  return Math.floor(minutes / 60) + "h " + (minutes % 60) + "m";
}
export function Stability({ rows, now, limit, show, history }) {
  const bins = useMemo(() => timeline(rows, now, limit), [rows, now, limit]);
  const [index, select] = useState(null);
  const bin = bins[index];
  return (
    <section className="panel stability">
      <div className="sectionHead">
        <h2>
          Connection history <span>Last 24 hours</span>
        </h2>
        <button className="text" onClick={history}>
          View history <ArrowRight size={15} />
        </button>
      </div>
      <div className="hours" onPointerLeave={() => select(null)}>
        {bins.map((b, i) => (
          <button
            key={i}
            aria-label={
              clock(b.start) +
              " · " +
              b.rows.length +
              " checks · " +
              b.events.length +
              " incidents"
            }
            className={"hour " + b.level}
            disabled={!b.rows.length}
            onClick={() => show("Hour summary", b)}
            onFocus={() => select(i)}
            onBlur={() => select(null)}
            onPointerEnter={() => select(i)}
          >
            <i />
            <i />
            <i />
            <i />
          </button>
        ))}
        {bin && (
          <div
            className="hourTip"
            style={{
              left:
                Math.min(85, Math.max(15, ((index + 0.5) / 24) * 100)) + "%",
            }}
          >
            {clock(bin.start)} – {clock(bin.start + hour)} ·{" "}
            {bin.rows.length ? bin.events.length + " incidents" : "No checks"}
          </div>
        )}
      </div>
      <div className="timeScale">
        {[24, 18, 12, 6, 0].map((i) => (
          <span key={i}>{i ? clock(now - hour * i) : "Now"}</span>
        ))}
      </div>
      <div className="key">
        {[
          ["ok", "Stable"],
          ["slow", "Degraded"],
          ["down", "Outage"],
          ["empty", "No data"],
        ].map(([k, v]) => (
          <span key={k}>
            <i className={"dot " + k} />
            {v}
          </span>
        ))}
      </div>
    </section>
  );
}
export function Hour({ bin, children }) {
  const s = summary(bin.rows);
  return (
    <>
      <p>
        {date(bin.start)} · {clock(bin.start)} – {clock(bin.start + hour)}
      </p>
      <div className="quick">
        {[
          ["Checks", s.rounds],
          ["Latency", s.avg == null ? "—" : number(s.avg) + " ms"],
          ["Uptime", number(s.uptime, 2) + "%"],
        ].map(([k, v]) => (
          <div key={k}>
            {k}
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      {children}
    </>
  );
}
function level(v, limit) {
  return v === -1 || v === undefined
    ? "empty"
    : v === null
      ? "down"
      : v > limit
        ? "slow"
        : "ok";
}
function strip(rows, i, limit) {
  const ranks = ["empty", "ok", "slow", "down"];
  const bins = Array(Math.min(rows.length, 100)).fill(0);
  rows.forEach((r, k) => {
    const j = Math.floor((k * bins.length) / rows.length);
    bins[j] = Math.max(bins[j], ranks.indexOf(level(r[i], limit)));
  });
  return bins.map((v) => ranks[v]);
}
export function Replay({ event: selection, rows, limit, download }) {
  const context = useMemo(
    () => incidentWindow(rows, selection, limit),
    [rows, selection, limit],
  );
  const [position, move] = useState(null);
  const tracks = useMemo(
    () =>
      context
        ? [...hosts.map((h) => h[0]), "Gateway"].map((name, i) => ({
            name,
            bars: strip(context.rows, i + 1, limit),
          }))
        : [],
    [context, limit],
  );
  if (!context) return <p>This incident has left the selected range.</p>;
  const { from, to, recovered, event } = context;
  const points = context.rows;
  const index = Math.min(position ?? from, points.length - 1);
  const current = points[index];
  const [state, advice] = diagnose(current, limit);
  const x = ((index + 0.5) / points.length) * 100;
  const focus = index < from ? "Before" : index > to ? "After" : "During";
  const span = recovered
    ? duration(recovered - event.start)
    : event.count > 1
      ? "≥ " + duration(event.end - event.start)
      : "Unknown";
  return (
    <div className="replay">
      <div className="replayHead">
        <span className="tag">{event.kind}</span>
        {date(event.start)} · {clock(event.start, true)}
        <span>
          {event.count} {event.count === 1 ? "check" : "checks"}
        </span>
      </div>
      <div className="quick">
        <div>
          First affected<strong>{clock(event.start, true)}</strong>
        </div>
        <div>
          First stable
          <strong>{recovered ? clock(recovered, true) : "Unconfirmed"}</strong>
        </div>
        <div>
          Observed span<strong>{span}</strong>
        </div>
      </div>
      <p>Step through nearby checks to see which destinations responded.</p>
      <div className="transport">
        <button
          className="iconBtn"
          aria-label="Previous check"
          disabled={!index}
          onClick={() => move(index - 1)}
        >
          <ChevronLeft />
        </button>
        <span>
          {focus} · {clock(current[0], true)}
        </span>
        <button
          className="iconBtn"
          aria-label="Next check"
          disabled={index === points.length - 1}
          onClick={() => move(index + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="tracks">
        {tracks.map(({ name, bars }, i) => {
          const n = current[i + 1];
          return bars.every((b) => b === "empty") ? null : (
            <div key={name} className="track">
              <strong>{name}</strong>
              <div
                className="bars"
                onPointerDown={(e) => {
                  const b = e.currentTarget.getBoundingClientRect();
                  move(
                    Math.max(
                      0,
                      Math.min(
                        points.length - 1,
                        Math.floor(
                          ((e.clientX - b.left) / b.width) * points.length,
                        ),
                      ),
                    ),
                  );
                }}
              >
                {bars.map((c, j) => (
                  <i key={j} className={c} />
                ))}
                <em style={{ left: x + "%" }} />
              </div>
              <span>
                {n === null ? "Failed" : n >= 0 ? number(n) + " ms" : "—"}
              </span>
            </div>
          );
        })}
        <div className="track">
          <span />
          <input
            aria-label="Inspection point"
            type="range"
            min={0}
            max={points.length - 1}
            value={index}
            onChange={(e) => move(+e.target.value)}
          />
          <span />
        </div>
      </div>
      <div className="key">
        <span>
          <i className="dot ok" />
          Reply
        </span>
        <span>
          <i className="dot slow" />
          Slow
        </span>
        <span>
          <i className="dot down" />
          Failed
        </span>
      </div>
      <div className="diagnosis">
        {state === "Connection stable" ? (
          <CircleCheck size={19} />
        ) : (
          <CircleAlert size={19} />
        )}
        <div>
          <b>{state}</b>
          <p>{advice}</p>
        </div>
      </div>
      <div className="bottom">
        <button className="text" onClick={() => move(from)}>
          Jump to start
        </button>
        <button className="btn" onClick={() => download(points)}>
          <Download size={16} />
          Export checks
        </button>
      </div>
    </div>
  );
}
