# NetPulse

**[Try the interactive demo](https://ayzonsmoke.github.io/NetPulse/)** · https://ayzonsmoke.github.io/NetPulse/

The demo starts with simulated data. Local ICMP ping and background recording require the downloaded app.

A network stability monitor for the moments when a fast speed test fails to explain a bad call. Compare destinations, inspect individual outages and export the readings behind a report.

[Download the latest build](https://github.com/ayzonsmoke/NetPulse/releases/latest) · [Run from source](#run-from-source) · [Background recording](#leave-the-tab-closed)

[![Try NetPulse with simulated data](docs/dashboard.jpg)](https://ayzonsmoke.github.io/NetPulse/)

## Run the downloaded app

Choose the **NetPulse-1.1.0.zip** asset on the [release page](https://github.com/ayzonsmoke/NetPulse/releases/tag/v1.1.0). It includes the production build. GitHub’s automatic source archives require the build steps below. Install [Node.js](https://nodejs.org/) 22.13 or newer (24 LTS recommended), extract the folder, then run this command in it.

```sh
node server.js
```

Open [127.0.0.1:3000](http://127.0.0.1:3000) and select **Demo mode** at the top to change measurement sources. The built app needs no npm install. Stop the server with Ctrl+C. To use a different port, set the NETPULSE_PORT environment variable.

## Run from source

Install Node.js 24 LTS and Git, then run the following commands.

```sh
git clone https://github.com/ayzonsmoke/NetPulse.git
cd NetPulse
npm ci
npm run build
npm start
```

Open [the local dashboard](http://127.0.0.1:3000) in your browser. The server listens on your computer’s loopback interface. Choose Ping mode to enable local diagnostics.

## Find an interruption

1. Explore **Last 24 hours → History** in Demo mode. Click an incident for individual responses and troubleshooting suggestions.
2. Switch to **Browser** or **Ping**. Keep one tab open for regular monitoring. Each mode has its own history. Select the sliders beside **Monitored servers** to change probes, or open Settings to set a check interval, threshold and desktop notifications.
3. **Run test** collects five rounds for a short diagnostic. Browser and Ping tests enter that mode's history even when periodic monitoring is paused. Gaming and calling indicators are rough delay and jitter estimates. Actual servers, bandwidth and load matter.
4. Use **History** to select a day or range. Inspect peaks by hovering, touching or using the arrow keys on the plot. Select a server to inspect its response times.
5. In **Reports**, export the full selected range to CSV or print to PDF. CSV times use UTC. Screen times are local. For a long incident list, use **Show more** before printing. Report totals include all sampled targets. The chart can be filtered separately.

## Explore an incident

Use the 24-hour timeline below the overview to open an hour. The color shows its most severe observed condition, so a red block can represent a single interrupted check. Gray means no samples. Select an incident to step through the affected checks, including up to six nearby readings on each side. Use the slider, arrow buttons or a server track. **Export checks** saves that window as CSV.

The observed span runs from the first affected check to the first nearby healthy check. Missing evidence leaves recovery unconfirmed. If the next sample is more than 125 seconds away, NetPulse treats it as a gap. This is sampled evidence, so the actual start and recovery times can differ. A change of incident type also ends an event.

## Leave the tab closed

Run `node server.js`, select **Ping mode**, choose your targets and interval, then open **Settings → Start recording**. You can close the browser while the computer stays awake and the Node process runs. Background recording keeps its original settings even if you change dashboard modes. Reopen the local dashboard in Ping mode to see the recorded checks alongside manual readings. Desktop alerts still require an open tab.

Use **Stop recording** to return to regular tab monitoring. Stopping the server also ends the recording session. Restarting the server preserves readings and requires a fresh opt-in to background recording. The server stores time and probe results in `~/.netpulse/history.sqlite` under your home directory. Local browsers using the same server share this history. Readings older than 30 days are pruned on access and writes. **Settings → Delete history** in Ping mode stops recording and deletes server recordings and this browser's Ping history. Other browsers retain their own foreground history.

## Night theme

Select the moon in the header to switch to an illustrated night panorama. Your preference stays on this browser. Printing keeps the report on white paper.

[![NetPulse night theme](docs/night.jpg)](https://ayzonsmoke.github.io/NetPulse/)

## Where readings come from

| Mode | Measurement | Interpretation |
| --- | --- | --- |
| Demo | 30 days of generated samples | Fictional network, provider, location, tests and events. No external probes. |
| Browser | Parallel HTTPS GET requests from your browser to small Cloudflare, Google, Quad9 and OpenDNS endpoints | Time to a fetch response includes browser, connection setup, server and network costs. A response counts even if its HTTP status is an error because cross-origin responses are opaque. Blockers, certificate errors and browser policies can cause failures. |
| Ping | System ping to fixed public DNS addresses and, when detected, the default IPv4 gateway | ICMP echo round-trip time. Routers and remote services can filter or deprioritize it. ICMP success does not test DNS resolution. |

Ping mode needs the local server and a working system ping command. It checks loopback on startup and hides access if that fails. Windows and macOS usually include ping. Debian and Ubuntu provide it through iputils-ping. The preview and Vite development server support Demo and Browser modes. The local server binds only to IPv4 loopback and accepts fixed destination indices. It never accepts an arbitrary host to ping.

If the gateway and all remote checks fail, try Ethernet or check your router. If the gateway replies but all remote checks fail, inspect the modem, provider status and firewall rules. One failing target can indicate a route or service issue. These are clues. No single probe establishes the cause.

## Measurement notes

- The default pause between rounds is 15 seconds. Probes time out after four seconds. Closing the tab stops regular checks unless you explicitly start background recording. Sleep, background throttling and browser permissions can affect coverage and alerts. This version runs in the browser without a native tray service.
- **Latency** averages successful target timings within each round, then averages the successful rounds. Gateway readings are diagnostic only. P95 uses the nearest rank. The chart retains the peak per bucket, with failed rounds taking priority. Statistics use the original samples.
- **Jitter** averages absolute changes in successive round latencies. Failed rounds or gaps of at least 125 seconds break the sequence. This is round-trip variation, distinct from standardized one-way IP delay variation.
- **Loss** divides unanswered probes by attempted probes. Browser mode labels it probe loss. **Uptime** counts sampled rounds with at least one external reply. Gaps carry no weight. A partial failure can coexist with 100% uptime.
- **Score** rounds and clamps 100 − 0.1 × latency in ms − 0.6 × jitter in ms − 3 × loss in percentage points − 2 × missed rounds in percentage points. Missing jitter contributes zero. The result is a NetPulse heuristic. Threshold changes reclassify historical incidents.
- Foreground readings reside in IndexedDB for each origin and mode. Old readings are pruned on access and writes after 30 days. Settings stay in local storage. The network label is descriptive and does not separate histories. Clear a mode from Settings before moving to another network if needed. Live probes expose your address to selected targets. Browser probes omit credentials and referrer. No analytics or upload service is included.

### Research references

- [RFC 2680, loss metric](https://www.rfc-editor.org/rfc/rfc2680) and [RFC 5481, delay variation](https://www.rfc-editor.org/rfc/rfc5481) discuss waiting thresholds, missing observations and reference delays.
- [RFC 3393, IP packet delay variation](https://www.rfc-editor.org/rfc/rfc3393) describes consecutive delay differences and absolute values.
- [RFC 6349, TCP throughput testing](https://www.rfc-editor.org/rfc/rfc6349) distinguishes baseline round-trip delay from throughput.
- [Cloudflare speed test measurement notes](https://github.com/cloudflare/speedtest#readme) describe separate HTTP latency and UDP packet-loss techniques. NetPulse implements its own probes.

## Develop from source

```sh
npm ci
npm test
npm run dev
```

With Vite running on port 5173, run `npm run check` in another terminal. Set CHROME_PATH to a Chromium executable when required. Set BASE_URL to test another running build. The tests use controlled browser requests and a fixture ping executable. They do not assert external reachability. Build locally with `npm run build`, then `npm start`.

After a successful build, run `npm run package` on a system with Bash, zip and unzip to produce the portable app in `release/`.

## GitHub Pages

Run `npm run pages` after frontend changes and commit the updated `docs/` files. The build uses relative URLs and preserves both screenshots, the social preview and `.nojekyll`.

## Credits

The client uses React, Vite, Inter and Lucide. The two panoramas were generated for this project. Provider symbols identify their services only. Cloudflare and Quad9 marks come from Simple Icons, the OpenDNS favicon from www.opendns.com, and the Google mark is an inline SVG. Marks belong to their owners. See THIRD_PARTY.txt for bundled software notices.
