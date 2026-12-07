// ─────────────────────────────────────────────────────────────
// local-ai-proxy/key.local.example.js — ต้นแบบ ไม่มีคีย์จริง
//
// ทางเลือกสำรองถ้าไม่สะดวกตั้ง environment variable ก่อนรัน server.js —
// คัดลอกไฟล์นี้เป็นชื่อ key.local.js (ไฟล์นั้นถูก .gitignore ไว้ ไม่ถูก push ขึ้น
// GitHub แน่นอน) แล้วใส่คีย์จริงของคุณ **อย่างใดอย่างหนึ่ง** (อีกช่องเว้นว่างไว้ "")
//   - OpenRouter (ต้องมีเครดิต) — ถ้าใส่ช่องนี้ จะใช้ OpenRouter ก่อน
//   - Google AI Studio (ฟรี สร้างที่ aistudio.google.com → Get API key) [เพิ่ม 2026-12-07]
// ─────────────────────────────────────────────────────────────

module.exports = {
  OPENROUTER_API_KEY: "", // เช่น "sk-or-..."
  GEMINI_API_KEY: ""      // เช่น "AIza..."
};
