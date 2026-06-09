"""
Interaction Service - Kiểm tra tương tác thuốc chéo cho các mặt hàng trong giỏ hàng.
"""
import json
from sqlalchemy.orm import Session
from app.models import Thuoc
from app.core.gemini import generate_text

# Helper to normalize active ingredients
def normalize_ingredients(ingredients_str: str) -> set[str]:
    if not ingredients_str:
        return set()
    normalized = set()
    s = ingredients_str.lower()
    
    # Map of keywords to standardized ingredient names
    mapping = {
        "paracetamol": "paracetamol",
        "acetaminophen": "paracetamol",
        "aspirin": "aspirin",
        "acetylsalicylic": "aspirin",
        "meloxicam": "meloxicam",
        "celecoxib": "celecoxib",
        "ibuprofen": "ibuprofen",
        "diclofenac": "diclofenac",
        "naproxen": "naproxen",
        "clopidogrel": "clopidogrel",
        "warfarin": "warfarin",
        "rivaroxaban": "rivaroxaban",
        "apixaban": "apixaban",
        "amoxicillin": "amoxicillin",
        "cephalexin": "cephalexin",
        "cefalexin": "cephalexin",
    }
    for keyword, std_name in mapping.items():
        if keyword in s:
            normalized.add(std_name)
    return normalized

