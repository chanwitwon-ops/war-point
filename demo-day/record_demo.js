// อัดหน้าจอระบบจริงสำหรับคลิป Demo Day — 1 คำสั่ง = 1 ฉาก ได้ไฟล์ demo-day/videos/<ฉาก>-<เวลา>.webm
// รัน: node demo-day/record_demo.js <A|B|C|D|ANNOUNCE>  (ลำดับฉากและเหตุผลดู demo-day/storyboard-120s.md, steps.md)
// รหัสผ่านอ่านจาก environment variable เท่านั้น ห้ามเขียนลงไฟล์นี้
const fs = require("fs");
const path = require("path");
const { chromium } = require("@playwright/test");

const BASE = (process.env.DEMO_URL || "https://warpoint-191be.web.app").replace(/\/$/, "");
const OUT_DIR = path.join(__dirname, "videos");
const PAUSE = 700;

const LESSON =
  "พืชมีส่วนประกอบสำคัญ ได้แก่ ราก ลำต้น ใบ ดอก และผล " +
  "ราก ทำหน้าที่ดูดน้ำและแร่ธาตุจากดิน และยึดลำต้นไว้กับดิน " +
  "ลำต้น ทำหน้าที่ลำเลียงน้ำจากรากไปยังส่วนต่าง ๆ และชูกิ่งก้านใบ " +
  "ใบ มีสีเขียว ทำหน้าที่สร้างอาหารโดยใช้แสงแดด น้ำ และแก๊สคาร์บอนไดออกไซด์ " +
  "ดอก ทำหน้าที่สืบพันธุ์ เมื่อได้รับการผสมเกสรจะเจริญเป็นผล ภายในผลมีเมล็ด ซึ่งงอกเป็นต้นใหม่ได้";

function need(name) {
  const v = process.env[name];
  if (!v) {
    console.error(`ยังไม่ได้ตั้งตัวแปร ${name} — ดูวิธีตั้งใน demo-day/steps.md`);
    process.exit(1);
  }
  return v;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function record(scene, run) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: OUT_DIR, size: { width: 1920, height: 1080 } },
    locale: "th-TH",
    colorScheme: "dark",
  });
  // [เพิ่ม 2026-12-06 ผู้ใช้เลือก] อัดคลิปในโหมดมืด — js/theme.js อ่านค่านี้ก่อนหน้าวาด (DEMO_THEME=light ถ้าอยากอัดโหมดสว่าง)
  const theme = process.env.DEMO_THEME === "light" ? "light" : "dark";
  await context.addInitScript((t) => {
    try { localStorage.setItem("warpoint-theme", t); } catch (e) {}
  }, theme);
  // Chrome รุ่นใหม่บล็อกหน้า https เรียก http://localhost (AI proxy) จนกว่าจะอนุญาต "local network access"
  // ใน Playwright ไม่มีป้ายให้กดอนุญาต → ต้องให้สิทธิ์ไว้ก่อน (ทดสอบ 2026-12-06: ไม่ให้ = Failed to fetch, ให้ = ต่อถึง proxy)
  await context.grantPermissions(["local-network-access"], { origin: BASE });
  // ขยายตัวหนังสือ 1.35 เท่าทุกหน้า (เนื้อหาเท่าจอ ~1422×800 ที่ทดสอบไว้)
  await context.addInitScript(() => {
    const add = () => {
      const s = document.createElement("style");
      s.textContent = "html{zoom:1.35}";
      document.documentElement.appendChild(s);
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add);
    else add();
  });
  const page = await context.newPage();
  const t0 = Date.now();
  const mark = (label) => {
    const s = (Date.now() - t0) / 1000;
    console.log(`[${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(1).padStart(4, "0")}] ${label}`);
  };

  let ok = false;
  try {
    await run(page, mark);
    ok = true;
  } finally {
    const video = page.video();
    await context.close();
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const out = path.join(OUT_DIR, `${scene}-${stamp}${ok ? "" : "-FAILED"}.webm`);
    await video.saveAs(out);
    await video.delete();
    await browser.close();
    console.log(`\nบันทึกคลิป: ${out}`);
    console.log(`แปลงเป็น mp4: ffmpeg -i "${out}" -c:v libx264 -pix_fmt yuv420p -r 30 "${out.replace(/\.webm$/, ".mp4")}"`);
  }
}

