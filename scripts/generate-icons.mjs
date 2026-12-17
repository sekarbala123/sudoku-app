import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/**
 * Generates crisp Sudoku PWA icons (180x180, 192x192, 512x512) with zero external deps.
 * Draws an indigo rounded-square badge containing a 3x3 Sudoku mini-grid with a Killer cage tint.
 */

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let k = 0; k < 8; k++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter: None
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// 5x7 crisp bitmap glyphs for '9', '+', '5', '4'
const GLYPHS = {
  '9': [
    '01110',
    '10001',
    '10001',
    '01111',
    '00001',
    '10001',
    '01110',
  ],
  '+': [
    '00000',
    '00100',
    '00100',
    '11111',
    '00100',
    '00100',
    '00000',
  ],
  '5': [
    '11111',
    '10000',
    '11110',
    '00001',
    '00001',
    '10001',
    '01110',
  ],
  '4': [
    '00010',
    '00110',
    '01010',
    '10010',
    '11111',
    '00010',
    '00010',
  ],
};

function renderSudokuIcon(size, { transparentBg = false, padRatio = 0.14, monochrome = false } = {}) {
  const buf = Buffer.alloc(size * size * 4);

  const setPixel = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const idx = (y * size + x) * 4;
    buf[idx] = r;
    buf[idx + 1] = g;
    buf[idx + 2] = b;
    buf[idx + 3] = a;
  };

  // Fill background with crisp indigo gradient unless transparent (adaptive foreground/monochrome)
  if (!transparentBg) {
    for (let y = 0; y < size; y++) {
      const t = y / (size - 1);
      const r = Math.round(37 + t * (-8));   // #2563EB -> #1D4ED8
      const g = Math.round(99 + t * (-21));
      const b = Math.round(235 + t * (-19));
      for (let x = 0; x < size; x++) {
        setPixel(x, y, r, g, b, 255);
      }
    }
  }

  // Draw rounded white card inside padding
  const pad = Math.round(size * padRatio);
  const cardSize = size - pad * 2;
  const radius = Math.round(cardSize * 0.11);
  const x0 = pad;
  const y0 = pad;
  const x1 = pad + cardSize - 1;
  const y1 = pad + cardSize - 1;

  const insideRoundedRect = (x, y, rx0, ry0, rx1, ry1, rad) => {
    if (x < rx0 || x > rx1 || y < ry0 || y > ry1) return false;
    const cx = x < rx0 + rad ? rx0 + rad : x > rx1 - rad ? rx1 - rad : x;
    const cy = y < ry0 + rad ? ry0 + rad : y > ry1 - rad ? ry1 - rad : y;
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy <= rad * rad;
  };

  const cellW = cardSize / 3;
  const gridThick = Math.max(2, Math.round(cardSize * 0.026));
  const outerBorder = Math.max(3, Math.round(cardSize * 0.045));

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!insideRoundedRect(x, y, x0, y0, x1, y1, radius)) continue;

      const relX = x - x0;
      const relY = y - y0;
      const onVertLine =
        Math.abs(relX - cellW) < gridThick / 2 || Math.abs(relX - cellW * 2) < gridThick / 2;
      const onHorizLine =
        Math.abs(relY - cellW) < gridThick / 2 || Math.abs(relY - cellW * 2) < gridThick / 2;

      if (monochrome) {
        const onOuter = !insideRoundedRect(
          x,
          y,
          x0 + outerBorder,
          y0 + outerBorder,
          x1 - outerBorder,
          y1 - outerBorder,
          Math.max(2, radius - outerBorder)
        );
        if (onOuter || onVertLine || onHorizLine) {
          setPixel(x, y, 255, 255, 255, 255);
        }
        continue;
      }

      const col = Math.min(2, Math.floor(relX / cellW));
      const row = Math.min(2, Math.floor(relY / cellW));

      // Subtle pastel Killer-cage highlights on two cages
      let cr = 255;
      let cg = 255;
      let cb = 255;
      if ((row === 0 && col === 0) || (row === 0 && col === 1)) {
        cr = 254; cg = 243; cb = 199; // warm yellow cage
      } else if ((row === 1 && col === 2) || (row === 2 && col === 2)) {
        cr = 224; cg = 242; cb = 254; // sky blue cage
      } else if (row === 2 && col === 0) {
        cr = 220; cg = 252; cb = 231; // mint green cage
      }

      if (onVertLine || onHorizLine) {
        setPixel(x, y, 30, 41, 59, 255); // #1E293B
      } else {
        setPixel(x, y, cr, cg, cb, 255);
      }
    }
  }

  // Draw crisp glyphs in selected cells: (0,0)='4', (0,1)='5', (1,1)='+', (2,2)='9'
  const drawGlyph = (char, row, col, color) => {
    const glyph = GLYPHS[char];
    const scale = Math.max(1, Math.floor((cellW * 0.56) / 7));
    const gw = 5 * scale;
    const gh = 7 * scale;
    const gx = Math.round(x0 + col * cellW + (cellW - gw) / 2);
    const gy = Math.round(y0 + row * cellW + (cellW - gh) / 2);

    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (glyph[r][c] !== '1') continue;
        for (let dy = 0; dy < scale; dy++) {
          for (let dx = 0; dx < scale; dx++) {
            setPixel(gx + c * scale + dx, gy + r * scale + dy, color[0], color[1], color[2], 255);
          }
        }
      }
    }
  };

  if (monochrome) {
    drawGlyph('4', 0, 0, [255, 255, 255]);
    drawGlyph('5', 0, 1, [255, 255, 255]);
    drawGlyph('+', 1, 1, [255, 255, 255]);
    drawGlyph('9', 2, 2, [255, 255, 255]);
  } else {
    drawGlyph('4', 0, 0, [15, 23, 42]);    // dark slate
    drawGlyph('5', 0, 1, [37, 99, 235]);   // indigo
    drawGlyph('+', 1, 1, [217, 119, 6]);   // amber math symbol
    drawGlyph('9', 2, 2, [2, 132, 199]);   // sky blue
  }

  return encodePng(size, size, buf);
}

