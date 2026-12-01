// Dev tooling (not part of the entry): drives headless Chromium over CDP to
// play-test the game and take the staged screenshots in shots.json.
// Usage: node shoot.mjs [--port 8080] [--shots shots.json] [--out screenshots] [--playtest]
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';

const args = process.argv.slice(2);
const port = Number((args[args.indexOf('--port') + 1]) ?? 8080);
const shotsFile = args[args.indexOf('--shots') + 1] ?? 'shots.json';
const outDir = args[args.indexOf('--out') + 1] ?? 'screenshots';
const playtest = args.includes('--playtest');

const CHROME = '/opt/meta-chromium/chrome';
// The Hatch Chromium build refuses to start without its WebGL domain policy.
const POLICY_FILE = '/run/hatch/runtime-cell/browser-webgl-allowed-domains.txt';
const POLICY_SHA256 = '8097045f0459c96c4cdc76e3a1af4e0f43f640b4b59c43d6db35e3641c0264c6';
// This sandbox's Chromium blocks http://127.0.0.1 navigations (Local Network
// Access checks), so the game is loaded from disk instead — the same files,
// rendered by the same code. serve.ts is still verified separately over HTTP.
const GAME_URL = 'file:///home/hatch/workspace/makefun/gardening-entry/game/index.html';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function getTarget() {
  for (let i = 0; i < 30; i += 1) {
    try {
      const res = await fetch('http://127.0.0.1:9222/json/list');
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page) return page;
    } catch { /* not up yet */ }
    await sleep(500);
  }
  throw new Error('no CDP target after 15s');
}

async function main() {
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    '--no-proxy-server', '--allow-file-access-from-files', '--user-data-dir=/tmp/chrome-profile-gardening',
    `--hatch-webgl-allowed-domains-file=${POLICY_FILE}`,
    `--hatch-webgl-allowed-domains-sha256=${POLICY_SHA256}`,
    '--window-size=1280,720', '--remote-debugging-port=9222', 'about:blank',
  ], { stdio: 'ignore' });
  const errors = [];
  try {
    const target = await getTarget();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = reject;
    });
    let id = 0;
    const pending = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        errors.push(`EXCEPTION: ${msg.params.exceptionDetails?.exception?.description ?? msg.params.exceptionDetails?.text ?? '?'}`);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        errors.push(`CONSOLE ERROR: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
      } else if (msg.method === 'Network.loadingFailed') {
        errors.push(`NETWORK FAILED: ${msg.params.errorText}`);
      }
    };
    const send = (method, params = {}) => new Promise((resolve) => {
      const mid = ++id;
      pending.set(mid, resolve);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
    const evalJs = async (expr) => {
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
      return r.result?.result?.value;
    };
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

    const shot = async (name, query) => {
      await send('Page.navigate', { url: `${GAME_URL}${query}` });
      let ready = false;
      for (let i = 0; i < 40; i += 1) {
        await sleep(250);
        ready = await evalJs('window.__shotReady === true');
        if (ready) break;
      }
      if (!ready) throw new Error(`${name}: __shotReady never became true`);
      const cap = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
      writeFileSync(`${outDir}/${name}`, Buffer.from(cap.result.data, 'base64'));
      console.log(`wrote ${outDir}/${name}`);
    };

    if (playtest) {
      // Load the live game, confirm no errors, click to start, plant a carrot.
      await send('Page.navigate', { url: GAME_URL });
      await sleep(2000);
      const canvas = await evalJs('!!document.getElementById("game")');
      console.log('canvas present:', canvas);
      const click = async (x, y) => {
        await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
        await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
      };
      await click(640, 360); // start the game from the title screen
      await sleep(500);
      await click(84, 190); // buy + pick carrot seed (card 2)
      await sleep(200);
      await click(246, 180); // plant in the first bed
      await sleep(300);
      await click(84, 470); // pick the watering can
      await sleep(200);
      await click(246, 180); // water the planted bed
      await sleep(1500);
      const cap = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
      writeFileSync(`${outDir}/playtest.jpg`, Buffer.from(cap.result.data, 'base64'));
      console.log('wrote playtest.jpg');
    } else {
      const shots = JSON.parse(readFileSync(shotsFile, 'utf8'));
      for (const s of shots) await shot(s.name, s.query);
    }

    console.log(errors.length === 0 ? 'NO CONSOLE/NETWORK ERRORS' : `ERRORS (${errors.length}):\n${errors.join('\n')}`);
    ws.close();
  } finally {
    chrome.kill('SIGKILL');
  }
  if (errors.length > 0) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exit(1); });
