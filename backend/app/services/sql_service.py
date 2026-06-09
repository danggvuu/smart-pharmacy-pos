"""
SQL Service - Tra cứu cơ sở dữ liệu nhà thuốc bằng ngôn ngữ tự nhiên (Text-to-SQL).
Chạy trên SQLite.
"""
import re
import time
from sqlalchemy import text
from app.database import SessionLocal
from app.core.gemini import generate_text
from app.config import SQL_MAX_ROWS

# ── SQLite Database Schema ──────────────────────────────────────────
DB_SCHEMA = """
Bạn có 4 bảng SQLite dưới đây:

1. Thuoc (Quản lý kho hàng & danh mục thuốc):
   - ID (INTEGER, Primary Key, tự tăng)
   - SKU (VARCHAR, mã duy nhất của thuốc, ví dụ: '00032865')
   - TenThuoc (VARCHAR, tên thuốc, ví dụ: 'PARACETAMOL STADA 500MG')
   - TenWeb (VARCHAR, mô tả đầy đủ)
   - ThanhPhan (VARCHAR, hoạt chất chính, ví dụ: 'Paracetamol 500mg')
   - HangSanXuat (VARCHAR, hãng dược, ví dụ: 'Stada', 'DHG')
   - QuyCach (VARCHAR, quy cách đóng gói, ví dụ: 'Hộp 10 vỉ x 10 viên')
   - DangBaoChe (VARCHAR, ví dụ: 'Viên nén', 'Siro')
   - GiaBan (INTEGER, giá bán lẻ đơn vị nhỏ nhất, ví dụ: 500)
   - DonViTinh (VARCHAR, ví dụ: 'Viên', 'Hộp')
   - DanhMuc (VARCHAR, nhóm điều trị, ví dụ: 'Thuốc giảm đau, hạ sốt')
   - SoLuongTon (INTEGER, số lượng tồn trong kho, ví dụ: 100)
   - DaBan (INTEGER, số lượng đã bán lẻ, ví dụ: 5)

2. DonHang (Hóa đơn bán hàng):
   - ID (INTEGER, Primary Key, tự tăng)
   - MaDonHang (VARCHAR, mã duy nhất dạng 'DH00001', 'DH00002'...)
   - TenKhachHang (VARCHAR, mặc định là 'Khách vãng lai')
   - TongTien (INTEGER, tổng số tiền của đơn hàng)
   - NgayTao (DATETIME, ngày bán hàng)

3. ChiTietDonHang (Chi tiết sản phẩm của hóa đơn):
   - ID (INTEGER, Primary Key, tự tăng)
   - DonHangID (INTEGER, Foreign Key -> DonHang.ID)
   - ThuocID (INTEGER, Foreign Key -> Thuoc.ID)
   - SoLuong (INTEGER, số lượng mua)
   - GiaBanLucMua (INTEGER, giá bán thực tế lúc mua)

4. DonThuoc (Lịch sử quét đơn thuốc bằng AI):
   - ID (INTEGER, Primary Key, tự tăng)
   - TenKhachHang (VARCHAR, họ tên bệnh nhân trong đơn)
   - TenBacSi (VARCHAR, tên bác sĩ kê đơn)
   - DuongDanAnh (VARCHAR, đường dẫn file ảnh)
   - KetQuaAI (VARCHAR, chuỗi JSON thô từ AI)
   - NgayQuet (DATETIME, thời gian quét)

Mối quan hệ:
- DonHang.ID = ChiTietDonHang.DonHangID (1-N)
- Thuoc.ID = ChiTietDonHang.ThuocID (1-N)
"""

# Các từ khóa bị cấm để đảm bảo bảo mật cơ sở dữ liệu
BLOCKED_KEYWORDS = [
    "INSERT", "UPDATE", "DELETE", "DROP", "ALTER", "CREATE",
    "TRUNCATE", "REPLACE", "GRANT", "REVOKE", "ATTACH", "DETACH"
]

