// ประกอบสไลด์เป็นไฟล์เดียว: slides.src.html + ภาพใน slides-assets/ → slides.html (ฝังภาพเป็น data URI)
// ใช้: node demo-day/build_slides.js [--pdf]
//   --pdf  ถ่ายทุกแผ่นเป็น PNG ใน slides-assets/preview/ และทำ slides.pdf สำรอง (ใช้ Edge ผ่าน Playwright)
"use strict";
const fs = require("fs");
const path = require("path");

const DIR = __dirname;
const MIME = { ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp" };

let html = fs.readFileSync(path.join(DIR, "slides.src.html"), "utf8");
let n = 0;
html = html.replace(/src="(slides-assets\/[^"]+)"/g, (_, rel) => {
  const file = path.join(DIR, rel);
  const type = MIME[path.extname(file).toLowerCase()];
  if (!type) throw new Error("ไม่รู้จักชนิดไฟล์: " + rel);
  n++;
  return `src="data:${type};base64,${fs.readFileSync(file).toString("base64")}"`;
});
if (n === 0) throw new Error("ไม่พบภาพให้ฝังเลย — ตัวจับ src น่าจะพัง");
html = html.replace("<!-- ไฟล์ต้นฉบับ: แก้ที่นี่", "<!-- ไฟล์นี้สร้างอัตโนมัติจาก slides.src.html — อย่าแก้ตรงนี้ · ต้นฉบับ: แก้ที่ slides.src.html");
const out = path.join(DIR, "slides.html");
fs.writeFileSync(out, html);
console.log(`ฝังภาพ ${n} ไฟล์ → ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);

// ชุดพกไปเวที: present/slides.html + present/videos/<คลิป> — สไลด์แผ่น 4 อ้างคลิปแบบ path สัมพัทธ์ ต้องย้ายไปทั้งโฟลเดอร์
const clipRel = (html.match(/<video[^>]+src="([^"]+)"/) || [])[1];
if (clipRel) {
  const clipSrc = path.join(DIR, clipRel);
  if (!fs.existsSync(clipSrc)) console.log(`⚠️ ไม่พบคลิป ${clipRel} — สไลด์แผ่น 4 จะโชว์แค่ชื่อแอป (ประกอบคลิปด้วย build_clip.js ก่อน)`);
  else {
    const pack = path.join(DIR, "present");
    fs.mkdirSync(path.join(pack, path.dirname(clipRel)), { recursive: true });
    fs.copyFileSync(out, path.join(pack, "slides.html"));
    fs.copyFileSync(clipSrc, path.join(pack, clipRel));
    console.log(`ชุดพกไปเวที → ${pack} (slides.html + ${clipRel} ${(fs.statSync(clipSrc).size / 1048576).toFixed(1)} MB)`);
  }
}

if (process.argv.includes("--pdf")) {
  (async () => {
    const { chromium } = require("@playwright/test");
    const browser = await chromium.launch({ channel: "msedge" });
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    await page.emulateMedia({ reducedMotion: "reduce" }); // ภาพนิ่ง = สถานะสุดท้ายของโมชัน
    await page.goto("file:///" + out.replace(/\\/g, "/"));
    await page.waitForTimeout(1500); // รอฟอนต์จากเน็ต (ถ้ามี)
    await page.addStyleTag({ content: ".s4 video { display: none !important; } .s4 .watch { display: block !important; } .s4 .big, .s4 .t { visibility: hidden; }" }); // ภาพตัวอย่าง/PDF โชว์ชื่อแอปแทนคลิป
    const total = await page.locator(".slide").count();
    const prev = path.join(DIR, "slides-assets", "preview");
    fs.mkdirSync(prev, { recursive: true });
    for (let i = 1; i <= total; i++) {
      await page.evaluate((k) => { location.hash = "#" + k; dispatchEvent(new HashChangeEvent("hashchange")); }, i);
      await page.keyboard.press("Home");
      for (let k = 1; k < i; k++) await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(prev, `slide-${i}.png`) });
    }
    // PDF: 1 แผ่นต่อหน้า โชว์ทุกแผ่นพร้อมกันแบบไม่ย่อ
    await page.addStyleTag({ content: `
      @page { size: 1920px 1080px; margin: 0 }
      html, body { overflow: visible !important; height: auto !important; }
      #stage { position: static !important; transform: none !important; height: auto !important; }
      .slide { display: flex !important; position: relative !important; width: 1920px; height: 1080px; break-after: page; }
      #bar { display: none !important; }` });
    await page.pdf({ path: path.join(DIR, "slides.pdf"), width: "1920px", height: "1080px", printBackground: true });
    await browser.close();
    console.log(`ภาพตัวอย่าง ${total} แผ่น → ${prev} · PDF → ${path.join(DIR, "slides.pdf")}`);
  })().catch((e) => { console.error(e); process.exit(1); });
}
