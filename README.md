# NAKAE IMC RECOVERY BOARD
### บอร์ดเกมส์ IMC ฟื้นฟูเติมใจ ไทนาแก
> “ทุกก้าวคือความหวัง ทุกเหรียญคือความพยายาม ทุกการฟื้นฟูคือความสำเร็จ”

3D RPG web app สำหรับติดตามการฟื้นฟูผู้ป่วยระยะกลาง (IMC) โรงพยาบาลนาแก จ.นครพนม

## เริ่มใช้งาน
```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests ของระบบคลินิก (Barthel, 20 rounds, coins, revisions, import)
npm run build    # production build -> dist/
```

## โครงสร้าง
| โฟลเดอร์ | หน้าที่ |
|---|---|
| `src/clinical/` | Barthel ADL 10 ข้อ, การคำนวณ, เกณฑ์แปลผล (pure logic – ไม่มีโค้ดเกม) |
| `src/data/operations.ts` | กฎข้อมูลทั้งหมด: validation, 20 rounds, revision history, audit log |
| `src/data/repository.ts` | ชั้นจัดเก็บ (LocalStorage) – เปลี่ยนเป็น Supabase ได้ ดู `docs/supabase-schema.sql` |
| `src/game/` | 21 ด่าน, ตัวละคร, เหรียญ/Achievement/Level (คำนวณจากจำนวนครั้งที่ประเมินเท่านั้น) |
| `src/three/` | ฉาก 3D (React Three Fiber): แผนที่, landmark 21 แบบ, ตัวละคร chibi + อุปกรณ์ช่วยเดิน |
| `src/screens/` | หน้าจอทั้งหมด |

## กฎสำคัญ
- **ด่าน 0–20 = คะแนน ADL จริง** · **เหรียญ 1–20 = จำนวนครั้งที่บันทึกผลสำเร็จ**
- ADL ลดลง → ตัวละครเดินกลับ แต่เหรียญไม่หาย
- ระบบไม่สร้าง/เพิ่มคะแนนอัตโนมัติ ไม่มีข้อมูลตัวอย่างปลอม
- แก้ไขผลเก่าต้องระบุเหตุผล และเก็บค่าเดิมไว้ในประวัติ · ลบได้เฉพาะครั้งล่าสุด (บันทึก audit)
- เกณฑ์แปลผลปรับได้ในหน้าตั้งค่า พร้อมประวัติเวอร์ชัน
