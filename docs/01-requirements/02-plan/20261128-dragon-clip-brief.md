# ใบสั่งงานคลิปมังกร (สำหรับทำด้วย AI สร้างวิดีโอ)

> ร่าง 2026-11-28 · **ปรับละเอียดรอบ 2 (2026-11-28):** ผู้ใช้แจ้งว่าโควต้าสร้างวิดีโอมีน้อย ให้เขียนละเอียดกันพลาด — เพิ่มแผนใช้โควต้า, ตารางว่าอะไรแก้ในโค้ดได้ (ไม่ต้องสร้างใหม่), จังหวะเป็นวินาที, สีต้องห้ามแบบละเอียด, ตัดคลิป projectile ออก · ฉบับแรก (5 คลิป) ดูได้ที่ git commit `7b5c772`
> **ตรวจรอบ 3 (2026-11-28, ผู้ใช้ขอให้ตรวจสี/แอคชันก่อนทำทีเดียว):** เทียบทุกสีและทุกท่ากับสูตรตัดพื้นหลัง/สูตรลบลูกไฟในโค้ดจริง พบ 4 จุดที่ต้องแก้ — (1) ลูกไฟสีส้ม/แดงลบไม่ได้ จะเห็นลูกซ้อน → เพิ่มโหมดลบทั้งแถบใน js/pet-animation.js + กฎข้อ 9 (2) พื้นหลังฟ้าซีดค้างเป็นหมอก → กฎข้อ 1 (3) ปีกเหลืองจะโดนลบ → เปลี่ยนเป็นส้มแดง (4) เฟดดำ/ขอบแสงฟ้า → กฎข้อ 10 + บล็อก SCENE
> ผู้ใช้ตัดสินใจแล้วว่ามังกรเป็น **สายพันธุ์ที่ 2 ที่ซื้อได้จริง** คู่กับ Pixie (spec 02 หัวข้อ ซ.16) — ดู [[../01-spec/20260821-02-pet-points-and-weekly-arena|spec 02]]
> ข้อกำหนดทุกข้อวัดจากคลิป Pixie ที่ใช้งานได้จริง (`assets/pets/pixie/*.mp4`) และโค้ดที่เล่นคลิป (`js/pet-animation.js`) — ไม่ใช่กฎใหม่ของเกม

---

## 0. แผนใช้โควต้า (อ่านก่อนกดสร้างอะไร)

**ขั้นต่ำที่ต้องใช้: ภาพนิ่ง 1 ภาพ + วิดีโอ 4 คลิป** (idle, cast, hit, dodge)

- ~~คลิป `projectile.mp4`~~ **ไม่ต้องทำ** — ลูกไฟที่บินข้ามจอ โค้ดวาดเองต่อจากลูกไฟในคลิป cast (วิธีเดียวกับที่ Pixie ใช้อยู่ตอนนี้) ประหยัด 1 คลิป
- ท่าบล็อกไม่ต้องทำ — โค้ดใช้เอฟเฟกต์โล่แทน

**ลำดับที่แนะนำ — ส่งให้ Claude ตรวจทุกครั้งก่อนใช้โควต้าครั้งถัดไป** (Claude ตรวจด้วยเครื่องมือวัดภาพได้ในไม่กี่นาที ไม่เสียโควต้า)

| ลำดับ | สร้าง | ส่งให้ Claude ตรวจอะไร | ถ้าไม่ผ่าน |
|---|---|---|---|
| 1 | ภาพนิ่งตั้งต้น (ข้อ 5.0) | สีตัวมังกรโดนตัดพื้นหลังกินไหม · หันขวาไหม · ขนาดในเฟรม | สร้างภาพใหม่ (ภาพนิ่งมักถูกกว่าวิดีโอ) |
| 2 | `idle.mp4` | ตัวคงที่ไหม · กล้องนิ่งไหม · จบท่าเดิมไหม | ดูตารางข้อ 1 ก่อนสร้างใหม่ |
| 3 | `cast.mp4` (ยากสุด) | ลูกไฟหลุดจากปากวินาทีไหน · สีไฟ | ดูตารางข้อ 1 |
| 4 | `hit.mp4` | ทิศที่ถอย · กลับท่าเดิมทันไหม | ดูตารางข้อ 1 |
| 5 | `dodge.mp4` | เริ่มขยับเร็วพอไหม · ไม่ล้นขอบ | ดูตารางข้อ 1 |

