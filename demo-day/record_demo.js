// อัดหน้าจอระบบจริงสำหรับคลิป Demo Day ตาม demo-day/storyboard-v2.md — 1 คำสั่ง = 1 เทค ได้ demo-day/videos/<เทค>-<เวลา>.webm
// รัน: node demo-day/record_demo.js <S1S2|S3|S4|S5|S6|S7S8> [--dry]
//
// [เขียนใหม่ 2026-12-07] แทนฉบับ A/B/C/D (storyboard-120s) — เปลี่ยนจากพิมพ์รหัสผ่านเป็นใช้ session ที่ผู้ใช้ล็อกอินไว้เอง
//   ล็อกอินครั้งเดียวด้วย `node demo-day/login_once.js teacher` และ `... student` (ผู้ใช้พิมพ์รหัสเองในหน้าต่าง Chrome)
//   ไฟล์ session อยู่ใน demo-day/.auth/ (gitignore) · สคริปต์นี้ไม่อ่าน/ไม่พิมพ์รหัสผ่านเลย · อัดเสร็จให้ลบ demo-day/.auth ทิ้ง
// เบราว์เซอร์: Edge แบบ headless (Chromium ที่มากับ Playwright เล่นคลิปมังกร H.264 ไม่ได้ → มังกรจะหาย)
// ภาพ: 1920×1080 โหมดมืด ซูม 1.35 · เคอร์เซอร์จำลอง (วงกลมขาว) เพราะวิดีโอ headless ไม่มีเมาส์ให้เห็น
// เทคที่เขียนข้อมูลจริง: S5 (ส่งข้อสอบ = attempt + แต้มจริง) ต้องตั้ง CONFIRM_SUBMIT=yes · --dry = ซ้อมถึงก่อนกดส่ง
// ไม่มีเทคประกาศผลทัวนาเมนต์ (ย้อนกลับไม่ได้ — storyboard-v2 ไม่ใช้)
const fs = require("fs");
const path = require("path");
const { chromium } = require("@playwright/test");

const OUT_DIR = path.join(__dirname, "videos");
const AUTH_DIR = path.join(__dirname, ".auth");
const ZOOM = 1.35;
const DRY = process.argv.includes("--dry");

// ข้อมูลเดโม (อ่านจากเว็บจริงเมื่อ 2026-12-07 แบบอ่านอย่างเดียว)
const QUIZ_SET_ID = process.env.QUIZ_SET_ID || "kcnyoYz550vYcijkbrtu"; // คณิตศาสตร์ ป.3 — คูณ หาร บวก ลบ (10 ข้อ)
const ANSWERS = (process.env.ANSWERS || "2,1,3,4,2,1,3,4,2,3").split(",").map((x) => parseInt(x, 10)); // ตัวเลือกที่ถูกทุกข้อ
const TOURNAMENT_ID = process.env.TOURNAMENT_ID || "veFXEwk7pFDDuNpnNy0e"; // 28 พ.ย. มังกร × มังกร ยังไม่ประกาศผล
const MATCH_ID = process.env.MATCH_ID || "r1m1";
const EVIDENCE_STUDENT = process.env.EVIDENCE_STUDENT || "ขวานฟ้า";

const LESSON =
  "พืชมีส่วนประกอบสำคัญ ได้แก่ ราก ลำต้น ใบ ดอก และผล " +
  "ราก ทำหน้าที่ดูดน้ำและแร่ธาตุจากดิน และยึดลำต้นไว้กับดิน " +
  "ลำต้น ทำหน้าที่ลำเลียงน้ำจากรากไปยังส่วนต่าง ๆ และชูกิ่งก้านใบ " +
  "ใบ มีสีเขียว ทำหน้าที่สร้างอาหารโดยใช้แสงแดด น้ำ และแก๊สคาร์บอนไดออกไซด์ " +
  "ดอก ทำหน้าที่สืบพันธุ์ เมื่อได้รับการผสมเกสรจะเจริญเป็นผล ภายในผลมีเมล็ด ซึ่งงอกเป็นต้นใหม่ได้";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function session(role) {
  const file = path.join(AUTH_DIR, role + ".json");
  const meta = path.join(AUTH_DIR, role + ".meta.json");
  if (!fs.existsSync(file) || !fs.existsSync(meta)) {
    console.error(`ยังไม่มี session ${role} — รัน: node demo-day/login_once.js ${role} แล้วล็อกอินเองในหน้าต่างที่เปิดขึ้น`);
    process.exit(1);
  }
  return { file, base: JSON.parse(fs.readFileSync(meta, "utf8")).base.replace(/\/$/, "") };
}

