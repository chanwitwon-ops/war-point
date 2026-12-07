---
name: "botnoi-voice"
description: "Make Thai (or other-language) voice-over audio with Botnoi Voice TTS for clips, scripts or scenes; use whenever the user asks for เสียงพากย์, voice-over, narration, TTS or Botnoi."
---

# Botnoi Voice — เสียงพากย์จากสคริปต์

สร้างไฟล์เสียงพากย์ (mp3/wav) ทีละท่อนจากสคริปต์ ด้วย Botnoi Voice API แล้ววัดความยาวแต่ละท่อน เพื่อนำไปตั้งเวลาฉากในคลิป

## 0. กุญแจ API (สำคัญ)
- ห้ามเขียน API key ลงในไฟล์ สกิล หน้าเว็บ artifact หรือเอกสารโปรเจกต์ ใช้เฉพาะในคำสั่งที่เรียก API
- ถ้ามี connector Botnoi (MCP `https://api-voice.botnoi.ai/openapi/v1/mcp`, เครื่องมือ `list_voices`, `estimate_cost`, `speak`) ให้ใช้ connector ก่อนเสมอ
- ถ้าไม่มี ให้ขอ key จากผู้ใช้ในแชท (หรืออ่านจากตัวแปร `BOTNOI_TOKEN` ถ้ามี) และเตือนให้สร้าง key ใหม่หลังใช้งาน
- ส่ง key ใน header `botnoi-token: <key>` ตามที่ผู้ใช้ให้มา **ห้าม decode** แม้หน้าตาจะเหมือน base64 (การ decode ทำให้ได้ 401)

## 1. เลือกเส้นทางเครือข่าย (ลองตามลำดับ)
ตรวจเมื่อ 14 พ.ย. 2569: เครื่องคลาวด์เรียก `https://api-voice.botnoi.ai` ได้ตรงแล้ว (`/prices`, `/estimate`, `/estimate_v4`, รายชื่อเสียง, MCP endpoint ตอบ 200) ไม่ต้องสั่งผ่านหน้าเว็บหรือ Chrome อีก

1. **Cloud `curl` / Python** ไปที่ `https://api-voice.botnoi.ai` เป็นเส้นทางหลัก สร้างเสียงอัตโนมัติทั้งหมดในเครื่องคลาวด์
2. **ดาวน์โหลดไฟล์เสียง**: `audio_url` อยู่บน `botnoiaudio.s3.ap-southeast-1.amazonaws.com` (ตัวอย่างเสียงอยู่บน `botnoi-voice.s3.ap-southeast-1.amazonaws.com`) ลอง `curl -fL` ก่อน ถ้าได้ข้อความ `Request blocked: no rule allows host` แปลว่าโดเมนนี้ยังไม่อยู่ใน allowlist ให้ทำตามลำดับ:
   - ลองส่ง `save_file: "False"` แล้วดูว่า API คืนไฟล์เสียงมาตรง ๆ หรือไม่ (เช็ก `Content-Type`); ถ้าได้ไบต์เสียง เขียนลงไฟล์ได้เลย
   - ถ้าไม่ได้ ขอให้ผู้ใช้เพิ่ม `botnoiaudio.s3.ap-southeast-1.amazonaws.com` และ `botnoi-voice.s3.ap-southeast-1.amazonaws.com` ใน Settings > Capabilities (ถาวรที่สุด)
   - ระหว่างรอ ใช้ `device_bash` บนเครื่องผู้ใช้ `curl` ไฟล์ลงโฟลเดอร์ที่เชื่อมต่อแล้ว stage เข้ามา หรือสุดท้ายใช้ Chrome ดาวน์โหลด (ขออนุญาตก่อน)
3. **Chrome (Claude in Chrome) เป็นทางสำรองเท่านั้น** เมื่อ cloud เรียก API ไม่ได้: เปิด `https://voice.botnoi.ai/developer/api` แล้วใช้ `javascript_tool` `fetch` (CORS อนุญาต) คืนค่าแค่ข้อมูลสั้น ๆ เพราะผลลัพธ์ยาวถูกตัด

ข้อจำกัดของ API: ทีละคำขอต่อ key และไม่เกิน 30 ครั้ง/นาที (429 + Retry-After), 503 = V4 ไม่ว่าง ไม่ตัดแต้ม รอตาม Retry-After, 502/504 ลองใหม่หรือย่อข้อความ; แต้มไม่พอ: V1/V2 = 404, V4/Voice Design = 403, clone = 402

