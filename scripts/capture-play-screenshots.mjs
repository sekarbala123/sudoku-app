import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const outDir = path.join(rootDir, 'release', 'play-store', 'screenshots');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  throw new Error('dist/index.html not found. Run `npm run build:pwa` first.');
}
if (!fs.existsSync(CHROME_PATH)) {
  throw new Error(`Google Chrome not found at ${CHROME_PATH}`);
}

fs.mkdirSync(outDir, { recursive: true });

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.css': 'text/css; charset=utf-8',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const rawUrl = (req.url || '/').split('?')[0];
      const reqPath = rawUrl === '/' ? '/index.html' : rawUrl;
      const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(distDir, safePath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function launchChrome(userDataDir) {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      CHROME_PATH,
      [
        '--headless=new',
        '--remote-debugging-port=0',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        `--user-data-dir=${userDataDir}`,
        'about:blank',
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    let stderr = '';
    const timer = setTimeout(() => {
      proc.kill('SIGKILL');
      reject(new Error(`Timed out waiting for Chrome DevTools port. stderr:\n${stderr}`));
    }, 15000);

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      const match = stderr.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:(\d+)\/\S+)/);
      if (match) {
        clearTimeout(timer);
        resolve({ proc, port: Number(match[2]) });
      }
    });

    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early (${code}). stderr:\n${stderr}`));
    });
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.ws.close();
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function evalJs(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (res.exceptionDetails) {
    throw new Error(`JS error: ${JSON.stringify(res.exceptionDetails)}`);
  }
  return res.result?.value;
}

async function clickPoint(cdp, { x, y }) {
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x,
    y,
    button: 'left',
    clickCount: 1,
  });
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x,
    y,
    button: 'left',
    clickCount: 1,
  });
}

async function findAndClickSelector(cdp, selector) {
  const pt = await evalJs(
    cdp,
    `(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return null;
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`
  );
  if (!pt) throw new Error(`Element not found or invisible: ${selector}`);
  await clickPoint(cdp, pt);
}

async function findAndClickByExactText(cdp, text) {
  const pt = await evalJs(
    cdp,
    `(() => {
      const target = ${JSON.stringify(text)};
      const els = Array.from(document.querySelectorAll('div, span, button, [role="button"]'));
      const matches = els.filter((el) => {
        if (el.childElementCount > 0) return false;
        const txt = (el.textContent || '').trim();
        if (txt !== target) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      if (!matches.length) return null;
      const r = matches[matches.length - 1].getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`
  );
  if (!pt) throw new Error(`Text element not found: "${text}"`);
  await clickPoint(cdp, pt);
}

async function saveScreenshot(cdp, filename) {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  const target = path.join(outDir, filename);
  fs.writeFileSync(target, Buffer.from(data, 'base64'));
  console.log(`Captured ${target}`);
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sudoku-play-shots-'));
const { server, url } = await startStaticServer();
let proc;
let cdp;

try {
  const launched = await launchChrome(path.join(tmpDir, 'profile'));
  proc = launched.proc;

  const targets = await (await fetch(`http://127.0.0.1:${launched.port}/json/list`)).json();
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  if (!pageTarget?.webSocketDebuggerUrl) {
    throw new Error('No page target found in Chrome DevTools');
  }

  cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 432,
    height: 768,
    deviceScaleFactor: 2.5,
    mobile: true,
  });

  await cdp.send('Page.navigate', { url });

  for (let i = 0; i < 40; i++) {
    const ready = await evalJs(cdp, `document.body && document.body.innerText.includes('Sudoku & Math')`);
    if (ready) break;
    await sleep(250);
  }
  await sleep(700);

  // 1. Classic Sudoku active board
  await findAndClickSelector(cdp, '[aria-label*="empty"]');
  await sleep(400);
  await saveScreenshot(cdp, '01-classic-sudoku.png');

  // 2. Open New Game modal -> switch to Math Sudoku -> start Easy
  await findAndClickByExactText(cdp, 'New');
  await sleep(400);
  await findAndClickByExactText(cdp, 'Math Sudoku');
  await sleep(250);
  await findAndClickByExactText(cdp, 'Easy');
  await sleep(700);
  await findAndClickSelector(cdp, '[aria-label^="Row 5 Column 5"]');
  await sleep(400);
  await saveScreenshot(cdp, '02-math-killer-sudoku.png');

  // 3. Open Scoreboard & Rewards modal
  await findAndClickSelector(cdp, '[aria-label="Open Scoreboard and Rewards"]');
  await sleep(450);
  await saveScreenshot(cdp, '03-scoreboard-rewards.png');

  // 4. Close Scoreboard & open New Game modal
  await findAndClickByExactText(cdp, '✕');
  await sleep(300);
  await findAndClickByExactText(cdp, 'New');
  await sleep(450);
  await saveScreenshot(cdp, '04-new-game-modes.png');
} finally {
  if (cdp) cdp.close();
  if (proc) proc.kill('SIGKILL');
  server.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