async function login(page, mark, who) {
  const email = need(`${who}_EMAIL`);
  const password = need(`${who}_PASSWORD`);
  await page.goto(`${BASE}/login.html`);
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("#ปุ่มล็อกอิน");
  await page.waitForURL(/home\.html/, { timeout: 20000 });
  mark(`ล็อกอิน ${who === "TEACHER" ? "ครู" : "นักเรียน"} แล้ว (ตัดช่วงก่อนหน้านี้ทิ้งตอนตัดต่อ)`);
}

// ฉาก A (คลิป 120 วิ: 0:15–0:38): ครูกดให้ AI ออกข้อสอบ → การ์ดคำถามขึ้น → ครูแก้ข้อ 1 · ไม่กดบันทึกชุด
async function sceneA(page, mark) {
  try {
    await fetch("http://127.0.0.1:8787/callAI", { method: "OPTIONS" });
  } catch {
    console.error("ยังไม่ได้รัน AI proxy — เปิดอีกเทอร์มินัลแล้วรัน: node local-ai-proxy/server.js");
    process.exit(1);
  }
  await login(page, mark, "TEACHER");
  await page.goto(`${BASE}/quiz-set-new.html`);
  await page.waitForSelector("#ปุ่มAIออกข้อสอบ");
  await page.fill("#ชื่อชุด", "วิทยาศาสตร์ ป.3 — ส่วนประกอบของพืช");
  await page.fill("#คะแนนเต็ม", "10");
  await page.fill("#เนื้อหาบทเรียน", LESSON);
  await page.fill("#จำนวนข้อ", "5");
  await page.locator("#เนื้อหาบทเรียน").scrollIntoViewIfNeeded();
  await wait(1500);
  mark("▶ ตัดเข้าคลิปตรงนี้: เห็นบทเรียน + ปุ่ม AI");
  await page.click("#ปุ่มAIออกข้อสอบ");
  mark("กดปุ่ม AI (ช่วงรอ AI ตัดออกได้ ป้าย 'AI กำลังออกข้อสอบ…' ใส่ตอนตัดต่อ)");
  await page.waitForFunction(() => {
    const s = document.getElementById("กล่องสถานะAI");
    const e = document.getElementById("กล่องเตือนAI");
    return (s && !s.classList.contains("hidden") && s.textContent.includes("✅")) ||
           (e && !e.classList.contains("hidden"));
  }, null, { timeout: 30000 });
  const err = await page.locator("#กล่องเตือนAI:not(.hidden)").count();
  if (err) throw new Error("AI ตอบไม่สำเร็จ: " + (await page.textContent("#กล่องเตือนAI")).trim());
  mark("AI ออกข้อสอบเสร็จ");
  await page.locator("#กล่องสถานะAI").scrollIntoViewIfNeeded();
  await wait(1200);

  // คลิป 120 วิ: ครูแก้คำถามข้อแรกให้เห็นว่า "AI ร่าง ครูตรวจแก้" (ไม่กดบันทึกชุด)
  // EDIT_TEXT = แทนคำถามข้อ 1 ทั้งข้อ · ไม่ตั้ง = ต่อท้ายด้วย EDIT_SUFFIX (ค่าเริ่ม " (เลือก 1 คำตอบ)")
  const q1 = page.locator("#กล่องคำถาม .q-text").first();
  await q1.waitFor({ timeout: 10000 });
  await q1.evaluate((el) => el.closest(".question-card").scrollIntoView({ block: "center", behavior: "smooth" }));
  await wait(1500);
  mark("▶ การ์ดคำถามข้อ 1 อยู่กลางจอ (ช่วงอ่านการ์ด)");
  await q1.click();
  if (process.env.EDIT_TEXT) {
    await page.keyboard.press("Control+A");
    await wait(400);
    await page.keyboard.type(process.env.EDIT_TEXT, { delay: 60 });
  } else {
    await q1.evaluate((el) => { el.focus(); el.setSelectionRange(el.value.length, el.value.length); });
    await page.keyboard.type(process.env.EDIT_SUFFIX || " (เลือก 1 คำตอบ)", { delay: 80 });
  }
  mark("ครูแก้คำถามข้อ 1 เสร็จ");
  await wait(2000);
  await page.mouse.wheel(0, 400);
  await wait(1500);
  mark("■ จบฉาก A (ไม่กดบันทึกชุด)");
}

