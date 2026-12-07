// สร้าง QR ของลิงก์เว็บจริงเป็น SVG สำหรับสไลด์ (ไม่ต้องติดตั้งแพ็กเกจเพิ่ม)
// QR Model 2 · byte mode · ระดับแก้ผิด M · version 3 (29×29) · เลือก mask ตามคะแนนโทษมาตรฐาน
// ตรวจตัวเองท้ายไฟล์: ถอด QR ที่สร้างกลับเป็นข้อความ + เช็ก Reed-Solomon syndrome ต้องเป็น 0 ทั้งหมด
// ใช้: node demo-day/make_qr.js  → demo-day/slides-assets/qr-warpoint.svg
"use strict";
const fs = require("fs");
const path = require("path");

const TEXT = "https://warpoint-191be.web.app";
const VERSION = 3, SIZE = 17 + 4 * VERSION; // 29
const DATA_CW = 44, ECC_CW = 26;            // version 3-M: 1 block (44 data + 26 ecc = 70)
const ECL_BITS = 0;                          // M = 00
const ALIGN = [6, 22];

// ── GF(256) ──
const EXP = new Array(512), LOG = new Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function rsGenerator(deg) {
  let g = [1];
  for (let i = 0; i < deg; i++) {
    const n = new Array(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) { n[j] ^= g[j]; n[j + 1] ^= mul(g[j], EXP[i]); }
    g = n;
  }
  return g; // สัมประสิทธิ์จากกำลังสูงไปต่ำ g[0] = 1
}
function rsRemainder(data, deg) {
  const g = rsGenerator(deg), r = data.concat(new Array(deg).fill(0));
  for (let i = 0; i < data.length; i++) {
    const c = r[i];
    if (c) for (let j = 0; j < g.length; j++) r[i + j] ^= mul(g[j], c);
  }
  return r.slice(data.length);
}

// ── ข้อมูล → codewords ──
function encodeData(text) {
  const bytes = [...Buffer.from(text, "utf8")];
  const bits = [];
  const push = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  push(0b0100, 4); push(bytes.length, 8); bytes.forEach((b) => push(b, 8));
  const cap = DATA_CW * 8;
  if (bits.length > cap) throw new Error("ข้อความยาวเกิน version 3-M");
  push(0, Math.min(4, cap - bits.length));
  while (bits.length % 8) bits.push(0);
  const cw = [];
  for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let p = 0; cw.length < DATA_CW; p++) cw.push(p % 2 ? 0x11 : 0xec);
  return cw.concat(rsRemainder(cw, ECC_CW));
}

