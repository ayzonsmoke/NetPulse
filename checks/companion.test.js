import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { once } from "node:events";
import { join } from "node:path";
import { tmpdir } from "node:os";
test(
  "loopback companion restricts targets and parses controlled ping output",
  { skip: process.platform === "win32", timeout: 20000 },
  async (t) => {
    const path = await mkdtemp(join(tmpdir(), "netpulse-"));
    t.after(() => rm(path, { recursive: true, force: true }));
    await writeFile(
      join(path, "ping"),
      '#!/bin/sh\ncase "$3" in\n  8.8.8.8) exit 1;;\n  *) echo "64 bytes from $3: icmp_seq=1 ttl=56 time=12.3 ms";;\nesac\n',
      { mode: 0o700 },
    );
    const port = 31871;
    const child = spawn(process.execPath, ["server.js"], {
      env: {
        ...process.env,
        NETPULSE_PORT: port,
        HOME: path,
        PATH: path + ":" + process.env.PATH,
      },
    });
    t.after(() => {
      child.kill();
    });
    await once(child.stdout, "data");
    const base = "http://127.0.0.1:" + port;
    const check = (body, headers = { "X-NetPulse": "1" }) =>
      fetch(base + "/api/ping", { method: "POST", body, headers });
    assert.equal(
      (await (await fetch(base + "/api/status")).json()).available,
      true,
    );
    assert.equal((await check("1.2.3.4")).status, 400);
    assert.equal((await check("1", {})).status, 403);
    const times = await (await check("0,1,3")).json();
    assert.deepEqual(times.slice(0, 4), [12.3, null, -1, 12.3]);
    const command = (action, data = {}) =>
      fetch(base + "/api/recording", {
        method: "POST",
        headers: { "X-NetPulse": "1" },
        body: JSON.stringify({ action, ...data }),
      });
    const read = async (since = 0) => (await command("read", { since })).json();
    assert.equal(
      (await command("start", { interval: 1, ids: [0] })).status,
      409,
    );
    assert.equal(
      (await command("start", { interval: 10, ids: [4] })).status,
      409,
    );
    assert.deepEqual(await read(), []);
    const config = { interval: 10, ids: [0, 1, 3] };
    assert.deepEqual(
      (await (await command("start", config)).json()).recording,
      config,
    );
    assert.equal((await command("start", config)).status, 409);
    // No browser or incoming requests during the next recording interval.
    await new Promise((resolve) => setTimeout(resolve, 10600));
    const rows = await read();
    assert.equal(rows.length, 2);
    assert.deepEqual(rows[1].slice(1, 5), [12.3, null, -1, 12.3]);
    assert.deepEqual(await read(rows[0][0]), [rows[1]]);
    assert.equal((await (await command("stop")).json()).recording, null);
    assert.deepEqual(await read(), rows);
    await command("clear");
    assert.deepEqual(await read(), []);
  },
);