function renderSolidGradient(size) {
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    const t = y / (size - 1);
    const r = Math.round(37 + t * (-8));
    const g = Math.round(99 + t * (-21));
    const b = Math.round(235 + t * (-19));
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = 255;
    }
  }
  return encodePng(size, size, buf);
}

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

const targets = [
  { file: 'apple-touch-icon.png', size: 180 },
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
];

for (const { file, size } of targets) {
  const png = renderSudokuIcon(size);
  fs.writeFileSync(path.join(outDir, file), png);
  console.log(`Generated public/icons/${file} (${size}x${size}, ${png.length} bytes)`);
}

// Also build Apple .icns bundle icon (PNG-wrapped chunks: 16, 32, 64, 128, 256, 512, 1024)
function buildIcns(entries) {
  const chunks = entries.map(({ type, data }) => {
    const header = Buffer.alloc(8);
    header.write(type, 0, 4, 'ascii');
    header.writeUInt32BE(data.length + 8, 4);
    return Buffer.concat([header, data]);
  });
  const body = Buffer.concat(chunks);
  const fileHeader = Buffer.alloc(8);
  fileHeader.write('icns', 0, 4, 'ascii');
  fileHeader.writeUInt32BE(body.length + 8, 4);
  return Buffer.concat([fileHeader, body]);
}

const icnsBuf = buildIcns([
  { type: 'icp4', data: renderSudokuIcon(16) },
  { type: 'icp5', data: renderSudokuIcon(32) },
  { type: 'icp6', data: renderSudokuIcon(64) },
  { type: 'ic07', data: renderSudokuIcon(128) },
  { type: 'ic08', data: renderSudokuIcon(256) },
  { type: 'ic09', data: renderSudokuIcon(512) },
  { type: 'ic10', data: renderSudokuIcon(1024) },
]);
fs.writeFileSync(path.join(outDir, 'AppIcon.icns'), icnsBuf);
console.log(`Generated public/icons/AppIcon.icns (${icnsBuf.length} bytes)`);

// Also replace default Expo template icons in assets/ for Google Play Store & Apple App Store
const assetsDir = path.resolve(process.cwd(), 'assets');
fs.mkdirSync(assetsDir, { recursive: true });

const icon1024 = renderSudokuIcon(1024);
fs.writeFileSync(path.join(assetsDir, 'icon.png'), icon1024);
fs.writeFileSync(path.join(assetsDir, 'splash-icon.png'), icon1024);
fs.writeFileSync(
  path.join(assetsDir, 'android-icon-foreground.png'),
  renderSudokuIcon(1024, { transparentBg: true, padRatio: 0.22 })
);
fs.writeFileSync(path.join(assetsDir, 'android-icon-background.png'), renderSolidGradient(1024));
fs.writeFileSync(
  path.join(assetsDir, 'android-icon-monochrome.png'),
  renderSudokuIcon(1024, { transparentBg: true, padRatio: 0.22, monochrome: true })
);
fs.writeFileSync(path.join(assetsDir, 'favicon.png'), renderSudokuIcon(48));
console.log('Generated Play Store & App Store native icons in assets/');
