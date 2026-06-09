"""
Router Service - Phân loại câu hỏi của dược sĩ thành các Intent tương ứng.
"""
from app.core.gemini import generate_text

class RouterService:
    """
    Phân loại câu hỏi thành các nhóm xử lý chuyên biệt:
    - DRUG_QA: Hỏi về kiến thức y dược, tác dụng phụ, cách dùng thuốc.
    - PHARMACY_SQL: Hỏi thông tin trong database (số lượng tồn kho, doanh thu, hóa đơn).
    - GENERAL: Chào hỏi, trò chuyện bình thường.
    """

    def classify(self, question: str) -> str:
        prompt = f"""Bạn là Trợ lý phân loại ý định (Intent Classifier) cho hệ thống Nhà thuốc Thông minh.
Nhiệm vụ của bạn là phân loại câu hỏi đầu vào của người dùng (dược sĩ hoặc khách hàng) thành một trong ba nhãn sau:

1. PHARMACY_SQL: Các câu hỏi cần tra cứu trực tiếp trong cơ sở dữ liệu của nhà thuốc như:
   - Tra cứu doanh thu, hóa đơn (Ví dụ: "Hôm nay bán được bao nhiêu tiền?", "Tìm hóa đơn ngày hôm qua", "Hóa đơn DH0001 tổng cộng bao nhiêu?")
   - Tra cứu kho hàng, tồn kho, bán chạy (Ví dụ: "Thuốc Panadol còn bao nhiêu hộp?", "Có loại thuốc nào sắp hết hàng không?", "Loại thuốc nào bán chạy nhất?")
   - Tra cứu thông tin cơ bản về giá cả của thuốc trong kho (Ví dụ: "Thuốc ho Prospan giá bao nhiêu?")

2. DRUG_QA: Các câu hỏi tư vấn về kiến thức y dược, chuyên môn y khoa mà không liên quan đến số liệu cụ thể trong kho hay doanh thu của cửa hàng, ví dụ:
   - Cách dùng thuốc, liều lượng (Ví dụ: "Thuốc Panadol uống thế nào?", "Trẻ em 3 tuổi có uống được siro ho Prospan không?")
   - Tác dụng phụ, tương tác thuốc (Ví dụ: "Uống thuốc amoxicillin có bị dị ứng không?", "Có dùng chung paracetamol với ibuprofen được không?")
   - Gợi ý điều trị bệnh (Ví dụ: "Bị ho khan uống thuốc gì?", "Triệu chứng đau dạ dày nên uống thuốc nào?")

3. GENERAL: Chào hỏi, tự giới thiệu, cảm ơn hoặc các câu hỏi không liên quan đến nhà thuốc hay y học:
   - Ví dụ: "Xin chào", "Bạn là ai?", "Thời tiết hôm nay thế nào?", "Cảm ơn bạn nhé".

QUY TẮC BẮT BUỘC: Chỉ trả về duy nhất tên nhãn (PHARMACY_SQL hoặc DRUG_QA hoặc GENERAL), không giải thích gì thêm.

---
Ví dụ phân loại:
Câu hỏi: "Doanh thu tháng này thế nào?" -> PHARMACY_SQL
Câu hỏi: "Thuốc Gaviscon có tác dụng phụ gì không?" -> DRUG_QA
Câu hỏi: "Xin chào bạn nhé" -> GENERAL
Câu hỏi: "Tìm cho tôi các loại thuốc sắp hết hàng trong kho" -> PHARMACY_SQL
Câu hỏi: "Bị cảm cúm nên uống Decolgen như thế nào?" -> DRUG_QA
---

Câu hỏi cần phân loại: "{question}"
Nhãn:"""

        try:
            intent = generate_text(prompt, temperature=0.1)
            intent = intent.strip().upper()
            
            # Đảm bảo kết quả chuẩn
            if "PHARMACY_SQL" in intent:
                return "PHARMACY_SQL"
            elif "DRUG_QA" in intent:
                return "DRUG_QA"
            else:
                return "GENERAL"
        except Exception as e:
            print(f"❌ Lỗi phân loại intent: {e}")
            return "GENERAL"
