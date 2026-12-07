# ใบสั่งงานเจนรอบ 2: ท่าทางมังกรชุดใหม่ + ฉากหลัง (คลิป Demo Day)

> ร่าง 2026-12-06 · **ปรับรอบ 2 วันเดียวกัน:** ผู้ใช้เสนอให้มังกรบนหน้าสัตว์เลี้ยงเดินไปมา มีท่าทางสุ่ม และแตะแล้วหัวเราะ/พูด → บันทึกเป็น [[../01-spec/20260821-02-pet-points-and-weekly-arena|spec 02]] หัวข้อ ซ.18 (ผู้ใช้เลือก: สนุกอย่างเดียว ไม่ได้แต้ม · ลูกโป่งคำพูดไม่มีเสียง · **ชุดกลาง 5 คลิป** · ท่าดีใจใช้เป็นท่าชนะด้วย)
> ต่อจาก [[20261128-dragon-clip-brief|ใบสั่งงานคลิปมังกรรอบแรก]] — **กฎพื้นหลังสีฟ้า สีต้องห้าม กล้องนิ่ง หันขวา และบล็อก CHARACTER/SCENE/negative prompt ใช้ของเดิมทุกคำ**

---

## 0. ทำไมต้องเจนใหม่ (Claude อัดฉากต่อสู้จริงจากหน้า mock ขนาดเท่าคลิป 1920×1080 โหมดมืด แล้วดึงเฟรมดู)

| เรื่อง | สิ่งที่เห็น | ทางแก้ |
|---|---|---|
| ลูกไฟ | ลูกไฟจากโค้ดสวยดี แต่ตอนอัดบินเรี่ยพื้นเลยเท้าคู่ต่อสู้ | **แก้ในโค้ดแล้ว ไม่ต้องเจน** — สาเหตุคือการซูม 1.35 ตอนอัด (`js/pet-animation.js`) วัดซ้ำแล้วบินระดับอก 0.53–0.55 ของความสูงตัว ทั้งซูมและไม่ซูม |
| ท่ายืน (`idle.mp4`) | หลับตา 6 เฟรม + หรี่ 1 จาก 16 เฟรม (เฟรมละ 0.25 วิ) อ้าปากเหมือนหาว มีวงควันขาว — มังกรดูง่วงตอนเปิดฉากต่อสู้ ตอนผู้ชนะยืนจบ และหน้าสัตว์เลี้ยง | เจนใหม่ (คลิป 1) |
| หน้าสัตว์เลี้ยง | มังกรยืนวนท่าเดียว | ซ.18: เดิน + ท่าเล่น 2 ท่า + แตะแล้วดีใจ (คลิป 2–5) |
| ฉากหลังโคลอสเซียม | ภาพเวกเตอร์แบนที่โค้ดวาด ดูคนละสไตล์กับมังกรที่ลงสีละเอียด | เจนเป็นภาพนิ่ง (ข้อ 7) |
| ท่าพ่นไฟ / โดนตี / หลบ | ใช้ได้ หันขวาตลอด กลับท่ายืนทัน | ไม่ต้องทำ |
| Pixie | ไม่อยู่ในคลิป Demo Day | ไม่ต้องทำ (ซ.18: Pixie ยืนวนอย่างเดียว) |

---

## 1. แผนโควต้า (เหลือ 10 คลิป)

| ลำดับ | ไฟล์ | ใช้ที่ไหน | ความยาก |
|---|---|---|---|
| 1 | `idle.mp4` ยืนตาเปิด | หน้าสัตว์เลี้ยง + เวทีต่อสู้ (แทนไฟล์เดิม) | ง่าย — ทำก่อน บอกได้ว่าเครื่องมือยังทำตามกฎได้ |
| 2 | `happy.mp4` ดีใจ/หัวเราะ | แตะมังกร + ผู้ชนะตอนรีเพลย์จบ | กลาง |
| 3 | `walk.mp4` เดินอยู่กับที่ | หน้าสัตว์เลี้ยง (โค้ดเลื่อนตำแหน่งให้) | **ยากสุด** — AI ชอบให้ตัวเดินข้ามเฟรม |
| 4 | `look.mp4` มองซ้ายขวา | หน้าสัตว์เลี้ยง | ง่าย |
| 5 | `stretch.mp4` บิดขี้เกียจ | หน้าสัตว์เลี้ยง | กลาง |