ทำ idle ก่อนเพราะง่ายที่สุดและบอกได้เลยว่าเครื่องมือ AI ทำตามกฎพื้นหลัง/กล้องนิ่งได้ไหม — ถ้า idle ไม่ผ่าน ให้ปรับ prompt ก่อนเสียโควต้ากับท่ายาก

---

## 1. อะไรแก้ในโค้ดได้ (ไม่ต้องสร้างใหม่) / อะไรต้องสร้างใหม่

**อย่ากดสร้างใหม่ถ้าปัญหาอยู่ในคอลัมน์ซ้าย** — Claude แก้ให้ได้ (เคยแก้แบบนี้กับคลิป Pixie มาแล้วทุกข้อ)

| Claude แก้ให้ได้ — ส่งมาเลย | ต้องสร้างใหม่ |
|---|---|
| คลิปยาวเกิน (5, 8, 10 วินาที) → ตัดเหลือ 4 วินาที | พื้นหลังมีฉาก/พื้น/ไล่สี/เมฆ |
| ความละเอียด/สัดส่วนไม่ใช่ 864×496 → แปลงให้ | ตัวมังกรมีสีฟ้า/ม่วง/น้ำเงิน (โดนลบเป็นรู) |
| ตัวใหญ่/เล็กไม่เท่ากันแต่ละคลิป → ชดเชยขนาด (Pixie ทำอยู่) | ไฟสีฟ้า/ม่วง |
| ตัวอยู่ไม่ตรงกลางเฟรม → เลื่อนให้ | กล้องซูม/แพน/ตัดฉาก **ระหว่างคลิป** |
| ทั้งคลิปกลับด้าน (หันซ้าย) → กลับให้ (Pixie ท่า hit ก็กลับด้านมา) | ตัวมังกรล้นขอบเฟรม/โดนตัดบางส่วน |
| มีช่วงนิ่งก่อนเริ่มท่า → ข้ามให้ (Pixie ท่าหลบข้าม 1.6 วินาทีแรก) | หน้าตามังกรต่างจากภาพตั้งต้นมาก (สี เขา ปีกเปลี่ยน) |
| มีเสียงติดมา → เกมปิดเสียงอยู่แล้ว | cast: ไม่เห็นลูกไฟหลุดจากปากชัดๆ |
| ลูกไฟออกช้า/เร็วกว่าที่ขอ (แต่ก่อน 3.3 วินาที) → ตั้งเวลาให้ | ท่าไม่กลับสู่ท่ายืนก่อนวินาทีที่ 4 |
| เงาใต้เท้าสีฟ้าเข้ม → โดนตัดไปเองบางส่วน ใช้ได้ | มีตัวหนังสือ/ตัวละครอื่น |
| เฟดดำ/ขาวแค่ช่วงต้นหรือท้ายคลิป → ตัดทิ้ง | พื้นหลังฟ้าซีด/ฟ้าอมขาว (ค้างเป็นหมอกทั้งจอ) |
| ลายน้ำเล็กๆ ที่มุมจอ ไม่ทับตัวมังกร → ปิดทับได้ | ลายน้ำทับตัวมังกร |
| — | cast: ปีก/ตัวยื่นเลยปากไปทางขวาหลังลูกไฟหลุด (กฎข้อ 9) |

---

## 2. กฎที่ทุกคลิปต้องทำตาม

1. **พื้นหลังสีฟ้าเรียบล้วนสีเดียวทั้งคลิป** — โค้ดตัดพื้นหลังด้วยการลบ "สีฟ้า" (เหมือน green screen แต่เป็นสีฟ้า)
   - สีที่วัดจากคลิป Pixie: **RGB 63, 183, 243** (`#3FB7F3`)
   - **[ตรวจรอบ 3] ต้องเป็นฟ้าสด ห้ามฟ้าซีด/ฟ้าอมขาว** — วัดจากสูตรตัดพื้นหลังจริง: คลิป Pixie ทั้ง 4 ท่ามีพื้นหลังตั้งแต่ (51,174,243) ถึง (110,204,254) ตัดออกหมด 100% แต่ฟ้าซีดอย่าง (200,225,250) จะค้างเป็นหมอกจางๆ ทึบ 31% ทั้งจอ และ (220,235,250) ทึบ 86% — เกณฑ์คร่าวๆ: ค่าแดงต้องต่ำกว่าค่าน้ำเงินอย่างน้อย 62