// ── แพทเทิร์นคงที่ (x = คอลัมน์, y = แถว) ──
function functionPatterns() {
  const m = [...Array(SIZE)].map(() => new Array(SIZE).fill(false));
  const fn = [...Array(SIZE)].map(() => new Array(SIZE).fill(false));
  const set = (x, y, dark) => { m[y][x] = dark; fn[y][x] = true; };
  for (let i = 0; i < SIZE; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); } // timing
  const finder = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      set(x, y, d !== 2 && d !== 4);
    }
  };
  finder(3, 3); finder(SIZE - 4, 3); finder(3, SIZE - 4);
  for (const ay of ALIGN) for (const ax of ALIGN) {
    if ((ax === 6 && ay === 6) || (ax === 6 && ay === SIZE - 7) || (ax === SIZE - 7 && ay === 6)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
      set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  drawFormat(m, fn, 0, true); // จองที่ไว้ก่อน ค่าจริงเขียนทีหลัง
  return { m, fn };
}

function formatBits(mask) {
  const data = (ECL_BITS << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}
function drawFormat(m, fn, mask, reserveOnly) {
  const bits = formatBits(mask), bit = (i) => ((bits >>> i) & 1) === 1;
  const set = (x, y, v) => { m[y][x] = reserveOnly ? false : v; fn[y][x] = true; };
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(SIZE - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, SIZE - 15 + i, bit(i));
  set(8, SIZE - 8, true); m[SIZE - 8][8] = true; // dark module
}

// ลำดับวาง bit ข้อมูลแบบซิกแซ็กจากมุมขวาล่าง (ใช้ทั้งตอนเข้ารหัสและตอนถอดตรวจ)
function dataOrder(fn) {
  const order = [];
  for (let right = SIZE - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < SIZE; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, upward = ((right + 1) & 2) === 0, y = upward ? SIZE - 1 - vert : vert;
      if (!fn[y][x]) order.push([x, y]);
    }
  }
  return order;
}

const MASKS = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function penalty(m) {
  let p = 0;
  const line = (get) => {
    for (let a = 0; a < SIZE; a++) {
      let run = 1;
      for (let b = 1; b <= SIZE; b++) {
        if (b < SIZE && get(a, b) === get(a, b - 1)) run++;
        else { if (run >= 5) p += 3 + (run - 5); run = 1; }
      }
      for (let b = 0; b + 10 < SIZE + 1; b++) {
        const s = [...Array(11)].map((_, k) => (b + k < SIZE ? (get(a, b + k) ? 1 : 0) : 0)).join("");
        if (b + 11 <= SIZE && (s === "10111010000" || s === "00001011101")) p += 40;
      }
    }
  };
  line((r, c) => m[r][c]); line((c, r) => m[r][c]);
  for (let y = 0; y < SIZE - 1; y++) for (let x = 0; x < SIZE - 1; x++) {
    const v = m[y][x];
    if (v === m[y][x + 1] && v === m[y + 1][x] && v === m[y + 1][x + 1]) p += 3;
  }
  const dark = m.flat().filter(Boolean).length, total = SIZE * SIZE;
  p += Math.floor(Math.abs(dark * 20 - total * 10) / total) * 10;
  return p;
}

function build(text) {
  const cw = encodeData(text);
  let best = null;
  for (let mask = 0; mask < 8; mask++) {
    const { m, fn } = functionPatterns();
    const order = dataOrder(fn);
    order.forEach(([x, y], i) => {
      const bit = i < cw.length * 8 ? ((cw[i >>> 3] >>> (7 - (i & 7))) & 1) === 1 : false;
      m[y][x] = bit !== MASKS[mask](x, y);
    });
    drawFormat(m, fn, mask, false);
    const score = penalty(m);
    if (!best || score < best.score) best = { m, mask, score };
  }
  return best;
}

// ── ถอดกลับเพื่อตรวจ (อ่าน format จากสำเนาทั้ง 2 ชุด → ถอด mask → syndrome → ข้อความ) ──
function verify(m) {
  const read1 = () => {
    let v = 0; const b = (x, y, i) => { if (m[y][x]) v |= 1 << i; };
    for (let i = 0; i <= 5; i++) b(8, i, i);
    b(8, 7, 6); b(8, 8, 7); b(7, 8, 8);
    for (let i = 9; i < 15; i++) b(14 - i, 8, i);
    return v;
  };
  const read2 = () => {
    let v = 0; const b = (x, y, i) => { if (m[y][x]) v |= 1 << i; };
    for (let i = 0; i < 8; i++) b(SIZE - 1 - i, 8, i);
    for (let i = 8; i < 15; i++) b(8, SIZE - 15 + i, i);
    return v;
  };
  const f1 = read1(), f2 = read2();
  if (f1 !== f2) throw new Error("format 2 ชุดไม่ตรงกัน");
  let mask = -1, ecl = -1;
  for (let e = 0; e < 4; e++) for (let k = 0; k < 8; k++) {
    const d = (e << 3) | k; let rem = d;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    if ((((d << 10) | rem) ^ 0x5412) === f1) { ecl = e; mask = k; }
  }
  if (ecl !== ECL_BITS) throw new Error("อ่านระดับแก้ผิดไม่ได้");
  if (!m[SIZE - 8][8]) throw new Error("ไม่มี dark module");
  const { fn } = functionPatterns();
  const bits = dataOrder(fn).map(([x, y]) => (m[y][x] !== MASKS[mask](x, y) ? 1 : 0));
  const cw = [];
  for (let i = 0; i + 8 <= DATA_CW * 8 + ECC_CW * 8; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let i = 0; i < ECC_CW; i++) { // syndrome S_i = c(α^i) ต้องเป็น 0
    let s = 0;
    for (const c of cw) s = mul(s, EXP[i]) ^ c;
    if (s !== 0) throw new Error("Reed-Solomon syndrome ไม่เป็น 0 ที่ตำแหน่ง " + i);
  }
  const db = cw.slice(0, DATA_CW).map((c) => c.toString(2).padStart(8, "0")).join("");
  if (db.slice(0, 4) !== "0100") throw new Error("ไม่ใช่ byte mode");
  const len = parseInt(db.slice(4, 12), 2);
  const out = [];
  for (let i = 0; i < len; i++) out.push(parseInt(db.slice(12 + i * 8, 20 + i * 8), 2));
  // finder ต้องอยู่ครบ 3 มุม
  for (const [cx, cy] of [[3, 3], [SIZE - 4, 3], [3, SIZE - 4]])
    if (!m[cy][cx] || m[cy][cx - 2] || !m[cy][cx - 3]) throw new Error("finder เพี้ยน");
  return { text: Buffer.from(out).toString("utf8"), mask };
}

const { m, mask, score } = build(TEXT);
const check = verify(m);
if (check.text !== TEXT) throw new Error("ถอดได้ " + check.text + " ไม่ตรงกับ " + TEXT);

const Q = 4, N = SIZE + 2 * Q;
let d = "";
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (m[y][x]) d += `M${x + Q} ${y + Q}h1v1h-1z`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${N} ${N}" shape-rendering="crispEdges"><rect width="${N}" height="${N}" fill="#FFFFFF"/><path d="${d}" fill="#000000"/></svg>\n`;
const out = path.join(__dirname, "slides-assets", "qr-warpoint.svg");
fs.writeFileSync(out, svg);
console.log(`QR ${SIZE}×${SIZE} mask ${mask} (penalty ${score}) · ถอดกลับได้ "${check.text}" · syndrome 0 ครบ ${ECC_CW} ตัว → ${out}`);
