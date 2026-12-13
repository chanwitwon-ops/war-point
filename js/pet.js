// ─────────────────────────────────────────────────────────────
// js/pet.js — หน้าสัตว์เลี้ยงของฉัน (นักเรียนเท่านั้น)
// ตาม docs/01-requirements/01-spec/20260821-02-pet-points-and-weekly-arena.md หัวข้อ ข. / ค. / ค.๑ / ซ.
//
// ไฟล์นี้ **ไม่คำนวณแต้ม/สเตตัส/ต้นทุนเอง** — อ่านค่าคงที่จาก window.PET_STAGE_* (js/pet-config.js)
// และเรียกการอ่าน/เขียนข้อมูลผ่าน 4 ฟังก์ชันของ js/pet-data.js (data-auth-engineer) เท่านั้น
// ห้ามเรียก fsGetDoc/fsSetDoc ตรงๆ ในไฟล์นี้
// ─────────────────────────────────────────────────────────────

// ── stub สัญญาของ js/pet-data.js ──
// ถ้า pet-data.js ยังไม่ถูกโหลด/ยังไม่ได้ต่อ logic ฟังก์ชันเหล่านี้จะ reject ด้วยข้อความไทย
// (หน้าจอแสดงเป็นกล่อง error ไม่พัง) ถ้า pet-data.js ประกาศไว้แล้ว จะใช้ของจริงเสมอ
// (โหลด pet-data.js ก่อน pet.js ใน pet.html)
//
// window.โหลดข้อมูลแต้มและสัตว์เลี้ยง(uid) → Promise<{
//   totalPointsEarned, pointsAvailable,
//   pet: { speciesKey, stage, stats: {SPD,ATK,ACC,EVA,DEF,HP}, pointsSpent } | null,
//   growthHistory: [{ speciesKey, reachedStage, startedAt, endedAt }]
// }>
// window.ซื้อไข่(uid) → Promise<void>  — reject ด้วย Error ภาษาไทยถ้าแต้มไม่พอหรือมีสัตว์เลี้ยงอยู่แล้ว
// window.วิวัฒนาการ(uid) → Promise<void> — reject ถ้าแต้มไม่พอ / ถึงร่างสุดท้ายแล้ว / ยังไม่มีสัตว์เลี้ยง
// window.ซื้อร่างสุดท้าย(uid) → Promise<void> — ซื้อร่างสุดท้ายรวดเดียว (ราคารวมทุกขั้น) reject ถ้ามีสัตว์เลี้ยงอยู่แล้ว/แต้มไม่พอ
// window.รีเซ็ตสัตว์เลี้ยง(uid) → Promise<void> — เริ่มจากไข่ใหม่ แต้มที่ใช้ไปคืนทั้งหมด
(function () {
  var ข้อความยังไม่เชื่อม = "ระบบข้อมูลสัตว์เลี้ยงยังไม่พร้อมใช้งาน (ยังไม่ได้โหลด js/pet-data.js)";
  function ยังไม่เชื่อม() {
    return Promise.reject(new Error(ข้อความยังไม่เชื่อม));
  }
  window.โหลดข้อมูลแต้มและสัตว์เลี้ยง = window.โหลดข้อมูลแต้มและสัตว์เลี้ยง || ยังไม่เชื่อม;
  window.ซื้อไข่ = window.ซื้อไข่ || ยังไม่เชื่อม;
  window.วิวัฒนาการ = window.วิวัฒนาการ || ยังไม่เชื่อม;
  window.ซื้อร่างสุดท้าย = window.ซื้อร่างสุดท้าย || ยังไม่เชื่อม; // สเปก 02 ซ.13 — ซื้อร่างสุดท้ายรวดเดียว (ยังไม่มีสัตว์เลี้ยงเท่านั้น)
  window.สุ่มสเตตัสใหม่ = window.สุ่มสเตตัสใหม่ || ยังไม่เชื่อม; // สเปก 02 ซ.14 — สุ่มการกระจายใหม่ ฟรี ไม่จำกัด
  window.รีเซ็ตสัตว์เลี้ยง = window.รีเซ็ตสัตว์เลี้ยง || ยังไม่เชื่อม;
})();

