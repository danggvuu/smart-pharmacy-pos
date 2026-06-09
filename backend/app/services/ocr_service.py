"""
OCR Service - Phân tích đơn thuốc bác sĩ bằng Gemini Vision và map với danh mục kho thuốc.
"""
import json
import re
from sqlalchemy.orm import Session
from app.core.gemini import generate_with_image
from app.models import Thuoc

class OcrService:
    """Xử lý hình ảnh đơn thuốc bác sĩ và đề xuất giỏ hàng bán lẻ."""

    def scan_prescription(self, image_bytes: bytes, db: Session) -> dict:
        """
        Quét đơn thuốc -> Trích xuất thông tin JSON -> Map với thuốc trong DB -> Trả về giỏ hàng nháp.
        """
        # BƯỚC 1: SỬ DỤNG GEMINI VISION TRÍCH XUẤT THÔNG TIN
        prompt = """Bạn là chuyên gia số hóa đơn thuốc y tế. Nhiệm vụ của bạn là đọc hình ảnh đơn thuốc được cung cấp và trích xuất thông tin chính xác theo cấu trúc JSON.

Yêu cầu trích xuất:
1. patient_name: Họ tên bệnh nhân (Ví dụ: "Nguyễn Văn A")
2. doctor_name: Họ tên bác sĩ kê đơn (Ví dụ: "BS. Trần Văn B")
3. medicines: Danh sách các thuốc trong đơn thuốc, mỗi thuốc gồm:
   - name: Tên thuốc viết trên đơn (Ví dụ: "Panadol 500mg", "Amoxicillin")
   - quantity: Số lượng viên/chai kê đơn (Ví dụ: 10, 20...) - Chỉ lấy số nguyên.
   - dosage: Hướng dẫn sử dụng (Ví dụ: "Uống ngày 2 lần, mỗi lần 1 viên sau ăn")

QUY TẮC BẮT BUỘC:
- Chỉ trả về duy nhất một chuỗi JSON hợp lệ, không bọc trong markdown codeblock ```json, không viết thêm lời bình luận nào khác.
- Nếu không tìm thấy thông tin bệnh nhân hoặc bác sĩ, điền là null.
- Trích xuất đúng tên thuốc hiển thị trong ảnh.

Cấu trúc JSON mẫu:
{
  "patient_name": "Nguyễn Văn A",
  "doctor_name": "BS. Trần Văn B",
  "medicines": [
    {"name": "Panadol 500mg", "quantity": 10, "dosage": "Ngày 2 viên"}
  ]
}"""

        try:
            raw_result = generate_with_image(prompt, image_bytes, json_format=True)
            
            # Kiểm tra nếu chưa cấu hình API Key
            if "Chưa cấu hình API Key" in raw_result or not raw_result:
                raise ValueError("Chưa cấu hình Gemini API Key. Vui lòng nhập GOOGLE_API_KEY vào file `.env` ở backend.")

            # Làm sạch kết quả nếu Gemini trả về markdown codeblock
            cleaned_json = raw_result.replace("```json", "").replace("```", "").strip()
            
            # Parse JSON
            parsed_data = json.loads(cleaned_json)
        except Exception as e:
            print(f"❌ Lỗi quét đơn thuốc hoặc parse JSON: {e}")
            return {
                "patient_name": "Không rõ",
                "doctor_name": "Không rõ",
                "medicines": [],
                "raw_ocr": raw_result if 'raw_result' in locals() else str(e)
            }

        # BƯỚC 2: MAP TÊN THUỐC TRONG ĐƠN VỚI KHO THUỐC DB
        mapped_medicines = []
        extracted_medicines = parsed_data.get("medicines", [])

        for item in extracted_medicines:
            raw_name = item.get("name", "")
            qty = item.get("quantity", 1)
            dosage = item.get("dosage", "")

            if not raw_name:
                continue

            # Tìm kiếm thuốc khớp nhất trong DB
            matched_drug = self._find_best_match(raw_name, db)
            
            mapped_item = {
                "raw_name": raw_name,
                "requested_qty": qty,
                "dosage": dosage,
                "matched": False,
                "medicine_id": None,
                "sku": None,
                "name": None,
                "price": 0,
                "unit": "Viên",
                "stock": 0,
                "image": ""
            }

            if matched_drug:
                mapped_item.update({
                    "matched": True,
                    "medicine_id": matched_drug.ID,
                    "sku": matched_drug.SKU,
                    "name": matched_drug.TenThuoc,
                    "price": matched_drug.GiaBan,
                    "unit": matched_drug.DonViTinh,
                    "stock": matched_drug.SoLuongTon,
                    "image": matched_drug.AnhDaiDien
                })

            mapped_medicines.append(mapped_item)

        return {
            "patient_name": parsed_data.get("patient_name") or "Khách vãng lai",
            "doctor_name": parsed_data.get("doctor_name") or "Không rõ",
            "medicines": mapped_medicines
        }

    def _find_best_match(self, raw_name: str, db: Session) -> Thuoc:
        """Tìm kiếm sản phẩm khớp nhất trong Database dựa trên tên thô từ đơn thuốc."""
        # Chuẩn hóa tên thô (chuyển về viết thường, bỏ khoảng trắng thừa)
        clean_name = raw_name.strip().lower()

        # 1. Thử khớp chính xác tên thuốc
        matched = db.query(Thuoc).filter(Thuoc.TenThuoc.ilike(clean_name)).first()
        if matched:
            return matched

        # 2. Khớp gần đúng (LIKE) sử dụng toàn bộ tên
        matched = db.query(Thuoc).filter(Thuoc.TenThuoc.ilike(f"%{clean_name}%")).first()
        if matched:
            return matched

        # 3. Tách từ khóa đầu tiên của tên thuốc (thường là tên thương hiệu như Panadol, Amoxicillin, Decolgen...)
        words = re.findall(r'\b\w+\b', clean_name)
        if words:
            brand_word = words[0]
            # Bỏ qua từ khóa quá ngắn hoặc chung chung
            if len(brand_word) >= 3 and brand_word not in ["viên", "thuốc", "siro", "hộp", "tuýp"]:
                matched = db.query(Thuoc).filter(Thuoc.TenThuoc.ilike(f"%{brand_word}%")).first()
                if matched:
                    return matched

            # 4. Tìm kiếm trong hoạt chất (ThanhPhan)
            for word in words:
                if len(word) >= 4 and word not in ["viên", "thuốc", "siro", "hộp", "tuýp"]:
                    matched = db.query(Thuoc).filter(Thuoc.ThanhPhan.ilike(f"%{word}%")).first()
                    if matched:
                        return matched

        return None
