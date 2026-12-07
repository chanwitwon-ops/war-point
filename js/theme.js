// ─────────────────────────────────────────────────────────────
// js/theme.js — โหมดมืด / สว่าง ของทั้งเว็บ [เพิ่ม 2026-12-06]
// โหลดแบบไม่ defer ใน <head> ทุกหน้า เพื่อใส่ data-theme ก่อนหน้าวาด (หน้าไม่กะพริบสีผิด)
// ลำดับ: ค่าที่ผู้ใช้เคยเลือก (localStorage) → ตามการตั้งค่าเครื่อง → มืด
// ปุ่มสลับ: element ใดก็ได้ที่มี data-theme-toggle (nav.js สร้างให้บนแถบเมนู · login/register ใส่ไว้เอง)
// ─────────────────────────────────────────────────────────────
(function () {
  var KEY = "warpoint-theme";
  var root = document.documentElement;

  function ค่าที่บันทึก() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function ธีมเริ่มต้น() {
    var v = ค่าที่บันทึก();
    if (v === "dark" || v === "light") return v;
    return window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  function อัปเดตปุ่ม() {
    var มืด = root.getAttribute("data-theme") !== "light";
    document.querySelectorAll("[data-theme-toggle]").forEach(function (b) {
      b.textContent = มืด ? "☀️" : "🌙";
      b.setAttribute("aria-label", มืด ? "เปลี่ยนเป็นโหมดสว่าง" : "เปลี่ยนเป็นโหมดมืด");
      b.setAttribute("title", มืด ? "โหมดสว่าง" : "โหมดมืด");
    });
  }

  root.setAttribute("data-theme", ธีมเริ่มต้น());

  window.สลับธีม = function () {
    var ใหม่ = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", ใหม่);
    try { localStorage.setItem(KEY, ใหม่); } catch (e) {}
    อัปเดตปุ่ม();
  };

  // ผูกปุ่มแบบ delegation — ปุ่มที่ nav.js สร้างทีหลังก็ใช้ได้
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-theme-toggle]");
    if (b) window.สลับธีม();
  });
  document.addEventListener("DOMContentLoaded", อัปเดตปุ่ม);
  window.อัปเดตปุ่มธีม = อัปเดตปุ่ม;

  // [เพิ่ม 2026-12-06 รีวิว] เปิดหลายแท็บ: สลับธีมแท็บหนึ่ง แท็บอื่นเปลี่ยนตามทันที (storage event ยิงเฉพาะแท็บอื่น)
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY) return;
    if (e.newValue === "dark" || e.newValue === "light") root.setAttribute("data-theme", e.newValue);
    else if (e.newValue === null) root.setAttribute("data-theme", ธีมเริ่มต้น());
    อัปเดตปุ่ม();
  });
  // ยังไม่เคยกดเลือกเอง = ตามเครื่อง → เครื่องเปลี่ยนโหมด (เช่นตั้งให้มืดตอนค่ำ) หน้าที่เปิดอยู่เปลี่ยนตามโดยไม่ต้องรีเฟรช
  // เคยกดเลือกแล้ว = ยึดค่าที่เลือก ไม่ตามเครื่อง
  if (window.matchMedia) {
    var สื่อสว่าง = matchMedia("(prefers-color-scheme: light)");
    var เมื่อเครื่องเปลี่ยน = function () {
      var v = ค่าที่บันทึก();
      if (v === "dark" || v === "light") return;
      root.setAttribute("data-theme", ธีมเริ่มต้น());
      อัปเดตปุ่ม();
    };
    if (สื่อสว่าง.addEventListener) สื่อสว่าง.addEventListener("change", เมื่อเครื่องเปลี่ยน);
    else if (สื่อสว่าง.addListener) สื่อสว่าง.addListener(เมื่อเครื่องเปลี่ยน);
  }
})();