(function () {
  var กล่องกำลังโหลด = document.getElementById("กล่องกำลังโหลด");
  var กล่องไม่มีสิทธิ์ = document.getElementById("กล่องไม่มีสิทธิ์");
  var กล่องเตือน = document.getElementById("กล่องเตือนสัตว์เลี้ยง");
  var ที่วาง = document.getElementById("ที่วางสัตว์เลี้ยง");

  // ชื่อและลำดับสเตตัสอ่านจาก js/pet-config.js เท่านั้น (6 ค่า รวมค่าหลบหลีก)
  var ชื่อสเตตัสไทย = window.PET_STAT_LABELS_TH;
  var ลำดับสเตตัส = window.PET_STAT_KEYS;

  // ดัชนีขั้นสุดท้าย (ร่างที่ 4) อ่านจากจำนวนป้ายขั้นใน pet-config.js ไม่ hardcode
  var ขั้นสุดท้าย = window.PET_STAGE_LABELS.length - 1;

  if (window.CURRENT_USER) {
    เริ่ม();
  } else {
    window.addEventListener("auth-ready", เริ่ม, { once: true });
  }

  function เริ่ม() {
    กล่องกำลังโหลด.classList.add("hidden");
    // ครูไม่มีสิทธิ์ใช้หน้านี้ — ไม่โหลดข้อมูลและไม่สร้างองค์ประกอบของนักเรียนใน DOM
    if (window.CURRENT_USER.role !== "student") {
      กล่องไม่มีสิทธิ์.classList.remove("hidden");
      return;
    }
    โหลด();
  }

  // คืน true ถ้าโหลดและแสดงผลสำเร็จ
  async function โหลด() {
    try {
      var ข้อมูล = await window.โหลดข้อมูลแต้มและสัตว์เลี้ยง(window.CURRENT_USER.uid);
      แสดงผล(ข้อมูล);
      return true;
    } catch (err) {
      console.error(err);
      กล่องกำลังโหลด.classList.add("hidden");
      แสดงเตือน(ข้อความของ(err));
      return false;
    }
  }

  function แสดงผล(ข้อมูล) {
    แสดงเตือน("");
    กล่องกำลังโหลด.classList.add("hidden");
    ที่วาง.classList.remove("hidden");

    var บรรทัดแต้ม =
      '<p class="pet-points">แต้มที่ใช้ได้ <strong>' + ข้อความตัวเลข(ข้อมูล.pointsAvailable) + "</strong> / สะสมรวม " +
      ข้อความตัวเลข(ข้อมูล.totalPointsEarned) + " แต้ม</p>" +
      ข้อความเศษแต้ม(ข้อมูล.totalPointsEarned);

    // [แก้ 2026-12-06] มีสัตว์เลี้ยงแล้ว: การ์ดสัตว์เลี้ยงขึ้นก่อนและรวมแต้มไว้ในการ์ดเดียว (ตัวสัตว์เลี้ยงคือพระเอกของหน้า)
    // ยังไม่มี: การ์ดแต้มก่อน แล้วตามด้วยการ์ดซื้อไข่ เหมือนเดิม
    var html = ข้อมูล.pet
      ? สร้างการ์ดสัตว์เลี้ยง(ข้อมูล, บรรทัดแต้ม)
      : '<div class="card"><p class="section-title">แต้มของฉัน</p>' + บรรทัดแต้ม + "</div>" + สร้างการ์ดซื้อไข่(ข้อมูล);
    html += สร้างบันทึกการเติบโต(ข้อมูล.growthHistory);

    ที่วาง.innerHTML = html;
    ผูกภาพสัตว์เลี้ยง(ข้อมูล);
    ผูกปุ่ม(ข้อมูล);
  }

  // [เพิ่ม 2026-11-28 สเปก 02 ซ.17] ร่างสุดท้าย = คลิปตัวจริง · ก่อนร่างสุดท้าย = เงา · ไม่มีสัตว์ = ไม่มีภาพ
  // ภาพเป็นส่วนเสริม — ถ้าโหลด pet-animation.js ไม่ได้หรือสายนี้ไม่มีคลิป ก็แค่ไม่มีภาพ ปุ่มอื่นยังใช้ได้
  function ผูกภาพสัตว์เลี้ยง(ข้อมูล) {
    var กล่อง = document.getElementById("กล่องภาพสัตว์เลี้ยง");
    if (!กล่อง || !ข้อมูล.pet || typeof window.สร้างโชว์สัตว์เลี้ยง !== "function") return;
    var สัตว์ = ข้อมูล.pet;
    var ชื่อสาย = (window.PET_SPECIES_LABELS || {})[สัตว์.speciesKey] || สัตว์.speciesKey;
    var เงา = สัตว์.stage < ขั้นสุดท้าย;
    // [เพิ่ม 2026-12-06 สเปก 02 ซ.18] ร่างสุดท้ายแตะเล่นได้ — ประโยคในลูกโป่งอ่านจาก pet-config.js
    var ประโยคพื้นฐาน = (window.PET_TAP_LINES || []).slice();
    var โชว์ = window.สร้างโชว์สัตว์เลี้ยง(กล่อง, สัตว์.speciesKey, { เงา: เงา, ชื่อ: ชื่อสาย, ประโยค: ประโยคพื้นฐาน });
    if (!โชว์ || เงา || typeof โชว์.ตั้งประโยค !== "function") return;
    // ประโยคชวนทำแบบทดสอบ (ซ.18 ข้อ 5): มีชุดค้างเท่านั้น · อ่านอย่างเดียว · อ่านไม่ได้ = ไม่มีประโยคนี้ หน้าอื่นใช้ได้ปกติ
    นับชุดค้างครั้งเดียว().then(function (n) {
      if (n > 0 && window.PET_TAP_LINE_PENDING) {
        โชว์.ตั้งประโยค(ประโยคพื้นฐาน.concat([window.PET_TAP_LINE_PENDING.replace("{n}", n)]));
      }
    });
  }

  // จำนวนชุดแบบทดสอบที่ยังไม่ทำ — อ่านครั้งเดียวต่อการเปิดหน้า (การ์ดถูกวาดใหม่ทุกครั้งที่กดปุ่ม ไม่ต้องอ่าน quizSets ซ้ำ)
  // ใช้ตัวอ่านเดียวกับหน้าหลัก (js/home-data.js) ตัวเลขจึงตรงกับไทล์ "ค้างทำ N ชุด" บนหน้าหลัก
  var ชุดค้าง = null;
  function นับชุดค้างครั้งเดียว() {
    if (!ชุดค้าง) {
      ชุดค้าง = typeof window.โหลดชุดข้อสอบที่ยังไม่ทำ !== "function"
        ? Promise.resolve(0)
        : window.โหลดชุดข้อสอบที่ยังไม่ทำ(window.CURRENT_USER.uid)
            .then(function (รายการ) { return (รายการ || []).length; })
            .catch(function (err) { console.error(err); return 0; });
    }
    return ชุดค้าง;
  }

  // ── การ์ดซื้อไข่ (ยังไม่มีสัตว์เลี้ยง) ──
  function สร้างการ์ดซื้อไข่(ข้อมูล) {
    var ราคาไข่ = window.PET_STAGE_COST[0];
    var ขาด = ราคาไข่ - ข้อมูล.pointsAvailable;
    // ซื้อร่างสุดท้ายรวดเดียว (สเปก 02 ซ.13) — ราคา = แต้มสะสมทั้งเส้น อ่านจาก pet-config เท่านั้น
    var ราคาร่างสุดท้าย = window.PET_STAGE_CUMULATIVE_COST[ขั้นสุดท้าย];
    var ขาดร่างสุดท้าย = ราคาร่างสุดท้าย - ข้อมูล.pointsAvailable;
    var html =
      '<div class="card">' +
      '<p class="section-title">ยังไม่มีสัตว์เลี้ยง</p>' +
      "<p>ซื้อไข่เพื่อเริ่มเลี้ยงทีละขั้น ราคา " + ราคาไข่ + " แต้ม หรือซื้อ" + esc(window.PET_STAGE_LABELS[ขั้นสุดท้าย]) +
      " รวดเดียว ราคา " + ราคาร่างสุดท้าย + " แต้ม (เท่ากับราคารวมทุกขั้น)</p>" +
      สร้างตัวเลือกสายพันธุ์() +
      '<div class="btn-row">' +
      '<button type="button" class="btn" id="ปุ่มซื้อไข่"' + (ขาด > 0 ? " disabled" : "") + ">" +
      "ซื้อไข่ (" + ราคาไข่ + " แต้ม)</button>" +
      '<button type="button" class="btn" id="ปุ่มซื้อร่างสุดท้าย"' + (ขาดร่างสุดท้าย > 0 ? " disabled" : "") + ">" +
      "ซื้อร่างสุดท้ายทันที (" + ราคาร่างสุดท้าย + " แต้ม)</button></div>";
    if (ขาด > 0) {
      html += '<p class="hint">ซื้อไข่: ต้องการอีก ' + ขาด + " แต้ม</p>";
    }
    if (ขาดร่างสุดท้าย > 0) {
      html += '<p class="hint">ซื้อร่างสุดท้าย: ต้องการอีก ' + ขาดร่างสุดท้าย + " แต้ม</p>";
    }
    html += "</div>";
    return html;
  }

  // [เพิ่ม 2026-11-28 สเปก 02 ซ.16] เลือกสายพันธุ์ก่อนซื้อ — ใช้กับทั้งปุ่มซื้อไข่และซื้อร่างสุดท้าย
  // ราคาเท่ากันทุกสาย รายชื่อสาย/ป้ายอ่านจาก pet-config.js (PET_PURCHASABLE_SPECIES, PET_SPECIES)
  function สร้างตัวเลือกสายพันธุ์() {
    // [แก้ 2026-12-13] เปิดขายสายเดียว (มังกร) → บอกเป็นข้อความ ไม่ต้องมีปุ่มเลือกที่มีตัวเลือกเดียว
    if (window.PET_PURCHASABLE_SPECIES.length === 1) {
      var สายเดียว = window.PET_SPECIES[window.PET_PURCHASABLE_SPECIES[0]];
      return '<p class="stat-caption">สายพันธุ์: ' + esc(สายเดียว.label) + " — " + esc(สายเดียว.style) + "</p>";
    }
    var html = '<p class="stat-caption">เลือกสายพันธุ์ (ราคาเท่ากันทุกสาย)</p>';
    window.PET_PURCHASABLE_SPECIES.forEach(function (key, i) {
      var สาย = window.PET_SPECIES[key];
      html +=
        '<label class="choice-row"><input type="radio" name="สายพันธุ์ที่จะซื้อ" value="' + esc(key) + '"' +
        (i === 0 ? " checked" : "") + "><span>" + esc(สาย.label) + " — " + esc(สาย.style) + "</span></label>";
    });
    return html;
  }

  function สายพันธุ์ที่เลือก() {
    var ที่เลือก = document.querySelector('input[name="สายพันธุ์ที่จะซื้อ"]:checked');
    return ที่เลือก ? ที่เลือก.value : window.PET_PURCHASABLE_SPECIES[0];
  }

  // ── การ์ดสัตว์เลี้ยงปัจจุบัน ──
  function สร้างการ์ดสัตว์เลี้ยง(ข้อมูล, บรรทัดแต้ม) {
    var สัตว์ = ข้อมูล.pet;
    var ขั้น = สัตว์.stage;
    var ชื่อสาย = (window.PET_SPECIES_LABELS || {})[สัตว์.speciesKey] || สัตว์.speciesKey;
    var สเตตัส = สัตว์.stats || {};
    var สัดส่วนความคืบหน้า = Math.round(((ขั้น + 1) / window.PET_STAGE_LABELS.length) * 100);

    // [แก้ 2026-12-06] จัดเป็น 2 ส่วน: ภาพ (ซ้าย) · ข้อมูล+ปุ่ม (ขวา) บนจอใหญ่ — มือถือซ้อนภาพบน ข้อมูลล่าง ลำดับเดียวกัน
    var html =
      '<div class="card pet-card pet-hero">' +
      // ภาพสัตว์เลี้ยง (สเปก 02 ซ.17) — js/pet-animation.js วาดลงกล่องนี้หลัง innerHTML (ดู ผูกภาพสัตว์เลี้ยง)
      '<div class="pet-hero-media"><div id="กล่องภาพสัตว์เลี้ยง"></div></div>' +
      '<div class="pet-hero-info">' +
      '<p class="pet-species">สายพันธุ์: ' + esc(ชื่อสาย) + "</p>" +
      '<p class="pet-stage-name">ขั้นปัจจุบัน: <strong>' + esc(window.PET_STAGE_LABELS[ขั้น] || "—") + "</strong></p>" +
      (บรรทัดแต้ม || "") +
      '<div class="progress-row">' +
      '<span class="progress-label">ขั้น ' + (ขั้น + 1) + " / " + window.PET_STAGE_LABELS.length + "</span>" +
      '<div class="progress-track"><div class="progress-fill" style="width: ' + สัดส่วนความคืบหน้า + '%"></div></div>' +
      "</div>" +
      '<p class="stat-caption">ค่าสเตตัสของขั้นนี้</p>' +
      '<div class="stat-chips">';

    ลำดับสเตตัส.forEach(function (key) {
      html +=
        '<span class="stat-chip">' + key + " · " + ชื่อสเตตัสไทย[key] + " <strong>" +
        ข้อความตัวเลข(สเตตัส[key]) + "</strong></span>";
    });
    html += "</div>";

    // สุ่มการกระจายสเตตัสใหม่ (สเปก 02 ซ.14) — ฟรี ไม่จำกัด ผลรวมเท่าเดิม
    html +=
      '<div class="btn-row">' +
      '<button type="button" class="btn-ghost" id="ปุ่มสุ่มสเตตัส">🎲 สุ่มสเตตัสใหม่ (ฟรี)</button></div>' +
      // งบเท่ากันทุกตัว (สเปก 02 ซ.14 แก้ 2026-11-09) — แสดงงบที่ใช้ เด็กจะได้ไม่งงว่าทำไมผลรวมตัวเลขไม่เท่ากัน
      // แสดงเป็น % (ตัวเลขงบจริงมีทศนิยม เช่น 336.25 / 337.5 เด็กอ่านยาก) — สุ่มคลาดได้ ±1 ต่อขั้น จึงได้ราว 99–101%
      '<p class="stat-caption">ใช้งบ ' + Math.round(window.งบที่ใช้(สเตตัส) * 100 / (window.PET_STAT_BUDGET_PER_STAGE * (ขั้น + 1))) +
      "% (ทุกตัวได้งบเต็มเท่ากัน)</p>" +
      '<p class="hint">ทุกตัวได้งบเท่ากัน พละกำลังกับพลังชีวิตแต้มละ ' + window.PET_STAT_COST.ATK +
      " ค่าอื่นแต้มละ 1 — สุ่มใหม่แล้วแค่เปลี่ยนว่าจะเก่งด้านไหน ไม่ได้เก่งขึ้น · ทัวนาเมนต์ที่ครูสร้างไปแล้วใช้ค่าตอนสร้าง ไม่เปลี่ยนตาม</p>";

    if (ขั้น < ขั้นสุดท้าย) {
      var ราคาถัดไป = window.PET_STAGE_COST[ขั้น + 1];
      var ขาด = ราคาถัดไป - ข้อมูล.pointsAvailable;
      html +=
        '<div class="btn-row">' +
        '<button type="button" class="btn" id="ปุ่มวิวัฒนาการ"' + (ขาด > 0 ? " disabled" : "") + ">" +
        "วิวัฒนาการ (ใช้เพิ่ม " + ราคาถัดไป + " แต้ม)</button></div>";
      if (ขาด > 0) {
        html += '<p class="hint">ต้องการอีก ' + ขาด + " แต้ม</p>";
      }
    } else {
      html += '<p class="hint">ถึงร่างสุดท้ายแล้ว 🎉</p>';
    }

    html +=
      '<div class="btn-row">' +
      '<button type="button" class="btn-danger" id="ปุ่มรีเซ็ต">รีเซ็ต (เริ่มใหม่จากไข่)</button></div>' +
      "</div></div>";
    return html;
  }

  // ── บันทึกเส้นทางการเติบโต (เรียงใหม่สุดก่อน) ──
  function สร้างบันทึกการเติบโต(ประวัติ) {
    var html = '<div class="card"><p class="section-title">บันทึกเส้นทางการเติบโต</p>';
    if (!ประวัติ || ประวัติ.length === 0) {
      html += '<p class="hint">ยังไม่มีบันทึกเส้นทางการเติบโต</p></div>';
      return html;
    }

    var เรียงแล้ว = ประวัติ.slice().sort(function (a, b) {
      return ข้อความ(b.startedAt).localeCompare(ข้อความ(a.startedAt));
    });

    html +=
      '<div class="table-scroll"><table><thead><tr>' +
      "<th>เริ่มเมื่อ</th><th>สายพันธุ์</th><th>ไปถึงขั้น</th><th>จบเมื่อ</th>" +
      "</tr></thead><tbody>";
    เรียงแล้ว.forEach(function (รายการ) {
      // [เพิ่ม 2026-11-28 ซ.16] มีหลายสายแล้ว — แสดงสายของแต่ละชีวิต (ข้อมูลเดิมไม่มี speciesKey = Pixie)
      var ชื่อสายของชีวิต = window.PET_SPECIES_LABELS[window.สายพันธุ์หรือค่าเริ่มต้น(รายการ.speciesKey)];
      html +=
        "<tr><td>" + esc(ข้อความ(รายการ.startedAt)) + "</td>" +
        "<td>" + esc(ชื่อสายของชีวิต) + "</td>" +
        "<td>" + esc(window.PET_STAGE_LABELS[รายการ.reachedStage] || "—") + "</td>" +
        "<td>" + (รายการ.endedAt == null ? "—" : esc(ข้อความ(รายการ.endedAt))) + "</td></tr>";
    });
    html += "</tbody></table></div></div>";
    return html;
  }

  // ── ผูกปุ่ม (สร้างใหม่ทุกครั้งที่ render) ──
  function ผูกปุ่ม() {
    var ปุ่มซื้อ = document.getElementById("ปุ่มซื้อไข่");
    if (ปุ่มซื้อ) {
      ปุ่มซื้อ.addEventListener("click", function () {
        var สาย = สายพันธุ์ที่เลือก(); // อ่านก่อนเริ่มทำรายการ (ซ.16)
        ทำรายการ(ปุ่มซื้อ, "กำลังซื้อไข่...", function (uid) { return window.ซื้อไข่(uid, สาย); });
      });
    }

    var ปุ่มซื้อร่างสุดท้าย = document.getElementById("ปุ่มซื้อร่างสุดท้าย");
    if (ปุ่มซื้อร่างสุดท้าย) {
      ปุ่มซื้อร่างสุดท้าย.addEventListener("click", function () {
        var สาย = สายพันธุ์ที่เลือก(); // ซ.16
        ทำรายการ(ปุ่มซื้อร่างสุดท้าย, "กำลังซื้อร่างสุดท้าย...", function (uid) { return window.ซื้อร่างสุดท้าย(uid, สาย); });
      });
    }

    var ปุ่มสุ่มสเตตัส = document.getElementById("ปุ่มสุ่มสเตตัส");
    if (ปุ่มสุ่มสเตตัส) {
      ปุ่มสุ่มสเตตัส.addEventListener("click", function () {
        ทำรายการ(ปุ่มสุ่มสเตตัส, "กำลังสุ่ม...", function (uid) { return window.สุ่มสเตตัสใหม่(uid); });
      });
    }

    var ปุ่มวิวัฒนาการ = document.getElementById("ปุ่มวิวัฒนาการ");
    if (ปุ่มวิวัฒนาการ) {
      ปุ่มวิวัฒนาการ.addEventListener("click", function () {
        ทำรายการ(ปุ่มวิวัฒนาการ, "กำลังวิวัฒนาการ...", function (uid) { return window.วิวัฒนาการ(uid); });
      });
    }

    var ปุ่มรีเซ็ต = document.getElementById("ปุ่มรีเซ็ต");
    if (ปุ่มรีเซ็ต) {
      ปุ่มรีเซ็ต.addEventListener("click", function () {
        var ยืนยัน = confirm(
          "รีเซ็ตสัตว์เลี้ยงและเริ่มใหม่จากไข่?\n" +
          "แต้มที่ใช้ไปกับตัวนี้จะได้คืนทั้งหมด แต่สัตว์เลี้ยงต้องเริ่มโตจากขั้นแรกใหม่ทั้งหมด\n" +
          "บันทึกเส้นทางการเติบโตจะยังอยู่"
        );
        if (!ยืนยัน) return;
        ทำรายการ(ปุ่มรีเซ็ต, "กำลังรีเซ็ต...", function (uid) { return window.รีเซ็ตสัตว์เลี้ยง(uid); });
      });
    }
  }

  // ทำรายการที่เขียนข้อมูล แล้วโหลดข้อมูลใหม่ทั้งหน้า (ไม่ reload ทั้งเพจ)
  async function ทำรายการ(ปุ่ม, ข้อความกำลังทำ, ฟังก์ชันหลัก) {
    var ข้อความเดิม = ปุ่ม.textContent;
    ปุ่ม.disabled = true;
    ปุ่ม.textContent = ข้อความกำลังทำ;
    แสดงเตือน("");

    try {
      await ฟังก์ชันหลัก(window.CURRENT_USER.uid);
    } catch (err) {
      console.error(err);
      แสดงเตือน(ข้อความของ(err));
      ปุ่ม.disabled = false;
      ปุ่ม.textContent = ข้อความเดิม;
      return;
    }

    var โหลดสำเร็จ = await โหลด();
    if (!โหลดสำเร็จ) {
      // ทำรายการสำเร็จแล้วแต่โหลดข้อมูลใหม่ไม่ได้ — ปลดปุ่มให้กดใหม่ได้
      ปุ่ม.disabled = false;
      ปุ่ม.textContent = ข้อความเดิม;
    }
  }

  function แสดงเตือน(ข้อความ_) {
    if (!ข้อความ_) {
      กล่องเตือน.classList.add("hidden");
      กล่องเตือน.textContent = "";
      return;
    }
    กล่องเตือน.textContent = ข้อความ_;
    กล่องเตือน.classList.remove("hidden");
  }

  function ข้อความของ(err) {
    return err && err.message ? err.message : String(err);
  }

  function ข้อความ(ค่า) {
    return ค่า == null ? "" : String(ค่า);
  }

  function ข้อความตัวเลข(ค่า) {
    return typeof ค่า === "number" ? String(ค่า) : "—";
  }

  // [เพิ่ม 2026-11-11 B5] แต้มสะสมมีเศษ (ครูให้ครึ่งคะแนน) → บอกว่าเศษยังใช้ไม่ได้
  function ข้อความเศษแต้ม(แต้มสะสม) {
    var เศษ = typeof แต้มสะสม === "number" ? เศษแต้มสะสม(แต้มสะสม) : 0;
    if (!(เศษ > 0)) return "";
    return '<p class="hint">มีเศษ ' + เศษ + " แต้มรอสะสม — ได้เพิ่มอีก " +
      (Math.round((1 - เศษ) * 10) / 10) + " แต้มจะรวมเป็น 1 แต้มที่ใช้ได้</p>";
  }
})();