- ใช้ 5 คลิป **เผื่อเจนซ้ำ 5** · ลำดับเรียงตามความสำคัญในคลิป Demo Day (ฉากต่อสู้ + ฉากหน้าสัตว์เลี้ยง)
- **ส่งให้ Claude ตรวจทีละคลิปก่อนใช้โควต้าครั้งถัดไป** — Claude วัดสีพื้นหลัง รูบนตัว นับเฟรมหลับตา และดูว่าตัวเลื่อนออกจากกลางเฟรมไหม ไม่เสียโควต้า
- ถ้าคลิปเดินเจน 2 ครั้งแล้วตัวยังเดินข้ามเฟรม → หยุด ส่งมาให้ Claude ดูก่อน (spec 02 ซ.18 Open Question 3: เจนใหม่หรือตัดท่าเดินออก)
- ไม่ต้องทำคลิปพูด — "พูด" เป็นลูกโป่งคำพูดที่โค้ดวาด ใช้ท่าดีใจคู่กัน

---

## 2. ภาพตั้งต้น (ใช้ทุกคลิป)

- ใช้**ภาพนิ่งตั้งต้นเดิม**ที่เคยใช้เจน 4 ท่าแรก ใส่เป็น start frame **และ end frame** (ถ้ามีช่อง) ทุกคลิป — มังกรจะเป็นตัวเดียวกัน และทุกท่าจบที่ท่ายืนเดียวกัน โค้ดสลับท่าได้เนียน
- หาภาพเดิมไม่เจอ: ใช้ `demo-day/asset-refs/dragon-start-frame.png` (เฟรมแรกของ `idle.mp4` ตัวปัจจุบัน 864×496 ตาเปิด ยืนหันขวา)
- ทุก prompt: `[บล็อก CHARACTER เดิม]` ไว้ต้น · `[บล็อก SCENE เดิม]` ไว้ท้าย · negative prompt เดิม + ส่วนเพิ่มของแต่ละคลิป

---

## 3. `idle.mp4` — ยืนตาเปิด พร้อมสู้ (วนซ้ำ)

```
[บล็อก CHARACTER เดิม คำต่อคำ]
FRAMING (whole clip): locked-off static camera, no zoom, no pan, no camera movement. Keep exactly the same framing, size and position as the start frame: the whole dragon is visible from the top of its head and wing tips down to its feet and the ground under them, with empty space on every side, nothing cut off at any edge of the frame.
ACTION (whole clip): the dragon stays in the same spot facing right in an alert, ready-to-play stance, eyes wide open and bright for the whole clip, looking to the right, chest rising gently with each breath, wings flapping slowly and slightly, tail swaying a little, a small confident smile with its mouth closed. It blinks only once, very quickly (less than a quarter of a second), in the middle of the clip. No yawning, no sleepy or half-closed eyes, no open mouth, no breath puff, no smoke, no particles. The last frame matches the first frame so the clip loops seamlessly.
[บล็อก SCENE เดิม คำต่อคำ]
```

negative เพิ่ม: `closed eyes, sleepy, yawning, open mouth, breath puff, smoke, mist, sparkles, close-up, zoom in, camera movement, cropped, cut off feet, cut off wings, out of frame`

ตรวจเอง: ตาเปิดเกือบตลอด · ไม่อ้าปาก · ไม่มีวงควัน · จบท่าเดียวกับตอนเริ่ม · **เห็นเท้าและปลายปีกครบทุกเฟรม มีที่ว่างรอบตัว** · ขนาดตัวเท่าภาพตั้งต้น (ไม่ซูมเข้า)