// ฉาก B (วิ 10–19): นักเรียนส่งข้อสอบ → คะแนนตัวใหญ่ → หน้าสัตว์เลี้ยง
async function sceneB(page, mark) {
  const quizSetId = need("QUIZ_SET_ID");
  // ANSWERS = ลำดับตัวเลือกที่จะกดแต่ละข้อ เริ่มที่ 1 เช่น "2,1,3" (ไม่ตั้ง = เลือกตัวแรกทุกข้อ)
  const answers = (process.env.ANSWERS || "").split(",").map((x) => parseInt(x, 10)).filter((n) => n > 0);
  await login(page, mark, "STUDENT");
  await page.goto(`${BASE}/quiz-attempt-new.html?quizSetId=${encodeURIComponent(quizSetId)}`);
  await page.waitForSelector('#กล่องคำถาม input[type="radio"]', { timeout: 20000 });
  const count = await page.evaluate(() =>
    new Set([...document.querySelectorAll('#กล่องคำถาม input[type="radio"]')].map((r) => r.name)).size);
  for (let qi = 0; qi < count; qi++) {
    const ci = (answers[qi] || 1) - 1;
    await page.locator(`#กล่องคำถาม input[name="ข้อ-${qi}"]`).nth(ci).check();
  }
  await page.locator("#ปุ่มส่งคำตอบ").scrollIntoViewIfNeeded();
  await wait(1500);
  mark(`▶ ตัดเข้าคลิปตรงนี้: ตอบครบ ${count} ข้อ ปุ่มส่งอยู่ในจอ`);
  await page.click("#ปุ่มส่งคำตอบ");
  await page.waitForURL(/quiz-attempt-detail\.html/, { timeout: 20000 });
  await page.waitForSelector(".score-hero", { timeout: 20000 });
  mark("ขึ้นคะแนนตัวใหญ่");
  await wait(3000);
  await page.click('a.btn[href="pet.html"]');
  await page.waitForURL(/pet\.html/);
  await page.waitForSelector(".pet-showcase canvas", { timeout: 20000 });
  await wait(1000);
  mark("หน้าสัตว์เลี้ยง (มังกร)");
  await wait(4000);
  mark("■ จบฉาก B");
}