def check_rule_based_interactions(drugs) -> dict | None:
    # Normalize ingredients for each drug
    drug_ingredients = []
    for d in drugs:
        ing_str = d.ThanhPhan or ""
        normalized = normalize_ingredients(ing_str)
        drug_ingredients.append({
            "drug": d,
            "ingredients": normalized
        })
        
    # Check for Paracetamol duplication
    para_drugs = [di for di in drug_ingredients if "paracetamol" in di["ingredients"]]
    if len(para_drugs) > 1:
        names = " và ".join([di["drug"].TenThuoc for di in para_drugs])
        return {
            "severity": "NGUY_HIEM",
            "warning_title": "CẢNH BÁO: Trùng lặp hoạt chất Paracetamol",
            "details": f"### Cảnh báo Quá liều & Ngộ độc\n"
                       f"Giỏ hàng chứa nhiều sản phẩm cùng hoạt chất **Paracetamol** (Acetaminophen):\n"
                       f"- {names}.\n\n"
                       f"**Cơ chế & Hậu quả:** Dùng đồng thời nhiều chế phẩm chứa Paracetamol sẽ tích lũy liều lượng cực kỳ nhanh, dễ dàng vượt quá giới hạn an toàn (4g/ngày đối với người lớn), gây ra ngộ độc gan cấp tính, suy gan không hồi phục hoặc suy thận.\n\n"
                       f"**Lời khuyên lâm sàng:**\n"
                       f"- Dược sĩ cần tư vấn loại bỏ ngay các chế phẩm trùng lặp, chỉ giữ lại một sản phẩm giảm đau hạ sốt phù hợp.\n"
                       f"- Tuyệt đối KHÔNG khuyên bệnh nhân uống cách nhau 2 tiếng để tự giải quyết, vì thuốc vẫn tích lũy trong cơ thể."
        }
        
    # Check for NSAID duplication
    nsaid_list = ["meloxicam", "celecoxib", "ibuprofen", "diclofenac", "naproxen"]
    nsaid_drugs = [di for di in drug_ingredients if any(n in di["ingredients"] for n in nsaid_list)]
    if len(nsaid_drugs) > 1:
        names = ", ".join([di["drug"].TenThuoc for di in nsaid_drugs])
        return {
            "severity": "NGUY_HIEM",
            "warning_title": "CẢNH BÁO NGUY HIỂM: Trùng lặp nhóm giảm đau NSAID",
            "details": f"### Trùng lặp nhóm điều trị (NSAID Duplication)\n"
                       f"Giỏ hàng chứa nhiều sản phẩm thuộc nhóm kháng viêm không steroid (NSAID):\n"
                       f"- {names}.\n\n"
                       f"**Cơ chế & Hậu quả:** Việc kết hợp từ 2 loại NSAID trở lên không làm tăng hiệu quả giảm đau nhưng làm tăng gấp nhiều lần độc tính hệ thống: gây viêm loét dạ dày tá tràng dữ dội, xuất huyết tiêu hóa, suy giảm chức năng thận và tăng huyết áp khó kiểm soát.\n\n"
                       f"**Lời khuyên lâm sàng:**\n"
                       f"- Yêu cầu loại bỏ các NSAID trùng lặp. Chỉ sử dụng tối đa 1 thuốc nhóm NSAID trong một đơn điều trị.\n"
                       f"- Việc giãn cách thời gian uống (uống cách nhau 2-3 tiếng) KHÔNG làm mất tương tác hệ thống này."
        }

    # Check for NSAID + Aspirin
    nsaid_only = [di for di in drug_ingredients if any(n in di["ingredients"] for n in nsaid_list)]
    aspirin_drugs = [di for di in drug_ingredients if "aspirin" in di["ingredients"]]
    
    if len(nsaid_only) >= 1 and len(aspirin_drugs) >= 1:
        nsaid_names = ", ".join([di["drug"].TenThuoc for di in nsaid_only])
        asp_names = ", ".join([di["drug"].TenThuoc for di in aspirin_drugs])
        
        details_md = (
            f"### Tương tác tăng nguy cơ xuất huyết tiêu hóa\n"
            f"Giỏ hàng chứa thuốc kháng viêm NSAID ({nsaid_names}) kết hợp với Aspirin ({asp_names}).\n\n"
            f"| Cặp tương tác | Mức độ cảnh báo | Cơ chế / Hậu quả | Lời khuyên lâm sàng |\n"
            f"| --- | --- | --- | --- |\n"
            f"| NSAID + Aspirin | Trung bình (Moderate) | Cả hai đều ức chế tổng hợp prostaglandin bảo vệ dạ dày, làm tăng mạnh nguy cơ loét và xuất huyết tiêu hóa. Ngoài ra, NSAID có thể cạnh tranh vị trí gắn kết trên tiểu cầu làm giảm hiệu quả ngừa đông máu của Aspirin. | Cân nhắc sử dụng thêm thuốc ức chế bơm proton PPI (Omeprazole, Esomeprazole...) để bảo vệ dạ dày. Theo dõi sát các biểu hiện tiêu hóa. Giãn giờ uống 2-3 tiếng KHÔNG làm mất tương tác hệ thống này. |"
        )
        return {
            "severity": "CANH_BAO",
            "warning_title": "Cảnh báo tương tác: NSAID + Aspirin (Mức trung bình)",
            "details": details_md
        }

    # Check for NSAID + Anticoagulant/Antiplatelet (Clopidogrel, Warfarin, Rivaroxaban, Apixaban)
    anticoag_list = ["clopidogrel", "warfarin", "rivaroxaban", "apixaban"]
    anticoag_drugs = [di for di in drug_ingredients if any(a in di["ingredients"] for a in anticoag_list)]
    
    if len(nsaid_only) >= 1 and len(anticoag_drugs) >= 1:
        nsaid_names = ", ".join([di["drug"].TenThuoc for di in nsaid_only])
        anticoag_names = ", ".join([di["drug"].TenThuoc for di in anticoag_drugs])
        
        details_md = (
            f"### Tương tác xuất huyết nghiêm trọng\n"
            f"Phối hợp thuốc kháng viêm NSAID ({nsaid_names}) và thuốc chống đông/kháng tiểu cầu ({anticoag_names}).\n\n"
            f"| Cặp tương tác | Mức độ cảnh báo | Cơ chế / Hậu quả | Lời khuyên lâm sàng |\n"
            f"| --- | --- | --- | --- |\n"
            f"| NSAID + Chống đông | Cao (Severe) | NSAID vừa gây loét niêm mạc đường tiêu hóa vừa ức chế kết tập tiểu cầu, khi kết hợp với thuốc chống đông máu mạnh sẽ tăng cực độ nguy cơ xuất huyết tiêu hóa và chảy máu nội tạng nguy hiểm tính mạng. | Hạn chế tối đa việc phối hợp trừ khi có chỉ định bắt buộc và giám sát chặt chẽ từ bác sĩ chuyên khoa. Theo dõi sát phân đen, vết bầm tím dưới da. |"
        )
        return {
            "severity": "NGUY_HIEM",
            "warning_title": "CẢNH BÁO NGUY HIỂM: NSAID + Thuốc chống đông/kháng tiểu cầu",
            "details": details_md
        }

    # Check for Aspirin + Anticoagulant/Antiplatelet
    if len(aspirin_drugs) >= 1 and len(anticoag_drugs) >= 1:
        asp_names = ", ".join([di["drug"].TenThuoc for di in aspirin_drugs])
        anticoag_names = ", ".join([di["drug"].TenThuoc for di in anticoag_drugs])
        
        details_md = (
            f"### Tương tác tăng độc tính chống đông kép\n"
            f"Phối hợp Aspirin ({asp_names}) và thuốc chống đông/kháng tiểu cầu ({anticoag_names}).\n\n"
            f"| Cặp tương tác | Mức độ cảnh báo | Cơ chế / Hậu quả | Lời khuyên lâm sàng |\n"
            f"| --- | --- | --- | --- |\n"
            f"| Aspirin + Chống đông kép | Cao (Severe) | Đồng thời ức chế nhiều con đường đông máu, làm tăng nguy cơ xuất huyết lớn lên nhiều lần. | Bắt buộc phải có sự theo dõi của bác sĩ chuyên khoa. Khuyên bệnh nhân báo ngay cho cơ sở y tế nếu có chảy máu kéo dài hoặc bầm tím bất thường. |"
        )
        return {
            "severity": "NGUY_HIEM",
            "warning_title": "CẢNH BÁO NGUY HIỂM: Tương tác chống đông kép",
            "details": details_md
        }
        
    return None