2. **ห้ามมีสีโทนฟ้าบนตัวมังกรแม้แต่นิดเดียว** — กติกาจริงในโค้ด: พิกเซลที่ "ค่าน้ำเงินมากกว่าค่าแดงเกิน 25 และมากกว่าค่าเขียว" จะจางหรือหายไป จุดที่ AI มักใส่สีฟ้ามาโดยไม่ตั้งใจ:

   | จุดที่ AI ชอบใส่สีฟ้า | ให้ใช้แทน |
   |---|---|
   | ตา | สีทอง/อำพัน (amber) ไม่ใช่ตาฟ้า |
   | เส้นขอบตัว (outline) | น้ำตาลเข้ม/ดำ — **ห้ามน้ำเงินเข้ม (navy)** ซึ่ง AI ชอบใช้ |
   | ไฮไลต์/เงาบนตัว | ไฮไลต์ขาวอมเหลือง เงาสีน้ำตาลแดง — ห้ามเงาโทนเย็นอมฟ้า |
   | ปีก (เยื่อปีก) | ~~ส้ม/เหลืองอ่อน/แดง~~ **[แก้รอบ 3] ส้ม/แดง** — ห้ามม่วง (เงาม่วงวัดได้ทึบแค่ 59%) |
   | เกล็ดหลัง/ครีบ | ทอง/ส้มเข้ม |
   | ไฟ ประกาย ควัน | ส้ม แดง เหลือง ขาว — ห้ามไฟฟ้า/ม่วง ห้ามควันเทาอมฟ้า |

   - สีที่ปลอดภัย: แดง ส้ม ทอง เหลือง เขียว น้ำตาล ครีม ชมพู ขาว (ไม่อมฟ้า) ดำ
3. **หันหน้าไปทางขวาทุกคลิป** มองเห็นด้านข้างค่อนไปทางหน้า (side / three-quarter view) — ปากอยู่ฝั่งขวาของตัว เพราะต้องพ่นไฟไปทางขวา
4. **กล้องนิ่งตลอดคลิป** ห้ามซูม แพน ตัดฉาก
5. **ตัวอยู่กลางเฟรม สูงประมาณ 70% ของความสูงเฟรม** (Pixie: ตัวสูง 360 จาก 496 พิกเซล = 73%) เห็นเต็มตัวรวมหางและปลายปีกตลอดคลิป — เผื่อที่ว่างรอบตัวสำหรับท่าหลบ/ถอย
6. **เริ่มด้วยท่ายืนเดียวกับภาพตั้งต้น และกลับมาท่ายืนเดิมภายในวินาทีที่ 3.5** แล้วนิ่งไว้จนจบ — เกมตัดแต่ละท่าที่ 4 วินาทีแล้วสลับเป็นท่ายืน ถ้ายังไม่กลับท่าเดิมจะเห็นตัวกระตุก
7. **ห้ามตัวหนังสือ โลโก้ ลายน้ำ ตัวละครอื่น**
8. **ไม่ต้องมีเงาใต้เท้า** (มีเงาฟ้าเข้มแบบ Pixie ก็ได้ แต่เงาดำ/เทาจะค้างเป็นวงรีลอยอยู่)
9. **[เพิ่มรอบ 3] คลิป cast: ตั้งแต่ลูกไฟหลุดจากปากจนจบคลิป ปลายจมูก/ปากต้องเป็นจุดขวาสุดของตัว** ปีกพับไว้ข้างหลัง ห้ามมีส่วนไหนของตัวยื่นเลยปากไปทางขวา
   - เหตุผล: ตอนลูกไฟหลุดจากปาก โค้ดจะลบลูกไฟในคลิปทิ้งแล้ววาดลูกใหม่บินไปหาคู่ต่อสู้แทน ไฟสีส้ม/แดงลบด้วยสีไม่ได้ (สูตรเดิมของ Pixie ลบได้แค่แสงขาวเหลือง — วัดแล้วไฟส้ม (255,150,40) และไฟแดง (230,60,20) ไม่โดนลบ จะเห็นลูกไฟซ้อน 2 ลูก) Claude จึงเพิ่มโหมด "ลบทุกอย่างทางขวาของปาก" ไว้ในโค้ดแล้ว — ถ้าปีก/ตัวยื่นเลยปาก ส่วนนั้นจะถูกลบขาดไปด้วย
