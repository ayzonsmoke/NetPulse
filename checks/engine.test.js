import test from "node:test";
import assert from "node:assert/strict";
import {
  incidents,
  summary,
  value,
  diagnose,
  examples,
  hour,
  toCSV,
  grade,
} from "../engine.js";
test("distinguishes a failed check, disabled target, and unreachable round", () => {
  const rows = [
    [0, 10, 20, -1, -1, 1],
    [5000, null, 25, -1, -1, 1],
    [10000, null, null, -1, -1, 1],
  ];
  const s = summary(rows);
  assert.equal(s.count, 6);
  assert.equal(s.avg, 20);
  assert.equal(s.jitter, 10);
  assert.equal(s.loss, 50);
  assert.equal(s.up, 2);
  assert.equal(s.p95, 25);
  assert.equal(summary(rows, 2).score, null);
  assert.equal(value(rows[2]), null);
  assert.equal(summary(rows, 0).avg, 10);
  assert.equal(grade(summary([]).score), "No data");
  assert.equal(summary(rows.slice(-1)).score, 0);
  assert.equal(diagnose(rows[2], 80)[0], "Gateway responds");
  assert.equal(
    diagnose([1, null, null, null, null, null], 80)[0],
    "Gateway unreachable",
  );
  assert.match(toCSV(rows, "Ping"), /failed,25,disabled,disabled,1/);
});
test("groups consecutive incidents and excludes unsampled gaps", () => {
  const rows = [
    [0, 90],
    [5000, 120],
    [10000, 20],
    [20000, 100],
    [400000, 130],
  ];
  assert.deepEqual(
    incidents(rows, 80).map((e) => e.count),
    [1, 1, 2],
  );
  assert.equal(summary(rows.slice(-2)).jitter, null);
  assert.equal(summary(rows).uptime, 100);
});
test("demo is reproducible, supports filtering, and contains outages", () => {
  const t = 1786000000000;
  const rows = examples(t, [0, 2]);
  assert.equal(rows.at(-1)[2], -1);
  assert.equal(incidents(rows.slice(-240), 80).length, 0);
  assert.ok(incidents(rows, 80).some((e) => e.kind === "Outage"));
  assert.ok(rows[0][0] <= t - 720 * hour);
});

import { incidentWindow, timeline } from "../engine.js";
import { mergeRows } from "../storage.js";
test("recovery needs a nearby healthy check, not a gap or another fault", () => {
  const rows = [
    [0, 8, 10],
    [10000, null, null],
    [20000, null, null],
    [30000, 9, 11],
  ];
  const event = incidents(rows, 80)[0];
  const window = incidentWindow(rows, event, 80);
  assert.equal(window.from, 1);
  assert.equal(window.to, 2);
  assert.equal(window.recovered, 30000);
  assert.equal(
    incidentWindow([...rows.slice(0, 3), [200000, 10, 11]], event, 80)
      .recovered,
    null,
  );
  assert.equal(
    incidentWindow([...rows.slice(0, 3), [30000, 300, 200]], event, 80)
      .recovered,
    null,
  );
  const bins = timeline(rows, 30000, 80);
  assert.equal(bins[0].level, "empty");
  assert.equal(bins.at(-1).level, "down");
});
test("timestamp merge prevents duplicates, retains manual tests and prunes stale data", () => {
  assert.deepEqual(
    mergeRows(
      [
        [1, 5],
        [8, 2],
      ],
      [
        [12, 10],
        [8, 2],
      ],
      5,
    ),
    [
      [8, 2],
      [12, 10],
    ],
  );
});
