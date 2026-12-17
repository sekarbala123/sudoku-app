import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const rootDir = process.cwd();
const outDir = path.join(rootDir, 'release', 'play-store');
const iconPath = path.join(rootDir, 'public', 'icons', 'icon-512.png');
const outPath = path.join(outDir, 'feature-graphic-1024x500.png');

if (!fs.existsSync(iconPath)) {
  throw new Error(`Missing icon at ${iconPath}. Run icon generation first.`);
}
if (!fs.existsSync(CHROME_PATH)) {
  throw new Error(`Google Chrome not found at ${CHROME_PATH}`);
}

fs.mkdirSync(outDir, { recursive: true });
const iconBase64 = fs.readFileSync(iconPath).toString('base64');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1024px;
    height: 500px;
    overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    background: linear-gradient(135deg, #0F172A 0%, #1E3A8A 42%, #2563EB 82%, #4F46E5 100%);
    color: #FFFFFF;
  }
  .canvas {
    position: relative;
    width: 1024px;
    height: 500px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 54px 68px;
  }
  .glow-1 {
    position: absolute;
    width: 420px;
    height: 420px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(96,165,250,0.28) 0%, rgba(96,165,250,0) 70%);
    top: -120px;
    left: -80px;
  }
  .glow-2 {
    position: absolute;
    width: 480px;
    height: 480px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(167,139,250,0.26) 0%, rgba(167,139,250,0) 70%);
    bottom: -150px;
    right: -60px;
  }
  .left {
    position: relative;
    z-index: 2;
    max-width: 530px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  .brand-row {
    display: flex;
    align-items: center;
    gap: 20px;
  }
  .app-icon {
    width: 96px;
    height: 96px;
    border-radius: 24px;
    box-shadow: 0 18px 40px rgba(15, 23, 42, 0.45), 0 0 0 2px rgba(255,255,255,0.2);
  }
  .title {
    font-size: 52px;
    font-weight: 800;
    letter-spacing: -0.025em;
    line-height: 1.05;
    text-shadow: 0 4px 18px rgba(15, 23, 42, 0.35);
  }
  .subtitle {
    font-size: 24px;
    font-weight: 500;
    color: #DBEAFE;
    line-height: 1.35;
  }
  .pills {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 4px;
  }
  .pill {
    padding: 9px 16px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.14);
    border: 1px solid rgba(255, 255, 255, 0.24);
    font-size: 15px;
    font-weight: 600;
    color: #F8FAFC;
    letter-spacing: 0.01em;
  }
  .right {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .board-card {
    width: 316px;
    background: #FFFFFF;
    border-radius: 24px;
    padding: 18px;
    box-shadow: 0 28px 60px rgba(15, 23, 42, 0.55);
    transform: rotate(-3deg);
    border: 2px solid rgba(255,255,255,0.65);
  }
  .board-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
    color: #1E293B;
    font-size: 13px;
    font-weight: 700;
  }
  .badge {
    background: #DBEAFE;
    color: #1D4ED8;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 4px;
    background: #CBD5E1;
    padding: 4px;
    border-radius: 12px;
    border: 2px solid #1E293B;
  }
  .cell {
    position: relative;
    aspect-ratio: 1 / 1;
    background: #FFFFFF;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 26px;
    font-weight: 800;
    color: #0F172A;
  }
  .cell.c1 { background: #FEF3C7; color: #92400E; }
  .cell.c2 { background: #DBEAFE; color: #1E40AF; }
  .cell.c3 { background: #DCFCE7; color: #166534; }
  .cell.c4 { background: #FCE7F3; color: #9D174D; }
  .cell.active { background: #2563EB; color: #FFFFFF; box-shadow: inset 0 0 0 2px #93C5FD; }
  .sum {
    position: absolute;
    top: 3px;
    left: 5px;
    font-size: 10px;
    font-weight: 800;
    opacity: 0.85;
  }
  .board-footer {
    margin-top: 12px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 12px;
    font-weight: 700;
    color: #475569;
  }
  .stars { color: #F59E0B; letter-spacing: 2px; font-size: 15px; }
</style>
</head>
<body>
  <div class="canvas">
    <div class="glow-1"></div>
    <div class="glow-2"></div>

    <div class="left">
      <div class="brand-row">
        <img class="app-icon" src="data:image/png;base64,${iconBase64}" alt="Sudoku & Math Icon" />
        <div>
          <div class="title">Sudoku &amp; Math</div>
        </div>
      </div>
      <div class="subtitle">Classic Sudoku &amp; Killer Math Cages<br/>Train your brain with sums, combos &amp; rewards</div>
      <div class="pills">
        <div class="pill">4 Difficulty Levels</div>
        <div class="pill">Killer Sum Cages</div>
        <div class="pill">100% Offline • No Ads</div>
      </div>
    </div>

    <div class="right">
      <div class="board-card">
        <div class="board-header">
          <span class="badge">Math Sudoku</span>
          <span>Combo ×4 • +240</span>
        </div>
        <div class="grid">
          <div class="cell c1"><span class="sum">14</span>9</div>
          <div class="cell c1">5</div>
          <div class="cell c2"><span class="sum">11</span>3</div>
          <div class="cell c2">8</div>

          <div class="cell c3"><span class="sum">9</span>2</div>
          <div class="cell c3">7</div>
          <div class="cell c4"><span class="sum">10</span>6</div>
          <div class="cell c4">4</div>

          <div class="cell c2"><span class="sum">13</span>4</div>
          <div class="cell active">9</div>
          <div class="cell c1"><span class="sum">8</span>1</div>
          <div class="cell c1">7</div>

          <div class="cell c4"><span class="sum">12</span>6</div>
          <div class="cell c2">6</div>
          <div class="cell c3"><span class="sum">15</span>8</div>
          <div class="cell c3">7</div>
        </div>
        <div class="board-footer">
          <span>Cage Sum Helper</span>
          <span class="stars">★★★</span>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sudoku-play-graphic-'));
const htmlPath = path.join(tmpDir, 'feature.html');
fs.writeFileSync(htmlPath, html, 'utf8');

try {
  execFileSync(
    CHROME_PATH,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${path.join(tmpDir, 'profile')}`,
      '--window-size=1024,500',
      '--force-device-scale-factor=1',
      `--screenshot=${outPath}`,
      `file://${htmlPath}`,
    ],
    { stdio: 'inherit' }
  );
  console.log(`Generated feature graphic: ${outPath}`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