// เคอร์เซอร์จำลอง: วาดเป็น element ใน html ที่ถูกซูม → ตำแหน่งต้องหารด้วยค่าซูม (ไม่หาร = เลื่อนไปขวาล่าง 1.35 เท่า)
function cursorScript(zoom) {
  const add = () => {
    if (document.getElementById("__demo_cursor")) return;
    const c = document.createElement("div");
    c.id = "__demo_cursor";
    c.setAttribute("aria-hidden", "true");
    c.style.cssText =
      "position:fixed;left:0;top:0;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;" +
      "background:rgba(255,255,255,.9);border:3px solid #111;box-shadow:0 0 0 3px rgba(255,255,255,.45),0 2px 8px rgba(0,0,0,.5);" +
      "z-index:2147483647;pointer-events:none;transition:transform .1s ease-out;transform:translate(-200px,-200px)";
    document.documentElement.appendChild(c);
    let x = -200, y = -200, s = 1;
    const draw = () => { c.style.transform = `translate(${x}px,${y}px) scale(${s})`; };
    addEventListener("mousemove", (e) => { x = e.clientX / zoom; y = e.clientY / zoom; draw(); }, true);
    addEventListener("mousedown", () => { s = 0.7; draw(); }, true);
    addEventListener("mouseup", () => { s = 1; draw(); }, true);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add);
  else add();
}

async function record(take, role, run) {
  const { file, base } = session(role);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ channel: process.env.DEMO_CHANNEL || "msedge", headless: true });
  const context = await browser.newContext({
    storageState: file,
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: OUT_DIR, size: { width: 1920, height: 1080 } },
    locale: "th-TH",
    colorScheme: "dark",
  });
  const theme = process.env.DEMO_THEME === "light" ? "light" : "dark";
  await context.addInitScript((t) => { try { localStorage.setItem("warpoint-theme", t); } catch (e) {} }, theme);
  // หน้า https เรียก AI proxy ที่ http://localhost ต้องได้สิทธิ์ local network ก่อน (Chrome/Edge รุ่นใหม่) — ไม่รองรับก็ข้าม
  await context.grantPermissions(["local-network-access"], { origin: base }).catch(() => {});
  await context.addInitScript((z) => {
    const add = () => {
      const s = document.createElement("style");
      // ซ่อนลิงก์ "ใส่ข้อมูลตัวอย่าง" ให้เหมือนเว็บจริง — js/quiz-attempts.js โชว์เฉพาะตอนรันที่ localhost (B4)
      s.textContent = "html{zoom:" + z + "}#ลิงก์ใส่ข้อมูลตัวอย่าง{display:none!important}";
      document.documentElement.appendChild(s);
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add);
    else add();
  }, ZOOM);
  await context.addInitScript(cursorScript, ZOOM);

  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const t0 = Date.now();
  const mark = (label) => {
    const s = (Date.now() - t0) / 1000;
    console.log(`[${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(1).padStart(4, "0")}] ${label}`);
  };
  const ui = makeUi(page, base);

  let ok = false;
  try {
    await run(page, ui, mark);
    ok = true;
  } finally {
    const video = page.video();
    await context.close();
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const out = path.join(OUT_DIR, `${take}-${stamp}${DRY ? "-DRY" : ""}${ok ? "" : "-FAILED"}.webm`);
    await video.saveAs(out);
    await video.delete();
    await browser.close();
    if (errors.length) console.log("\nerror ในหน้า:", errors.join(" | "));
    console.log(`\nบันทึกคลิป: ${out}`);
  }
}