class InteractionService:
    """Kiểm tra và cảnh báo tương tác thuốc tự động dựa trên thành phần hoạt chất."""

    def check_interaction(self, medicine_ids: list[int], db: Session) -> dict:
        """
        Nhận danh sách ID thuốc -> Truy vấn thành phần hoạt chất -> Gửi LLM kiểm tra chéo.
        """
        if not medicine_ids or len(medicine_ids) <= 1:
            return {
                "severity": "AN_TOAN",
                "warning_title": "Đủ điều kiện an toàn",
                "details": "Chưa có đủ số lượng thuốc trong giỏ hàng (cần ít nhất 2 loại thuốc trở lên) để thực hiện kiểm tra tương tác chéo."
            }

        # 1. Truy vấn thông tin hoạt chất của các thuốc trong DB
        drugs = db.query(Thuoc).filter(Thuoc.ID.in_(medicine_ids)).all()
        
        if len(drugs) <= 1:
            return {
                "severity": "AN_TOAN",
                "warning_title": "Đủ điều kiện an toàn",
                "details": "Không tìm thấy đủ thông tin thuốc trong cơ sở dữ liệu."
            }

        # 1.5. Kiểm tra bằng quy tắc cứng (Rule-based check) trước tiên để đảm bảo độ chính xác y khoa tuyệt đối
        rule_report = check_rule_based_interactions(drugs)
        if rule_report:
            print("🛡️ Kích hoạt cảnh báo bằng quy tắc lâm sàng cứng (Rule-based check).")
            return rule_report

        # Tạo danh sách hoạt chất và tên thuốc làm context cho AI
        drug_contexts = []
        for d in drugs:
            ingredients = d.ThanhPhan or "Không rõ hoạt chất"
            drug_contexts.append(f"- {d.TenThuoc} (Hoạt chất chính: {ingredients})")
            
        drug_list_str = "\n".join(drug_contexts)

        # 2. Xây dựng prompt kiểm tra chéo qua Gemini
        prompt = f"""Bạn là một Dược sĩ lâm sàng cao cấp chuyên phân tích tương tác thuốc chéo dựa trên bằng chứng Dược lý học lâm sàng thực chứng (Evidence-based pharmacology).
Nhiệm vụ: Hãy kiểm tra danh sách các thuốc đang được bán chung trong hóa đơn dưới đây và phân tích xem có bất kỳ tương tác thuốc chéo có hại (drug-drug interaction) hoặc trùng lặp nhóm thuốc trị liệu nào thực sự có ý nghĩa lâm sàng hay không.

Danh sách thuốc và hoạt chất trong giỏ hàng:
{drug_list_str}

Hãy đưa ra báo cáo phân tích theo mẫu JSON chính xác dưới đây.

YÊU CẦU ĐỘC LẬP & CHÍNH XÁC Y KHOA (BẮT BUỘC):
1. KHÔNG ĐƯỢC TỰ BỊA ĐẶT (hallucinate) cơ chế hoặc tác dụng dược lý không có thật:
   - Paracetamol (Acetaminophen) KHÔNG phải là thuốc lợi tiểu, KHÔNG làm tăng lượng nước tiểu hay làm giảm tác dụng của NSAIDs (Meloxicam, Celecoxib, Ibuprofen...) theo cơ chế này.
   - Paracetamol phối hợp với một thuốc nhóm NSAID (như Meloxicam, Celecoxib, Ibuprofen...) là sự phối hợp giảm đau thông thường và an toàn khi dùng đúng liều, KHÔNG có tương tác có hại nghiêm trọng. Do đó nếu chỉ có Paracetamol + 1 loại NSAID, hãy đánh giá là "AN_TOAN" và ghi rõ đây là phối hợp giảm đau hợp lý, không cần cách giờ uống.
2. CẢNH BÁO TRÙNG LẶP HOẠT CHẤT:
   - Nếu giỏ hàng chứa nhiều sản phẩm có cùng hoạt chất (ví dụ nhiều loại biệt dược cùng chứa Paracetamol/Acetaminophen), hãy đánh giá mức độ "NGUY_HIEM" hoặc "CANH_BAO" do nguy cơ quá liều, ngộ độc (ví dụ suy gan cấp do quá liều Paracetamol). 
   - Khuyên dược sĩ phải giảm số lượng hoặc bỏ bớt sản phẩm trùng lặp. KHÔNG ĐƯỢC khuyên bệnh nhân "uống cách nhau 2 tiếng" đối với các thuốc trùng hoạt chất vì chất thuốc vẫn tích lũy trong cơ thể gây độc.
3. CẢNH BÁO TƯƠNG TÁC NSAID + NSAID HOẶC NSAID + THUỐC CHỐNG ĐÔNG:
   - Dùng chung nhiều thuốc nhóm NSAID (ví dụ Meloxicam + Celecoxib) hoặc NSAID + Aspirin/Thuốc chống đông: làm tăng nghiêm trọng nguy cơ viêm loét dạ dày, xuất huyết tiêu hóa, tổn thương thận.
   - BẮT BUỘC ghi rõ: việc khuyên "uống cách nhau 2-3 tiếng" KHÔNG làm mất tương tác hệ thống này do thời gian tác dụng của thuốc kéo dài nhiều giờ đến nhiều ngày. Khuyến cáo dược sĩ thay đổi đơn thuốc hoặc đề xuất dùng kèm thuốc bảo vệ dạ dày (PPI như Omeprazole/Esomeprazole) nếu bắt buộc phải dùng chung.

Yêu cầu phân tích đầu ra:
1. severity: Mức độ nguy hiểm của tương tác chéo, chỉ được chọn 1 trong 3 nhãn sau:
   - "AN_TOAN": Các thuốc hoàn toàn có thể uống chung, không có tương tác có hại đáng kể.
   - "CANH_BAO": Có tương tác nhẹ hoặc vừa phải, hoặc có sự trùng lặp tác dụng nhóm thuốc ở mức nhẹ cần lưu ý.
   - "NGUY_HIEM": Có tương tác thuốc nghiêm trọng, đối kháng mạnh hoặc tăng độc tính nguy hiểm (suy gan, suy thận, chảy máu dạ dày, xuất huyết). Khuyến cáo dược sĩ KHÔNG kê đơn chung hoặc khuyên nên thay đổi thuốc khác.
2. warning_title: Một tiêu đề cảnh báo ngắn gọn (Ví dụ: "Phát hiện tương tác mức độ vừa", "An toàn khi sử dụng", "CẢNH BÁO: Trùng lặp hoạt chất nghiêm trọng").
3. details: Đoạn văn phân tích chi tiết bằng tiếng Việt, định dạng Markdown (có thể xuất bảng phân tích nếu có nhiều cặp thuốc tương tác).

QUY TẮC BẮT BUỘC: Chỉ trả về duy nhất chuỗi JSON hợp lệ theo cấu trúc bên dưới, không bọc trong markdown codeblock ```json, không giải thích gì thêm ngoài JSON.

Cấu trúc JSON đầu ra:
{{
  "severity": "AN_TOAN" | "CANH_BAO" | "NGUY_HIEM",
  "warning_title": "...",
  "details": "..."
}}"""

        try:
            raw_result = generate_text(prompt, temperature=0.1, json_format=True)
            
            # Kiểm tra nếu chưa cấu hình API Key hoặc lỗi kết nối
            if "Chưa cấu hình API Key" in raw_result or not raw_result:
                return {
                    "severity": "CANH_BAO",
                    "warning_title": "Chưa cấu hình Gemini API Key",
                    "details": "Hệ thống chưa được cấu hình API Key để kiểm tra tự động. Vui lòng nhập GOOGLE_API_KEY vào file `.env` ở thư mục backend để kích hoạt."
                }

            # Làm sạch codeblock
            cleaned_json = raw_result.replace("```json", "").replace("```", "").strip()
            
            # Parse JSON
            result = json.loads(cleaned_json)
            return result
        except Exception as e:
            print(f"❌ Lỗi kiểm tra tương tác thuốc: {e}")
            return {
                "severity": "CANH_BAO",
                "warning_title": "Lỗi phân tích hệ thống",
                "details": f"Không thể thực hiện kiểm tra tự động do lỗi kết nối AI: {e}. Vui lòng kiểm tra kỹ đơn thuốc thủ công."
            }