10. **[เพิ่มรอบ 3] ห้ามเฟดดำ/เฟดขาวตอนต้นหรือท้ายคลิป** — เฟรมดำไม่ใช่สีฟ้า จะเห็นเป็นสี่เหลี่ยมดำวาบบนเวที (ถ้าติดมาแค่ช่วงต้น/ท้าย Claude ตัดทิ้งได้)

## 3. ข้อกำหนดไฟล์

| เรื่อง | ค่าที่ต้องการ | ค่าที่วัดได้จาก Pixie |
|---|---|---|
| สัดส่วนภาพ | แนวนอน **16:9** ความละเอียดสูงสุดที่เครื่องมือให้ | 864×496 (Claude แปลงให้) |
| ความยาว | เลือกสั้นสุดที่เครื่องมือมี (ปกติ 4–5 วินาที) | 4.04 วินาที (Claude ตัดเหลือ 4) |
| ชนิดไฟล์ | MP4 | H.264, 24 fps |
| เสียง | ไม่สนใจ | เกมปิดเสียง |
| ชื่อไฟล์ | `idle.mp4` `cast.mp4` `hit.mp4` `dodge.mp4` | — |
| ที่วาง | `assets/pets/dragon/` (หรือส่งไฟล์ให้ Claude วางให้) | `assets/pets/pixie/` |

---

## 4. วิธีทำให้ได้มังกรตัวเดียวกันทุกคลิป

1. **สร้างภาพนิ่ง 1 ภาพก่อน** ด้วย prompt ข้อ 5.0 → ส่งให้ Claude ตรวจสี → เลือกภาพที่ผ่าน
2. **ใช้ภาพนั้นเป็นภาพเริ่มต้น (image-to-video / start frame) ของทั้ง 4 คลิป**
3. ถ้าเครื่องมือมีช่อง "ภาพสุดท้าย (end frame)" ให้ใส่ภาพเดียวกันด้วย → ได้กฎข้อ 6 (จบท่าเดิม) อัตโนมัติ
4. **คัดลอกคำอธิบายตัวมังกร (บล็อก CHARACTER ข้อ 5) ไปใช้แบบคำต่อคำทุก prompt** ห้ามเขียนใหม่เอง — คำที่ต่างกันนิดเดียวทำให้ AI วาดตัวต่างกัน
5. ถ้าเครื่องมือมีช่อง seed ให้ใช้ seed เดียวกันทุกคลิป
6. ห้ามเปิดตัวเลือกที่ให้ AI "ปรับปรุง prompt ให้อัตโนมัติ" (prompt enhance / magic prompt) — มันมักเติมฉากหลังหรือแสงสีฟ้าเข้ามาเอง

---

## 5. Prompt พร้อมใช้

ภาษาอังกฤษเพราะเครื่องมือ AI ส่วนใหญ่เข้าใจดีกว่า · สีมังกรตั้งต้นเปลี่ยนได้ ขอแค่ไม่ผิดกฎข้อ 2 (ถ้าเปลี่ยน ให้แก้ในบล็อก CHARACTER ที่เดียว แล้วคัดลอกไปทุก prompt)

**บล็อก CHARACTER — วางไว้ต้นทุก prompt คำต่อคำ:**

```
CHARACTER: a cute chibi baby dragon for a children's game, clean 2D cartoon style, dark brown outlines, soft warm shading. Red-orange scales, cream belly plates, small golden horns, golden-amber eyes, small bat-like wings with orange-red membranes, short tail with a golden tip, warm white highlights. No blue, cyan, teal, purple or navy anywhere on the character, including outlines, eyes, highlights and shadows.
```

**บล็อก SCENE — วางไว้ท้ายทุก prompt วิดีโอ (5.1–5.4) คำต่อคำ:**