function makeUi(page, base) {
  let cx = 960, cy = 640;
  const ui = {
    base,
    async go(p, readySelector) {
      await page.goto(base + p);
      await page.waitForFunction(() => window.CURRENT_USER && window.CURRENT_USER.role, null, { timeout: 30000 });
      if (readySelector) await page.waitForSelector(readySelector, { timeout: 30000 });
      await page.mouse.move(cx, cy); // วาดเคอร์เซอร์ในหน้าใหม่ที่ตำแหน่งเดิม
    },
    // left = ชี้ฝั่งซ้ายของแถว (ตัวเลือกคำตอบเป็นแถวเต็มความกว้าง ชี้กลางแถวดูไม่เหมือนคนกด)
    async glide(target, steps = 28, left = false) {
      const box = await target.boundingBox();
      if (!box) throw new Error("หา element ไม่เจอบนจอ");
      const x = left ? box.x + Math.min(90, box.width / 2) : box.x + box.width / 2;
      const y = box.y + Math.min(box.height / 2, 60);
      await page.mouse.move(x, y, { steps });
      cx = x; cy = y;
      await wait(250);
    },
    async moveTo(x, y, steps = 28) { await page.mouse.move(x, y, { steps }); cx = x; cy = y; },
    async tap(target, steps, left = false) {
      await target.scrollIntoViewIfNeeded();
      await ui.glide(target, steps, left);
      await page.mouse.down(); await wait(90); await page.mouse.up();
    },
    // เลื่อนหน้าแบบนุ่ม ๆ ให้ element อยู่กลางจอ
    async center(target) {
      await target.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "smooth" }));
      await wait(900);
    },
  };
  return ui;
}

// ── S1+S2 (0:00–0:24) ครู: หน้าแรกไทล์ 4 ช่อง → ตรวจงานนักเรียน → แถบแยกรายคน → เปิดดู 1 คน
async function takeS1S2(page, ui, mark) {
  await ui.go("/home.html", "a.tile");
  await page.waitForFunction(() => ![...document.querySelectorAll(".tile-status")].some((e) => /กำลังโหลด/.test(e.textContent)), null, { timeout: 20000 });
  await wait(1500);
  mark("▶ S1 หน้าแรกครู (ไทล์ครบ)");
  await wait(2500);
  const tile = page.locator("a.tile", { hasText: "ตรวจงานนักเรียน" });
  await ui.glide(tile, 40);
  await wait(1500);
  await ui.tap(tile, 6);
  await page.waitForURL(/quiz-attempts\.html/);
  await page.waitForSelector("summary.accordion-header", { timeout: 30000 });
  await page.mouse.move(960, 640);
  await wait(1500);
  mark("▶ S2 รายการส่งงานแยกรายคน");
  await wait(1500);
  const group = page.locator("summary.accordion-header", { hasText: EVIDENCE_STUDENT });
  await ui.tap(group, 32);
  await wait(800);
  mark(`เปิดกลุ่ม ${EVIDENCE_STUDENT}`);
  await ui.moveTo(1500, 980, 30);
  await wait(5000);
  mark("■ จบ S1S2");
}

// ── S3 (0:24–0:50) ครู: วางบทเรียน → AI ออกข้อสอบ → การ์ดคำถาม → ครูแก้ข้อ 1 · ไม่กดบันทึก
async function takeS3(page, ui, mark) {
  try {
    await fetch("http://127.0.0.1:8787/callAI", { method: "OPTIONS" });
  } catch {
    console.error("ยังไม่ได้รัน AI proxy — เปิดอีกเทอร์มินัลแล้วรัน: node local-ai-proxy/server.js");
    process.exit(1);
  }
  await ui.go("/quiz-set-new.html", "#ปุ่มAIออกข้อสอบ");
  await page.fill("#ชื่อชุด", "วิทยาศาสตร์ ป.3 — ส่วนประกอบของพืช");
  await page.fill("#คะแนนเต็ม", "10");
  await page.fill("#เนื้อหาบทเรียน", LESSON);
  await page.fill("#จำนวนข้อ", "5");
  await ui.center(page.locator("#เนื้อหาบทเรียน"));
  await page.mouse.move(960, 640);
  await wait(1200);
  mark("▶ S3 บทเรียนอยู่ในช่อง + ปุ่ม AI");
  await wait(2000);
  if (DRY) { mark("■ DRY: ไม่กดปุ่ม AI"); return; }
  await ui.tap(page.locator("#ปุ่มAIออกข้อสอบ"), 36);
  mark("กดปุ่ม AI (ช่วงรอ AI ตัดให้สั้นตอนตัดต่อ)");
  await page.waitForFunction(() => {
    const s = document.getElementById("กล่องสถานะAI");
    const e = document.getElementById("กล่องเตือนAI");
    return (s && !s.classList.contains("hidden") && s.textContent.includes("✅")) || (e && !e.classList.contains("hidden"));
  }, null, { timeout: 60000 });
  if (await page.locator("#กล่องเตือนAI:not(.hidden)").count()) {
    throw new Error("AI ตอบไม่สำเร็จ: " + (await page.textContent("#กล่องเตือนAI")).trim());
  }
  mark("AI ออกข้อสอบเสร็จ");
  await ui.center(page.locator("#กล่องสถานะAI"));
  await wait(1500);
  const q1 = page.locator("#กล่องคำถาม .q-text").first();
  await q1.waitFor({ timeout: 10000 });
  await ui.center(q1);
  mark("▶ การ์ดคำถามข้อ 1 กลางจอ");
  await wait(2500);
  await ui.tap(q1, 30);
  await q1.evaluate((el) => { el.focus(); el.setSelectionRange(el.value.length, el.value.length); });
  await page.keyboard.type(process.env.EDIT_SUFFIX || " (เลือก 1 คำตอบ)", { delay: 80 });
  mark("ครูแก้คำถามข้อ 1 เสร็จ");
  await ui.moveTo(1500, 980, 30);
  await wait(3000);
  mark("■ จบ S3 (ไม่กดบันทึกชุด)");
}