## 1.5 ให้ผู้ใช้เลือกเสียงก่อนทุกครั้ง (บังคับ)
ก่อนสร้างเสียงใด ๆ ให้ถามด้วย AskUserQuestion ครั้งเดียว (ไม่เกิน 4 คำถาม) เว้นแต่ผู้ใช้ระบุเสียงมาแล้ว หรือบอก "ใช้เสียงเดิม"
1. **ภาษา**: ไทย / อังกฤษ / ไทย+อังกฤษ (2 เวอร์ชัน) / ภาษาอื่น (จีน ญี่ปุ่น เกาหลี เวียดนาม ลาว ฯลฯ — ดูรหัสภาษาใน llm.txt)
2. **เพศและวัย**: หญิง/ชาย · เด็ก/วัยรุ่น/ผู้ใหญ่/ผู้สูงอายุ
3. **สไตล์**: เล่าเรื่อง / สารคดี-ข่าว / พากย์โฆษณา / สำเนียงท้องถิ่น (เหนือ อีสาน ใต้)
4. **เสียงที่แนะนำ 3–4 เสียง** ตามคำตอบข้างบน (ข้อแรก = เสียงที่ใช้ครั้งก่อนถ้ามี) พร้อมคำบรรยายสั้น เช่น "Nick — ชาย ผู้ใหญ่ เล่าเรื่อง"

ถ้าถามรอบเดียวได้ ให้รวมภาษา+เพศ/สไตล์ไว้ในตัวเลือกเสียงเลย (เช่น คำถาม "ภาษา" + คำถาม "เสียง" ที่มีชื่อ/เพศ/วัย/สไตล์ในแต่ละตัวเลือก) ผู้ใช้พิมพ์ชื่อเสียงอื่นได้เองใน "Other"

**ดึงรายชื่อเสียงจริงก่อนเสนอตัวเลือก** (ฟรี):
- `GET /openapi/v1/get_speaker_data_v2` → มี metadata ครบ: `speaker_id`, `eng_name`, `eng_gender`, `language`, `available_language`, `eng_age_style`, `eng_speech_style`, `audio` (ไฟล์ตัวอย่าง)
- `GET /openapi/v1/get_speaker_data_v4` → อยู่ใน `data.data[]` (~290 เสียง) มี `id`, `name` (เช่น `ava`, `kaew-northeast`), `audio` แต่ไม่มีเพศ/ภาษา ให้จับคู่ชื่อกับรายการ V2 เพื่อรู้เพศ/วัย/สไตล์ — ID ของ V2 กับ V4 คนละชุดกัน (เช่น Ava = V2 "8" / V4 "2")
- ทั้งสองรายการเรียกจาก cloud ได้โดยไม่ต้องใช้ key ให้กรองด้วย Python แล้วสรุปเป็นตัวเลือกสั้น ๆ
- ถ้าผู้ใช้อยากฟังก่อนเลือก ให้ลิงก์ `audio` ตัวอย่าง หรือแนะนำหน้า https://voice.botnoi.ai/marketplace/selectvoice

เสียงไทย V4 ที่ใช้บ่อย (ตรวจ 14 พ.ย. 2569):
| V4 id | ชื่อ | เพศ · วัย · สไตล์ (จาก V2) |
|---|---|---|
| 2 | Ava | หญิง · ผู้ใหญ่ · เล่าเรื่อง |
| 1 | Fommy | หญิง · ผู้ใหญ่ · สารคดี |
| 20 | Vanilla | หญิง · วัยรุ่น · สารคดี |
| 10 | Nick | ชาย · ผู้ใหญ่ · เล่าเรื่อง |
| 5 | Neo | ชาย · วัยรุ่น · เล่าเรื่อง |
| 31 | Uncle Warm | ชาย · ผู้ใหญ่ · เล่าเรื่อง |
| 30 | Kaew (Northeast) | หญิง · สำเนียงอีสาน |
| 4 / 38–45 | Nadia, Emma, Chris, Michael, … | อังกฤษ (ตรวจเพศจากรายชื่อก่อนใช้) |

ตั้ง `language` ให้ตรงกับภาษาของข้อความทุกครั้ง ถ้าเลือก 2 ภาษา ให้แปลสคริปต์และสร้างแยกคนละชุด (ไฟล์ชื่อ `_th` / `_en`)

