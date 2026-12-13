// ประกอบคลิป Demo Day 120 วิ จากเทคที่อัดด้วย record_demo.js — ตาม demo-day/storyboard-v2.md
// รัน: node demo-day/build_clip.js            → demo-day/videos/war-point-demo-draft.mp4 (ยังไม่มีเสียงพากย์)
//      ถ้ามีไฟล์เสียง demo-day/voice/N01.* … N12.* จะวางเสียงตามเวลาซับให้เอง (ตัดเงียบหัวท้าย + loudnorm)
// ต้องมี ffmpeg/ffprobe ใน PATH และ Edge (ใช้เรนเดอร์ภาพซับ/ป้าย/ฉากปิดด้วยฟอนต์ไทยในเครื่อง)
// ข้อความซับ = บทพากย์ N01–N12 ใน storyboard-v2.md (แก้ที่ตาราง LINES ด้านล่างให้ตรงกันเสมอ)
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { chromium } = require("@playwright/test");

const VID = path.join(__dirname, "videos");
const WORK = path.join(VID, "build");
const VOICE = path.join(__dirname, "voice");
const OUT = path.join(VID, process.env.OUT_NAME || "war-point-demo-draft.mp4");
const FPS = 30;

// เทคที่ใช้ (ล็อกชื่อไฟล์ไว้ — อัดใหม่แล้วต้องมาแก้ชื่อ + เวลาเข้า/ออกที่นี่ เวลาอ่านจาก log ของ record_demo.js)
const TAKE = {
  S1S2: "S1S2-2026-12-07T03-52-49.webm", // [อัดใหม่ 2026-12-07 ค่ำ] หัวข้อ "รายการส่งงาน" ตรงเว็บจริง
  S3: process.env.S3_TAKE || "S3-2026-12-07T02-39-03.webm", // อัดผ่าน Google AI Studio (gemini-3.5-flash-lite) · AI ตอบใน 2.4 วิ
  S4: "S4-2026-12-07T01-24-23.webm", // เทคก่อนส่งข้อสอบ: แต้ม 37 → ฉาก S5 ส่งแล้วขึ้น 57 เรื่องต่อกันพอดี
  S5: "S5-2026-12-07T01-30-29.webm", // เทคส่งจริงครั้งเดียว (100/100)
  S7S8: "S7S8-2026-12-07T03-47-12.webm", // [อัดใหม่ 2026-12-07 ค่ำ · การ์ดคู่อยู่กลางจอ ซับไม่บังปุ่ม] บล็อก = ท่ากระโดดหลบ (ไม่มีวงฟ้า) · ล้มนั่งค้างแล้วจาง · ปุ่มส้ม "ดูการต่อสู้คู่นี้"
};

// ลำดับฉาก: in/out = วินาทีในไฟล์เทค · subs = [รหัสบท, เริ่ม, จบ] นับจากต้นฉากนี้
const SCENES = [
  // [2026-12-13 เสียง Botnoi Ava] N02/N03 ยาว ~5.9 วิ → เริ่ม N02 ตอนหน้ารายการขึ้นแล้ว (~6 วิ) + ค้างเฟรมท้าย (ตารางเปิดนิ่งอยู่แล้ว) 2.8 วิ
  { id: "S1S2", take: "S1S2", in: 3.0, out: 20.0, hold: 2.8, subs: [["N01", 0.4, 7.0], ["N02", 7.2, 13.1], ["N03", 13.3, 19.5]] },
  TAKE.S3
    ? { id: "S3", take: "S3", in: +(process.env.S3_IN || 1.0), out: +(process.env.S3_OUT || 21.0), subs: [["N04", 0.4, 5.9], ["N05", 12.0, 17.0]], ai: [5.8, 10.5] }
    : { id: "S3", placeholder: "ฉาก S3 · AI ออกข้อสอบ — รออัด (ต้องเปิด AI proxy)", dur: 22, subs: [["N04", 0.4, 5.4], ["N05", 14, 18.6]], ai: [0.5, 12] },
  { id: "S4", take: "S4", in: 9.0, out: 25.5, subs: [["N06", 0.4, 5.6], ["N07", 9.2, 13.6]] },
  { id: "S5", take: "S5", in: 6.5, out: 24.0, subs: [["N08", 0.4, 6.4]] },
  { id: "S6", image: "S6-board.png", dur: 7.5, subs: [["N09", 0.4, 5.4]] },
  { id: "S7", take: "S7S8", in: 5.3, out: 13.8, subs: [["N10", 0.4, 4.8]] },
  { id: "S8a", take: "S7S8", in: 14.5, out: 23.4, subs: [["N11", 0.4, 5.6]] },
  { id: "S8b", take: "S7S8", in: 84.5, out: 98.0, subs: [] }, // เริ่มก่อนจังหวะบล็อก (ท่าหลบ ~85.5) ~1 วิ → ล้ม → ท่าดีใจ
  { id: "S9", card: "end", dur: 6, subs: [["N12", 1.0, 4.6]] },
];