// ── S4 (0:50–1:04) นักเรียน: หน้าแรก → สัตว์เลี้ยงของฉัน → มังกรเดิน/ขยับเอง → แตะ = หัวเราะ + ลูกโป่งคำพูด
async function takeS4(page, ui, mark) {
  await ui.go("/home.html", "a.tile");
  await page.waitForFunction(() => ![...document.querySelectorAll(".tile-status")].some((e) => /กำลังโหลด/.test(e.textContent)), null, { timeout: 20000 });
  await wait(1500);
  mark("▶ S4 หน้าแรกนักเรียน");
  await wait(2000);
  const tile = page.locator("a.tile", { hasText: "สัตว์เลี้ยงของฉัน" });
  await ui.glide(tile, 36);
  await wait(1000);
  await ui.tap(tile, 6);
  await page.waitForURL(/pet\.html/);
  await page.waitForSelector(".pet-showcase .pet-tap", { timeout: 30000 });
  await page.waitForFunction(() => document.querySelector(".pet-showcase")?.dataset.pose, null, { timeout: 20000 }).catch(() => {});
  await ui.moveTo(1650, 900, 20);
  mark("หน้าสัตว์เลี้ยง (มังกรขยับเอง)");
  await wait(6000);
  const pet = page.locator(".pet-showcase .pet-tap");
  const away = async () => { await wait(350); await ui.moveTo(1090, 860, 14); }; // ไม่ให้เคอร์เซอร์บังหัวมังกร/ลูกโป่ง
  await ui.tap(pet, 24);
  mark("แตะมังกรครั้งที่ 1");
  await away();
  await wait(3200);
  await ui.tap(pet, 14);
  mark("แตะมังกรครั้งที่ 2");
  await away();
  await wait(2700);
  await ui.moveTo(1650, 900, 24);
  await wait(3000);
  mark("■ จบ S4");
}

