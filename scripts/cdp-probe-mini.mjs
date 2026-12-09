/**
 * CDP probe for a SECONDARY window (the mini player): scripts/cdp-probe.mjs
 * always picks targets[0]; the mini window opens as a second page target, so
 * this variant takes a URL substring to select the right target.
 *
 * Usage: CDP_PORT=9333 CDP_MATCH=miniplayer node scripts/cdp-probe-mini.mjs eval "1+1"
 */
import WebSocket from "ws";

const PORT = process.env.CDP_PORT ?? "9222";
const MATCH = process.env.CDP_MATCH ?? "miniplayer";
const MODE = process.argv[2] ?? "eval";
const ARG = process.argv[3] ?? "";

const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = targets.find((t) => t.type === "page" && t.url.includes(MATCH));
if (!page) throw new Error("no matching target: " + JSON.stringify(targets.map((t) => t.url)));

const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();

ws.on("message", (data) => {
  const m = JSON.parse(data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  }
  if (MODE === "console" && m.method === "Runtime.consoleAPICalled") {
    console.log(`[${m.params.type}]`, ...m.params.args.map((a) => a.value ?? a.description ?? ""));
  }
});

await new Promise((r) => ws.on("open", r));

const send = (method, params = {}) =>
  new Promise((res) => {
    const mid = ++id;
    pending.set(mid, res);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });

if (MODE === "eval") {
  const r = await send("Runtime.evaluate", {
    expression: ARG,
    returnByValue: true,
    awaitPromise: true,
  });
  if (r.result?.exceptionDetails) console.log(JSON.stringify(r.result.exceptionDetails, null, 2));
  else console.log(JSON.stringify(r.result?.result?.value ?? r.result));
}

ws.close();
process.exit(0);
