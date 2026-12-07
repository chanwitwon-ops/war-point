// ─────────────────────────────────────────────────────────────
// js/quiz-attempts.js — หน้ารายการการส่งงาน/ทำแบบทดสอบ (quizAttempts)
// อ่านจาก Firestore จริง (โฟลเดอร์หลัก quizAttempts) ไม่ใช่ข้อมูลฝังในไฟล์
// student: เห็นเฉพาะของตัวเอง (query กรองด้วย studentId == uid ตัวเอง)
// teacher: เห็นของทุกคน จัดเป็นกลุ่ม/accordion แยกตามนักเรียน (studentNickname)
// ─────────────────────────────────────────────────────────────

(function () {
  var กล่อง = document.getElementById("ผลลัพธ์");

  // ── pagination สำหรับมุมมองครู (BACKLOG.md: หน้านี้เคยดึงมาทั้ง collection ครั้งเดียว
  // ไม่แบ่งหน้า ซึ่งจะช้าลงเมื่อมีนักเรียน/การส่งงานเยอะขึ้น) — ใช้ cursor ของ Firestore
  // (startAfter บน document snapshot ล่าสุด) ไม่ใช่ offset เพราะ offset ของ Firestore
  // ยังคงอ่านเอกสารที่ข้ามไปทุกครั้งอยู่ดี ไม่ประหยัดจริง
  var PAGE_SIZE = 20;
  var เอกสารล่าสุดของหน้า = null; // document snapshot ตัวสุดท้ายของหน้าปัจจุบัน ไว้ทำ startAfter
  var รายการสะสมของครู = [];
  var อาจมีข้อมูลเพิ่ม = true;
  var กำลังโหลดเพิ่ม = false;
  // [เพิ่ม 2026-12-06 รีวิว] จำนวนงานรอตรวจรายคน (ชื่อเล่น → จำนวน) จาก query แยก where(status == pending_review)
  // ไม่นับจากหน้าที่โหลดมาแล้ว — เดิมนับจาก 20 ชิ้นล่าสุด งานรอตรวจที่เก่ากว่านั้นไม่ขึ้นป้าย
  // null = ยังไม่รู้/อ่านไม่สำเร็จ → กลับไปนับจากรายการที่โหลดมาแล้วเหมือนเดิม
  var รอตรวจรายคน = null;
  var รอตรวจทั้งหมด = 0;

  ถ้าพร้อมแล้วให้โหลด();

  // ต้องรอทั้ง Firebase เชื่อมต่อเสร็จ (window.db) และรู้ตัวตน/บทบาทผู้ใช้ก่อน
  // (window.CURRENT_USER มาจาก auth-guard.js) เพราะ query ของ student ต้องใช้ uid กรอง
  function ถ้าพร้อมแล้วให้โหลด() {
    if (window.CURRENT_USER) {
      เริ่มหลังรู้บทบาท();
    } else {
      window.addEventListener("auth-ready", เริ่มหลังรู้บทบาท, { once: true });
    }
  }

  function เริ่มหลังรู้บทบาท() {
    // [แก้ 2026-12-07 ผู้ใช้] หัวข้อตรงกับชื่อเมนู/ไทล์ของแต่ละบทบาท (js/nav.js) — ครู "รายการส่งงาน" · นักเรียน "งานที่ส่งแล้ว"
    if (window.CURRENT_USER.role === "student") {
      var หัวข้อ = document.querySelector("h1");
      if (หัวข้อ) หัวข้อ.textContent = "งานที่ส่งแล้ว";
      document.title = "งานที่ส่งแล้ว · war-point";
    }
    // ลิงก์ "ใส่ข้อมูลตัวอย่าง" ซ่อนไว้ตั้งแต่ต้นใน HTML แล้ว (class="hidden")
    // โชว์เฉพาะ teacher ไว้ใช้เตรียมข้อมูลทดสอบ — student ไม่ควรเห็นเครื่องมือ dev นี้
    // [แก้ 2026-11-11 B4] และเฉพาะตอนรันในเครื่อง — เว็บจริงไม่มี seed.html แล้ว (firebase.json ignore)
    // กันครูเผลอกดแล้ว seed เขียนทับ quiz001 + สร้างนักเรียนปลอมลงฐานข้อมูลจริง
    var รันในเครื่อง = ["localhost", "127.0.0.1", "[::1]"].indexOf(location.hostname) !== -1;
    if (window.CURRENT_USER.role === "teacher" && รันในเครื่อง) {
      var ลิงก์ = document.getElementById("ลิงก์ใส่ข้อมูลตัวอย่าง");
      if (ลิงก์) ลิงก์.classList.remove("hidden");
    }
    โหลดข้อมูล();
  }

  async function โหลดข้อมูล() {
    try {
      var เป็นครู = window.CURRENT_USER.role === "teacher";
      var สถานะที่กรองก่อนโหลด = ค่าจากURL("status");
      var รายการทั้งหมด;

      if (เป็นครู && !สถานะที่กรองก่อนโหลด) {
        // teacher มุมมองหลัก (ไม่ได้กรองสถานะ) — แบ่งหน้าแบบ cursor ทีละ PAGE_SIZE
        // รายการ โชว์หน้าแรกก่อน แล้วมีปุ่ม "โหลดเพิ่ม" ให้กดต่อ (ดู โหลดหน้าเพิ่ม())
        await โหลดหน้าแรกของครู();
        return;
      }

      if (เป็นครู) {
        // มีการกรองสถานะผ่าน URL (เส้นทางรองที่ใช้ไม่บ่อย) — ยังดึงมาทั้งหมดแล้วกรองฝั่ง JS
        // เหมือนเดิม เพราะ Firestore ต้องมี composite index ถ้าจะ where(status)+orderBy(submittedAt)
        // พร้อมกัน ซึ่งยังไม่ได้ตั้งไว้ในโปรเจกต์นี้ — ไม่ใช่เส้นทางที่ BACKLOG.md กังวลเรื่องสเกล
        var qครู = window.fsQuery(
          window.fsCollection(window.db, "quizAttempts"),
          window.fsOrderBy("submittedAt", "desc")
        );
        var สแนปช็อตครู = await window.fsGetDocs(qครู);
        รายการทั้งหมด = [];
        สแนปช็อตครู.forEach(function (เอกสาร) {
          var ข้อมูล = เอกสาร.data();
          ข้อมูล.id = เอกสาร.id;
          รายการทั้งหมด.push(ข้อมูล);
        });
      } else {
        // student: กรองเฉพาะของตัวเอง (studentId == uid) — ไม่ใช้ orderBy ร่วมกับ where
        // ต่าง field กัน (ต้องสร้าง composite index) จึงเรียงลำดับฝั่ง JS แทน
        var qนักเรียน = window.fsQuery(
          window.fsCollection(window.db, "quizAttempts"),
          window.fsWhere("studentId", "==", window.CURRENT_USER.uid)
        );
        var สแนปช็อตนักเรียน = await window.fsGetDocs(qนักเรียน);
        รายการทั้งหมด = [];
        สแนปช็อตนักเรียน.forEach(function (เอกสาร) {
          var ข้อมูล = เอกสาร.data();
          ข้อมูล.id = เอกสาร.id;
          รายการทั้งหมด.push(ข้อมูล);
        });
        รายการทั้งหมด.sort(function (a, b) {
          return (b.submittedAt || "").localeCompare(a.submittedAt || "");
        });
      }

      // ถ้ามีสถานะติดมาท้าย URL ให้กรองเฉพาะสถานะนั้น (ใช้ได้ทั้ง 2 บทบาท)
      var สถานะที่กรอง = ค่าจากURL("status");
      if (สถานะที่กรอง) {
        รายการทั้งหมด = รายการทั้งหมด.filter(function (a) { return a.status === สถานะที่กรอง; });
        // [แก้ 2026-12-06 รีวิว] เดิมแสดงรหัสอังกฤษ (pending_review) และบอกให้รีเฟรช ซึ่งรีเฟรชแล้วยังกรองอยู่ (status ค้างใน URL)
        document.querySelector(".subtitle").innerHTML =
          "กำลังแสดงเฉพาะงานที่ " + ป้ายสถานะ(สถานะที่กรอง) + ' · <a href="quiz-attempts.html">ดูงานทั้งหมด →</a>';
      }

      if (เป็นครู) {
        แสดงกลุ่มตามนักเรียน(รายการทั้งหมด, false);
      } else {
        แสดงตารางของตัวเอง(รายการทั้งหมด);
      }
    } catch (err) {
      กล่อง.innerHTML = "<p>โหลดข้อมูลไม่สำเร็จ: " + esc(err.message) + "</p>";
      console.error(err);
    }
  }

  // ── teacher มุมมองหลัก: โหลดทีละหน้า (ดู comment หัวไฟล์) ──
  async function โหลดหน้าแรกของครู() {
    เอกสารล่าสุดของหน้า = null;
    รายการสะสมของครู = [];
    อาจมีข้อมูลเพิ่ม = true;

    var qหน้าแรก = window.fsQuery(
      window.fsCollection(window.db, "quizAttempts"),
      window.fsOrderBy("submittedAt", "desc"),
      window.fsLimit(PAGE_SIZE)
    );
    var ผล = await Promise.all([window.fsGetDocs(qหน้าแรก), นับรอตรวจรายคน()]);
    เก็บผลหน้า(ผล[0]);
    แสดงกลุ่มตามนักเรียน(รายการสะสมของครู, true);
  }

  // where อย่างเดียว ไม่มี orderBy → ไม่ต้องตั้ง composite index (query เดียวกับ นับงานรอตรวจ ใน js/home-data.js)
  async function นับรอตรวจรายคน() {
    try {
      var สแนปช็อต = await window.fsGetDocs(window.fsQuery(
        window.fsCollection(window.db, "quizAttempts"),
        window.fsWhere("status", "==", "pending_review")
      ));
      var นับ = {};
      var รวม = 0;
      สแนปช็อต.forEach(function (เอกสาร) {
        var ชื่อ = เอกสาร.data().studentNickname;
        ชื่อ = ชื่อ == null ? "" : ชื่อ;
        นับ[ชื่อ] = (นับ[ชื่อ] || 0) + 1;
        รวม++;
      });
      รอตรวจรายคน = นับ;
      รอตรวจทั้งหมด = รวม;
    } catch (err) {
      console.error(err);
      รอตรวจรายคน = null;
      รอตรวจทั้งหมด = 0;
    }
  }

  function เก็บผลหน้า(สแนปช็อต) {
    var เอกสารทั้งหมด = สแนปช็อต.docs;
    เอกสารทั้งหมด.forEach(function (เอกสาร) {
      var ข้อมูล = เอกสาร.data();
      ข้อมูล.id = เอกสาร.id;
      รายการสะสมของครู.push(ข้อมูล);
    });
    เอกสารล่าสุดของหน้า = เอกสารทั้งหมด.length > 0 ? เอกสารทั้งหมด[เอกสารทั้งหมด.length - 1] : null;
    // ถ้าได้มาครบ PAGE_SIZE พอดี ให้สันนิษฐานว่าอาจมีหน้าถัดไปอีก (วิธีมาตรฐานของ Firestore
    // cursor pagination — ไม่มี total count ให้เช็คตรงๆ)
    อาจมีข้อมูลเพิ่ม = เอกสารทั้งหมด.length === PAGE_SIZE;
  }

  async function โหลดหน้าเพิ่ม() {
    if (กำลังโหลดเพิ่ม || !อาจมีข้อมูลเพิ่ม || !เอกสารล่าสุดของหน้า) return;
    กำลังโหลดเพิ่ม = true;
    var ปุ่มโหลดเพิ่ม = document.getElementById("ปุ่มโหลดเพิ่ม");
    if (ปุ่มโหลดเพิ่ม) { ปุ่มโหลดเพิ่ม.disabled = true; ปุ่มโหลดเพิ่ม.textContent = "กำลังโหลด..."; }

    try {
      var qหน้าเพิ่ม = window.fsQuery(
        window.fsCollection(window.db, "quizAttempts"),
        window.fsOrderBy("submittedAt", "desc"),
        window.fsStartAfter(เอกสารล่าสุดของหน้า),
        window.fsLimit(PAGE_SIZE)
      );
      var สแนปช็อต = await window.fsGetDocs(qหน้าเพิ่ม);
      เก็บผลหน้า(สแนปช็อต);
      แสดงกลุ่มตามนักเรียน(รายการสะสมของครู, true);
    } catch (err) {
      console.error(err);
      กล่อง.insertAdjacentHTML("beforeend", "<p>โหลดเพิ่มไม่สำเร็จ: " + esc(err.message) + "</p>");
    } finally {
      กำลังโหลดเพิ่ม = false;
    }
  }

  // ── student: ตารางแบนเหมือนเดิม แต่เป็นของตัวเองเท่านั้น ──
  function แสดงตารางของตัวเอง(รายการ) {
    if (รายการ.length === 0) {
      กล่อง.innerHTML = "<p>คุณยังไม่มีงานที่ส่งเลย</p>";
      return;
    }
    กล่อง.innerHTML = สร้างตาราง(รายการ);
    ผูกคลิกแถว(กล่อง);
  }

  // ── teacher: จัดกลุ่ม/accordion แยกตามนักเรียน (หัวข้อกลุ่ม = studentNickname) ──
  // แสดงปุ่มโหลดเพิ่ม: true เฉพาะมุมมองหลักที่แบ่งหน้าจริง (ไม่ใช้กับเส้นทางกรองสถานะ)
  function แสดงกลุ่มตามนักเรียน(รายการ, แสดงปุ่มโหลดเพิ่ม) {
    if (รายการ.length === 0) {
      กล่อง.innerHTML = "<p>ยังไม่มีการส่งงานในระบบ</p>";
      return;
    }

    var กลุ่ม = {};
    var ลำดับชื่อ = [];
    รายการ.forEach(function (a) {
      var ชื่อ = a.studentNickname == null ? "" : a.studentNickname;
      if (!กลุ่ม[ชื่อ]) {
        กลุ่ม[ชื่อ] = [];
        ลำดับชื่อ.push(ชื่อ);
      }
      กลุ่ม[ชื่อ].push(a);
    });
    ลำดับชื่อ.sort(function (a, b) { return a.localeCompare(b, "th"); });

    var html = "";
    // [เพิ่ม 2026-12-06 รีวิว] มุมมองหลักโหลดทีละ 20 ชิ้น — งานรอตรวจที่เก่ากว่าอาจยังไม่มีแถบของนักเรียนคนนั้น
    // จึงบอกยอดรวมไว้บนสุดพร้อมลิงก์ไปหน้ากรองเฉพาะงานรอตรวจ (หน้านั้นโหลดครบทุกชิ้น)
    if (แสดงปุ่มโหลดเพิ่ม && รอตรวจทั้งหมด > 0) {
      html +=
        '<div class="alert alert-warn">⏳ มีงานรอตรวจทั้งหมด ' + รอตรวจทั้งหมด + " ชิ้น · " +
        '<a href="quiz-attempts.html?status=pending_review">ดูเฉพาะงานรอตรวจ →</a></div>';
    }
    ลำดับชื่อ.forEach(function (ชื่อ) {
      var งานของนักเรียนคนนี้ = กลุ่ม[ชื่อ];
      // [เพิ่ม 2026-12-06] ป้ายรอตรวจบนแถบนักเรียน — ครูเห็นได้ทันทีโดยไม่ต้องกดขยาย (มีข้อความกำกับ ไม่ใช้สีอย่างเดียว)
      // [แก้ 2026-12-06 รีวิว] มุมมองหลักใช้ยอดจาก query แยก (นับรอตรวจรายคน) · หน้ากรอง/อ่านไม่สำเร็จ นับจากรายการตรงหน้า
      var รอตรวจ = แสดงปุ่มโหลดเพิ่ม && รอตรวจรายคน
        ? (รอตรวจรายคน[ชื่อ] || 0)
        : งานของนักเรียนคนนี้.filter(function (a) { return a.status === "pending_review"; }).length;
      html +=
        '<details class="accordion-group">' +
        '<summary class="accordion-header">' +
        "<span>" + esc(ชื่อ) + "</span>" +
        (รอตรวจ > 0 ? '<span class="badge badge-pending_review">⏳ รอตรวจ ' + รอตรวจ + "</span>" : "") +
        '<span class="count">' + งานของนักเรียนคนนี้.length + " รายการ</span>" +
        "</summary>" +
        '<div class="accordion-body">' + สร้างตาราง(งานของนักเรียนคนนี้) + "</div>" +
        "</details>";
    });

    if (แสดงปุ่มโหลดเพิ่ม && อาจมีข้อมูลเพิ่ม) {
      html +=
        '<div class="btn-row"><button type="button" class="btn-ghost" id="ปุ่มโหลดเพิ่ม">โหลดรายการเพิ่ม</button></div>';
    } else if (แสดงปุ่มโหลดเพิ่ม) {
      html += '<p class="hint">แสดงครบทุกรายการแล้ว (' + รายการ.length + ' รายการ)</p>';
    }

    กล่อง.innerHTML = html;
    ผูกคลิกแถว(กล่อง);

    if (แสดงปุ่มโหลดเพิ่ม) {
      var ปุ่มโหลดเพิ่มEl = document.getElementById("ปุ่มโหลดเพิ่ม");
      if (ปุ่มโหลดเพิ่มEl) ปุ่มโหลดเพิ่มEl.addEventListener("click", โหลดหน้าเพิ่ม);
    }
  }

  function สร้างตาราง(รายการ) {
    // [แก้ 2026-12-07 ผู้ใช้] นักเรียนเห็นแต่งานของตัวเอง — ตัดคอลัมน์ "นักเรียน" (ชื่อตัวเองซ้ำทุกแถว)
    // แล้วโชว์คะแนนบนมือถือด้วย (หน้านี้มีไว้ "ดูคะแนนที่ครูตรวจ" เดิมคะแนนถูกซ่อนบนจอแคบ)
    var เป็นนักเรียน = window.CURRENT_USER && window.CURRENT_USER.role === "student";
    var classคะแนน = เป็นนักเรียน ? "" : ' class="hide-mobile"';
    var html =
      "<table><thead><tr>" +
      (เป็นนักเรียน ? "" : "<th>นักเรียน</th>") +
      "<th>ชุดที่ทำ</th>" +
      "<th>สถานะ</th>" +
      "<th" + classคะแนน + ">คะแนน</th>" +
      '<th class="hide-mobile">ส่งเมื่อ</th>' +
      "</tr></thead><tbody>";

    รายการ.forEach(function (a) {
      html +=
        '<tr class="clickable-row" data-id="' + esc(a.id) + '">' +
        (เป็นนักเรียน ? "" : "<td>" + esc(a.studentNickname) + "</td>") +
        "<td>" + esc(a.quizSetTitle) + "</td>" +
        "<td>" + ป้ายสถานะ(a.status) + "</td>" +
        "<td" + classคะแนน + ">" + (a.scoreAwarded == null ? "—" : esc(a.scoreAwarded)) + "</td>" +
        '<td class="hide-mobile">' + esc(a.submittedAt) + "</td>" +
        "</tr>";
    });

    html += "</tbody></table>";
    return html;
  }

  function ผูกคลิกแถว(ที่วาง) {
    ที่วาง.querySelectorAll("[data-id]").forEach(function (แถว) {
      แถว.addEventListener("click", function () {
        location.href = "quiz-attempt-detail.html?id=" + encodeURIComponent(แถว.dataset.id);
      });
    });
  }
})();