```
SCENE: plain solid flat vivid saturated sky-blue background (#3FB7F3, not pale, not whitish) filling the entire frame, no fade in or fade out, warm neutral lighting on the character with no blue rim light and no blue reflections, no scenery, no ground, no floor shadow, no gradient, no clouds, no particles in the background. Static locked-off camera, no zoom, no pan, no cuts. The dragon is centered, about 70% of the frame height, and its whole body including wings and tail stays fully inside the frame for the entire clip. No text, no logo, no watermark, no other characters. 16:9.
```

**Negative prompt (ถ้าเครื่องมือมีช่องนี้ ใส่ทุกครั้ง):**

```
blue fire, blue flames, purple fire, blue eyes, navy outline, blue scales, cyan, teal, purple, violet, cool blue shading, blue smoke, pale background, white background, fade to black, background scenery, ground, floor, landscape, sky with clouds, gradient background, camera movement, zoom, pan, cut, text, watermark, logo, multiple characters, cropped body, body out of frame, facing left
```

### 5.0 ภาพนิ่งตั้งต้น (ทำก่อน · image)

```
[บล็อก CHARACTER]
Pose: standing upright on its hind legs, calm friendly expression, mouth closed, wings folded close behind its back (the snout is the right-most point of the body), full body, side three-quarter view facing to the RIGHT (head and mouth on the right side of the body).
Plain solid flat vivid saturated sky-blue background (#3FB7F3, not pale), no scenery, no ground, no shadow. Character centered, about 70% of the image height, with empty space around it. No text. 16:9 landscape.
```

ตรวจเองก่อนส่ง: หัวอยู่ทางขวา · ตาไม่ฟ้า · เส้นขอบไม่น้ำเงิน · ปีกไม่ม่วง · มีที่ว่างรอบตัว

### 5.1 `idle.mp4` — ยืนเฉยๆ (เกมเล่นวนซ้ำ)

```
[บล็อก CHARACTER]
ACTION (whole clip): the dragon stays in the same spot facing right, breathing gently, wings flapping slowly and slightly, tail swaying a little, blinks once. Very subtle motion. The last frame matches the first frame so the clip loops seamlessly.
[บล็อก SCENE]
```

### 5.2 `cast.mp4` — พ่นลูกไฟ (ยากที่สุด ทำหลัง idle ผ่าน)

```
[บล็อก CHARACTER]
ACTION timeline:
Throughout the whole clip the wings stay folded close behind its back, and the tip of its snout is always the right-most point of its body; nothing of the body ever extends to the right of its mouth.
0.0–1.0s: the dragon facing right takes a deep breath, chest puffs up, leans back slightly, a warm orange glow appears inside its mouth.
1.0–2.0s: it leans forward and breathes out ONE single round glowing fireball (bright yellow-white core, orange outer glow) from its mouth toward the right.
2.0–2.5s: the fireball flies straight to the right, horizontally at mouth height, and leaves the frame on the right edge.
2.5–3.5s: the dragon returns to its exact starting standing pose and stays still.
Warm orange, yellow and white fire only. One fireball only, no fire stream, no flamethrower.
[บล็อก SCENE]
```

- **ลูกไฟต้องเป็นลูกกลมลูกเดียว** (ไม่ใช่สายไฟพ่นยาว) — โค้ดจะวาดลูกกลมบินต่อไปหาคู่ต่อสู้ ถ้าในคลิปเป็นสายไฟยาว ภาพจะไม่ต่อกัน
- ลูกไฟหลุดจากปากได้ทุกเวลา **ก่อนวินาทีที่ 3.3** (Pixie หลุดที่ 3.3) Claude วัดเวลาจริงแล้วตั้งให้

### 5.3 `hit.mp4` — โดนโจมตี

```
[บล็อก CHARACTER]
ACTION timeline:
0.0–0.3s: the dragon facing right is struck by an impact coming from the right side; it flinches immediately, squeezes its eyes shut.
0.3–1.0s: it is knocked back a short distance to the LEFT (backwards), still facing right, staying fully inside the frame.
1.0–2.5s: it shakes its head, recovers and steps back to its original spot.
2.5–3.5s: it returns to its exact starting standing pose and stays still, still facing right.
No fire, no projectile, no visible attacker.
[บล็อก SCENE]
```

