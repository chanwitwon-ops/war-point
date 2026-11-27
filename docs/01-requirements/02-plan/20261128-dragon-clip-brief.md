# ใบสั่งงานคลิปมังกร (สำหรับทำด้วย AI สร้างวิดีโอ)

> ร่าง 2026-11-28 · ผู้ใช้ตัดสินใจว่า "แทนที่จะโชว์ Pixie จะสร้างวิดีโอใหม่เป็นมังกร" และให้ Claude เขียนรายการสิ่งที่ต้องทำมาให้ ผู้ใช้จะสร้างคลิปเองด้วยเครื่องมือ AI
> ข้อกำหนดทุกข้อในไฟล์นี้วัดจากคลิป Pixie ที่ใช้งานได้จริง (`assets/pets/pixie/*.mp4`) และโค้ดที่เล่นคลิป (`js/pet-animation.js`) — ไม่ใช่กฎใหม่ของเกม
> ที่มาของมังกร: spec 02 หัวข้อ ซ.11 (แนวคิด + "มังกรใช้ท่าพ่นไฟไปข้างหน้า") และ ซ.15 (ค่าฐานจำลอง) — ดู [[../01-spec/20260821-02-pet-points-and-weekly-arena|spec 02]]
> **ยังไม่ได้ตัดสินใจ:** จะเอามังกรเข้าเดโมแบบไหน (ดูหัวข้อสุดท้าย) — ใบสั่งงานนี้ใช้ได้ทุกแบบ

---

## 1. สรุปสั้น: ต้องได้อะไรกลับมา

คลิป **5 ไฟล์** วางไว้ที่โฟลเดอร์ `assets/pets/dragon/` ชื่อไฟล์ตามนี้เป๊ะ (เหมือนของ Pixie)

| ไฟล์ | ท่า | ใช้ตอนไหนในฉากต่อสู้ |
|---|---|---|
| `idle.mp4` | ยืนเฉยๆ หายใจ กระพือปีกเบาๆ | ตลอดเวลาที่ไม่ได้ทำอะไร (เล่นวนซ้ำ) |
| `cast.mp4` | พ่นลูกไฟไปข้างหน้า | ตอนโจมตี |
| `hit.mp4` | โดนโจมตี สะดุ้งถอยหลัง | ตอนลูกไฟเข้าเป้า |
| `dodge.mp4` | หลบ กระโดดถอยหลังแล้วกลับที่เดิม | ตอนคู่ต่อสู้ยิงพลาด |
| `projectile.mp4` | ลูกไฟลูกเดียวบินจากซ้ายไปขวา | สำรอง (ถ้าลูกไฟในคลิป cast ใช้ไม่ได้) |

ท่าบล็อกไม่ต้องทำ — โค้ดใช้เอฟเฟกต์โล่แทนอยู่แล้ว

---

## 2. กฎที่ทุกคลิปต้องทำตาม (สำคัญที่สุด)

ถ้าผิดข้อใดข้อหนึ่งในนี้ ตัวมังกรจะหาย/ขาดเป็นรู/ลอยผิดที่ในเกม

1. **พื้นหลังสีฟ้าเรียบล้วน สีเดียวทั้งคลิป** — โค้ดตัดพื้นหลังออกด้วยการลบ "สีฟ้า" (เหมือน green screen แต่เป็นสีฟ้า)
   - สีที่วัดจากคลิป Pixie: ฟ้าสด ประมาณ **RGB 63, 183, 243** (`#3FB7F3`)
   - ห้ามมีฉาก ห้ามมีพื้น ห้ามมีเมฆ ห้ามไล่สี ห้ามมีวัตถุอื่น
2. **ตัวมังกรห้ามมีสีฟ้า / ฟ้าอมเขียว / ม่วง / น้ำเงิน แม้แต่นิดเดียว** — ส่วนไหนเป็นสีพวกนี้จะโดนลบโปร่งใสไปด้วย
   - ไฟต้องเป็น **ส้ม / แดง / เหลือง** ห้ามไฟสีฟ้า
   - สีที่ปลอดภัย: แดง ส้ม ทอง เหลือง เขียว น้ำตาล ครีม ขาว ดำ
3. **หันหน้าไปทางขวาทุกคลิป** (คู่ต่อสู้อยู่ทางขวา) — ฝั่งขวาของเวที โค้ดจะกลับด้านให้เอง
4. **กล้องนิ่งตลอดคลิป** — ห้ามซูม ห้ามแพน ห้ามตัดฉาก ตัวมังกรเห็นเต็มตัวตลอด ไม่ล้นขอบ
5. **ขนาดตัวและตำแหน่งเท่ากันทุกคลิป** ยืนกลางเฟรม ตัวสูงประมาณ 70% ของความสูงเฟรม
   - คลิป Pixie ที่ AI สร้างมาซูมไม่เท่ากัน ต้องเขียนโค้ดชดเชยทีละคลิป — ถ้าเท่ากันตั้งแต่ต้นจะง่ายกว่ามาก