// บทพากย์ = ซับ (คัดจาก storyboard-v2.md คำต่อคำ)
const LINES = {
  N01: "ครู ป.3 ห้องนี้ดูแลเด็กทั้งห้องคนเดียว งานล้นจนต้องหอบกลับไปทำที่บ้าน",
  N02: "งานที่เด็กส่งถูกรวมไว้แยกรายคน กดดูได้เลยว่าใครส่งอะไร ตรวจแล้วหรือยัง",
  N03: "ทุกงานถูกบันทึกพร้อมเวลาและคะแนน ผู้ปกครองถามเมื่อไหร่ ครูมีหลักฐานให้ดู",
  N04: "ข้อสอบก็ไม่ต้องนั่งคิดเองทีละข้อ แค่วางเนื้อหาบทเรียน แล้วให้ AI ร่างให้",
  N05: "AI แค่ร่าง ครูยังเป็นคนตรวจแก้ก่อนบันทึกทุกครั้ง",
  N06: "ฝั่งเด็ก ปัญหาคือไม่สนใจเรียน คะแนนจึงกลายเป็นแต้ม ไว้เลี้ยงสัตว์ของตัวเอง",
  N07: "ไม่ต้องให้อาหาร ไม่ต้องเฝ้า โตจากการเรียนอย่างเดียว",
  N08: "ทำข้อสอบเสร็จ กดส่ง ระบบตรวจให้ทันที เด็กรู้คะแนนเลย ครูไม่ต้องหอบไปตรวจ",
  N09: "กระดานเกียรติยศโชว์แค่ครึ่งบน ให้กำลังใจ ไม่ประจานใคร",
  N10: "แล้วครูก็จัดทัวนาเมนต์ ให้สัตว์เลี้ยงของเด็กขึ้นสังเวียน",
  N11: "ฉายให้ทั้งห้องลุ้นพร้อมกัน ผลมาจากค่าพลังจริง ไม่ได้กำหนดไว้ก่อน",
  N12: "war-point ลองใช้ได้ที่ลิงก์นี้",
};
const URL_TEXT = "warpoint-191be.web.app";

// โทเคนจาก DESIGN.md / css/style.css (โหมดมืด)
const T = {
  font: '-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans Thai", "Leelawadee UI", Tahoma, sans-serif',
  bgDeep: "#0A0B0E", bgDark: "#16171D", ink: "#F6F8FF", inkMuted: "#AEB7DE",
  yellow: "#FFD21E", teal: "#00B3C8", inkOnBright: "#171B2A",
};

const sh = (args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: ["ignore", "inherit", "inherit"] });
const probeDur = (f) => parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());

