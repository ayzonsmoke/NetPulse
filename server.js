// Optional loopback-only companion. Targets never come from a user-provided address.
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { isIPv4 } from "node:net";
import { Recorder } from "./recorder.js";
import { hosts } from "./engine.js";
const run = promisify(execFile);
const win = process.platform === "win32",
  mac = process.platform === "darwin";
async function gateway() {
  try {
    let ip;
    if (win)
      ip = (await run("route", ["print", "-4"])).stdout.match(
        /0\.0\.0\.0\s+0\.0\.0\.0\s+([.\d]+)/,
      )?.[1];
    else if (mac)
      ip = (await run("route", ["-n", "get", "default"])).stdout.match(
        /gateway:\s+([.\d]+)/,
      )?.[1];
    else {
      const hex = (await readFile("/proc/net/route", "utf8")).match(
        /^\S+\s+00000000\s+([\dA-F]{8})/im,
      )?.[1];
      if (hex) ip = Buffer.from(hex, "hex").reverse().join(".");
    }
    if (isIPv4(ip)) return ip;
  } catch {}
}
async function ping(ip) {
  try {
    const { stdout } = await run("ping", [win ? "-n" : "-c", "1", ip], {
      timeout: 4000,
      env: { ...process.env, LC_ALL: "C" },
    });
    const m = stdout.match(
      win ? /([=<])\s*([\d.,]+)\s*ms/i : /time([=<])\s*([\d.,]+)\s*ms/i,
    );
    return m ? (m[1] === "<" ? 0.5 : Number(m[2].replace(",", "."))) : null;
  } catch {
    return null;
  }
}
const available = (await ping("127.0.0.1")) !== null;
const port = Number(process.env.NETPULSE_PORT || 3000);
let busy = false;
async function probe(ids) {
  const router = await gateway();
  const targets = hosts.map((h) => h[1]);
  if (router) targets.push(router);
  return Promise.all(
    targets.map((ip, i) => (i === 4 || ids.includes(i) ? ping(ip) : -1)),
  );
}
const recorder = new Recorder(probe);
const status = () =>
  JSON.stringify({
    available,
    recording: recorder.active,
    fault: recorder.fault,
  });
const types = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  png: "image/png",
  svg: "image/svg+xml",
  woff2: "font/woff2",
  ico: "image/x-icon",
};
createServer(async (req, res) => {
  const send = (status, data = "", type = "application/json") => {
    res.writeHead(status, {
      "Content-Type": type,
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
    });
    res.end(data);
  };
  if (!["localhost:" + port, "127.0.0.1:" + port].includes(req.headers.host))
    return send(403);
  try {
    if (req.url === "/api/status") return send(200, status());
    if (req.url === "/api/recording") {
      if (req.method !== "POST" || req.headers["x-netpulse"] !== "1")
        return send(403);
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 180) return send(400);
      }
      try {
        const { action, ids, interval, since } = JSON.parse(body);
        if (action === "read" && Number.isSafeInteger(since) && since >= 0)
          return send(200, JSON.stringify(await recorder.read(since)));
        if (action === "start" && available)
          await recorder.start(ids, interval);
        else if (action === "stop") recorder.stop();
        else if (action === "clear") await recorder.clear();
        else return send(400);
        return send(200, status());
      } catch {
        return send(409);
      }
    }
    if (req.url === "/api/ping") {
      if (
        !available ||
        req.method !== "POST" ||
        req.headers["x-netpulse"] !== "1" ||
        busy
      )
        return send(403);
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 10) return send(400);
      }
      if (!/^[0-3](,[0-3]){0,3}$/.test(body) || busy) return send(400);
      busy = true;
      try {
        const times = await probe(body.split(",").map(Number));
        return send(200, JSON.stringify(times));
      } finally {
        busy = false;
      }
    }
    const file = req.url === "/" ? "/index.html" : req.url.split("?")[0];
    const mime = types[file.split(".").pop()];
    if (!mime || !/^\/(assets\/)?[\w.-]+$/.test(file)) return send(404);
    send(200, await readFile(new URL("./dist" + file, import.meta.url)), mime);
  } catch {
    send(404);
  }
}).listen(port, "127.0.0.1", () =>
  console.log(
    "NetPulse → http://127.0.0.1:" + port,
    "• ICMP",
    available ? "ready" : "unavailable",
  ),
);