// ── S5 (1:04–1:18) นักเรียน: ทำข้อสอบปรนัย → กดส่ง → คะแนนตัวใหญ่ → ไปเลี้ยงสัตว์เลี้ยง  ⚠️ เขียนข้อมูลจริง
async function takeS5(page, ui, mark) {
  if (!DRY && process.env.CONFIRM_SUBMIT !== "yes") {
    console.error("เทคนี้กดส่งข้อสอบจริง (เพิ่ม attempt + แต้มให้นักเรียนเดโม) — ซ้อมด้วย --dry ก่อน แล้วตั้ง CONFIRM_SUBMIT=yes เมื่อพร้อม");
    process.exit(1);
  }
  await ui.go(`/quiz-attempt-new.html?quizSetId=${encodeURIComponent(QUIZ_SET_ID)}`, '#กล่องคำถาม input[type="radio"]');
  const count = await page.evaluate(() =>
    new Set([...document.querySelectorAll('#กล่องคำถาม input[type="radio"]')].map((r) => r.name)).size);
  const pick = (qi) => page.locator(`#กล่องคำถาม input[name="ข้อ-${qi}"]`).nth((ANSWERS[qi] || 1) - 1);
  const live = 3; // ข้อท้าย ๆ ที่ให้เห็นเคอร์เซอร์กดในคลิป
  for (let qi = 0; qi < count - live; qi++) await pick(qi).check();
  await ui.center(pick(count - live).locator("xpath=.."));
  await page.mouse.move(960, 640);
  await wait(1200);
  mark(`▶ S5 ตอบไปแล้ว ${count - live} ข้อ เหลือ ${live} ข้อให้เห็นกด`);
  await wait(1200);
  for (let qi = count - live; qi < count; qi++) {
    const choice = pick(qi).locator("xpath=..");
    await ui.tap(choice, 20, true);
    await wait(500);
  }
  const submit = page.locator("#ปุ่มส่งคำตอบ");
  await ui.center(submit);
  await wait(600);
  await ui.glide(submit, 24);
  await wait(800);
  if (DRY) { mark("■ DRY: หยุดก่อนกดส่ง (ไม่เขียนข้อมูล)"); return; }
  await ui.tap(submit, 4);
  mark("กดส่ง (เขียนข้อมูลแล้ว — หลังจากนี้ถ้าพลาด อย่าอัดซ้ำทันที ให้ดูคลิปก่อน)");
  // หลังกดส่ง ข้อมูลถูกเขียนแล้ว → ขั้นที่เหลือห้ามทำให้เทคล้ม (จะได้ไม่ต้องส่งซ้ำ) พลาดก็แค่บันทึกไว้
  try {
    await page.waitForURL(/quiz-attempt-detail\.html/, { timeout: 30000 });
    await page.waitForSelector(".score-hero", { timeout: 30000 });
    await page.mouse.move(1650, 900);
    mark("ขึ้นคะแนนตัวใหญ่");
    await wait(3500);
    const toPet = page.locator('a.btn[href="pet.html"]');
    await ui.tap(toPet, 30);
    await page.waitForURL(/pet\.html/);
    await page.waitForSelector(".pet-showcase .pet-tap", { timeout: 30000 });
    await ui.moveTo(1650, 900, 20);
    mark("หน้าสัตว์เลี้ยง");
    await wait(4000);
  } catch (e) {
    mark("⚠️ ขั้นหลังส่งไม่ครบ: " + e.message.split("\n")[0]);
    await wait(2000);
  }
  mark("■ จบ S5");
}

// ── S6 (1:18–1:26) นักเรียน: สนามประลอง → กระดานเกียรติยศ (ตอนตัดต่อครอปให้เห็นแค่ฝั่งคะแนนสูงสุด — แชมป์รายสัปดาห์ยังเป็น Pixie)
async function takeS6(page, ui, mark) {
  await ui.go("/home.html", "a.tile");
  await wait(1500);
  mark("▶ S6 หน้าแรกนักเรียน");
  const tile = page.locator("a.tile", { hasText: "สนามประลอง" });
  await ui.tap(tile, 36);
  await page.waitForURL(/tournament\.html/);
  await page.waitForSelector("#กล่องกระดานเกียรติยศ", { timeout: 30000 });
  await page.waitForFunction(() => !/กำลังโหลด/.test(document.getElementById("กล่องกระดานเกียรติยศ").textContent), null, { timeout: 20000 });
  await page.mouse.move(1650, 950);
  mark("กระดานเกียรติยศ");
  await wait(6000);
  mark("■ จบ S6");
}

// ── S7+S8 (1:26–1:53) ครู: ผังทัวนาเมนต์ → ดูรายละเอียดคู่ชิง → ▶ เล่น ×2 จนจบ (ผู้ชนะเล่นท่าดีใจ) · ไม่ประกาศผล
async function takeS7S8(page, ui, mark) {
  await ui.go(`/tournament.html?tournamentId=${encodeURIComponent(TOURNAMENT_ID)}`, `a[href*="tournament-match"]`);
  await wait(1500);
  mark("▶ S7 ผังทัวนาเมนต์");
  const link = page.locator(`a[href*="match=${MATCH_ID}"]`).first();
  // [แก้ 2026-12-07] ปุ่ม "▶ ดูการต่อสู้คู่นี้" (เดิมลิงก์เล็ก) อยู่ขอบล่างจอ ซับ N10 บังพอดีตอนกด
  // → เลื่อนการ์ดคู่ให้อยู่กลางจอก่อน ปุ่มจะอยู่เหนือแถบซับ
  await wait(800);
  await ui.center(page.locator(".bracket-match").first());
  await wait(1700);
  await ui.tap(link, 36);
  await page.waitForURL(/tournament-match\.html/);
  await page.waitForSelector("#ปุ่มเล่น:not([disabled])", { timeout: 30000 });
  await page.waitForSelector(".arena-hud", { timeout: 30000 });
  // ซูม 1.35 แล้วสนาม + ปุ่มเล่นไม่พอดีจอถ้าอยู่บนสุด (ปุ่มเล่นอยู่ y≈1124) → กดเล่นแล้วหน้าเลื่อนจนหัวสนามขาด
  // จัดสนามไว้กลางจอก่อน: สนาม ≈ 270–810 ปุ่มเล่น ≈ 950–1031 เห็นครบโดยไม่ต้องเลื่อนอีก (วัด 2026-12-07)
  await wait(1200);
  await ui.center(page.locator(".battle-arena").first());
  await page.mouse.move(960, 640);
  await wait(2000);
  mark("▶ S8 ฉากโคลอสเซียม + แถบเลือด");
  await ui.tap(page.locator("#ปุ่มเล่น"), 30);
  await ui.tap(page.locator("#ปุ่มความเร็ว"), 16);
  mark("กดเล่น ×2");
  await ui.moveTo(1880, 1040, 20); // หลบเคอร์เซอร์ออกจากสนาม
  await page.waitForFunction(() => {
    const m = (document.getElementById("ตัวนับเหตุการณ์") || {}).textContent?.match(/(\d+)\s*\/\s*(\d+)/);
    return m && m[1] === m[2] && +m[2] > 0;
  }, null, { timeout: 6 * 60 * 1000, polling: 250 });
  mark("รีเพลย์จบ ผู้ชนะขึ้น (ท่าดีใจ)");
  await wait(6000);
  mark("■ จบ S7S8");
}