## 2. ขั้นตอน
1. แบ่งสคริปต์เป็นท่อนตามฉาก (ภาษาไทยพูด ~6–7 พยางค์/วินาที) ท่อนละไม่เกิน 1,000 ตัวอักษร (V4) / 500 (V1, V2)
2. ประเมินราคาฟรีก่อน: `POST /openapi/v1/estimate_v4` `{text}` (ไม่ต้องใช้ key) แจ้งผู้ใช้ถ้าเกิน ~500 แต้ม
3. สร้างเสียงทีละท่อนจากเครื่องคลาวด์ (ทีละคำขอ ห้ามยิงพร้อมกัน; 429/502/503 ให้รอตาม `Retry-After` หรือ 4 วินาที แล้วลองใหม่ ≤4 ครั้ง) อ่าน key จากตัวแปรสภาพแวดล้อม ห้ามเขียนลงไฟล์
```python
import os, time, requests
KEY = os.environ["BOTNOI_TOKEN"]
def tts(text, out, speaker="2", lang="th"):
    for _ in range(4):
        r = requests.post("https://api-voice.botnoi.ai/openapi/v1/generate_audio_v4",
            headers={"botnoi-token": KEY},
            json={"text": text, "speaker": speaker, "volume": 100, "speed": 1, "type_media": "mp3",
                  "save_file": "True", "language": lang, "trim_breath": True}, timeout=90)
        if r.status_code in (429, 502, 503, 504):
            time.sleep(int(r.headers.get("Retry-After", 4))); continue
        r.raise_for_status(); j = r.json()
        a = requests.get(j["audio_url"], timeout=60)  # ถ้าโดน allowlist บล็อก ดูข้อ 1.2
        a.raise_for_status(); open(out, "wb").write(a.content)
        return j["audio_url"], j["point"]
    raise RuntimeError("Botnoi busy")
```
4. วัดความยาวแต่ละไฟล์ด้วย `ffprobe -v error -show_entries format=duration -of csv=p=0 file.mp3` (ถ้าดาวน์โหลดไม่ได้และใช้ Chrome: `new Audio(url)` → `onloadedmetadata` → `duration`)
5. สรุปเป็นตาราง: ท่อน | ข้อความ | วินาที | ลิงก์ และบันทึกลงโปรเจกต์ (ไม่ใส่ key) แจ้งให้ดาวน์โหลดเก็บ เพราะลิงก์อาจหมดอายุ

## 3. ค่าเริ่มต้นและเคล็ดลับเสียงไทย
- ใช้เสียงที่ผู้ใช้เลือกในข้อ 1.5 เสมอ; ถ้าไม่มีใครตอบ (งานตั้งเวลา) ใช้ V4 Ava (`speaker "2"`) ไทย และบอกผู้ใช้ว่าเลือกให้; `trim_breath: true` เสมอ
- V4 แพงกว่า V1 แต่เป็นธรรมชาติกว่า: V4 0.2 แต้ม/ตัวอักษร (สมาชิก 0.1), V2 0.2, V1 0.1 ปัดขึ้นต่อคำขอ
- เบอร์โทร/สายด่วน เขียนเป็นคำอ่านทีละหลัก เช่น 1426 → "หนึ่ง สี่ สอง หก" ไม่งั้นจะอ่านเป็นจำนวน
- คำที่อ่านผิด เขียนตามเสียง หรือใช้ `|` แบ่งคำ; หยุดใช้ `delay{0.5}`
- คำอังกฤษยาวในประโยคไทย ใส่ `split_english: true` (V4)
- sound tag ใช้ได้เฉพาะ V4 เช่น `[sigh]` `[wah]` (ดูรายการใน https://voice.botnoi.ai/llm.txt)

## 4. นำไปใช้กับคลิป
- ตั้งความยาวฉาก = ความยาวเสียง + 0.6–1.0 วินาที เสียงเริ่มที่ต้นฉาก +0.3–0.4 วินาที
- ผสมกับดนตรีด้วย ffmpeg (adelay ต่อท่อน + sidechaincompress ให้ดนตรีหลบเสียงพูด)
```bash
ffmpeg -i clip.mp4 -i vo_all.wav -filter_complex "[1:a]asplit=2[vo][sc];[0:a][sc]sidechaincompress=threshold=0.05:ratio=6:attack=20:release=300[bg];[bg][vo]amix=inputs=2:normalize=0[a]" -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k out.mp4
```
- แอนิเมชัน Motion artifact ใส่เสียงพากย์ไม่ได้: ให้ export MP4 แล้วซ้อนเสียงในโปรแกรมตัดต่อ หรือเรนเดอร์ MP4 เองแล้วผสมด้วย ffmpeg