- ต้องสะดุ้ง**ทันทีตั้งแต่เฟรมแรก** — เกมเริ่มคลิปนี้ตอนลูกไฟถึงตัวพอดี

### 5.4 `dodge.mp4` — หลบ

```
[บล็อก CHARACTER]
ACTION timeline:
0.0–0.2s: the dragon facing right immediately crouches and starts to jump.
0.2–1.0s: it hops quickly backward to the LEFT to dodge, still facing right, staying fully inside the frame.
1.0–2.0s: it hops back to its original spot.
2.0–3.5s: it returns to its exact starting standing pose and stays still, still facing right.
No fire, no projectile, no visible attacker.
[บล็อก SCENE]
```

- ต้องเริ่มขยับ**ภายใน 0.2 วินาทีแรก** — ลูกไฟที่พลาดจะบินผ่านตัวที่ราว 0.4 วินาที

---

## 6. ตรวจเองก่อนส่ง (ดูด้วยตา)

- [ ] พื้นหลังฟ้าเรียบทั้งคลิป ไม่มีฉาก/พื้น/ไล่สี · เป็นฟ้าสด ไม่ซีด/อมขาว
- [ ] ไม่มีขอบแสงฟ้า (rim light) รอบตัวมังกร · ไม่มีเฟดดำต้น/ท้ายคลิป
- [ ] (cast) หลังลูกไฟหลุด ปีกพับ ปากเป็นจุดขวาสุดของตัว
- [ ] ตา เส้นขอบ ปีก ไฟ ไม่มีสีฟ้า/ม่วง/น้ำเงิน
- [ ] หันขวาตลอด (รวม hit และ dodge)
- [ ] กล้องไม่ขยับ ตัวไม่ล้นขอบ
- [ ] หน้าตาเหมือนภาพตั้งต้น
- [ ] กลับท่ายืนเดิมก่อนวินาทีที่ 3.5
- [ ] (cast) ลูกไฟกลมลูกเดียว หลุดจากปากชัด

ไม่แน่ใจข้อไหน **ส่งมาก่อน อย่าเพิ่งสร้างใหม่** — ดูตารางข้อ 1 ส่วนใหญ่แก้ในโค้ดได้

## 7. หลังได้ไฟล์ Claude จะทำอะไรต่อ

1. ตรวจทุกคลิปด้วย ffmpeg: ขนาด ความยาว สีพื้นหลัง และนับว่าพิกเซลบนตัวมังกรโดนตัดเป็นรูกี่ % (ถ้ามีรูจะบอกตำแหน่ง)
2. แปลงเป็น 864×496 ยาว 4 วินาที · ตั้งค่าชดเชยขนาด/ตำแหน่ง/ทิศของแต่ละคลิป (แบบที่ทำกับ Pixie)
3. วัดวินาทีที่ลูกไฟหลุดจากปาก + เก็บสีลูกไฟ เพื่อให้ลูกที่โค้ดยิงต่อเป็นลูกเดียวกับในคลิป (ใช้โหมด `eraseAll` ที่เพิ่มไว้แล้ว ลบทุกอย่างทางขวาของปากหลังลูกไฟหลุด)
4. ทดสอบในหน้ารีเพลย์จำลอง (ไม่แตะข้อมูลจริง) ทั้งมังกร vs มังกร และมังกร vs Pixie แล้วส่งภาพให้ดูก่อน

## 8. ยังต้องตัดสินใจ (หลังเห็นมังกรจริง)

- ~~"แทน Pixie" ทำได้หลายแบบ~~ **[ตัดสินแล้ว 2026-11-28]** เพิ่มมังกรเป็นสายพันธุ์ที่ 2 ที่ซื้อได้จริง Pixie เก็บไว้ (spec 02 ซ.16)
- ทัวนาเมนต์เดโม 18 ธ.ค. ใช้มังกรกี่ตัว / ผสม Pixie ไหม — ผู้ใช้ขอดูมังกรก่อนแล้วค่อยตัดสินใจ
- จะเปิดให้นักเรียนซื้อมังกรก่อนคลิปเสร็จไหม (ก่อนมีคลิป ฉากต่อสู้ของมังกรเป็นข้อความ)