// ── S6 แบบภาพนิ่งคมชัด: ภาพหน้าจอจริงความละเอียด 2 เท่า เฉพาะ "คะแนนสูงสุด · ครึ่งบนของห้อง"
// เหตุผล: คอลัมน์ "แชมป์รายสัปดาห์" อยู่ติดกัน (ยังโชว์เหินฟ้าเป็น Pixie ตามสัปดาห์ 16–22 พ.ย.) — ครอปวิดีโอให้แคบขนาดนั้นตัวหนังสือจะเบลอ
// ได้ demo-day/videos/S6-board.png → build_clip.js ทำเป็นภาพเคลื่อนช้า ๆ (ซูมเข้า) ไม่ต้องอัดวิดีโอ
async function shotS6() {
  const { file, base } = session("student");
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ channel: process.env.DEMO_CHANNEL || "msedge", headless: true });
  const context = await browser.newContext({
    storageState: file, viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, locale: "th-TH", colorScheme: "dark",
  });
  await context.addInitScript(() => { try { localStorage.setItem("warpoint-theme", "dark"); } catch (e) {} });
  await context.addInitScript((z) => {
    const add = () => { const s = document.createElement("style"); s.textContent = "html{zoom:" + z + "}"; document.documentElement.appendChild(s); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
  }, ZOOM);
  const page = await context.newPage();
  await page.goto(base + "/tournament.html");
  await page.waitForSelector("#กล่องกระดานเกียรติยศ .honor-col", { timeout: 30000 });
  await page.waitForFunction(() => !/กำลังโหลด/.test(document.getElementById("กล่องกระดานเกียรติยศ").textContent), null, { timeout: 20000 });
  await wait(800);
  const box = await page.evaluate(() => {
    const board = document.getElementById("กล่องกระดานเกียรติยศ").getBoundingClientRect();
    const col = document.querySelector("#กล่องกระดานเกียรติยศ .honor-col").getBoundingClientRect();
    return { x: board.left, y: board.top, width: col.right - board.left + 24, height: board.height };
  });
  const out = path.join(OUT_DIR, "S6-board.png");
  await page.screenshot({ path: out, clip: box });
  await browser.close();
  console.log("บันทึกภาพ:", out, JSON.stringify(box));
}

const takes = {
  S1S2: ["teacher", takeS1S2],
  S3: ["teacher", takeS3],
  S4: ["student", takeS4],
  S5: ["student", takeS5],
  S6: ["student", takeS6],
  S7S8: ["teacher", takeS7S8],
};
const take = (process.argv[2] || "").toUpperCase();
if (take === "S6SHOT") {
  shotS6().catch((err) => { console.error("ถ่ายภาพไม่สำเร็จ:", err.message.split("\n")[0]); process.exit(1); });
} else if (!takes[take]) {
  console.error("ใช้: node demo-day/record_demo.js <" + Object.keys(takes).join("|") + "|S6SHOT> [--dry]");
  process.exit(1);
} else {
  record(take, takes[take][0], takes[take][1]).catch((err) => {
    console.error("\nอัดไม่สำเร็จ:", err.message.split("\n")[0]);
    process.exit(1);
  });
}