6. **เริ่มและจบด้วยท่ายืนเดียวกับ idle** — เพื่อสลับท่าได้เนียน ไม่กระตุก
7. **ห้ามมีตัวหนังสือ โลโก้ ลายน้ำ ตัวละครอื่น**
8. **เงาใต้เท้าเป็นวงรีสีฟ้าเข้ม (แบบ Pixie) ได้** ไม่บังคับ

## 3. ข้อกำหนดไฟล์

| เรื่อง | ค่าที่ต้องการ | ค่าที่วัดได้จาก Pixie |
|---|---|---|
| สัดส่วนภาพ | แนวนอน **16:9** ความละเอียดเท่าไรก็ได้ | 864×496 (Claude แปลงขนาดให้เอง) |
| ความยาว | **3–5 วินาที** ต่อคลิป | 4.04 วินาที (Claude ตัดให้เหลือ 4 วินาทีเอง — โค้ดรอแต่ละท่าไม่เกิน 4 วินาที) |
| ชนิดไฟล์ | MP4 | H.264, 24 fps |
| เสียง | มีหรือไม่มีก็ได้ | เกมปิดเสียงคลิปอยู่แล้ว |

---

## 4. วิธีทำให้ได้มังกรตัวเดียวกันทุกคลิป

เครื่องมือ AI สร้างวิดีโอมักวาดตัวละครเพี้ยนไปทีละคลิป วิธีที่ได้ผลที่สุดคือ:

1. **สร้างภาพนิ่ง 1 ภาพก่อน** ด้วย prompt ข้อ 5.0 → เลือกภาพที่ชอบที่สุด
2. **ใช้ภาพนั้นเป็นภาพเริ่มต้น (image-to-video / start frame)** ของคลิป idle, cast, hit, dodge ทุกคลิป
3. ถ้าเครื่องมือให้ใส่ทั้ง "ภาพแรก" และ "ภาพสุดท้าย" ได้ ให้ใส่ภาพเดียวกันทั้งสองช่อง → จะเริ่มและจบที่ท่าเดียวกัน (กฎข้อ 6) ให้อัตโนมัติ
4. คลิป `projectile.mp4` ไม่ต้องใช้ภาพเริ่มต้น (ไม่มีตัวมังกร)

ดูตัวอย่างคลิปที่ใช้งานได้จริงได้ที่ `assets/pets/pixie/` (เปิดดูทีละไฟล์ได้เลย)

---

## 5. Prompt ที่ใช้ได้ทันที

ภาษาอังกฤษเพราะเครื่องมือ AI ส่วนใหญ่เข้าใจดีกว่า · สีตัวมังกร (แดงส้ม ท้องครีม เขาทอง) เป็นแค่ค่าตั้งต้น เปลี่ยนได้ตามใจ **ขอแค่ไม่ใช่สีต้องห้ามในกฎข้อ 2**

**ส่วนที่ต้องแปะต่อท้ายทุก prompt (ข้อ 5.1–5.4):**

```
Plain solid flat sky-blue background (#3FB7F3) filling the entire frame, no scenery, no ground, no gradient, no clouds. Static locked camera, no zoom, no pan, no cuts. The whole body stays fully visible in the center of the frame at the same size the entire time. No text, no logo, no watermark, no other characters. 16:9.
```

**คำที่ไม่ต้องการ (ถ้าเครื่องมือมีช่อง negative prompt):**

```
blue fire, blue flames, blue scales, cyan, teal, purple, violet, background scenery, ground, landscape, camera movement, zoom, text, watermark, multiple characters, cropped body
```

### 5.0 ภาพนิ่งตั้งต้น (ทำก่อน)

```
A cute chibi baby dragon character for a children's game, clean 2D cartoon style with dark outlines and soft shading. Red-orange scales, cream-colored belly, small golden horns, small bat-like wings, big friendly eyes, short tail. Full body, standing upright, three-quarter side view facing to the right. Plain solid flat sky-blue background (#3FB7F3), no scenery, no ground. Character centered, about 70% of the image height. No text. 16:9.
```

### 5.1 `idle.mp4` — ยืนเฉยๆ (เล่นวนซ้ำ)

```
The baby dragon stands in place facing right, breathing gently, wings flapping slowly, tail swaying a little, blinking once. Calm subtle loop; it ends in exactly the same pose as it starts.
```

