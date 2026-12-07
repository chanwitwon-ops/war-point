// ─────────────────────────────────────────────────────────────
// js/pet-animation.js — เวทีแอนิเมชันการต่อสู้ (ชั้นแสดงผลล้วน ไม่คำนวณผลใดๆ)
// ยกเทคนิคมาจากเครื่องมือทดลอง experiments/battle-animation-test/battle-test.html
// (chroma-key คีย์สีน้ำเงินออกผ่าน canvas, โหลดคลิปเป็น blob ล่วงหน้า) · ลูกพลังยิงตรงแนวนอนจากคทา
// ไปหาเป้า โดยโค้ดเป็นคนพาลูกไป (เปลี่ยนจากยิงขึ้นฟ้าเมื่อ 2026-11-08) — ผู้เรียกบอกว่าจะเล่นท่าอะไรตาม battle log เท่านั้น
//
// สลับคลิปใหม่: วางไฟล์ทับใน assets/pets/<speciesKey>/ ชื่อเดิม ไม่ต้องแก้โค้ด (ถ้าจังหวะ
// เริ่มของคลิปใหม่ต่างจากเดิม ให้แก้ startOffset ใน PET_CLIP_CONFIG ด้านล่างเท่านั้น)
//
// ── สัญญา ──
// window.สร้างเวทีต่อสู้(ที่วาง: HTMLElement, speciesA: string, speciesB: string)
//   → เวที | null (null ถ้าสายพันธุ์ใดไม่มีคลิป — ผู้เรียกใช้ข้อความแทน)
// เวที.ยิง(ฝั่งผู้ยิง: "A"|"B", ผลลัพธ์: "hit"|"miss"|"block", ตัวเลือก?: { ลูกที่สอง: bool })
//   → Promise  เล่นท่ายิง + ลูกพลังบินตรงไปหาเป้า + ท่ารับ · ลูกที่สอง = ยิงต่อทันทีไม่เล่นท่าร่ายซ้ำ
// เวที.ข้อความลอย(ฝั่ง, ข้อความ)                  แสดงตัวเลข/คำเหนือหัวชั่วครู่
// เวที.หมดแรง(ฝั่ง)  /  เวที.รีเซ็ต()               ทำให้ตัวที่แพ้จางลง / กลับสภาพเริ่มต้น
// เวที.ดีใจ(ฝั่ง) → Promise<bool>                    ท่าชนะ (สเปก 02 ซ.18 ข้อ 6) — false = สายนี้ไม่มีคลิปดีใจ
// window.สร้างโชว์สัตว์เลี้ยง(...)                   หน้าสัตว์เลี้ยง (ซ.17 + ซ.18) — สัญญาอยู่ที่ตัวฟังก์ชันด้านล่าง
// ─────────────────────────────────────────────────────────────