> **[แก้ 2026-12-07] รอบแรกไม่ผ่าน** — คลิปที่ได้ (`01a24c21-….mp4`) กล้องซูมเข้า ตัวมังกรใหญ่จนเท้า/ปีกเกือบชิดขอบ (วัดกรอบตัวได้ x 146–638, y 14–494 ขณะภาพตั้งต้นอยู่ x 214–588, y 32–470) และมีควัน — จึงเพิ่มบรรทัด FRAMING และ negative เรื่องซูม/ตัดขอบไว้ข้างบน · เจนใหม่ 1 คลิป (โควต้าเหลือ 5 → 4) · ระหว่างรอ แอปยังใช้ `idle.mp4` ตัวเดิม
> เกณฑ์รับคลิปใหม่ (วัดด้วยสคริปต์ bbox เดียวกัน): กรอบตัวทุกเฟรมอยู่ในช่วง x ≈ 190–620, y ≈ 20–480 · ไม่มีพิกเซลทึบแตะขอบภาพ · ตาเปิด ≥ 90% ของคลิป
>
> **[2026-12-07] รอบ 2 ผ่าน — ใช้งานแล้ว** (`01a24d4b-….mp4` → `assets/pets/dragon/idle.mp4` ตัดแทร็กเสียงออก ไม่ re-encode): กรอบตัวรวมทุกเฟรม x 186–594, y 28–468 ไม่แตะขอบ ไม่มีควัน · กะพริบ 2 ครั้ง (prompt ขอครั้งเดียว) ปิดสนิท ~9/97 เฟรม = ตาเปิด ~90% (ตัวเดิม ~50/97) · ตัวเดิมย้ายไป `docs/00-archived/pet-clips/dragon-idle-20261128.mp4`

---

## 4. `happy.mp4` — ดีใจ/หัวเราะ (แตะมังกร + ท่าชนะ)

```
[บล็อก CHARACTER เดิม คำต่อคำ]
ACTION timeline:
0.0–0.2s: from its standing pose facing right, the dragon immediately reacts with delight (it must start moving within the first 0.2 seconds).
0.2–1.5s: it laughs happily with a big open-mouth smile and hops once in place, both little arms raised, wings opened wide but still fully inside the frame, eyes happily squeezed into smiling crescents.
1.5–2.5s: it lands and giggles, shoulders bouncing, then smiles proudly with eyes open.
2.5–3.5s: it returns to its exact starting standing pose and stays still, still facing right.
No fire, no confetti, no stars, no hearts, no sparkles, no particles.
[บล็อก SCENE เดิม คำต่อคำ]
```

ตรวจเอง: เริ่มขยับทันที (เด็กแตะแล้วต้องเห็นผลเลย) · ปีกกางไม่ล้นขอบ · ไม่มีไฟ/ประกาย · กลับท่ายืนก่อนวินาทีที่ 3.5

---

## 5. `walk.mp4` — เดินอยู่กับที่ (วนซ้ำ · ยากสุด)

```
[บล็อก CHARACTER เดิม คำต่อคำ]
ACTION (whole clip): the dragon walks on the spot like on a treadmill, facing right in side view, a cheerful bouncy waddle: legs stepping, small arms swinging, tail swaying, wings folded, eyes open, small smile. Its body stays exactly at the centre of the frame for the whole clip and does not travel left or right; the camera and the background do not move. The walk cycle repeats evenly and the last frame matches the first frame so the clip loops seamlessly.
[บล็อก SCENE เดิม คำต่อคำ]
```

negative เพิ่ม: `walking across the frame, moving to the right, moving to the left, leaving the frame, camera tracking, scrolling background, ground, footprints`

ตรวจเอง: **ตัวอยู่กลางเฟรมตลอด ไม่เคลื่อนข้ามจอ** (สำคัญที่สุด — โค้ดเป็นคนเลื่อนตัวไปมาและกลับภาพตอนเดินซ้าย) · ขาก้าวเป็นจังหวะ · จบท่าเหมือนตอนเริ่ม

---

## 6. ท่าเล่น 2 ท่า

### `look.mp4` — มองซ้ายขวา