// ฉาก C (วิ 19–49): ครูเล่นรีเพลย์รอบชิง ×2 จนจบ — เก็บเต็ม ไปตัดเหลือ ~30 วิตอนตัดต่อ · ไม่ประกาศผล
async function sceneC(page, mark) {
  const url = process.env.MATCH_URL ||
    `${BASE}/tournament-match.html?tournamentId=${encodeURIComponent(need("TOURNAMENT_ID"))}&match=r1m1`;
  if (!process.env.SKIP_LOGIN) await login(page, mark, "TEACHER");
  await page.goto(url);
  await page.waitForSelector("#ปุ่มเล่น:not([disabled])", { timeout: 30000 });
  await page.waitForSelector(".arena-hud", { timeout: 20000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(2000);
  mark("▶ ตัดเข้าคลิปตรงนี้: ฉากโคลอสเซียม + แถบเลือด");
  await page.click("#ปุ่มเล่น");
  await page.click("#ปุ่มความเร็ว");
  mark("กดเล่น ×2");
  await page.waitForFunction(() => {
    const m = (document.getElementById("ตัวนับเหตุการณ์") || {}).textContent?.match(/(\d+)\s*\/\s*(\d+)/);
    return m && m[1] === m[2] && +m[2] > 0;
  }, null, { timeout: 6 * 60 * 1000, polling: 500 });
  mark("รีเพลย์จบ ผู้ชนะขึ้น");
  await wait(3000);
  mark("■ จบฉาก C");
}

// ฉาก ANNOUNCE (วิ 49–55): ครูกดประกาศผลรอบชิง — ย้อนกลับไม่ได้ ต้องตั้ง CONFIRM_ANNOUNCE=yes
async function sceneAnnounce(page, mark) {
  if (process.env.CONFIRM_ANNOUNCE !== "yes") {
    console.error(
      "ฉากนี้กดประกาศผลจริง ย้อนกลับไม่ได้ และชื่อแชมป์จะขึ้นกระดานทันที\n" +
      "รันเมื่อได้ภาพรีเพลย์ (ฉาก C) ที่พอใจแล้วเท่านั้น โดยตั้ง CONFIRM_ANNOUNCE=yes");
    process.exit(1);
  }
  const tournamentId = need("TOURNAMENT_ID");
  await login(page, mark, "TEACHER");
  page.on("dialog", (d) => d.accept());
  await page.goto(`${BASE}/tournament.html?tournamentId=${encodeURIComponent(tournamentId)}`);
  await page.waitForSelector("#ปุ่มประกาศผลรอบ", { timeout: 20000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(2000);
  mark("▶ ตัดเข้าคลิปตรงนี้: ผังทัวนาเมนต์ รอบชิง 🔒");
  await page.click("#ปุ่มประกาศผลรอบ");
  await page.waitForSelector(".bracket-champion", { timeout: 20000 });
  mark("👑 แชมป์ขึ้นแล้ว");
  await wait(4000);
  mark("■ จบฉาก ANNOUNCE");
}

// ฉาก D (วิ 55–65): ประวัติงานของนักเรียน 1 คน → กระดานเกียรติยศ
async function sceneD(page, mark) {
  const who = process.env.EVIDENCE_STUDENT || "ขวานฟ้า";
  await login(page, mark, "TEACHER");
  await page.goto(`${BASE}/quiz-attempts.html`);
  const group = page.locator("summary.accordion-header", { hasText: who });
  await group.waitFor({ timeout: 20000 });
  await wait(1500);
  mark(`▶ ตัดเข้าคลิปตรงนี้: รายการงาน (จะเปิดกลุ่ม ${who})`);
  await group.click();
  await wait(3500);
  mark("เปิดกลุ่มแล้ว");
  await page.goto(`${BASE}/tournament.html`);
  await page.waitForSelector("#กล่องกระดานเกียรติยศ", { timeout: 20000 });
  await page.locator("#กล่องกระดานเกียรติยศ").scrollIntoViewIfNeeded();
  mark("กระดานเกียรติยศ");
  await wait(4500);
  mark("■ จบฉาก D");
}

const scenes = { A: sceneA, B: sceneB, C: sceneC, D: sceneD, ANNOUNCE: sceneAnnounce };
const scene = (process.argv[2] || "").toUpperCase();
if (!scenes[scene]) {
  console.error("ใช้: node demo-day/record_demo.js <A|B|C|D|ANNOUNCE>");
  process.exit(1);
}
record(scene, scenes[scene]).catch((err) => {
  console.error("\nอัดไม่สำเร็จ:", err.message);
  process.exit(1);
});
