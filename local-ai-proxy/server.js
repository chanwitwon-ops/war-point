// ─────────────────────────────────────────────────────────────
// local-ai-proxy/server.js — ตัวกลางเรียก OpenRouter แบบรันในเครื่องของครูเอง
// (ทางเลือกแบบไม่เสียเงิน แทน functions/index.js ที่ต้องใช้ Firebase Blaze plan)
//
// แนวคิด: ปุ่ม AI ทั้ง 2 จุดในแอป ("AI ออกข้อสอบจากบทเรียน", "AI สรุปภาพรวมนักเรียน")
// เป็นการกระทำของ "ครู" เท่านั้น ไม่มีนักเรียนคนไหนต้องใช้ endpoint นี้เลย — ครูจึง
// รันสคริปต์นี้บนเครื่องตัวเองตอนจะใช้ปุ่ม AI (เหมือนเปิด static-server.ps1 ตอน dev)
// คีย์ OpenRouter จริงอยู่ในเครื่องของครูเท่านั้น ไม่เคยถูกส่งออกไปที่เซิร์ฟเวอร์อื่น
// หรือฝังในโค้ดที่ deploy ขึ้น Firebase Hosting เลย
//
// ตั้งใจ bind กับ 127.0.0.1 เท่านั้น (ไม่ใช่ 0.0.0.0) — เครื่องอื่นในวง WiFi เดียวกัน
// เรียกเข้ามาไม่ได้ ต้องเป็นเบราว์เซอร์บนเครื่องเดียวกับที่รันสคริปต์นี้เท่านั้น
// (เบราว์เซอร์อนุญาตให้หน้า https:// เรียก http://localhost ได้ เป็นข้อยกเว้นมาตรฐาน
// สำหรับเครื่องมือ dev — ใช้ได้ทั้งตอนเปิดเว็บจริงที่ deploy แล้วและตอน dev ในเครื่อง)
//
// วิธีรัน: ตั้งค่าคีย์ก่อน แล้วรันสคริปต์นี้ — ดูขั้นตอนเต็มที่ CLAUDE.md หัวข้อ
// "AI proxy แบบรันในเครื่อง (ไม่เสียเงิน)"
//   set OPENROUTER_API_KEY=sk-or-xxxxx   (PowerShell: $env:OPENROUTER_API_KEY="sk-or-xxxxx")
//   หรือคีย์ฟรีจาก Google AI Studio: $env:GEMINI_API_KEY="AIza..."   [เพิ่ม 2026-12-07]
//   node local-ai-proxy/server.js
// ─────────────────────────────────────────────────────────────

var http = require("http");

var PORT = 8787;
var ALLOWED_MODELS = ["google/gemini-2.5-flash-lite"];

// อนุญาตทั้งเว็บจริงที่ deploy แล้วและ origin ตอน dev ในเครื่อง (ปรับเพิ่มได้ถ้าพอร์ต dev ต่างจากนี้)
var ALLOWED_ORIGINS = [
  "https://warpoint-191be.web.app",
  "https://warpoint-191be.firebaseapp.com",
  "http://localhost:3000",
  "http://localhost:3001"
];