```
[บล็อก CHARACTER เดิม คำต่อคำ]
ACTION timeline:
0.0–1.0s: the dragon, body facing right, curiously turns its head to look back over its left shoulder, eyes open and wide.
1.0–2.0s: it turns its head forward and tilts it to the right with a curious little smile.
2.0–3.5s: it returns to its exact starting standing pose and stays still, still facing right.
The body and feet stay in place the whole clip. No text, no question marks, no particles.
[บล็อก SCENE เดิม คำต่อคำ]
```

### `stretch.mp4` — บิดขี้เกียจ

```
[บล็อก CHARACTER เดิม คำต่อคำ]
ACTION timeline:
0.0–1.5s: the dragon, facing right, does a big happy stretch: both little arms reach up, wings spread a little (still fully inside the frame), tail stretches out, eyes open and smiling.
1.5–2.5s: it relaxes with a satisfied smile and gives a little shake.
2.5–3.5s: it returns to its exact starting standing pose and stays still, still facing right.
No yawning, no sleepy face, no particles.
[บล็อก SCENE เดิม คำต่อคำ]
```

ตรวจเอง (ทั้ง 2 ท่า): ตัวไม่เลื่อนออกจากจุดเดิม · หันขวา · กลับท่ายืนก่อนวินาทีที่ 3.5

---

## 7. ฉากหลังโคลอสเซียม — ภาพนิ่ง (ไม่ใช่พื้นฟ้า ภาพนี้ไม่ต้องตัดพื้นหลัง)

```
BACKGROUND PLATE for a children's 2D fighting game stage, in the same clean 2D cartoon style as a cute chibi dragon game: soft warm shading, dark brown outlines. A Roman-style colosseum at night, seen from the arena floor. Sandy arena floor across the bottom quarter of the image. Behind it a curved stone wall with arches, warm torches with orange flames along the wall, small orange and red banners, and a cheering crowd drawn as soft dark silhouettes in the stands. Dark night sky with a pale moon at the very top. The top third of the image is dark and calm. The arena floor is completely empty: no characters, no animals, no objects in the bottom half. Warm orange torchlight against deep navy and purple night tones. Static, flat 2D illustration, no camera blur, no depth-of-field. No text, no logo, no watermark. 16:9 landscape, highest resolution available.
```

negative: `characters on the floor, dragon, people in foreground, animals, weapons on the floor, text, logo, watermark, daytime, bright sky, photo, 3D render, blur, depth of field`

ตรวจเอง: พื้นสนามว่าง · ส่วนสำคัญ (พื้นทราย ซุ้มโค้ง คบเพลิง) อยู่ครึ่งล่าง — เวทีในเว็บกว้างกว่า 16:9 ส่วนบนของภาพจะโดนตัด · โทนมืด

> ภาพนิ่งไม่ใช้โควต้าคลิป (ถ้าเครื่องมือนับแยก) · อยากให้คบเพลิงไหวทำเป็นวิดีโอได้แต่ใช้ 1 คลิปและต้องวนเนียน — แนะนำภาพนิ่งก่อน

---

## 8. หลังได้ไฟล์ Claude จะทำอะไรต่อ

1. ตรวจด้วย ffmpeg ทีละคลิป: ขนาด ความยาว สีพื้นหลัง รูบนตัว เฟรมหลับตา และตำแหน่งตัว (walk ต้องอยู่กลางเฟรม)
2. แปลงเป็น 864×496 ยาว 4 วิ วางที่ `assets/pets/dragon/` · ตัว `idle.mp4` เดิมเก็บไว้ที่ `docs/00-archived` ตามข้อตกลงห้ามลบ
3. ทำโค้ดตาม spec 02 ซ.18 (ท่าทางสุ่ม เดินไป-กลับ แตะแล้วดีใจ + ลูกโป่งคำพูด ท่าชนะตอนรีเพลย์จบ) + ต่อฉากหลังภาพนิ่งเข้า `.battle-arena` (โหลดไม่ได้กลับไปใช้ SVG เดิม) วัด contrast ป้ายชื่อ/แถบเลือด/ตัวเลขบนภาพจริง
4. อัดฉากต่อสู้และหน้าสัตว์เลี้ยงใหม่ ส่งภาพก่อน/หลังให้ดู