(function () {
  // [เพิ่ม 2026-12-07] ภาพฉากหลังโคลอสเซียมแบบภาพนิ่ง (ใบสั่งงานเจนรอบ 2 ข้อ 7) — อ้างจากตำแหน่งของสคริปต์นี้ (js/ → root)
  // หน้าทดสอบที่อยู่ลึกใน experiments/ จึงได้ภาพเดียวกับหน้าจริง · โหลดไม่ได้ = ใช้ฉาก SVG ที่โค้ดวาดเหมือนเดิม
  var รากเว็บ = document.currentScript && document.currentScript.src
    ? new URL("../", document.currentScript.src).href
    : document.baseURI;
  var ไฟล์ภาพฉาก = new URL("assets/arena/colosseum-night.webp", รากเว็บ).href;
  var ภาพฉากพร้อม = null; // Promise<bool> โหลดครั้งเดียวทั้งหน้า
  function ติดภาพฉาก(สนาม) {
    if (!ภาพฉากพร้อม) {
      ภาพฉากพร้อม = new Promise(function (resolve) {
        var ภาพ = new Image();
        ภาพ.onload = function () { resolve(true); };
        ภาพ.onerror = function () { console.warn("โหลดภาพฉากไม่ได้ ใช้ฉาก SVG แทน: " + ไฟล์ภาพฉาก); resolve(false); };
        ภาพ.src = ไฟล์ภาพฉาก;
      });
    }
    ภาพฉากพร้อม.then(function (ได้) {
      if (!ได้ || !สนาม.isConnected) return;
      สนาม.style.backgroundImage = 'url("' + ไฟล์ภาพฉาก + '")';
      สนาม.classList.add("has-plate");
    });
  }

  // [เพิ่ม 2026-11-17 F3] ความเร็วรีเพลย์ (1 = ปกติ, 2 = เร็วสองเท่า) — ใช้ทั้งคลิป (playbackRate)
  // และเวลาที่โค้ดกำหนดเอง (ลูกพลังบิน, รอ, กองเชียร์) · หน้า tournament-match ตั้งผ่าน window.ตั้งความเร็วรีเพลย์()
  var ความเร็ว = 1;
  window.ตั้งความเร็วรีเพลย์ = function (n) { ความเร็ว = n > 0 ? n : 1; };
  window.ความเร็วรีเพลย์ = function () { return ความเร็ว; };

  var PET_CLIP_CONFIG = {
    pixie: {
      base: "assets/pets/pixie/",
      startOffset: { idle: 0, cast: 0, hit: 0, dodge: 1.6 },
      // ตำแหน่ง crop ลูกพลังงานในเฟรมคลิป projectile (วัดจากคลิปปัจจุบัน — คลิปใหม่อาจต้องวัดใหม่)
      // ใช้เฉพาะสายพันธุ์ที่ไม่มี castRelease (Pixie ใช้ก้อนพลังจากท่าร่ายแทน ดูด้านล่าง)
      projectileRect: { x: 259, y: 74, w: 346, h: 346 },
      // [เพิ่ม 2026-11-08] ปรับขนาด/ตำแหน่งตัวละครให้เท่ากันทุกคลิป — แต่ละคลิปที่ AI สร้างมาซูมไม่เท่ากัน
      // วัดกรอบตัวละครทุกเฟรม (ffmpeg 10fps, ตัดพื้นหลังและแสงออก) ที่ท่าปกติต้นคลิป:
      //   idle สูง 360 เท้าที่ y 432 กลางตัว x 433 (ใช้เป็นมาตรฐาน)
      //   cast สูง 440 เท้า 476 กลาง 384 · hit สูง 320 เท้า 418 กลาง 436 · dodge สูง 336 เท้า 396 กลาง 431
      // ย่อ/ขยายทั้งคลิปด้วยค่าคงที่ s แล้วเลื่อนให้จุด (ax, ay) ของคลิปไปอยู่ที่จุดมาตรฐานของ idle
      // (ค่าคงที่ต่อคลิป ไม่ปรับทีละเฟรม — ท่าทางในคลิป เช่น ตัวพุ่งออกข้างตอนหลบ จึงยังอยู่ครบ)
      // ท่าที่ต้องกลับด้านเทียบกับท่ายืน (ดู กลับด้านสำหรับ):
      //   dodge — ในคลิปตัวพุ่งไปทางขวา ต้องกลับให้หลบ "ออกจาก" คู่ต่อสู้เสมอ
      //   hit   — คลิปนี้ AI สร้างมากลับด้าน (ถือคทามือซ้ายของจอ ท่าอื่นถือขวา) และตัวเด้งไปทางขวา
      //           กลับด้านแล้วคทาอยู่ข้างเดิม และตัวเด้งถอยออกจากฝั่งที่ถูกยิงมา (วัดเฟรมจริง 2026-11-08)
      flip: { dodge: true, hit: true },
      fit: {
        anchor: { x: 433, y: 432 },
        cast: { s: 360 / 440, ax: 384, ay: 476 },
        hit: { s: 360 / 320, ax: 436, ay: 418 },
        dodge: { s: 360 / 336, ax: 431, ay: 396 }
      },
      // [เพิ่ม 2026-11-08] คลิปท่าร่ายของ Pixie ปล่อยก้อนพลังสีขาวเหลืองก้อนใหญ่ออกจากคทาเองในคลิป
      // (วัดจากเฟรมจริงด้วย ffmpeg): หลุดจากคทาที่ 3.3 วินาที จุดศูนย์กลาง (665, 260) ในเฟรม 864×496
      // ขนาดราว 100px — ตั้งแต่วินาทีนั้นจะลบพิกเซลสว่าง (ก้อนพลัง/ประกาย) ทางขวาของ x 645 ทิ้ง แล้วให้โค้ดวาดก้อนพลัง
      // ขนาด/สีเดียวกันบินต่อไปหาเป้า ก้อนที่เห็นตอนร่ายกับก้อนที่ยิงออกไปจึงเป็นก้อนเดียวกัน
      castRelease: {
        at: 3.3,
        x: 665, y: 260, size: 100,
        eraseRightOf: 645,
        // สีแสงเก็บจากเฟรมคลิป (เป็นสีของเอฟเฟกต์ในคลิป ไม่ใช่สี UI จึงไม่ได้มาจาก token)
        glow: ["rgba(255,255,250,1)", "rgba(255,248,200,0.95)", "rgba(255,236,150,0.45)", "rgba(255,230,140,0)"]
      }
    },
    // [เพิ่ม 2026-11-28 สเปก 02 ซ.16] มังกร — คลิป Seedance 2.0 Mini 4 ท่า (ไม่มี projectile.mp4: ใช้ castRelease)
    // ทุกคลิปสร้างจากภาพตั้งต้นเดียวกัน กรอบตัวตอนต้น/ท้ายคลิปตรงกันทุกท่า (x 212–589 y 32–471 คลาดไม่เกิน 2px)
    // จึงไม่ต้องมี fit · หันขวาทุกท่า ถอย/หลบไปทางซ้ายเอง จึงไม่ต้อง flip (วัดจริง 2026-11-28 ดู log)
    dragon: {
      base: "assets/pets/dragon/",
      // hit: ข้ามลำแสงสีขาวที่ AI ใส่มาเอง (เฟรม 3–12) เริ่มที่ท่าเบ้หน้ากลางแรงกระแทก
      // dodge: ข้ามช่วงย่อตัวเตรียมกระโดด (กระโดดจริงเริ่ม 0.75 วินาที)
      startOffset: { idle: 0, cast: 0, hit: 0.55, dodge: 0.6 },
      // [เพิ่ม 2026-12-06 สเปก 02 ซ.18] ท่าบนหน้าสัตว์เลี้ยงที่ "วางไฟล์แล้ว" (ชื่อท่า = ชื่อไฟล์ <ท่า>.mp4 ใน base)
      // ใส่ชื่อเฉพาะท่าที่มีไฟล์จริง (ไม่ใส่ = ข้ามท่านั้น ไม่ขอไฟล์ที่ยังไม่มี)
      // [แก้ 2026-12-07] วางไฟล์จากใบสั่งงานเจนรอบ 2 แล้ว 4 ท่า — วัดกรอบตัว (คีย์สีเดียวกับโค้ดนี้ 8fps ทุกเฟรม)
      // ต้น/ท้ายคลิปตรงกับท่าต่อสู้เดิม x 214–588 y 32–470 ทุกคลิป จึงไม่ต้องมี fit · walk ท้ายคลิปหางแกว่งไปทางขวา ~30px ตัวไม่เลื่อน
      // (idle ใหม่ที่เจนมาซูมใหญ่จนเท้าขาด x 146–638 y 14–494 — ยังไม่ใช้ ใช้ idle เดิมไปก่อน)
      ท่าโชว์: ["walk", "look", "stretch", "happy"],
      // ท่าที่กางออกเกินกรอบท่ายืนมากสุด (จุดในเฟรม 864): happy x 150–676 เทียบท่ายืน 214–588 → ขวา +88 ซ้าย −64
      // หันได้ทั้งสองทาง จึงเผื่อเท่ากันสองข้าง 90 จุด (หน้าสัตว์เลี้ยงใช้กันท่าดีใจ/บิดขี้เกียจล้นขอบเวที ซ.18-c)
      เผื่อท่ากว้าง: 90,
      flip: { dodge: false, hit: false },
      // ลูกไฟกลมหลุดจากปากที่ 1.75 วินาที (เฟรม 42) แกนลูกศูนย์กลาง (706, 259) กว้างราว 57px
      // หลังจากนั้น AI ยืดเป็นสายไฟถึงขอบจอ → ลบทุกพิกเซลทางขวาของ x 650 (ปลายจมูกไปไกลสุด ~642)
      castRelease: {
        at: 1.75,
        // [แก้ 2026-11-28] size 70 → 90: ผู้ใช้เห็นว่าลูกเล็กดูเหมือน "ถุย" มากกว่าปล่อยพลัง
        x: 706, y: 259, size: 90,
        eraseRightOf: 650,
        eraseAll: true,
        // สีเก็บจากเฟรมคลิป: แกน (254,235,178) → กลาง (248,199,89) → ขอบ (250,177,63)
        glow: ["rgba(254,240,190,1)", "rgba(250,205,95,0.95)", "rgba(250,170,60,0.5)", "rgba(245,140,45,0)"],
        // [เพิ่ม 2026-11-28] ลูกไฟจากคลิป AI (projectile.mp4) แทนวงกลมไล่สี — ผู้ใช้เห็นว่ายัง "ห่างไกลความสวยงาม"
        // AI วาดมาเป็นเปลวไฟตั้งตรงกลางเฟรม (มีเงาใต้ฐาน + หางบางๆ ทางซ้าย) → ครอปเฉพาะตัวเปลว (ตัดเงา/หาง)
        // แล้วหมุน 90° ให้ปลายเปลวชี้ไปข้างหลัง แกนสว่างอยู่ด้านหน้า เหมือนดาวหาง · เล่นวนตลอดระหว่างบิน
        // กรอบวัดจากทุกเฟรม (ไฟสว่าง x 295–574 หนาแน่น, ฐาน ~445, เงา 445–459) + ภาพกริดเฟรม 1.0 วินาที
        clip: { rect: { x: 285, y: 20, w: 305, h: 425 } },
        // [เพิ่ม 2026-11-28] เอฟเฟกต์ไฟ (แสงวาบตอนปล่อย / หางไฟ / ไฟระเบิดตอนโดน) — สีโทนเดียวกับไฟในคลิป
        // เติมแดงเข้มที่ขอบ (230,80,30 — ขอบเปลวไฟในคลิปเฟรม 44–48) ให้ดูเป็นไฟ ไม่ใช่แสงเหลืองล้วน
        fx: {
          flash: ["rgba(255,240,180,0.9)", "rgba(250,160,50,0.55)", "rgba(230,80,30,0.2)"],
          trail: ["rgba(255,225,140,0.9)", "rgba(250,150,50,0.75)", "rgba(230,80,30,0.4)"],
          burst: ["rgba(255,245,200,0.95)", "rgba(250,170,60,0.8)", "rgba(230,80,30,0.45)"]
        }
      }
    }
  };

  var ท่าทั้งหมด = ["idle", "cast", "hit", "dodge"];

  // ── [เพิ่ม 2026-12-06 สเปก 02 ซ.18] ท่าเพิ่มนอกเหนือ 4 ท่าต่อสู้ ──
  //   walk    = เดินอยู่กับที่ หันขวา (โค้ดเลื่อนตัวไปบนพื้นเวทีและกลับภาพตอนเดินซ้ายเอง)
  //   look / stretch = ท่าเล่น (มองซ้ายขวา / บิดขี้เกียจ) เล่นจบคลิป 1 ครั้ง
  //   happy   = ดีใจ/หัวเราะ — ตอนเด็กแตะสัตว์เลี้ยง (ข้อ 3) และท่าชนะตอนรีเพลย์จบ (ข้อ 6)
  // รายการต่อสายอยู่ที่ PET_CLIP_CONFIG[สาย].ท่าโชว์ — สายที่ไม่มีรายการ (Pixie ตอนนี้) = ยืนอย่างเดียว ไม่มีท่าดีใจ (ข้อ 8)
  // หน้าทดสอบตั้ง window.PET_SHOWCASE_CLIPS_OVERRIDE = { dragon: [...] } ก่อนสร้างเวที/โชว์ เพื่อลองด้วยคลิปแทนชั่วคราวได้
  var ท่าเล่นทั้งหมด = ["look", "stretch"];
  function ท่าเพิ่มของ(speciesKey) {
    var แทน = window.PET_SHOWCASE_CLIPS_OVERRIDE;
    if (แทน && Array.isArray(แทน[speciesKey])) return แทน[speciesKey].slice();
    var c = PET_CLIP_CONFIG[speciesKey];
    return c && Array.isArray(c.ท่าโชว์) ? c.ท่าโชว์.slice() : [];
  }
  function สุ่มช่วง(ต่ำ, สูง) { return ต่ำ + Math.random() * (สูง - ต่ำ); }
  function สุ่มจาก(รายการ) { return รายการ[Math.floor(Math.random() * รายการ.length)]; }

  // พื้นหลังคลิปเป็นสีน้ำเงิน (ดู comment ใน battle-test.html เรื่องไล่เฉด) — ค่าเดียวกับที่ทดสอบผ่านแล้ว
  function ความโปร่งใส(r, g, b) {
    if (b > 150 && b - r > 60 && b - g > 40) return 0;
    // [เพิ่ม 2026-11-08] ขอบแสงฟุ้งรอบคทา (ฟ้าอ่อนอมเขียว เช่น 190,235,255) ไม่ผ่านเกณฑ์ข้างบน
    // จึงค้างเป็นวงแสงสีฟ้า — ให้จางตามความ "ฟ้า" แทน · ปลอดภัยกับตัวละคร เพราะสีเขียว/น้ำตาล/ขาว
    // ของตัวละครมี b ไม่เกิน g หรือ b แทบเท่า r เสมอ
    if (b > g && b - r > 25) return Math.max(0, Math.min(255, 255 - (b - r - 25) * 7));
    return 255;
  }

  // พิกัดในเฟรมคลิป → พิกัดบน canvas ตัวละคร หลังปรับขนาดตาม fit ของท่านั้น (ไม่มี fit = เท่าเดิม)
  function แปลงตามfit(fit, x, y) {
    if (!fit) return { x: x, y: y, s: 1 };
    return { x: fit.tx + (x - fit.ax) * fit.s, y: fit.ty + (y - fit.ay) * fit.s, s: fit.s };
  }

  function วาดแบบคีย์สี(ctx, video, w, h, srcRect, fit) {
    if (srcRect) {
      ctx.drawImage(video, srcRect.x, srcRect.y, srcRect.w, srcRect.h, 0, 0, w, h);
    } else if (fit) {
      // canvas ตัวละครขนาดเท่าเฟรมคลิป (864×496) — วาดย่อ/ขยายแล้วเลื่อนให้จุดยึดตรงกับมาตรฐาน
      var มุม = แปลงตามfit(fit, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(video, มุม.x, มุม.y, w * fit.s, h * fit.s);
    } else {
      ctx.drawImage(video, 0, 0, w, h);
    }
    var เฟรม = ctx.getImageData(0, 0, w, h);
    var d = เฟรม.data;
    for (var i = 0; i < d.length; i += 4) {
      var a = ความโปร่งใส(d[i], d[i + 1], d[i + 2]);
      if (a < d[i + 3]) d[i + 3] = a;
    }
    ctx.putImageData(เฟรม, 0, 0);
  }

  // โหลดทั้งไฟล์เป็น blob ก่อน — seek ทันที ไม่ค้างเฟรมว่าง (ดูเหตุผลใน battle-test.html)
  var แคชblob = {};
  function blobของ(url) {
    if (!แคชblob[url]) {
      แคชblob[url] = fetch(url).then(function (r) {
        if (!r.ok) throw new Error("โหลดคลิปไม่ได้: " + url);
        return r.blob();
      }).then(function (b) { return URL.createObjectURL(b); });
    }
    return แคชblob[url];
  }

  function วิดีโอเงียบ() {
    var v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    return v;
  }

  function สร้างตัวละคร(canvas, config, หันซ้าย, ท่าเพิ่ม) {
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    var วิดีโอ = {};
    var พร้อม = {}; // [เพิ่ม 2026-12-06 ซ.18] ท่าที่โหลดเฟรมแรกได้แล้ว — ท่าดีใจที่โหลดไม่ได้จะถูกข้าม
    // ท่าต่อสู้ 4 ท่าเสมอ + ท่าดีใจถ้าสายนี้มีคลิป (ใช้เป็นท่าชนะ ซ.18 ข้อ 6) — ท่าเดิน/ท่าเล่นใช้แค่หน้าสัตว์เลี้ยง ไม่โหลดที่นี่
    var ท่าที่โหลด = ท่าทั้งหมด.concat((ท่าเพิ่ม || []).indexOf("happy") >= 0 ? ["happy"] : []);
    ท่าที่โหลด.forEach(function (ท่า) {
      var v = วิดีโอเงียบ();
      blobของ(config.base + ท่า + ".mp4").then(function (url) { v.src = url; }).catch(function (e) { console.error(e); });
      var offset = config.startOffset[ท่า] || 0;
      if (offset > 0) {
        v.addEventListener("loadedmetadata", function () { v.currentTime = offset; }, { once: true });
      }
      v.addEventListener("loadeddata", function () { พร้อม[ท่า] = true; }, { once: true });
      วิดีโอ[ท่า] = v;
    });

    var ปัจจุบัน = วิดีโอ.idle;
    var หยุดวาด = false;

    // ท่าที่ระบุใน config.flip กลับด้านจากท่าปกติเสมอ (เหตุผลของแต่ละท่าอยู่ที่ PET_CLIP_CONFIG)
    function กลับด้านสำหรับ(ท่า) {
      var ต้องกลับ = config.flip ? !!config.flip[ท่า] : ท่า === "dodge";
      return ต้องกลับ ? !หันซ้าย : หันซ้าย;
    }

    // จังหวะปล่อยก้อนพลังของท่าร่าย (ถ้าสายพันธุ์นี้มี castRelease) — resolve เมื่อคลิปเดินถึงวินาทีที่กำหนด
    var รอปล่อย = null;   // { resolve } ระหว่างเล่นท่าร่าย
    var ลบขวา = false;     // หลังปล่อยแล้ว ลบส่วนขวาของเฟรมท่าร่าย (ก้อนพลังของคลิป) ทิ้ง

    // fit ของแต่ละท่า พร้อมจุดปลายทาง (tx, ty) = จุดมาตรฐานของ idle
    var fitของท่า = {};
    ท่าทั้งหมด.forEach(function (ท่า) {
      var f = config.fit && config.fit[ท่า];
      fitของท่า[ท่า] = f ? { s: f.s, ax: f.ax, ay: f.ay, tx: config.fit.anchor.x, ty: config.fit.anchor.y } : null;
    });

    function วนวาด() {
      if (หยุดวาด) return;
      if (ปัจจุบัน.readyState >= 2) {
        var ท่าที่เล่น = ท่าทั้งหมด.filter(function (k) { return วิดีโอ[k] === ปัจจุบัน; })[0];
        วาดแบบคีย์สี(ctx, ปัจจุบัน, canvas.width, canvas.height, null, fitของท่า[ท่าที่เล่น]);
        var ปล่อย = config.castRelease;
        if (ปล่อย && ปัจจุบัน === วิดีโอ.cast) {
          if (รอปล่อย && ปัจจุบัน.currentTime >= ปล่อย.at) {
            ลบขวา = true;
            var r = รอปล่อย.resolve;
            รอปล่อย = null;
            r();
          }
          if (ลบขวา) {
            // ลบเฉพาะพิกเซลสว่างขาวเหลือง (ก้อนพลัง + ประกาย) ทางขวาของคทา — ไม่ลบทั้งแถบ
            // เพราะท่าตามหลังการยิงมีปลายปีกยื่นเข้ามาในแถบนั้น (ลบทั้งแถบแล้วปีกขาดเป็นเส้นตรง)
            // eraseRightOf เป็นพิกัดในเฟรมคลิป — แปลงตาม fit ของท่าร่ายก่อน (canvas ขนาดเท่าเฟรม)
            var x0 = Math.max(0, Math.round(แปลงตามfit(fitของท่า.cast, ปล่อย.eraseRightOf, 0).x));
            var ส่วนขวา = ctx.getImageData(x0, 0, canvas.width - x0, canvas.height);
            var px = ส่วนขวา.data;
            for (var i = 0; i < px.length; i += 4) {
              // [เพิ่ม 2026-11-28] eraseAll: ลบทุกพิกเซลทางขวาของจุดปล่อย (มังกร — ลูกไฟสีส้ม/แดงไม่เข้าเกณฑ์
              // "สว่างขาวเหลือง" ด้านล่าง จะค้างเป็นลูกซ้อน · ใช้ได้เพราะใบสั่งงานคลิปกำหนดให้ปากเป็นจุดขวาสุดของตัว)
              if (ปล่อย.eraseAll) { px[i + 3] = 0; continue; }
              // สว่างขาวเหลือง = แกนก้อนพลัง/ประกาย · อมฟ้า (b > r) = วงแสงฟุ้งรอบก้อน
              // ปีก/ตัว/คทาเป็นเขียว-น้ำตาล (b < r เสมอ) จึงไม่โดนลบ
              if ((px[i] > 200 && px[i + 1] > 190) || px[i + 2] > px[i]) px[i + 3] = 0;
            }
            ctx.putImageData(ส่วนขวา, x0, 0);
          }
        }
      }
      requestAnimationFrame(วนวาด);
    }
    วนวาด();

    // เริ่มท่าร่ายแล้วคืน { ปล่อย: Promise (ตอนก้อนพลังหลุดจากคทา), จบ: Promise (คลิปจบ) }
    // สายพันธุ์ที่ไม่มี castRelease: ปล่อยตอนคลิปจบ (พฤติกรรมเดิม)
    function เล่นท่าร่าย() {
      ลบขวา = false;
      var จบ = เล่น("cast", false);
      if (!config.castRelease) return { ปล่อย: จบ, จบ: จบ };
      var ปล่อย = new Promise(function (resolve) { รอปล่อย = { resolve: resolve }; });
      // กันค้าง: ถ้าคลิปจบก่อนถึงจังหวะปล่อย (เช่นโหลดไม่ได้) ให้ปล่อยตอนจบ
      จบ.then(function () {
        if (รอปล่อย) { var r = รอปล่อย.resolve; รอปล่อย = null; r(); }
      });
      return { ปล่อย: ปล่อย, จบ: จบ };
    }

    function เล่น(ท่า, วนซ้ำ) {
      return new Promise(function (resolve) {
        Object.keys(วิดีโอ).forEach(function (k) { if (k !== ท่า) วิดีโอ[k].pause(); });
        ปัจจุบัน = วิดีโอ[ท่า];
        ปัจจุบัน.loop = !!วนซ้ำ;
        var offset = config.startOffset[ท่า] || 0;
        if (Math.abs(ปัจจุบัน.currentTime - offset) > 0.05) ปัจจุบัน.currentTime = offset;
        ปัจจุบัน.playbackRate = ความเร็ว; // F3
        canvas.style.transform = กลับด้านสำหรับ(ท่า) ? "scaleX(-1)" : "none";
        var p = ปัจจุบัน.play();
        if (p && p.catch) p.catch(function () { /* autoplay ถูกบล็อก — ยังวาดเฟรมแรกได้ */ });
        if (วนซ้ำ) {
          resolve();
          return;
        }
        // กันค้างถ้าคลิปโหลดไม่ได้/เล่นไม่ได้: ปล่อยต่อหลัง 4 วินาทีอย่างช้าที่สุด
        var กันค้าง = setTimeout(resolve, 4000 / ความเร็ว);
        ปัจจุบัน.onended = function () {
          clearTimeout(กันค้าง);
          if (offset > 0) ปัจจุบัน.currentTime = offset;
          resolve();
        };
      });
    }

    // [เพิ่ม 2026-12-06 สเปก 02 ซ.18 ข้อ 6] ท่าชนะ: เล่นท่าดีใจ 1 ครั้งแล้วกลับท่ายืน
    // สายที่ไม่มีคลิปดีใจ/โหลดไม่ได้ = ไม่ทำอะไร (resolve false) · ถูกรีเซ็ตกลางท่า = ไม่ดึงกลับมายืนซ้ำ
    function เล่นดีใจ() {
      if (!วิดีโอ.happy || !พร้อม.happy) return Promise.resolve(false);
      return เล่น("happy", false).then(function () {
        if (ปัจจุบัน === วิดีโอ.happy) เล่น("idle", true);
        return true;
      });
    }

    เล่น("idle", true);
    return { canvas: canvas, เล่น: เล่น, เล่นท่าร่าย: เล่นท่าร่าย, เล่นดีใจ: เล่นดีใจ, ทำลาย: function () { หยุดวาด = true; } };
  }

  // ── ฉากโคลอสเซียมยามค่ำคืน (inline SVG วาดด้วยโค้ด ไม่มีไฟล์ภาพ) [เพิ่ม 2026-11-08 — ทดลอง] ──
  // อัฒจันทร์ + กองเชียร์ 3 แถว + กำแพงสนามมีซุ้มโค้ง + คบเพลิง + ธงสีประจำสาย
  // สีทั้งหมดกำหนดใน css/pet-animation.css ผ่าน class (ใช้ token อารีน่าจาก DESIGN.md เท่านั้น)
  // ตำแหน่งคนดูใช้ตัวเลขสุ่มเทียมจากลำดับ (ไม่ใช้ Math.random) ฉากจึงหน้าตาเดิมทุกครั้งที่เปิด
  function สร้างฉากโคลอสเซียม() {
    function เทียม(i) { var x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); }
    var svg = '<svg class="battle-backdrop" viewBox="0 0 800 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">';
    // แสงฟุ้งรอบคบเพลิง: ไล่จากเหลืองตรงกลางจางออกหมดที่ขอบ (สีใส่ผ่าน style เพราะ attribute ใช้ var() ไม่ได้)
    svg += '<defs><radialGradient id="bd-glow-grad">' +
      '<stop offset="0" style="stop-color:var(--bright-yellow);stop-opacity:0.55"></stop>' +
      '<stop offset="1" style="stop-color:var(--bright-yellow);stop-opacity:0"></stop>' +
      "</radialGradient></defs>";
    svg += '<circle class="bd-moon" cx="690" cy="34" r="15"></circle>';
    // อัฒจันทร์
    svg += '<rect class="bd-stands" x="0" y="22" width="800" height="120"></rect>';
    // กองเชียร์ 3 แถว (แถวหลังเล็กและจางกว่า) แยกเป็น 4 กลุ่มให้ขยับไม่พร้อมกัน
    var แถว = [{ y: 58, r: 4.5, ระยะ: 13 }, { y: 88, r: 5.5, ระยะ: 15 }, { y: 120, r: 6.5, ระยะ: 17 }];
    แถว.forEach(function (ถ, iแถว) {
      var กลุ่ม = ["", "", "", ""];
      var n = 0;
      for (var x = 4; x < 800; x += ถ.ระยะ) {
        var i = iแถว * 1000 + n;
        var cx = x + (เทียม(i) - 0.5) * 5;
        var cy = ถ.y + (เทียม(i + 7) - 0.5) * 4;
        กลุ่ม[n % 4] +=
          '<ellipse cx="' + cx.toFixed(1) + '" cy="' + (cy + ถ.r * 1.9).toFixed(1) + '" rx="' + (ถ.r * 1.5).toFixed(1) + '" ry="' + (ถ.r * 1.2).toFixed(1) + '"></ellipse>' +
          '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + ถ.r + '"></circle>';
        n++;
      }
      กลุ่ม.forEach(function (เนื้อ, g) {
        svg += '<g class="bd-crowd bd-row' + iแถว + ' bd-g' + g + '">' + เนื้อ + "</g>";
      });
    });
    // กำแพงสนาม + ซุ้มโค้ง
    svg += '<rect class="bd-wall" x="0" y="140" width="800" height="58"></rect>';
    for (var ax = 18; ax < 800; ax += 52) {
      svg += '<path class="bd-arch" d="M' + ax + " 198 V170 a14 14 0 0 1 28 0 V198 Z\"></path>";
    }
    svg += '<rect class="bd-wall-cap" x="0" y="138" width="800" height="5"></rect>';
    // ธงเชียร์สีประจำสาย ห้อยจากขอบกำแพง
    var สีธง = ["bd-flag-wing", "bd-flag-leg", "bd-flag-tail"];
    [60, 170, 260, 370, 430, 540, 630, 740].forEach(function (fx, k) {
      svg += '<path class="bd-flag ' + สีธง[k % 3] + '" style="animation-delay:' + (k * 0.23).toFixed(2) + 's" d="M' + fx + " 143 h16 v22 l-8 -6 l-8 6 Z\"></path>";
    });
    // คบเพลิง
    [110, 320, 480, 690].forEach(function (tx, k) {
      svg += '<circle class="bd-torch-glow" cx="' + tx + '" cy="126" r="22"></circle>' +
        '<rect class="bd-torch-pole" x="' + (tx - 2) + '" y="128" width="4" height="14"></rect>' +
        '<ellipse class="bd-flame" style="animation-delay:' + (k * 0.17).toFixed(2) + 's" cx="' + tx + '" cy="123" rx="4.5" ry="7"></ellipse>';
    });
    return svg + "</svg>";
  }

  // ── [เพิ่ม 2026-11-28 สเปก 02 ซ.17] โชว์สัตว์เลี้ยงบนหน้า pet.html ──
  // window.สร้างโชว์สัตว์เลี้ยง(ที่วาง, speciesKey, { เงา: bool, ชื่อ: string, ประโยค?: string[] })
  //   → { ทำลาย, ตั้งประโยค(string[]) } | null
  //   ร่างสุดท้าย: คลิปท่ายืน (idle.mp4) เล่นวน ตัดพื้นหลังด้วยคีย์สีเดียวกับฉากต่อสู้ บนฉากโคลอสเซียมเดียวกัน
  //   ก่อนร่างสุดท้าย (เงา: true): วาดเป็นเงาทึบสี --bg-arena (ขอบแสงจาก CSS) — คลิปมีแต่หน้าตาร่างสุดท้าย
  //   ลดการเคลื่อนไหว: วาดเฟรมแรกครั้งเดียว ไม่เล่นวน
  //   หน้าวาดการ์ดใหม่ทุกครั้งที่กดปุ่ม → canvas หลุดจากหน้าเมื่อไหร่ก็หยุดวาดและหยุดวิดีโอเอง
  //
  // [เพิ่ม 2026-12-06 สเปก 02 ซ.18] ร่างสุดท้ายมีชีวิต + แตะเล่นได้ (เงา = ไม่มีทั้งสองอย่าง ข้อ 1)
  //   ท่าทางสุ่ม (ข้อ 2): ยืน · เดินไป-กลับบนพื้นเวที · ท่าเล่น (look/stretch) — สุ่มทั้งท่าและช่วงเวลา
  //     ไม่มีลำดับตายตัว · ท่าเล่นเดียวกันไม่ต่อกันทันที · ไม่ได้เดิน/ไม่ได้เล่นเกิน 18 วินาทีจะถูกสุ่มให้ก่อน
  //     (AC ซ.18-a: ใน 60 วินาทีต้องเห็นครบทุกแบบที่สายนี้มีคลิป)
  //   เดิน: ตำแหน่งที่ติดตามคือ "กลางลำตัว" (วัดจากพิกเซลทึบของเฟรมแรก) ไม่ใช่กรอบ canvas — ตัวละครกิน
  //     แค่ราวครึ่งกลางของเฟรม 864 จุด ถ้าใช้กรอบ canvas จะแทบไม่มีที่ให้เดินบนจอแคบ · ชนขอบ = หันกลับ
  //     กลับภาพแล้วกลางลำตัวยังอยู่ที่เดิม (ไม่กระตุกตอนหัน) · หันหน้าตามทางเดินเสมอ ท่าอื่นหันตามทิศล่าสุด
  //   แตะ/คลิก/Enter/Space (ข้อ 3, 9): หยุดท่าที่ทำอยู่ → ท่าดีใจ (ถ้ามีคลิป) + ลูกโป่งคำพูด 1 ประโยค ไม่มีเสียง
  //     ระหว่างตอบสนองแตะซ้ำไม่มีผล · แตะได้ไม่จำกัด · ไม่บันทึกอะไรเลย (ข้อ 4, 10)
  //   ประโยคมาจากผู้เรียก (pet.js อ่านจาก pet-config.js) — ไฟล์นี้ไม่เป็นเจ้าของถ้อยคำ
  //   ลดการเคลื่อนไหว (ข้อ 7): ภาพนิ่ง ไม่เดิน ไม่สุ่มท่า ไม่มีท่าดีใจ แต่แตะแล้วลูกโป่งยังขึ้น
  //   ท่าที่ไม่มีคลิป/โหลดไม่ได้ = ข้ามท่านั้น (ข้อ 8) · คลิปท่ายืนโหลดไม่ได้ = ไม่มีภาพทั้งกล่อง (ซ.17 ข้อ 5)
  var เวลาลูกโป่งขั้นต่ำ = 2600;     // ms ที่ลูกโป่งค้างอย่างน้อย (ไม่มีท่าดีใจ = เวลาตอบสนองทั้งหมด)
  var ไม่ได้ทำนานสุด = 18000;        // ms — ไม่ได้ยืน/เดิน/เล่นนานเกินนี้ ให้ทำก่อน
  var ความเร็วเดินพื้นฐาน = 0.35;     // ความกว้างลำตัวต่อวินาที (สายไหนเดินเร็ว/ช้ากว่านี้ ตั้ง config.ความเร็วเดิน)
  var ระยะขอบเวที = 8;               // px เว้นจากขอบซ้าย/ขวาของเวที (เท่า padding ของ .battle-arena)

  window.สร้างโชว์สัตว์เลี้ยง = function (ที่วาง, speciesKey, ตัวเลือก) {
    var config = PET_CLIP_CONFIG[speciesKey];
    if (!config || !ที่วาง) return null;
    ตัวเลือก = ตัวเลือก || {};
    var เงา = !!ตัวเลือก.เงา;
    var ชื่อ = ตัวเลือก.ชื่อ || speciesKey;
    var เล่นได้ = !เงา; // ซ.18 ข้อ 1
    var คำอธิบาย = เงา ? "เงาของ" + ชื่อ + " — ยังไม่ถึงร่างสุดท้าย" : ชื่อ + " ร่างสุดท้าย";

    // ร่างสุดท้าย: สนามเป็น group (ไม่ใช่ role=img — ปุ่มที่อยู่ใน img จะถูกโปรแกรมอ่านหน้าจอมองข้าม)
    // ตัวสัตว์เลี้ยงเป็นปุ่มจริง (โฟกัสได้ Enter/Space = แตะ) · ลูกโป่งเป็น role=status อยู่ใน DOM ตั้งแต่แรก
    // (live region ต้องมีอยู่ก่อนเปลี่ยนข้อความ โปรแกรมอ่านหน้าจอถึงจะอ่าน)
    ที่วาง.innerHTML = เล่นได้
      ? '<div class="battle-arena pet-showcase is-interactive" role="group">' +
          สร้างฉากโคลอสเซียม() +
          '<button type="button" class="battle-side pet-tap">' +
            '<canvas class="battle-sprite" width="864" height="496" aria-hidden="true"></canvas></button>' +
          '<p class="pet-bubble" role="status" aria-live="polite" aria-atomic="true"></p>' +
        "</div>"
      : '<div class="battle-arena pet-showcase is-silhouette" role="img">' +
          สร้างฉากโคลอสเซียม() +
          '<div class="battle-side"><canvas class="battle-sprite" width="864" height="496"></canvas></div>' +
          '<p class="pet-showcase-caption">ถึงร่างสุดท้ายแล้วจะเห็นตัวจริง</p>' +
        "</div>";
    var สนาม = ที่วาง.querySelector(".pet-showcase");
    ติดภาพฉาก(สนาม);
    สนาม.setAttribute("aria-label", คำอธิบาย);
    var ตัว = ที่วาง.querySelector(".battle-side");          // ปุ่ม (ร่างสุดท้าย) หรือ div (เงา)
    var canvas = ที่วาง.querySelector("canvas");
    var ลูกโป่ง = ที่วาง.querySelector(".pet-bubble");
    // ชื่อภาษาอังกฤษ (Pixie) เว้นวรรคก่อนตามการเขียนไทยปกติ — ชื่อไทยติดกัน ("เล่นกับมังกร")
    if (เล่นได้) ตัว.setAttribute("aria-label", "เล่นกับ" + (/^[A-Za-z0-9]/.test(ชื่อ) ? " " : "") + ชื่อ);
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    var สีเงา = getComputedStyle(document.documentElement).getPropertyValue("--bg-arena").trim();
    var ลดการเคลื่อนไหว = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    var หยุด = false;
    var วิดีโอ = {};       // ท่า → <video>
    var พร้อม = {};        // ท่า → true เมื่อเฟรมแรกพร้อม (ท่าที่ไม่อยู่ที่นี่ = ข้าม)
    var ปัจจุบัน = null;   // <video> ที่กำลังวาด
    var หันซ้าย = false;   // คลิปทุกท่าหันขวา — หันซ้าย = กลับภาพ
    var กรอบตัว = null;    // { x0, x1, y0, y1, หัวX } พิกัดใน canvas (หันขวา) จากพิกเซลทึบของเฟรมแรก
    var ตัวX = null;       // กลางลำตัวในสนาม (px ก่อนซูม) — null = ตำแหน่งตั้งต้น (ไม่เลื่อน)
    var เลื่อน = 0;        // translateX ของปุ่มตอนนี้ (px)
    var เดิน = null;       // { จบที่, ล่าสุด } ระหว่างเดิน
    var ตัวจับเวลา = null;
    var รุ่นท่า = 0;       // เพิ่มทุกครั้งที่เริ่มท่าใหม่/ถูกแตะ — callback ของท่าเก่าที่ค้างอยู่จะไม่ทำงานต่อ
    var ท่าก่อน = null;    // "ยืน" | "เดิน" | ชื่อท่าเล่น
    var ตอบสนอง = false;   // กำลังตอบสนองการแตะ (ข้อ 3: แตะซ้ำไม่มีผล)
    var เดินล่าสุด = 0, เล่นล่าสุด = 0, ยืนล่าสุด = 0;
    var ประโยคทั้งหมด = [];
    var ประโยคก่อน = null;
    var ตัวซ่อนลูกโป่ง = null;
    var ความเร็วเดิน = config.ความเร็วเดิน || ความเร็วเดินพื้นฐาน;

    function ตั้งประโยค(รายการ) {
      ประโยคทั้งหมด = (Array.isArray(รายการ) ? รายการ : []).filter(function (p) { return typeof p === "string" && p.trim() !== ""; });
    }
    ตั้งประโยค(ตัวเลือก.ประโยค);

    // ── วาด ──
    function วาดเฟรม() {
      วาดแบบคีย์สี(ctx, ปัจจุบัน, canvas.width, canvas.height, null, null);
      if (เงา) {
        // source-in: ทาสีเงาเฉพาะพิกเซลที่ยังทึบหลังคีย์สี (= ตัวละคร) รูปทรงเดิม รายละเอียดหายหมด
        ctx.globalCompositeOperation = "source-in";
        ctx.fillStyle = สีเงา;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = "source-over";
      } else if (!กรอบตัว && ปัจจุบัน === วิดีโอ.idle) {
        กรอบตัว = หากรอบตัว();
      }
    }

    // กรอบลำตัวจากพิกเซลทึบหลังคีย์สี (สุ่มทุก 2 จุด) — นับเฉพาะแถว/คอลัมน์ที่ทึบตั้งแต่ 3 จุด กันจุดสีหลงจากคีย์สี
    // หัวX = กลางของพิกเซลทึบในแถบบนสุด 20% ของลำตัว ใช้วางลูกโป่งเหนือหัว
    function หากรอบตัว() {
      var w = canvas.width, h = canvas.height;
      var d = ctx.getImageData(0, 0, w, h).data;
      var นับคอลัมน์ = new Array(w).fill(0), นับแถว = new Array(h).fill(0);
      var x, y;
      for (y = 0; y < h; y += 2) {
        for (x = 0; x < w; x += 2) {
          if (d[(y * w + x) * 4 + 3] > 128) { นับคอลัมน์[x]++; นับแถว[y]++; }
        }
      }
      var x0 = -1, x1 = -1, y0 = -1, y1 = -1;
      for (x = 0; x < w; x += 2) if (นับคอลัมน์[x] >= 3) { if (x0 < 0) x0 = x; x1 = x; }
      for (y = 0; y < h; y += 2) if (นับแถว[y] >= 3) { if (y0 < 0) y0 = y; y1 = y; }
      if (x0 < 0 || y0 < 0 || x1 - x0 < 20) return null;
      var ขอบหัว = y0 + (y1 - y0) * 0.2, รวม = 0, นับ = 0;
      for (y = y0; y <= ขอบหัว; y += 2) {
        for (x = x0; x <= x1; x += 2) {
          if (d[(y * w + x) * 4 + 3] > 128) { รวม += x; นับ++; }
        }
      }
      return { x0: x0, x1: x1, y0: y0, y1: y1, หัวX: นับ ? รวม / นับ : (x0 + x1) / 2 };
    }

    // ── ตำแหน่งบนเวที ──
    // ใช้ offsetLeft/offsetWidth (หน่วยก่อนซูม CSS ไม่โดน transform) — ค่าเดียวกับ translateX ที่ตั้งให้ปุ่ม
    function เรขาคณิต() {
      var s = ตัว.offsetWidth / 864;
      var k = กรอบตัว || { x0: 0, x1: 864 };
      var กลางในcanvas = (k.x0 + k.x1) / 2;
      var ครึ่งตัว = ((k.x1 - k.x0) / 2) * s;
      var กว้างสนาม = สนาม.clientWidth;
      // [แก้ 2026-12-07] กรอบตัววัดจากท่ายืน แต่ท่าอื่นกางออกกว้างกว่า (วัดคลิปจริงทุกเฟรม: ดีใจเกินท่ายืนสูงสุด 88 จุด
      // บิดขี้เกียจ 44 · ในเฟรม 864) — เผื่อขอบไว้ให้ท่าที่กว้างที่สุดยังอยู่ในเวทีแม้หยุดทำท่าตอนชิดขอบ
      var เผื่อท่ากว้าง = (config.เผื่อท่ากว้าง || 0) * s;
      return {
        s: s,
        ซ้ายเดิม: ตัว.offsetLeft,
        กว้างสนาม: กว้างสนาม,
        ครึ่งตัว: ครึ่งตัว,
        ต่ำสุด: ระยะขอบเวที + เผื่อท่ากว้าง + ครึ่งตัว,
        สูงสุด: กว้างสนาม - ระยะขอบเวที - เผื่อท่ากว้าง - ครึ่งตัว,
        กลางที่: function (ซ้าย) { return (ซ้าย ? 864 - กลางในcanvas : กลางในcanvas) * s; }
      };
    }

    function มีที่เดิน(g) {
      g = g || เรขาคณิต();
      return !!กรอบตัว && g.สูงสุด - g.ต่ำสุด >= g.ครึ่งตัว; // เดินได้อย่างน้อยครึ่งตัว ถึงจะดูเป็นการเดิน
    }

    function วางตัว() {
      var g = เรขาคณิต();
      var t = 0;
      if (ตัวX !== null) {
        if (g.สูงสุด >= g.ต่ำสุด) ตัวX = Math.min(g.สูงสุด, Math.max(g.ต่ำสุด, ตัวX)); // เวทีหดตอนหมุนจอ/ย่อหน้าต่าง
        t = ตัวX - g.ซ้ายเดิม - g.กลางที่(หันซ้าย);
      }
      if (Math.abs(t - เลื่อน) >= 0.5 || (t === 0 && เลื่อน !== 0)) {
        เลื่อน = t;
        ตัว.style.transform = Math.abs(t) < 0.5 ? "" : "translateX(" + t.toFixed(1) + "px)";
      }
      var กลับ = หันซ้าย ? "scaleX(-1)" : "";
      if (canvas.style.transform !== กลับ) canvas.style.transform = กลับ;
    }

    function ก้าวเดิน(ตอนนี้) {
      var g = เรขาคณิต();
      if (!มีที่เดิน(g)) { เดิน = null; ต่อไป(); return; }
      if (ตัวX === null) ตัวX = g.ซ้ายเดิม + g.กลางที่(หันซ้าย);
      var dt = Math.min(0.1, Math.max(0, (ตอนนี้ - เดิน.ล่าสุด) / 1000)); // แท็บกลับมาจากเบื้องหลัง = ไม่วาร์ป
      เดิน.ล่าสุด = ตอนนี้;
      ตัวX += (หันซ้าย ? -1 : 1) * g.ครึ่งตัว * 2 * ความเร็วเดิน * dt;
      // ถึงขอบแล้วหันกลับ (AC ซ.18-c) — ตรึงไว้ที่ขอบ ไม่ล้นออกนอกเวที
      if (ตัวX >= g.สูงสุด) { ตัวX = g.สูงสุด; หันซ้าย = true; }
      else if (ตัวX <= g.ต่ำสุด) { ตัวX = g.ต่ำสุด; หันซ้าย = false; }
      if (ตอนนี้ >= เดิน.จบที่) { เดิน = null; ต่อไป(); }
    }

    function วนวาด(ตอนนี้) {
      if (หยุด) return;
      if (!canvas.isConnected) { ทำลาย(); return; }
      if (ปัจจุบัน && ปัจจุบัน.readyState >= 2) วาดเฟรม();
      if (เล่นได้) {
        if (เดิน) ก้าวเดิน(ตอนนี้ || performance.now());
        วางตัว();
      }
      requestAnimationFrame(วนวาด);
    }

    // ── คลิป ──
    function โหลดท่า(ท่า) {
      var v = วิดีโอเงียบ();
      วิดีโอ[ท่า] = v;
      return blobของ(config.base + ท่า + ".mp4").then(function (url) {
        var offset = (config.startOffset && config.startOffset[ท่า]) || 0;
        if (offset > 0) v.addEventListener("loadedmetadata", function () { v.currentTime = offset; }, { once: true });
        v.addEventListener("loadeddata", function () { if (!หยุด) พร้อม[ท่า] = true; }, { once: true });
        // ไฟล์มีแต่ถอดรหัสไม่ได้ = ข้ามท่านั้น (ข้อ 8)
        v.addEventListener("error", function () { delete พร้อม[ท่า]; });
        v.src = url;
        return v;
      });
    }

    // สลับไปคลิปของท่า · ท่าที่ยังไม่พร้อม = ยืนแทน · วนซ้ำต่อจากเดิมได้ (ยืนต่อ/เดินต่อไม่ต้องเริ่มคลิปใหม่)
    function เปลี่ยนคลิป(ท่า, วน) {
      var v = วิดีโอ[ท่า];
      if (!v || !พร้อม[ท่า]) { v = วิดีโอ.idle; วน = true; }
      if (ปัจจุบัน === v && วน && !v.paused) return v;
      Object.keys(วิดีโอ).forEach(function (k) { if (วิดีโอ[k] !== v) วิดีโอ[k].pause(); });
      ปัจจุบัน = v;
      v.loop = !!วน;
      if (!วน) v.currentTime = (config.startOffset && config.startOffset[ท่า]) || 0;
      var p = v.play();
      if (p && p.catch) p.catch(function () { /* autoplay ถูกบล็อก — ยังวาดเฟรมที่มีได้ */ });
      return v;
    }

    // เล่นคลิปจบ 1 ครั้ง → resolve (กันค้าง: ความยาวคลิป + 1.5 วินาที) · ท่าไม่มีคลิป = ยืนสั้นๆ แทน
    function เล่นครั้งเดียว(ท่า) {
      return new Promise(function (resolve) {
        if (!พร้อม[ท่า]) { เปลี่ยนคลิป("idle", true); setTimeout(resolve, 1500); return; }
        var v = เปลี่ยนคลิป(ท่า, false);
        var เสร็จ = false;
        var กันค้าง = setTimeout(จบ, ((isFinite(v.duration) && v.duration > 0 ? v.duration : 4) + 1.5) * 1000);
        function จบ() {
          if (เสร็จ) return;
          เสร็จ = true;
          clearTimeout(กันค้าง);
          v.removeEventListener("ended", จบ);
          resolve();
        }
        v.addEventListener("ended", จบ);
      });
    }

    // ── ตัวสุ่มท่า (ข้อ 2) ──
    function เลือกท่าถัดไป() {
      var ตอนนี้ = performance.now();
      var เดินได้ = !!พร้อม.walk && มีที่เดิน();
      // ท่าเล่นเดียวกันไม่ต่อกันทันที (AC ซ.18-a) — มีท่ายืน/เดินคั่นแล้วกลับมาได้
      var เล่นที่เลือกได้ = ท่าเล่นทั้งหมด.filter(function (k) { return พร้อม[k] && k !== ท่าก่อน; });
      if (ท่าก่อน !== "ยืน" && ตอนนี้ - ยืนล่าสุด > ไม่ได้ทำนานสุด) return "ยืน";
      if (เดินได้ && ท่าก่อน !== "เดิน" && ตอนนี้ - เดินล่าสุด > ไม่ได้ทำนานสุด) return "เดิน";
      if (เล่นที่เลือกได้.length && ตอนนี้ - เล่นล่าสุด > ไม่ได้ทำนานสุด) return สุ่มจาก(เล่นที่เลือกได้);
      var น้ำหนัก = [];
      if (ท่าก่อน !== "ยืน") น้ำหนัก.push(["ยืน", 4]);
      if (เดินได้) น้ำหนัก.push(["เดิน", 3.5]);
      เล่นที่เลือกได้.forEach(function (k) { น้ำหนัก.push([k, 1.5]); });
      if (!น้ำหนัก.length) return "ยืน";
      var รวม = น้ำหนัก.reduce(function (s, n) { return s + n[1]; }, 0);
      var r = Math.random() * รวม;
      for (var i = 0; i < น้ำหนัก.length; i++) {
        r -= น้ำหนัก[i][1];
        if (r < 0) return น้ำหนัก[i][0];
      }
      return น้ำหนัก[น้ำหนัก.length - 1][0];
    }

    function เริ่มท่า(ท่า) {
      var รุ่น = ++รุ่นท่า;
      clearTimeout(ตัวจับเวลา);
      เดิน = null;
      ท่าก่อน = ท่า;
      // บอกท่าปัจจุบันไว้บนสนาม (data-pose) — หน้าทดสอบใช้นับลำดับท่า ไม่มีผลต่อหน้าตา
      สนาม.setAttribute("data-pose", ท่า);
      if (ท่า === "เดิน") {
        var g = เรขาคณิต();
        if (ตัวX === null) ตัวX = g.ซ้ายเดิม + g.กลางที่(หันซ้าย);
        // ทิศสุ่ม — ถ้าชิดขอบใดเกินครึ่งตัว ให้เดินออกจากขอบนั้น
        var ห่างซ้าย = ตัวX - g.ต่ำสุด, ห่างขวา = g.สูงสุด - ตัวX;
        หันซ้าย = ห่างซ้าย < g.ครึ่งตัว ? false : ห่างขวา < g.ครึ่งตัว ? true : Math.random() < 0.5;
        เดินล่าสุด = performance.now();
        เปลี่ยนคลิป("walk", true);
        เดิน = { จบที่: performance.now() + สุ่มช่วง(2200, 5000), ล่าสุด: performance.now() };
      } else if (ท่า === "ยืน") {
        ยืนล่าสุด = performance.now();
        เปลี่ยนคลิป("idle", true);
        ตัวจับเวลา = setTimeout(function () { if (รุ่น === รุ่นท่า) ต่อไป(); }, สุ่มช่วง(2500, 6000));
      } else {
        เล่นล่าสุด = performance.now();
        เล่นครั้งเดียว(ท่า).then(function () { if (รุ่น === รุ่นท่า) ต่อไป(); });
      }
    }

    function ต่อไป() {
      if (หยุด || ตอบสนอง || ลดการเคลื่อนไหว) return;
      เริ่มท่า(เลือกท่าถัดไป());
    }

    // ── แตะเล่น (ข้อ 3) ──
    function สุ่มประโยค() {
      if (!ประโยคทั้งหมด.length) return "";
      var ได้ = ประโยคทั้งหมด.filter(function (p) { return p !== ประโยคก่อน; });
      ประโยคก่อน = สุ่มจาก(ได้.length ? ได้ : ประโยคทั้งหมด);
      return ประโยคก่อน;
    }

    // วางลูกโป่งเหนือหัว: กึ่งกลางตรงหัว แต่ไม่ล้นขอบเวที · หางชี้ลงไปที่หัว (--tail-x)
    function วางลูกโป่ง() {
      var g = เรขาคณิต();
      var k = กรอบตัว || { y0: 0, หัวX: 432 };
      var หัวX = g.ซ้ายเดิม + เลื่อน + (หันซ้าย ? 864 - k.หัวX : k.หัวX) * g.s;
      var บนหัว = ตัว.offsetTop + k.y0 * g.s;
      var กว้าง = ลูกโป่ง.offsetWidth, สูง = ลูกโป่ง.offsetHeight;
      var ซ้าย = Math.max(ระยะขอบเวที, Math.min(g.กว้างสนาม - ระยะขอบเวที - กว้าง, หัวX - กว้าง / 2));
      var บน = Math.max(4, บนหัว - สูง - 12);
      ลูกโป่ง.style.left = ซ้าย.toFixed(1) + "px";
      ลูกโป่ง.style.top = บน.toFixed(1) + "px";
      ลูกโป่ง.style.setProperty("--tail-x", Math.max(16, Math.min(กว้าง - 16, หัวX - ซ้าย)).toFixed(1) + "px");
    }

    function แสดงลูกโป่ง(ข้อความ) {
      clearTimeout(ตัวซ่อนลูกโป่ง);
      if (!ข้อความ) return;
      ลูกโป่ง.textContent = ข้อความ;
      วางลูกโป่ง();
      ลูกโป่ง.classList.add("is-showing");
    }

    function ซ่อนลูกโป่ง() {
      ลูกโป่ง.classList.remove("is-showing");
      // ล้างข้อความหลังจางหาย (ล้าง live region ไม่ทำให้โปรแกรมอ่านหน้าจออ่านอะไร)
      ตัวซ่อนลูกโป่ง = setTimeout(function () { if (!ลูกโป่ง.classList.contains("is-showing")) ลูกโป่ง.textContent = ""; }, 300);
    }

    function แตะ() {
      if (หยุด || ตอบสนอง) return; // AC ซ.18-e
      ตอบสนอง = true;
      ++รุ่นท่า;                    // หยุดท่าที่ทำอยู่ — callback ของท่านั้นจะไม่ทำงานต่อ
      clearTimeout(ตัวจับเวลา);
      เดิน = null;
      แสดงลูกโป่ง(สุ่มประโยค());
      var ดีใจได้ = !ลดการเคลื่อนไหว && !!พร้อม.happy;
      สนาม.setAttribute("data-pose", ดีใจได้ ? "happy" : "ยืน");
      var งาน;
      if (ดีใจได้) {
        งาน = Promise.all([เล่นครั้งเดียว("happy"), รอ(เวลาลูกโป่งขั้นต่ำ)]);
      } else {
        if (!ลดการเคลื่อนไหว) เปลี่ยนคลิป("idle", true); // กำลังเดิน/เล่นอยู่ → หยุดยืนฟัง
        งาน = รอ(เวลาลูกโป่งขั้นต่ำ);
      }
      งาน.then(function () {
        if (หยุด) return;
        ซ่อนลูกโป่ง();
        ตอบสนอง = false;
        if (!ลดการเคลื่อนไหว) เริ่มท่า("ยืน");
      });
    }

    function รอ(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

    function ทำลาย() {
      หยุด = true;
      clearTimeout(ตัวจับเวลา);
      clearTimeout(ตัวซ่อนลูกโป่ง);
      Object.keys(วิดีโอ).forEach(function (k) { วิดีโอ[k].pause(); });
    }

    if (เล่นได้) ตัว.addEventListener("click", แตะ); // ปุ่มจริง: คลิก/แตะ/Enter/Space มาที่ click ทั้งหมด

    โหลดท่า("idle").then(function (v) {
      if (หยุด) return;
      ปัจจุบัน = v;
      if (ลดการเคลื่อนไหว) {
        v.addEventListener("loadeddata", function () { if (!หยุด) วาดเฟรม(); }, { once: true });
        return;
      }
      v.loop = true;
      var p = v.play();
      if (p && p.catch) p.catch(function () { /* autoplay ถูกบล็อก — ยังวาดเฟรมแรกได้ */ });
      requestAnimationFrame(วนวาด);
      if (!เล่นได้) return;
      // ท่าเพิ่มโหลดหลังท่ายืนพร้อม (ภาพแรกขึ้นเร็ว) · โหลดไม่ได้ = ข้ามท่านั้นเงียบๆ (ข้อ 8)
      ท่าเพิ่มของ(speciesKey).forEach(function (ท่า) {
        if (ท่า === "idle" || วิดีโอ[ท่า]) return;
        โหลดท่า(ท่า).catch(function (e) { console.warn("ข้ามท่า " + ท่า + ": " + e.message); delete วิดีโอ[ท่า]; });
      });
      เดินล่าสุด = เล่นล่าสุด = ยืนล่าสุด = performance.now();
      เริ่มท่า("ยืน");
    }).catch(function (e) {
      // คลิปโหลดไม่ได้: ซ่อนกล่องภาพทั้งกล่อง ปุ่มอื่นบนหน้ายังใช้ได้ตามปกติ (ซ.17 ข้อ 5)
      console.error(e);
      ทำลาย();
      ที่วาง.innerHTML = "";
    });

    return { ทำลาย: ทำลาย, ตั้งประโยค: ตั้งประโยค };
  };

  window.สร้างเวทีต่อสู้ = function (ที่วาง, speciesA, speciesB) {
    var configA = PET_CLIP_CONFIG[speciesA];
    var configB = PET_CLIP_CONFIG[speciesB];
    if (!configA || !configB) return null;

    ที่วาง.innerHTML =
      '<div class="battle-arena">' +
        สร้างฉากโคลอสเซียม() +
        '<div class="battle-side" data-side="A"><canvas class="battle-sprite" width="864" height="496"></canvas>' +
          '<div class="battle-float" aria-live="polite"></div></div>' +
        '<div class="battle-side" data-side="B"><canvas class="battle-sprite" width="864" height="496"></canvas>' +
          '<div class="battle-float" aria-live="polite"></div></div>' +
        '<canvas class="battle-projectile" width="200" height="120"></canvas>' +
      "</div>";

    var สนาม = ที่วาง.querySelector(".battle-arena");
    ติดภาพฉาก(สนาม);
    var ฝั่ง = {
      A: ที่วาง.querySelector('[data-side="A"]'),
      B: ที่วาง.querySelector('[data-side="B"]')
    };
    var ตัวละคร = {
      A: สร้างตัวละคร(ฝั่ง.A.querySelector("canvas"), configA, false, ท่าเพิ่มของ(speciesA)),
      B: สร้างตัวละคร(ฝั่ง.B.querySelector("canvas"), configB, true, ท่าเพิ่มของ(speciesB))
    };

    // ลูกพลังงานที่ยิงตรงแนวนอนจากคทาไปหาเป้า — ใช้คลิป projectile ของฝ่ายผู้ยิง (ปักไว้เฟรมเดียว)
    // [เปลี่ยน 2026-11-08] จาก "ยิงขึ้นฟ้าแล้วร่วง" เป็น "ยิงตรงแนวนอน" หลังทดลองเทียบ 4 แบบใน
    // experiments/attack-style-compare/ — คลิปท่าร่าย (ยื่นคทาไปข้างหน้า) และคลิปลูกพลัง (บินแนวนอน)
    // ที่มีอยู่เข้ากับแนวนอนพอดี ไม่ต้องทำคลิปใหม่ · ปัญหาเดิมของแนวนอน (ก.ย.) คือให้คลิปพาลูกข้ามจอเอง
    // รอบนี้โค้ดเป็นคนพาลูกไป จึงเล็งตรงเป้าทุกครั้ง
    var canvasลูก = ที่วาง.querySelector(".battle-projectile");
    var ctxลูก = canvasลูก.getContext("2d", { willReadFrequently: true });
    var วิดีโอลูก = { A: วิดีโอเงียบ(), B: วิดีโอเงียบ() };
    // [แก้ 2026-11-28] โหลดคลิป projectile เฉพาะสายที่ไม่มี castRelease (มังกรไม่มีไฟล์นี้ — กัน 404)
    // [แก้อีกครั้ง 2026-11-28] หรือสายที่ castRelease มี clip (มังกรใช้คลิปลูกไฟ AI)
    function ใช้คลิปลูก(c) { return !c.castRelease || !!c.castRelease.clip; }
    if (ใช้คลิปลูก(configA)) blobของ(configA.base + "projectile.mp4").then(function (u) { วิดีโอลูก.A.src = u; }).catch(function (e) { console.error(e); });
    if (ใช้คลิปลูก(configB)) blobของ(configB.base + "projectile.mp4").then(function (u) { วิดีโอลูก.B.src = u; }).catch(function (e) { console.error(e); });
    var ลูกที่ใช้ = null;
    var rectลูกที่ใช้ = null;
    var แสงที่ใช้ = null;   // สีแสงของ castRelease — ถ้ามี วาดก้อนพลังด้วยโค้ดแทนคลิป projectile
    var fxที่ใช้ = null;     // [เพิ่ม 2026-11-28] castRelease.fx ของผู้ยิง (มังกร) — null = ลูกพลังแบบเดิม
    var หยุดวาดลูก = false;
    (function วนวาดลูก(ตอนนี้) {
      if (หยุดวาดลูก) return;
      if (แสงที่ใช้) {
        วาดก้อนแสง(ตอนนี้ || 0);
      } else if (ลูกที่ใช้ && ลูกที่ใช้.readyState >= 2) {
        วาดแบบคีย์สี(ctxลูก, ลูกที่ใช้, canvasลูก.width, canvasลูก.height, rectลูกที่ใช้);
      }
      requestAnimationFrame(วนวาดลูก);
    })();

    // ก้อนแสงแบบเดียวกับในคลิปท่าร่าย: แกนขาว → เหลืองอ่อน → แสงฟุ้งจางออก (กระพริบเบาๆ)
    function วาดก้อนแสง(ตอนนี้) {
      var w = canvasลูก.width, h = canvasลูก.height;
      // [แก้ 2026-11-28] ลูกไฟ (fx) กระพริบแรงและไม่เป็นจังหวะ ให้ดูเป็นเปลวไฟที่ลุกอยู่ ไม่ใช่ก้อนนิ่งๆ
      var กระพริบ = fxที่ใช้
        ? 1 + 0.1 * Math.sin(ตอนนี้ / 37) + 0.06 * Math.sin(ตอนนี้ / 13)
        : 1 + 0.06 * Math.sin(ตอนนี้ / 70);
      ctxลูก.clearRect(0, 0, w, h);
      var g = ctxลูก.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, (w / 2) * กระพริบ);
      // แกนทึบขาวราว 1 ใน 3 ของรัศมี (ตรงกับก้อนในคลิปที่แกนสว่างจัด) แล้วค่อยฟุ้งจางออก
      g.addColorStop(0, แสงที่ใช้[0]);
      g.addColorStop(0.32, แสงที่ใช้[0]);
      g.addColorStop(0.5, แสงที่ใช้[1]);
      g.addColorStop(0.72, แสงที่ใช้[2]);
      g.addColorStop(1, แสงที่ใช้[3]);
      ctxลูก.fillStyle = g;
      ctxลูก.fillRect(0, 0, w, h);
    }

    // เวลาบินของลูกพลัง (ms) — โดน/บล็อก: หยุดที่เป้า · พลาด: เฉียดเหนือหัวแล้วเลยออกไป
    var เวลาบินถึงเป้า = 450;
    var เวลาบินพลาด = 700;

    // จุดในสนาม (พิกัดเทียบกับ .battle-arena): ปลายคทาของผู้ยิง (ค่อนไปทางคู่ต่อสู้ ระดับอก) / ลำตัวของเป้า
    // [แก้ 2026-12-06] getBoundingClientRect ให้ค่าหลังซูม CSS (`zoom`) แต่ style.left/top ของลูกพลังเป็นหน่วยก่อนซูม
    // ถ้าหน้าถูกซูม (เช่นสคริปต์อัดคลิปใส่ html{zoom:1.35}) ลูกไฟจะบินเลยเป้าและต่ำลงไปเรี่ยพื้น → หารด้วยอัตราซูมกลับเป็นหน่วยเดียวกัน
    // หน้าไม่ซูม (ใช้งานปกติ + ซูมเบราว์เซอร์ด้วย Ctrl/+) อัตรา = 1 ผลเท่าเดิม
    function กรอบในสนาม(ฝั่งไหน) {
      var a = สนาม.getBoundingClientRect();
      var r = ฝั่ง[ฝั่งไหน].getBoundingClientRect();
      var z = สนาม.offsetWidth > 0 ? a.width / สนาม.offsetWidth : 1;
      if (!(z > 0)) z = 1;
      return { left: (r.left - a.left) / z, top: (r.top - a.top) / z, width: r.width / z, height: r.height / z };
    }

    function จุดของ(ฝั่งไหน, ส่วน) {
      var r = กรอบในสนาม(ฝั่งไหน);
      var กลางX = r.left + r.width / 2;
      var บน = r.top;
      if (ส่วน === "คทา") {
        return { x: กลางX + (ฝั่งไหน === "A" ? 1 : -1) * r.width * 0.18, y: บน + r.height * 0.45 };
      }
      return { x: กลางX, y: บน + r.height * 0.55, สูง: r.height };
    }

    // แปลงพิกัดในเฟรมคลิป (864×496) เป็นพิกัดในสนาม — ฝั่ง B กลับด้านภาพ จึงกลับแกน x ด้วย
    function จุดจากเฟรม(ฝั่งไหน, fx, fy) {
      var r = กรอบในสนาม(ฝั่งไหน);
      var สัดส่วนX = ฝั่งไหน === "B" ? 1 - fx / 864 : fx / 864;
      return { x: r.left + r.width * สัดส่วนX, y: r.top + r.height * (fy / 496), กว้าง: r.width };
    }

    function วางลูก(x, y) {
      canvasลูก.style.left = (x - canvasลูก.offsetWidth / 2) + "px";
      canvasลูก.style.top = (y - canvasลูก.offsetHeight / 2) + "px";
    }

    // [เพิ่ม 2026-11-28] เอฟเฟกต์ไฟ (เฉพาะสายที่ตั้ง castRelease.fx — มังกร) ผู้ใช้เห็นว่าลูกไฟเปล่าๆ
    // "ดูเหมือนถุยอะไรออกมามากกว่าปล่อยพลัง" → เพิ่มแสงวาบตอนปล่อย หางไฟระหว่างบิน และไฟระเบิดตอนโดน
    // เป็น div ชั่วคราวใน .battle-arena (z-index 3 ระดับเดียวกับลูกพลัง) ลบตัวเองเมื่อจบ
    // สีมาจาก config (เก็บจากคลิป ไม่ใช่สี UI) · ผู้ใช้ตั้งลดการเคลื่อนไหว = ไม่สร้างเอฟเฟกต์
    var ลดการเคลื่อนไหว = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    function เอฟเฟกต์ไฟ(x, y, ขนาด, สี, นาน, ปลายทาง) {
      if (ลดการเคลื่อนไหว) return;
      นาน = นาน / ความเร็ว;
      var d = document.createElement("div");
      d.style.cssText =
        "position:absolute;pointer-events:none;border-radius:50%;z-index:3;" +
        "left:" + (x - ขนาด / 2) + "px;top:" + (y - ขนาด / 2) + "px;width:" + ขนาด + "px;height:" + ขนาด + "px;" +
        "background:radial-gradient(circle," + สี[0] + " 0%," + สี[1] + " 40%," + สี[2] + " 70%,rgba(0,0,0,0) 100%);" +
        // เบลอขอบให้เปลวแต่ละก้อนกลืนกันเป็นหางไฟ (ไม่เห็นเป็นลูกปัดเรียงกัน)
        "filter:blur(" + Math.max(1, Math.round(ขนาด * 0.08)) + "px);" +
        "opacity:1;transform:translate(0,0) scale(1);" +
        "transition:transform " + นาน + "ms ease-out,opacity " + นาน + "ms ease-in;";
      สนาม.appendChild(d);
      // สองเฟรมให้เบราว์เซอร์วาดสภาพเริ่มก่อน แล้วค่อยเปลี่ยน → transition ทำงาน
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          d.style.transform = "translate(" + (ปลายทาง.dx || 0) + "px," + (ปลายทาง.dy || 0) + "px) scale(" + ปลายทาง.scale + ")";
          d.style.opacity = "0";
        });
      });
      setTimeout(function () { d.remove(); }, นาน + 60);
    }

    function ยิงตรงไปหา(ฝั่งเป้าหมาย, ฝั่งผู้ยิง, โดน) {
      return new Promise(function (resolve) {
        var config = ฝั่งผู้ยิง === "A" ? configA : configB;
        var ปล่อย = config.castRelease;
        var ต้น;
        if (ปล่อย) {
          // ก้อนพลังจากท่าร่าย: เริ่มที่ตำแหน่งเดียวกับก้อนในคลิป ขนาดเท่ากัน (ตามสัดส่วนตัวละครบนจอ)
          // ตำแหน่ง/ขนาดในคลิปต้องผ่าน fit ของท่าร่ายเหมือนตัวละคร ไม่งั้นจุดปล่อยเพี้ยนจากคทา
          var fitร่าย = config.fit && config.fit.cast
            ? { s: config.fit.cast.s, ax: config.fit.cast.ax, ay: config.fit.cast.ay, tx: config.fit.anchor.x, ty: config.fit.anchor.y }
            : null;
          var จุดในcanvas = แปลงตามfit(fitร่าย, ปล่อย.x, ปล่อย.y);
          ต้น = จุดจากเฟรม(ฝั่งผู้ยิง, จุดในcanvas.x, จุดในcanvas.y);
          var ขนาด = Math.round(ต้น.กว้าง * (ปล่อย.size * จุดในcanvas.s / 864) * 1.6); // ×1.6 เผื่อแสงฟุ้งรอบแกน
          canvasลูก.width = 128;            // ต้องเป็นจัตุรัส ไม่งั้นก้อนแสงถูกยืดเป็นวงรี
          canvasลูก.height = 128;
          canvasลูก.style.width = ขนาด + "px";
          canvasลูก.style.height = ขนาด + "px";
          แสงที่ใช้ = ปล่อย.glow;
          fxที่ใช้ = ปล่อย.fx || null;
          ลูกที่ใช้ = null;
          if (ปล่อย.clip) {
            // [เพิ่ม 2026-11-28] ลูกไฟจากคลิป: canvas ขนาดตามกรอบครอป (ครึ่งความละเอียด) แสดงหนาเท่า ขนาด
            // แล้วหมุนด้วย CSS ตอนวางลูกด้านล่าง (ความยาวตามสัดส่วนกรอบ)
            var rc = ปล่อย.clip.rect;
            canvasลูก.width = Math.round(rc.w / 2);
            canvasลูก.height = Math.round(rc.h / 2);
            // หนา 1.3 เท่าของลูกแบบเดิม — ให้ลายเปลวที่วาดมาเห็นชัด (หางเบลอจากโค้ดย่อลงด้านล่าง)
            canvasลูก.style.width = Math.round(ขนาด * 1.3) + "px";
            canvasลูก.style.height = Math.round(ขนาด * 1.3 * rc.h / rc.w) + "px";
            แสงที่ใช้ = null;
            ลูกที่ใช้ = วิดีโอลูก[ฝั่งผู้ยิง];
            rectลูกที่ใช้ = rc;
            ลูกที่ใช้.loop = true;
            ลูกที่ใช้.playbackRate = ความเร็ว;
            var pc = ลูกที่ใช้.play();
            if (pc && pc.catch) pc.catch(function () {});
          }
        } else {
          fxที่ใช้ = null;
          canvasลูก.width = 200;            // ขนาดเดิมของ canvas ลูกพลังจากคลิป
          canvasลูก.height = 120;
          canvasลูก.style.width = "";
          canvasลูก.style.height = "";
          แสงที่ใช้ = null;
          ลูกที่ใช้ = วิดีโอลูก[ฝั่งผู้ยิง];
          rectลูกที่ใช้ = config.projectileRect;
          ลูกที่ใช้.currentTime = 1.0;     // เฟรมแรกของคลิปยังไม่มีลูกพลัง — ปักไว้ช่วงที่เห็นลูกชัด
          ลูกที่ใช้.playbackRate = 0.0625;
          var p = ลูกที่ใช้.play();
          if (p && p.catch) p.catch(function () {});
          ต้น = จุดของ(ฝั่งผู้ยิง, "คทา");
        }

        var เป้า = จุดของ(ฝั่งเป้าหมาย, "ลำตัว");
        // พลาด = เฉียดเหนือหัวแล้วบินเลยต่อไปจนพ้นขอบสนาม
        var ปลายX = โดน ? เป้า.x : เป้า.x + (เป้า.x - ต้น.x) * 0.7;
        var ปลายY = โดน ? เป้า.y : เป้า.y - เป้า.สูง * 0.45;
        var นาน = (โดน ? เวลาบินถึงเป้า : เวลาบินพลาด) / ความเร็ว;

        // คลิปลูกพลังบินไปทางขวา — ฝั่ง B ยิงกลับทาง ต้องกลับด้านให้หางลูกพลังชี้ถูก
        canvasลูก.style.transform = ฝั่งผู้ยิง === "B" ? "scaleX(-1)" : "none";
        // คลิปลูกไฟ (เปลวตั้งตรง): A ยิงไปขวา → หมุนทวนเข็ม ปลายเปลวชี้ซ้าย · B ยิงไปซ้าย → หมุนตามเข็ม
        if (ปล่อย && ปล่อย.clip) canvasลูก.style.transform = ฝั่งผู้ยิง === "B" ? "rotate(90deg)" : "rotate(-90deg)";
        วางลูก(ต้น.x, ต้น.y);
        canvasลูก.style.opacity = "1";

        var fx = fxที่ใช้;
        // [เพิ่ม 2026-11-28] แสงวาบที่ปากตอนปล่อย — บอกว่า "ปล่อยพลัง" ไม่ใช่แค่ก้อนหลุดออกมา
        if (fx) เอฟเฟกต์ไฟ(ต้น.x, ต้น.y, ขนาด * 1.2, fx.flash, 220, { scale: 1.7 });

        var เริ่ม = performance.now();
        var ก่อนX = ต้น.x, ก่อนY = ต้น.y;
        (function ก้าว(ตอนนี้) {
          var t = Math.min(1, (ตอนนี้ - เริ่ม) / นาน);
          var x = ต้น.x + (ปลายX - ต้น.x) * t, y = ต้น.y + (ปลายY - ต้น.y) * t;
          วางลูก(x, y);
          // หางไฟ: ทิ้งเปลวเล็กๆ ไว้ตามทางทุกเฟรม แต่ละเปลวหดและลอยขึ้นเล็กน้อยแล้วจางหาย
          if (fx && t < 1) {
            // 2 เปลวต่อเฟรม (ตำแหน่งนี้กับครึ่งทางจากเฟรมก่อน) ให้หางต่อเนื่องแม้เฟรมกระตุก
            var ส่าย = ขนาด * 0.1;
            // มีคลิปลูกไฟ (เปลวที่วาดมามีหางในตัวแล้ว) → หางจากโค้ดเล็กและสั้นลง ไม่บังลายเปลว
            var หางเล็ก = !!(ปล่อย && ปล่อย.clip);
            [[x, y], [(x + ก่อนX) / 2, (y + ก่อนY) / 2]].forEach(function (จุด) {
              เอฟเฟกต์ไฟ(จุด[0] + (Math.random() - 0.5) * ส่าย, จุด[1] + (Math.random() - 0.5) * ส่าย,
                ขนาด * (หางเล็ก ? 0.35 + Math.random() * 0.15 : 0.6 + Math.random() * 0.25), fx.trail,
                หางเล็ก ? 180 : 300, { dy: -ขนาด * 0.3, scale: 0.15 });
            });
          }
          ก่อนX = x; ก่อนY = y;
          if (t < 1) {
            requestAnimationFrame(ก้าว);
          } else {
            canvasลูก.style.opacity = "0";
            // ไฟระเบิดตอนเข้าเป้า: วงไฟใหญ่ + สะเก็ดไฟกระจายออกรอบทิศ (พลาด = ไม่มี)
            if (fx && โดน) {
              เอฟเฟกต์ไฟ(x, y, ขนาด * 1.8, fx.burst, 380, { scale: 2.6 });
              for (var i = 0; i < 8; i++) {
                var มุม = (i / 8) * Math.PI * 2 + Math.random() * 0.5;
                var ไกล = ขนาด * (1 + Math.random() * 0.6);
                เอฟเฟกต์ไฟ(x, y, ขนาด * 0.4, fx.trail, 450, { dx: Math.cos(มุม) * ไกล, dy: Math.sin(มุม) * ไกล, scale: 0.2 });
              }
            }
            resolve();
          }
        })(เริ่ม);
      });
    }

    function รอ(ms) {
      return new Promise(function (r) { setTimeout(r, ms); });
    }

    // กองเชียร์กระโดดเชียร์ชั่วคราว (CSS class) — ตอนลูกเข้าเป้าและตอนน็อคเอาต์
    var ตัวจับเวลาเชียร์ = null;
    function เชียร์(นาน) {
      สนาม.classList.add("is-cheering");
      clearTimeout(ตัวจับเวลาเชียร์);
      ตัวจับเวลาเชียร์ = setTimeout(function () { สนาม.classList.remove("is-cheering"); }, นาน);
    }

    function ข้อความลอย(ฝั่งไหน, ข้อความ) {
      var กล่อง = ฝั่ง[ฝั่งไหน].querySelector(".battle-float");
      กล่อง.textContent = ข้อความ;
      กล่อง.classList.remove("is-showing");
      void กล่อง.offsetWidth; // รีสตาร์ท CSS animation
      กล่อง.classList.add("is-showing");
    }

    return {
      ยิง: function (ผู้ยิง, ผลลัพธ์, ตัวเลือก) {
        var เป้า = ผู้ยิง === "A" ? "B" : "A";
        // ลูกที่สอง (engine v2.1.0): ยิงต่อทันทีไม่เล่นท่าร่ายซ้ำ — ก้อนพลังออกจากจุดเดิมที่คทา
        var ร่าย = ตัวเลือก && ตัวเลือก.ลูกที่สอง
          ? { ปล่อย: รอ(150 / ความเร็ว), จบ: Promise.resolve() }
          : ตัวละคร[ผู้ยิง].เล่นท่าร่าย();
        // ยิงตอนก้อนพลังหลุดจากคทา (ไม่ต้องรอท่าร่ายจบ) — ท่าตามหลังการยิงของผู้ยิงเล่นต่อจนจบคลิป
        return ร่าย.ปล่อย.then(function () {
          var พลาด = ผลลัพธ์ === "miss";
          var การบิน = ยิงตรงไปหา(เป้า, ผู้ยิง, !พลาด);
          // ท่าโดนเริ่มตอนลูกถึงเป้าพอดี — ท่าหลบเริ่มทันทีที่ปล่อยลูก เพราะคลิปหลบมีช่วงออกตัว
          // ราว 0.1–0.2 วินาที และลูกที่พลาดผ่านตัวเป้าที่ราว 0.4 วินาที (วัดจากภาพจริง 2026-11-08)
          var ท่ารับ = รอ(พลาด ? 0 : เวลาบินถึงเป้า / ความเร็ว).then(function () {
            if (พลาด) return ตัวละคร[เป้า].เล่น("dodge", false);
            if (ผลลัพธ์ === "block") {
              // ยังไม่มีคลิปท่าบล็อก — ยืนรับ + เอฟเฟกต์โล่ (CSS) แทน
              ฝั่ง[เป้า].classList.remove("is-blocking");
              void ฝั่ง[เป้า].offsetWidth;
              ฝั่ง[เป้า].classList.add("is-blocking");
              return null;
            }
            เชียร์(1200 / ความเร็ว); // ลูกเข้าเป้า กองเชียร์ลุกฮือ
            return ตัวละคร[เป้า].เล่น("hit", false);
          });
          return Promise.all([การบิน, ท่ารับ, ร่าย.จบ]);
        }).then(function () {
          ตัวละคร.A.เล่น("idle", true);
          ตัวละคร.B.เล่น("idle", true);
        });
      },
      ข้อความลอย: ข้อความลอย,
      หมดแรง: function (ฝั่งไหน) { ฝั่ง[ฝั่งไหน].classList.add("is-ko"); เชียร์(3000); },
      // [เพิ่ม 2026-12-06 สเปก 02 ซ.18 ข้อ 6] รีเพลย์จบ: ผู้ชนะเล่นท่าดีใจ 1 ครั้งแล้วกลับท่ายืน
      // ฝั่งแพ้คงพฤติกรรมเดิม (หมดแรง = จางเป็นเงา) · คืน Promise<bool> (false = สายนี้ไม่มีคลิปดีใจ)
      ดีใจ: function (ฝั่งไหน) {
        if (!ตัวละคร[ฝั่งไหน]) return Promise.resolve(false);
        return ตัวละคร[ฝั่งไหน].เล่นดีใจ();
      },
      รีเซ็ต: function () {
        ฝั่ง.A.classList.remove("is-ko", "is-blocking");
        ฝั่ง.B.classList.remove("is-ko", "is-blocking");
        canvasลูก.style.opacity = "0";
        ตัวละคร.A.เล่น("idle", true);
        ตัวละคร.B.เล่น("idle", true);
      },
      ทำลาย: function () {
        หยุดวาดลูก = true;
        ตัวละคร.A.ทำลาย();
        ตัวละคร.B.ทำลาย();
      }
    };
  };
})();