async function renderPngs() {
  const browser = await chromium.launch({ channel: process.env.DEMO_CHANNEL || "msedge", headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const shot = async (html, file, transparent = true) => {
    await page.setContent(`<!doctype html><html lang="th"><head><meta charset="utf-8"><style>
      html,body{margin:0;width:1920px;height:1080px;background:transparent;font-family:${T.font};overflow:hidden}
      ${html.css}</style></head><body>${html.body}</body></html>`, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: file, omitBackground: transparent });
  };
  // ซับ: แถบทึบเข้ม ตัวขาว 46px (เกณฑ์สกิล ≥ 44px) contrast ~18:1
  for (const [id, text] of Object.entries(LINES)) {
    await shot({
      // ห้ามใช้ left:50% + translateX(-50%) — กล่องจะกว้างได้แค่ครึ่งจอ (960px) แล้วตัดบรรทัดกลางประโยค
      css: `.wrap{position:absolute;left:0;right:0;bottom:58px;display:flex;justify-content:center}
        .sub{max-width:1760px;box-sizing:border-box;
        padding:16px 34px 20px;border-radius:18px;background:rgba(10,11,14,.86);color:${T.ink};font-size:46px;line-height:1.35;
        font-weight:600;text-align:center;box-shadow:0 6px 24px rgba(0,0,0,.45)}`,
      body: `<div class="wrap"><div class="sub">${text}</div></div>`,
    }, path.join(WORK, `sub_${id}.png`));
  }
  // ป้าย AI (ฉาก S3) — มุมขวาบนใต้แถบเมนู
  await shot({
    css: `.ai{position:absolute;right:56px;top:128px;padding:14px 28px 16px;border-radius:999px;background:${T.teal};color:${T.inkOnBright};
      font-size:40px;font-weight:700;box-shadow:0 6px 0 #00707F,0 10px 28px rgba(0,0,0,.45)}`,
    body: `<div class="ai">✨ AI กำลังร่างข้อสอบให้ครู</div>`,
  }, path.join(WORK, "ai_badge.png"));
  // ฉากปิด S9
  // หน้า setContent เป็น about:blank โหลด file:// ไม่ได้ → ฝังภาพเป็น data URI
  const plate = "data:image/webp;base64," +
    fs.readFileSync(path.join(__dirname, "..", "assets", "arena", "colosseum-night.webp")).toString("base64");
  await shot({
    css: `body{background:${T.bgDeep}}
      .bg{position:absolute;inset:0;background:url("${plate}") center/cover;filter:brightness(.42) saturate(1.1)}
      .fade{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(10,11,14,.2),rgba(10,11,14,.85) 75%)}
      .box{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;color:${T.ink};text-align:center}
      h1{margin:0;font-size:150px;font-weight:800;letter-spacing:1px;text-shadow:0 8px 30px rgba(0,0,0,.6)}
      p{margin:0;font-size:46px;color:${T.inkMuted};font-weight:600}
      .url{margin-top:22px;padding:18px 44px 22px;border-radius:999px;background:${T.yellow};color:${T.inkOnBright};font-size:54px;font-weight:800;box-shadow:0 8px 0 #8A6300}`,
    body: `<div class="bg"></div><div class="fade"></div><div class="box"><h1>🎮 war-point</h1>
      <p>ทำแบบทดสอบ สะสมแต้ม เลี้ยงสัตว์ ลงสนามประลอง</p><div class="url">${URL_TEXT}</div></div>`,
  }, path.join(WORK, "card_end.png"), false);
  // การ์ดแทนฉากที่ยังไม่ได้อัด
  for (const sc of SCENES.filter((s) => s.placeholder)) {
    await shot({
      css: `body{background:${T.bgDark}}.p{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
        color:${T.inkMuted};font-size:54px;font-weight:700;border:8px dashed #2A2D3A;box-sizing:border-box}`,
      body: `<div class="p">${sc.placeholder}</div>`,
    }, path.join(WORK, `ph_${sc.id}.png`), false);
  }
  await browser.close();
}

function buildSegment(sc, i) {
  const out = path.join(WORK, `seg_${String(i).padStart(2, "0")}_${sc.id}.mp4`);
  const enc = ["-r", String(FPS), "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-an"];
  if (sc.take) {
    const f = path.join(VID, TAKE[sc.take]);
    if (!fs.existsSync(f)) throw new Error("ไม่พบไฟล์เทค " + f);
    const hold = sc.hold ? `,tpad=stop_mode=clone:stop_duration=${sc.hold}` : ""; // ค้างเฟรมสุดท้ายให้เสียงพูดจบ
    // -ss/-to ไว้หน้า -i (ตัดที่อินพุต) — ถ้าไว้หลัง -i จะตัดเอาต์พุตทิ้งรวมเฟรมที่ tpad ค้างไว้
    sh(["-ss", String(sc.in), "-to", String(sc.out), "-i", f, "-vf", `fps=${FPS},scale=1920:1080:flags=lanczos,setsar=1${hold}`, ...enc, out]);
  } else if (sc.image) {
    // ภาพนิ่งคมชัด: วางกลางพื้นมืด ตัดขอบขวา 48px (กันตัวอักษรคอลัมน์ข้าง ๆ โผล่) แล้วซูมเข้าช้า ๆ 1.00 → 1.06
    const frames = Math.round(sc.dur * FPS);
    sh(["-loop", "1", "-i", path.join(VID, sc.image), "-filter_complex",
      `[0:v]crop=iw-48:ih:0:0,scale=3000:-2:flags=lanczos,pad=3840:2160:(ow-iw)/2:(oh-ih)/2:color=${T.bgDark.replace("#", "0x")},` +
      `zoompan=z='1+0.06*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1920x1080:fps=${FPS},setsar=1`,
      "-frames:v", String(frames), ...enc, out]);
  } else {
    const img = sc.card ? path.join(WORK, "card_end.png") : path.join(WORK, `ph_${sc.id}.png`);
    sh(["-loop", "1", "-i", img, "-t", String(sc.dur), "-vf", `fps=${FPS},format=yuv420p,setsar=1`, ...enc, out]);
  }
  return out;
}

function voiceFile(id) {
  if (!fs.existsSync(VOICE)) return null;
  const f = fs.readdirSync(VOICE).find((n) => n.toUpperCase().startsWith(id + "."));
  return f ? path.join(VOICE, f) : null;
}

(async () => {
  fs.mkdirSync(WORK, { recursive: true });
  console.log("1/4 เรนเดอร์ซับ ป้าย AI ฉากปิด");
  await renderPngs();

  console.log("2/4 ตัดฉาก");
  const segs = SCENES.map((sc, i) => buildSegment(sc, i));
  const durs = segs.map(probeDur);
  let t = 0;
  const starts = durs.map((d) => { const s = t; t += d; return s; });
  const total = t;
  SCENES.forEach((sc, i) => console.log(`   ${sc.id.padEnd(5)} ${starts[i].toFixed(1).padStart(6)} – ${(starts[i] + durs[i]).toFixed(1).padStart(6)}  (${durs[i].toFixed(1)} วิ)`));
  console.log(`   รวม ${total.toFixed(1)} วิ`);

  console.log("3/4 ต่อฉาก");
  const list = path.join(WORK, "concat.txt");
  fs.writeFileSync(list, segs.map((s) => `file '${s.replace(/\\/g, "/")}'`).join("\n"));
  const joined = path.join(WORK, "joined.mp4");
  sh(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", joined]);

  console.log("4/4 ใส่ซับ ป้าย AI เสียง แล้ว encode");
  const inputs = ["-i", joined];
  const filters = [];
  let last = "0:v", n = 1;
  const srt = [];
  const voices = [];
  const allStarts = SCENES.flatMap((sc, i) => sc.subs.map(([, a]) => starts[i] + a)).sort((x, y) => x - y);
  SCENES.forEach((sc, i) => {
    for (const [id, a, b] of sc.subs) {
      const s = starts[i] + a;
      let e = Math.min(starts[i] + b, total);
      const vf0 = voiceFile(id);
      if (vf0) { // มีเสียงพากย์ → ซับค้างจนเสียงจบ (+0.2 วิ) แต่ไม่ทับซับท่อนถัดไป
        const next = allStarts.find((x) => x > s + 0.01) ?? total;
        e = Math.min(Math.max(e, s + probeDur(vf0) + 0.2), next - 0.1, total);
        if (s + probeDur(vf0) > next) console.log(`   ⚠️ ${id} เสียงยาวเกินช่วง ${(s + probeDur(vf0) - next).toFixed(2)} วิ`);
      }
      inputs.push("-i", path.join(WORK, `sub_${id}.png`));
      filters.push(`[${last}][${n}:v]overlay=0:0:enable='between(t,${s.toFixed(2)},${e.toFixed(2)})'[v${n}]`);
      last = `v${n}`; n++;
      srt.push({ s, e, text: LINES[id] });
      const vf = voiceFile(id);
      if (vf) voices.push({ id, file: vf, at: s });
    }
    if (sc.ai) {
      inputs.push("-i", path.join(WORK, "ai_badge.png"));
      filters.push(`[${last}][${n}:v]overlay=0:0:enable='between(t,${(starts[i] + sc.ai[0]).toFixed(2)},${(starts[i] + sc.ai[1]).toFixed(2)})'[v${n}]`);
      last = `v${n}`; n++;
    }
  });
  filters.push(`[${last}]fade=t=in:st=0:d=0.4,fade=t=out:st=${(total - 0.6).toFixed(2)}:d=0.6[vout]`);

  // เสียงพากย์ (ถ้ามี): ตัดเงียบหัว-ท้าย ปรับดังเท่ากัน วางตามเวลาเริ่มซับ · ไม่มี = แทร็กเงียบ
  const audioIdx = n;
  if (voices.length) {
    voices.forEach((v, k) => {
      inputs.push("-i", v.file);
      filters.push(`[${audioIdx + k}:a]silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,` +
        `loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,adelay=${Math.round(v.at * 1000)}:all=1[a${k}]`);
    });
    filters.push(`${voices.map((_, k) => `[a${k}]`).join("")}amix=inputs=${voices.length}:normalize=0,apad,atrim=0:${total.toFixed(2)}[aout]`);
  } else {
    inputs.push("-f", "lavfi", "-t", total.toFixed(2), "-i", "anullsrc=r=48000:cl=stereo");
  }
  const script = path.join(WORK, "filter.txt");
  fs.writeFileSync(script, filters.join(";\n"));
  // ffmpeg 7+: "-/filter_complex <ไฟล์>" อ่าน filter จากไฟล์ (-filter_complex_script ถูกถอดใน ffmpeg 9)
  sh([...inputs, "-/filter_complex", script, "-map", "[vout]", "-map", voices.length ? "[aout]" : `${audioIdx}:a`,
    "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(FPS),
    "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-t", total.toFixed(2), OUT]);

  // ไฟล์ซับแยก (.srt) เผื่อห้องจัดงานเปิดซับเอง
  const ts = (x) => { const ms = Math.round(x * 1000); const p = (v, l = 2) => String(v).padStart(l, "0");
    return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
  fs.writeFileSync(OUT.replace(/\.mp4$/, ".srt"), srt.map((c, k) => `${k + 1}\n${ts(c.s)} --> ${ts(c.e)}\n${c.text}\n`).join("\n"));

  console.log(`\nเสร็จ: ${OUT}  (${total.toFixed(1)} วิ · เสียงพากย์ ${voices.length}/12 ท่อน)`);
})().catch((e) => { console.error("ประกอบไม่สำเร็จ:", e.message.split("\n")[0]); process.exit(1); });
