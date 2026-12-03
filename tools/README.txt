สคริปต์ดึงข้อมูลจาก THIP KPI Dictionary PDF -> data/kpis.json
ลำดับ: python run1.py (ได้ pages.json) -> python build_json.py (ได้ raw_kpis.json) -> แปลงเป็น data/kpis.json
ต้องใช้: pip install pymupdf  (แก้ path PDF ใน extract.py) 
หมายเหตุ: PDF ใช้ฟอนต์ไทยแบบ PUA (สระ/วรรณยุกต์) pua.py + extract.py แปลงให้ถูกต้อง