// [เพิ่ม 2026-12-07 ผู้ใช้เลือก] ผู้ให้บริการ 2 ทาง — โมเดลเดียวกัน (Gemini 2.5 Flash-Lite) ต่างแค่ทางส่งคำขอ
//   OpenRouter (เดิม) : OPENROUTER_API_KEY — ต้องมีเครดิตในบัญชี
//   Google AI Studio  : GEMINI_API_KEY — คีย์ฟรี สร้างที่ aistudio.google.com ไม่ต้องผูกบัตร
//                       ใช้ endpoint แบบ OpenAI-compatible ของ Google → ส่ง/รับรูปแบบเดียวกับ OpenRouter
//   มีทั้ง 2 คีย์ = ใช้ OpenRouter (ทางเดิม) · หน้าเว็บ/js/ai.js ไม่ต้องแก้อะไร
var ผู้ให้บริการ = {
  openrouter: {
    ชื่อ: "OpenRouter",
    url: "https://openrouter.ai/api/v1/chat/completions",
    ชื่อโมเดล: function (m) { return m; },
  },
  google: {
    ชื่อ: "Google AI Studio",
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    // ชื่อโมเดลจริงเลือกตอนเริ่มรันจากรายชื่อที่คีย์นี้ใช้ได้ (ดู เลือกโมเดลGoogle) — Google เลิกให้บริการรุ่นเก่าเป็นระยะ
    //   ส่งชื่อที่เลิกแล้วไป = HTTP 404 (เจอจริง 2026-12-07 กับ gemini-2.5-flash-lite)
    ชื่อโมเดล: function (m) { return โมเดลGoogle || m.replace(/^google\//, ""); },
  },
};

function อ่านคีย์(ชื่อตัวแปร) {
  var คีย์ = process.env[ชื่อตัวแปร];
  if (!คีย์) {
    try {
      // ทางเลือกสำรอง: อ่านจากไฟล์ local-ai-proxy/key.local.js (gitignored) ถ้าไม่ได้ตั้ง env var
      คีย์ = require("./key.local.js")[ชื่อตัวแปร];
    } catch (e) {
      คีย์ = null;
    }
  }
  return คีย์ || null;
}

var โมเดลGoogle = process.env.GEMINI_MODEL || null; // บังคับรุ่นเองได้ เช่น GEMINI_MODEL=gemini-2.5-flash

// ดึงรายชื่อโมเดลที่คีย์ Google นี้เรียกได้ แล้วเลือกรุ่นเล็กประหยัด (flash-lite) ที่ใหม่สุดและไม่ใช่รุ่นทดลอง
async function เลือกโมเดลGoogle(คีย์) {
  if (โมเดลGoogle) return "ตั้งเองด้วย GEMINI_MODEL";
  var r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", { headers: { "x-goog-api-key": คีย์ } });
  if (!r.ok) throw new Error("ดึงรายชื่อโมเดลไม่ได้: HTTP " + r.status + " " + (await r.text()).slice(0, 200));
  var ชื่อทั้งหมด = ((await r.json()).models || [])
    .filter(function (m) { return (m.supportedGenerationMethods || []).indexOf("generateContent") !== -1; })
    .map(function (m) { return m.name.replace(/^models\//, ""); })
    .filter(function (n) { return /^gemini-[\d.]+-flash(-lite)?$/.test(n) || /^gemini-flash(-lite)?-latest$/.test(n); });
  var รุ่น = function (n) { var v = n.match(/^gemini-([\d.]+)/); return v ? parseFloat(v[1]) : 0; };
  var เรียง = function (a, b) { return รุ่น(b) - รุ่น(a); };
  var lite = ชื่อทั้งหมด.filter(function (n) { return /-lite/.test(n) && รุ่น(n) > 0; }).sort(เรียง);
  var flash = ชื่อทั้งหมด.filter(function (n) { return !/-lite/.test(n) && รุ่น(n) > 0; }).sort(เรียง);
  โมเดลGoogle = lite[0] || flash[0] || (ชื่อทั้งหมด.indexOf("gemini-flash-lite-latest") !== -1 ? "gemini-flash-lite-latest" : ชื่อทั้งหมด[0]);
  if (!โมเดลGoogle) throw new Error("คีย์นี้ไม่มีโมเดล Gemini Flash ให้ใช้");
  return "เลือกจาก " + ชื่อทั้งหมด.length + " รุ่นที่ใช้ได้: " + ชื่อทั้งหมด.join(", ");
}

var คีย์OpenRouter = อ่านคีย์("OPENROUTER_API_KEY");
var คีย์Google = อ่านคีย์("GEMINI_API_KEY");
var ทางที่ใช้ = คีย์OpenRouter ? ผู้ให้บริการ.openrouter : คีย์Google ? ผู้ให้บริการ.google : null;
var คีย์ที่ใช้ = คีย์OpenRouter || คีย์Google;
if (!ทางที่ใช้) {
  console.error("❌ ไม่พบคีย์ AI — ตั้งค่า OPENROUTER_API_KEY หรือ GEMINI_API_KEY (คีย์ฟรีจาก Google AI Studio) เป็น environment variable ก่อนรัน");
  console.error("   หรือสร้างไฟล์ local-ai-proxy/key.local.js (ดูตัวอย่างใน key.local.example.js)");
  process.exit(1);
}

function ตั้งหัวCORS(req, res) {
  var origin = req.headers.origin;
  if (ALLOWED_ORIGINS.indexOf(origin) !== -1) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

var server = http.createServer(function (req, res) {
  ตั้งหัวCORS(req, res);

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.url !== "/callAI" || req.method !== "POST") {
    res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "ไม่พบ endpoint นี้ — ใช้ POST /callAI เท่านั้น" }));
    return;
  }

  var ชิ้นข้อมูล = [];
  req.on("data", function (chunk) { ชิ้นข้อมูล.push(chunk); });
  req.on("end", async function () {
    var body;
    try {
      body = JSON.parse(Buffer.concat(ชิ้นข้อมูล).toString("utf-8") || "{}");
    } catch (e) {
      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "รูปแบบ request body ไม่ถูกต้อง (ต้องเป็น JSON)" }));
      return;
    }

    var messages = body.messages;
    if (!Array.isArray(messages) || messages.length === 0) {
      res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "ต้องส่ง messages เป็น array ไม่ว่าง" }));
      return;
    }
    var โมเดลที่ใช้ = ALLOWED_MODELS.indexOf(body.model) !== -1 ? body.model : ALLOWED_MODELS[0];

    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 15000);

    try {
      var upstream = await fetch(ทางที่ใช้.url, {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + คีย์ที่ใช้,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ model: ทางที่ใช้.ชื่อโมเดล(โมเดลที่ใช้), messages: messages }),
        signal: controller.signal
      });

      if (!upstream.ok) {
        // ข้อความ error ของผู้ให้บริการไม่มีคีย์อยู่ในนั้น — พิมพ์ไว้ในเทอร์มินัลครูเพื่อหาสาเหตุ (ไม่ส่งกลับไปที่หน้าเว็บ)
        console.error(ทางที่ใช้.ชื่อ + " ตอบกลับผิดพลาด: HTTP " + upstream.status + " " + (await upstream.text()).slice(0, 300));
        res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: ทางที่ใช้.ชื่อ + " ตอบกลับผิดพลาด: HTTP " + upstream.status }));
        return;
      }

      var data = await upstream.json();
      var content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (!content) {
        res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "รูปแบบคำตอบจาก " + ทางที่ใช้.ชื่อ + " ไม่ถูกต้อง" }));
        return;
      }

      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ content: content.trim() }));
    } catch (err) {
      if (err.name === "AbortError") {
        res.writeHead(504, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "รอนานเกิน 15 วินาที ไม่ได้รับคำตอบจาก AI" }));
      } else {
        console.error(err);
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "เรียก AI ไม่สำเร็จ: " + err.message }));
      }
    } finally {
      clearTimeout(timeout);
    }
  });
});

server.listen(PORT, "127.0.0.1", async function () {
  if (ทางที่ใช้ === ผู้ให้บริการ.google) {
    try {
      var ที่มา = await เลือกโมเดลGoogle(คีย์ที่ใช้);
      console.log("   โมเดล Google: " + โมเดลGoogle + " (" + ที่มา + ")");
    } catch (e) {
      console.error("⚠️ " + e.message + " — จะลองใช้ชื่อเดิม " + ALLOWED_MODELS[0].replace(/^google\//, ""));
    }
  }
  console.log("✅ local AI proxy พร้อมใช้งานที่ http://localhost:" + PORT + "/callAI (ส่งต่อไป " + ทางที่ใช้.ชื่อ + ")");
  console.log("   (bind เฉพาะ 127.0.0.1 — เครื่องอื่นในวง WiFi เรียกเข้ามาไม่ได้)");
  console.log("   เปิดเว็บ war-point ทิ้งไว้ในเบราว์เซอร์เครื่องนี้แล้วกดปุ่ม AI ได้เลย");
});