### 5.2 `cast.mp4` — พ่นลูกไฟ

```
The baby dragon facing right takes a deep breath, leans back slightly, then leans forward and breathes out one round glowing orange-yellow fireball from its mouth. The fireball shoots straight to the right and flies out of the frame. The dragon then returns to its starting standing pose. Warm orange and yellow fire only.
```

- ลูกไฟควรหลุดจากปากประมาณ **วินาทีที่ 2–3** ของคลิป (Pixie หลุดที่ 3.3 วินาที) — ไม่ต้องเป๊ะ Claude วัดจากคลิปจริงแล้วตั้งค่าให้

### 5.3 `hit.mp4` — โดนโจมตี

```
The baby dragon facing right gets hit by an impact from the right side: it flinches, squints its eyes shut, and is knocked back a little to the left, then recovers and returns to its starting standing pose, still facing right.
```

- **ต้องยังหันขวา** — คลิป Pixie ท่านี้ AI สร้างกลับด้านมา ต้องแก้ในโค้ด

### 5.4 `dodge.mp4` — หลบ

```
The baby dragon facing right quickly hops backward to the left to dodge, staying fully inside the frame, then hops back to its original spot and returns to its starting standing pose, still facing right.
```

### 5.5 `projectile.mp4` — ลูกไฟลูกเดียว (สำรอง)

```
A single round glowing orange-yellow fireball with a short fiery trail flies horizontally from the left side to the right side of the frame at the same height, centered vertically. Plain solid flat sky-blue background (#3FB7F3) filling the entire frame, no scenery, no characters, static camera, no text. 16:9.
```

---

## 6. ตรวจเองก่อนส่ง (ดูด้วยตาได้เลย)

- [ ] ครบ 5 ไฟล์ ชื่อตรงตารางข้อ 1 อยู่ใน `assets/pets/dragon/`
- [ ] พื้นหลังฟ้าเรียบทุกคลิป ไม่มีฉาก/พื้น
- [ ] ตัวมังกรไม่มีส่วนไหนเป็นสีฟ้า/ม่วง · ไฟเป็นสีส้มเหลือง
- [ ] หันขวาทุกคลิป (รวม hit และ dodge)
- [ ] ตัวขนาดพอๆ กันทุกคลิป ไม่ล้นขอบ กล้องไม่ขยับ
- [ ] หน้าตามังกรเหมือนกันทุกคลิป (สี เขา ปีก)
- [ ] คลิป cast เห็นลูกไฟหลุดจากปากชัดเจน

ข้อไหนไม่ผ่านแต่ไม่แน่ใจ ส่งมาได้เลย Claude วัดให้ว่าใช้ได้ไหม

## 7. หลังได้ไฟล์ Claude จะทำอะไรต่อ

1. วัดทุกคลิปด้วย ffmpeg (ขนาด ความยาว สีพื้นหลัง) แล้วแปลงเป็น 864×496 ยาว 4 วินาที ให้ตรงกับของ Pixie
2. วัดขนาด/ตำแหน่งตัวมังกรทุกเฟรม แล้วตั้งค่าชดเชยให้ทุกคลิปขนาดเท่ากัน (แบบที่ทำกับ Pixie)
3. วัดวินาทีที่ลูกไฟหลุดจากปาก + สีของลูกไฟ เพื่อให้ลูกไฟที่โค้ดยิงต่อเป็นลูกเดียวกับในคลิป
4. ทดสอบในหน้ารีเพลย์จำลอง (ไม่แตะข้อมูลจริง) แล้วส่งภาพหน้าจอให้ดูก่อน

---

## 8. ยังต้องตัดสินใจ (ไม่เร่ง — ตัดสินใจตอนคลิปเสร็จก็ได้)

"แทน Pixie" ทำได้หลายแบบ แต่ละแบบแตะระบบไม่เท่ากัน:

- **ใช้คลิปมังกรแทนภาพของ Pixie ทุกตัว** — ชื่อสายพันธุ์บนจอยังเป็น "Pixie" เว้นแต่จะแก้ป้ายชื่อด้วย, ไม่ต้องแก้ข้อมูลในฐานข้อมูล
- **เพิ่มมังกรเป็นสายพันธุ์ที่ 2 จริง** — ต้องเปิด requirement ใหม่ แก้หน้าซื้อไข่ ค่าสเตตัส (ซ.15) และ Firestore rules
- **ฉายเฉพาะในฉากเดโม** — ทัวนาเมนต์/รีเพลย์ในเดโมเป็นมังกร ส่วนอื่นยังเป็น Pixie

Claude จะถามพร้อมข้อดีข้อเสียของแต่ละแบบอีกครั้งตอนคลิปพร้อม
