// ─────────────────────────────────────────────────────────────
// js/nav.js — แถบเมนูด้านบนที่ใช้ร่วมกันทุกหน้า
// แก้เมนูที่ไฟล์นี้ที่เดียว ทุกหน้าเปลี่ยนตามพร้อมกัน
//
// วิธีใช้: ทุกหน้ามี <div id="nav"></div> ไว้บนสุดของ body
// ─────────────────────────────────────────────────────────────

(function () {
  // [แก้ 2026-12-07 ผู้ใช้] เมนูแยกตามบทบาท — นักเรียนใช้ชื่อและลำดับเดียวกับไทล์บนหน้าหลัก (js/home.js)
  // ครูคงเดิม · เมนูของอีกบทบาทไม่ถูกสร้างใน DOM เลย (ซ่อน ไม่ใช่ disable)
  var เมนูตามบทบาท = {
    teacher: [
      { href: "home.html", ชื่อ: "หน้าหลัก" },
      { href: "quiz-attempts.html", ชื่อ: "รายการส่งงาน" },
      { href: "quiz-sets.html", ชื่อ: "รายการชุดข้อสอบ" },
      { href: "quiz-set-new.html", ชื่อ: "สร้างชุดข้อสอบ" },
      { href: "tournament.html", ชื่อ: "ทัวนาเมนต์" }
    ],
    student: [
      { href: "home.html", ชื่อ: "หน้าหลัก" },
      { href: "pet.html", ชื่อ: "สัตว์เลี้ยงของฉัน" },
      { href: "quiz-sets.html", ชื่อ: "ทำแบบทดสอบ" },
      { href: "quiz-attempts.html", ชื่อ: "งานที่ส่งแล้ว" },
      { href: "tournament.html", ชื่อ: "สนามประลอง" }
    ]
  };
  // ก่อนรู้บทบาท (รอ auth-ready) แสดงแค่หน้าหลัก — ไม่ให้ชื่อเมนูของอีกบทบาทโผล่วูบ
  var เมนูก่อนรู้บทบาท = [{ href: "home.html", ชื่อ: "หน้าหลัก" }];

  // ชื่อไฟล์ของหน้าที่กำลังเปิดอยู่ เอาไว้ขีดเส้นใต้เมนูที่ตรงกัน
  var หน้าปัจจุบัน = location.pathname.split("/").pop() || "home.html";

  function ลิงก์เมนู(รายการ) {
    return รายการ.map(function (m) {
      var เป็นหน้านี้ = m.href === หน้าปัจจุบัน;
      // [เพิ่ม 2026-12-06 รีวิว] aria-current ให้โปรแกรมอ่านหน้าจอบอกได้ว่าอยู่หน้าไหน (เดิมบอกแค่ด้วยสีพื้น)
      return '<a href="' + m.href + '"' + (เป็นหน้านี้ ? ' class="active" aria-current="page"' : "") + ">" + m.ชื่อ + "</a>";
    }).join("");
  }

  // แบรนด์เป็นลิงก์กลับหน้าหลักด้วย
  // [แก้ 2026-12-06] ห่อเมนูด้วย .nav-links เพื่อจัดวางแบบเดียวกันทั้งมือถือและจอใหญ่ (css/style.css)
  var html = '<div class="navbar"><a class="brand" href="home.html">🎮 war-point</a><nav class="nav-links" aria-label="เมนูหลัก">';
  html += ลิงก์เมนู(เมนูก่อนรู้บทบาท);
  // ช่องว่างสำหรับแสดงชื่อคนที่ล็อกอินอยู่ (เติมค่าโดย auth-guard.js)
  // ปุ่มสลับโหมดมืด/สว่าง (js/theme.js ผูกการกดและเปลี่ยนไอคอนให้)
  html += '</nav><button type="button" class="theme-toggle" data-theme-toggle aria-label="สลับโหมดมืด/สว่าง">☀️</button>' +
    '<span class="nav-user" id="navUser"></span></div>';

  var ที่วาง = document.getElementById("nav");
  if (ที่วาง) ที่วาง.innerHTML = html;
  if (window.อัปเดตปุ่มธีม) window.อัปเดตปุ่มธีม();

  // [เพิ่ม 2026-12-06 รีวิว] จอแคบ เมนูล้นแถบ (เลื่อนซ้าย-ขวาในแถบ ไม่มีแถบเลื่อนให้เห็น):
  // 1) เลื่อนเมนูของหน้าปัจจุบันมาไว้กลางแถบ — เดิมหน้าสัตว์เลี้ยง/ทัวนาเมนต์ เมนูที่เลือกอยู่ตกนอกจอ
  // 2) ใส่ class is-scrollable / at-end ให้ CSS ทำขอบขวาจางเป็นสัญญาณว่ายังเลื่อนต่อได้
  // ใช้ scrollLeft ของแถบเอง (ไม่ใช้ scrollIntoView ที่อาจเลื่อนทั้งหน้า) · offsetLeft เทียบกับแถบ (CSS ตั้ง position: relative)
  // ไม่ใช้ getBoundingClientRect เพราะได้ค่าหลังซูม CSS ไม่ตรงหน่วยกับ scrollLeft
  var แถบเมนู = ที่วาง ? ที่วาง.querySelector(".nav-links") : null;
  function อัปเดตสถานะเลื่อน() {
    if (!แถบเมนู) return;
    var ล้น = แถบเมนู.scrollWidth > แถบเมนู.clientWidth + 1;
    แถบเมนู.classList.toggle("is-scrollable", ล้น);
    แถบเมนู.classList.toggle("at-end", !ล้น || แถบเมนู.scrollLeft + แถบเมนู.clientWidth >= แถบเมนู.scrollWidth - 2);
  }
  function จัดเมนูที่เลือกไว้กลาง() {
    if (!แถบเมนู) return;
    var เลือกอยู่ = แถบเมนู.querySelector("a.active");
    if (เลือกอยู่ && แถบเมนู.scrollWidth > แถบเมนู.clientWidth + 1) {
      แถบเมนู.scrollLeft = Math.max(0, เลือกอยู่.offsetLeft - (แถบเมนู.clientWidth - เลือกอยู่.offsetWidth) / 2);
    }
    อัปเดตสถานะเลื่อน();
  }
  if (แถบเมนู) {
    แถบเมนู.addEventListener("scroll", อัปเดตสถานะเลื่อน, { passive: true });
    window.addEventListener("resize", อัปเดตสถานะเลื่อน);
    // ฟอนต์โหลดเสร็จแล้วความกว้างเมนูเปลี่ยน → จัดอีกรอบตอน load
    window.addEventListener("load", จัดเมนูที่เลือกไว้กลาง);
    จัดเมนูที่เลือกไว้กลาง();
  }

  // เมนูตามบทบาทต้องรอรู้ role ก่อน (ใช้ auth-ready ที่ auth-guard.js ยิงมาทีหลัง)
  // ต้อง render แถบทันทีแบบไม่รอ เพราะ auth-guard.js เองก็ต้องการ #navUser
  // อยู่แล้วตอนมันทำงาน (ถ้ารอ auth-ready ก่อน จะทำให้ #navUser ยังไม่มีตอนนั้น)
  window.addEventListener("auth-ready", function () {
    var บทบาท = window.CURRENT_USER && window.CURRENT_USER.role;
    if (แถบเมนู && เมนูตามบทบาท[บทบาท]) แถบเมนู.innerHTML = ลิงก์เมนู(เมนูตามบทบาท[บทบาท]);
    // เมนูเปลี่ยนแล้วความกว้างแถบเปลี่ยน + ชื่อผู้ใช้เพิ่งเติม → จัดใหม่
    จัดเมนูที่เลือกไว้กลาง();
  });
})();
