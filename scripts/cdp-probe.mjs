// CDP probe for the LUMEN WebView (dev only).
// Usage: node scripts/cdp-probe.mjs <eval "<js>" | console [lines] | net [count]>
import WebSocket from "ws";

const PORT = process.env.CDP_PORT ?? "9222";

async function getTarget() {
  const res = await fetch(`http://127.0.0.1:${PORT}/json`);
  const targets = await res.json();
  const page = targets.find((t) => t.type === "page" && !/devtools/i.test(t.url));
  if (!page) throw new Error("no page target: " + JSON.stringify(targets.map(t => ({type: t.type, url: t.url}))));
  return page.webSocketDebuggerUrl;
}

const wsUrl = await getTarget();
const ws = new WebSocket(wsUrl, { perMessageDeflate: false, maxPayload: 256 * 1024 * 1024 });
let id = 0;
const pending = new Map();
const consoleLines = [];
const netRequests = [];

ws.on("message", (data) => {
  const msg = JSON.parse(data.toString());
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  } else if (msg.method === "Runtime.consoleAPICalled") {
    const text = msg.params.args.map((a) => a.value ?? a.description ?? "").join(" ");
    consoleLines.push(`[${msg.params.type}] ${text}`);
  } else if (msg.method === "Runtime.exceptionThrown") {
    const d = msg.params.exceptionDetails;
    consoleLines.push(`[EXCEPTION] ${d.text} ${d.exception?.description ?? ""}`);
  } else if (msg.method === "Network.requestWillBeSent") {
    netRequests.push(`${msg.params.request.method} ${msg.params.request.url}`);
  } else if (msg.method === "Network.loadingFailed") {
    netRequests.push(`FAILED(${msg.params.errorText}) ${msg.params.requestId}`);
  }
});

function send(method, params = {}) {
  return new Promise((resolve) => {
    const mid = ++id;
    pending.set(mid, resolve);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}

async function main() {
  await new Promise((r) => ws.on("open", r));
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Page.enable");
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "eval") {
    const r = await send("Runtime.evaluate", {
      expression: rest.join(" "),
      awaitPromise: true,
      returnByValue: true,
    });
    console.log(JSON.stringify(r.result?.result?.value ?? r.result, null, 2));
  } else if (cmd === "console") {
    await new Promise((r) => setTimeout(r, Number(rest[0] ?? 4000)));
    console.log(consoleLines.slice(-Number(rest[1] ?? 60)).join("\n") || "(no console output)");
  } else if (cmd === "net") {
    await new Promise((r) => setTimeout(r, Number(rest[0] ?? 4000)));
    console.log(netRequests.slice(-Number(rest[1] ?? 60)).join("\n") || "(no network requests)");
  } else {
    console.log("usage: cdp-probe.mjs eval|console|net ...");
  }
  ws.close();
  process.exit(0);
}

await main();