class SqlService:
    """Hỗ trợ Dược sĩ tra cứu cơ sở dữ liệu bằng ngôn ngữ tự nhiên thông qua SQLite."""

    def query(self, question: str) -> dict:
        """
        Xử lý câu hỏi tự nhiên -> sinh SQL -> execute -> trả kết quả định dạng dễ đọc.
        """
        start_time = time.time()
        
        # BƯỚC 1: SINH SQL SELECT SQLite
        sql_query = self._generate_sql(question)
        if not sql_query:
            return {
                "answer": "Không thể tạo câu truy vấn từ câu hỏi này.",
                "sql": "",
                "row_count": 0
            }

        # BƯỚC 2: KIỂM TRA TÍNH AN TOÀN (SELECT ONLY)
        is_safe, error_msg = self._validate_sql(sql_query)
        if not is_safe:
            return {
                "answer": f"Truy vấn bị chặn vì lý do bảo mật: {error_msg}",
                "sql": sql_query,
                "row_count": 0
            }

        # BƯỚC 3: THỰC THI TRÊN SQLITE DB
        try:
            rows, columns = self._execute_sql(sql_query)
        except Exception as e:
            return {
                "answer": f"Lỗi khi truy vấn cơ sở dữ liệu: {e}",
                "sql": sql_query,
                "row_count": 0
            }

        # BƯỚC 4: ĐỊNH DẠNG KẾT QUẢ
        answer = self._format_results(question, rows, columns)
        
        return {
            "answer": answer,
            "sql": sql_query,
            "row_count": len(rows)
        }

    def _generate_sql(self, question: str) -> str:
        """Sử dụng Gemini sinh SQL SELECT SQLite."""
        prompt = f"""Bạn là chuyên gia cơ sở dữ liệu SQLite chuyên viết truy vấn SELECT.
Nhiệm vụ: Dựa vào sơ đồ database dưới đây, hãy sinh 1 câu lệnh SQLite SELECT duy nhất để trả lời câu hỏi.

{DB_SCHEMA}

QUY TẮC BẮT BUỘC:
1. Chỉ viết duy nhất câu lệnh SELECT, KHÔNG BAO GIỜ viết INSERT, UPDATE, DELETE, DROP...
2. Luôn sử dụng LIMIT để giới hạn kết quả tối đa {SQL_MAX_ROWS} dòng (không dùng TOP, SQLite chỉ hỗ trợ LIMIT).
3. Tìm kiếm chuỗi gần đúng thì dùng LIKE và bọc ký tự % (ví dụ: TenThuoc LIKE '%Panadol%').
4. Để tìm kiếm tiếng Việt không dấu hoặc có dấu chính xác, dùng LIKE.
5. Khi truy vấn doanh thu, sử dụng SUM(TongTien) từ bảng DonHang.
6. Kết quả chỉ trả về duy nhất câu lệnh SQL thô (RAW SQL), không bọc trong markdown codeblock ```sql ```, không giải thích gì thêm.

Câu hỏi của dược sĩ: "{question}"

SQLite SELECT:"""

        try:
            sql = generate_text(prompt, temperature=0.1)
            # Dọn dẹp markdown
            sql = sql.replace("```sql", "").replace("```", "").strip()
            # Lấy dòng đầu tiên nếu LLM trả thêm text
            sql = sql.split("\n")[0].strip()
            # Bỏ dấu chấm phẩy ở cuối nếu có
            if sql.endswith(";"):
                sql = sql[:-1]
            return sql
        except Exception as e:
            print(f"❌ Lỗi sinh SQL: {e}")
            return ""

    def _validate_sql(self, sql: str) -> tuple[bool, str]:
        """Validate đảm bảo câu lệnh SQL chỉ đọc (SELECT) và an toàn."""
        sql_upper = sql.upper().strip()

        if not sql_upper.startswith("SELECT"):
            return False, "Chỉ cho phép thực thi câu lệnh bắt đầu bằng SELECT."

        for keyword in BLOCKED_KEYWORDS:
            pattern = r'\b' + keyword + r'\b'
            if re.search(pattern, sql_upper):
                return False, f"Câu lệnh chứa từ khóa nguy hiểm bị cấm: {keyword}"

        # Ngăn chặn nhiều câu lệnh cùng lúc
        if ";" in sql:
            return False, "Không được phép thực hiện multi-statements (nhiều câu lệnh cách nhau bằng dấu chấm phẩy)."

        return True, ""

    def _execute_sql(self, sql: str) -> tuple[list[dict], list[str]]:
        """Thực thi câu SQL trên SQLite DB."""
        db = SessionLocal()
        try:
            result = db.execute(text(sql))
            columns = list(result.keys())
            rows = [dict(zip(columns, row)) for row in result.fetchall()]
            return rows, columns
        finally:
            db.close()

    def _format_results(self, question: str, rows: list[dict], columns: list[str]) -> str:
        """Định dạng kết quả trả về từ database thành câu trả lời tiếng Việt tự nhiên."""
        if not rows:
            return "Không tìm thấy dữ liệu hoặc báo cáo phù hợp trong hệ thống nhà thuốc."

        # Chuyển đổi dữ liệu bảng thành dạng text để nạp làm ngữ cảnh cho LLM
        rows_text = ""
        for i, row in enumerate(rows[:SQL_MAX_ROWS], 1):
            row_str = " | ".join(f"{col}: {val}" for col, val in row.items() if val is not None)
            rows_text += f"{i}. {row_str}\n"

        prompt = f"""Dữ liệu thô vừa truy vấn được từ hệ thống nhà thuốc:

{rows_text}

Câu hỏi gốc của Dược sĩ: "{question}"

Hãy trả lời câu hỏi của dược sĩ một cách lịch sự, ngắn gọn và rõ ràng dựa trên dữ liệu trên. 
- Hãy định dạng kết quả dưới dạng Markdown đẹp mắt (bảng hoặc danh sách gạch đầu dòng) để dược sĩ dễ theo dõi.
- Tính toán tổng kết hoặc tóm tắt nếu cần thiết (ví dụ: tổng doanh thu, tổng số lượng thuốc).
- Trả lời bằng tiếng Việt chuyên nghiệp.
Tổng số kết quả truy vấn được: {len(rows)} bản ghi."""

        try:
            answer = generate_text(prompt, temperature=0.3)
            return answer
        except Exception as e:
            # Fallback nếu gọi LLM lỗi thì in trực tiếp bảng thô
            print(f"❌ Lỗi định dạng kết quả: {e}")
            return f"Hệ thống tìm thấy {len(rows)} kết quả:\n\n{rows_text}"
