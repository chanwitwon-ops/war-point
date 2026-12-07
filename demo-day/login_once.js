// ล็อกอินครั้งเดียวเพื่ออัดคลิป — ผู้ใช้พิมพ์อีเมล/รหัสผ่านเองในหน้าต่าง Chrome ที่สคริปต์เปิดให้
// สคริปต์ไม่อ่าน ไม่เก็บ ไม่พิมพ์รหัสผ่าน: แค่รอจนเข้าหน้าหลักสำเร็จ แล้วบันทึก "session" ที่เบราว์เซอร์ได้มา
// ลงไฟล์ demo-day/.auth/<บทบาท>.json (gitignore แล้ว · firebase.json ไม่ deploy โฟลเดอร์ demo-day)
// record_demo.js ใช้ไฟล์นี้อัดฉากต่าง ๆ โดยไม่ต้องล็อกอินซ้ำ — อัดเสร็จให้ลบโฟลเดอร์ demo-day/.auth ทิ้ง
//
// รัน: node demo-day/login_once.js teacher   (แล้วอีกครั้งด้วย student)
// ค่าเริ่มต้นล็อกอินที่ dev server ในเครื่อง (http://localhost:3000 — ข้อมูล Firestore ชุดเดียวกับเว็บจริง
// แต่เป็นดีไซน์ล่าสุดที่ยังไม่ deploy) · session ผูกกับ origin → ต้องอัดที่ origin เดียวกับที่ล็อกอิน
// (record_demo.js อ่าน origin จากไฟล์ <บทบาท>.meta.json ให้เอง)
const fs = require("fs");
const path = require("path");
const { chromium } = require("@playwright/test");

const ROLE = (process.argv[2] || "").toLowerCase();
if (ROLE !== "teacher" && ROLE !== "student") {
  console.error("ใช้: node demo-day/login_once.js <teacher|student>");
  process.exit(1);
}
const BASE = (process.env.DEMO_URL || "http://localhost:3000").replace(/\/$/, "");
const DIR = path.join(__dirname, ".auth");
const FILE = path.join(DIR, ROLE + ".json");
const ชื่อบทบาท = ROLE === "teacher" ? "ครู" : "นักเรียน";

(async () => {
  fs.mkdirSync(DIR, { recursive: true });
  // Playwright ตัวในเครื่องนี้เปิดแบบเห็นหน้าต่างไม่ได้ (spawn UNKNOWN) → ใช้ Chrome ที่ติดตั้งอยู่แทน
  const browser = await chromium.launch({ headless: false, channel: process.env.LOGIN_CHANNEL || "chrome" });
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: "th-TH" });
  const page = await context.newPage();
  let saved = false;
  page.on("close", () => {
    if (!saved) console.error("\nหน้าต่างถูกปิดก่อนล็อกอินเสร็จ — ยังไม่ได้บันทึก รันคำสั่งเดิมอีกครั้งแล้วล็อกอินในหน้าต่างที่เปิดขึ้นมา");
  });
  await page.goto(`${BASE}/login.html`);
  await page.bringToFront();
  console.log(`\nเปิด Chrome หน้าต่างใหม่แล้ว (${BASE}/login.html)`);
  console.log("หน้าต่างนี้ไม่มีแท็บเดิม/รูปโปรไฟล์ และมีแถบแจ้งว่า Chrome ถูกควบคุมโดยซอฟต์แวร์ทดสอบอัตโนมัติ");
  console.log(`ล็อกอินด้วยบัญชี${ชื่อบทบาท}เดโมในหน้าต่างนั้น (ไม่ใช่ Chrome ที่ใช้ประจำ) — รอได้ถึง 10 นาที`);
  console.log("เข้าหน้าหลักสำเร็จเมื่อไหร่ หน้าต่างจะบันทึกแล้วปิดเอง ไม่ต้องปิดหน้าต่างเอง\n");

  await page.waitForURL(/home\.html/, { timeout: 10 * 60 * 1000 });
  await page.waitForFunction(() => window.CURRENT_USER && window.CURRENT_USER.role, null, { timeout: 30000 });
  const role = await page.evaluate(() => window.CURRENT_USER.role);
  if (role !== ROLE) {
    console.error(`บัญชีนี้เป็น "${role}" ไม่ใช่ "${ROLE}" — ไม่ได้บันทึก ลองใหม่ด้วยบัญชี${ชื่อบทบาท}`);
    saved = true; // กันข้อความ "ปิดก่อนล็อกอิน" ซ้อน
    await browser.close();
    process.exit(1);
  }
  // Firebase Auth เก็บสถานะล็อกอินใน IndexedDB → ต้องเก็บ indexedDB ด้วย
  await context.storageState({ path: FILE, indexedDB: true });
  fs.writeFileSync(path.join(DIR, ROLE + ".meta.json"), JSON.stringify({ base: BASE, role: ROLE }, null, 2));
  saved = true;
  console.log(`บันทึก session ${ชื่อบทบาท}แล้ว: demo-day/.auth/${ROLE}.json (ใช้กับ ${BASE})`);
  await browser.close();
})().catch((err) => {
  console.error("ไม่สำเร็จ:", err.message.split("\n")[0]);
  process.exit(1);
});
