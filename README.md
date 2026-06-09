# 💊 Smart Pharmacy POS & AI Copilot (Hệ thống Quản lý Bán lẻ & Trợ lý AI Nhà thuốc)

[English Version Below](#english-version)

Hệ thống quản lý nhà thuốc toàn diện (Full-stack Pharmacy POS) tích hợp **Trợ lý AI chuyên dụng (AI Copilot)** hỗ trợ dược sĩ tra cứu báo cáo, kiểm tra tương tác thuốc chéo, và số hóa đơn thuốc từ ảnh chụp.

---

## 🏗️ Kiến Trúc Hệ Thống & AI Pipeline (Luồng Xử Lý AI)

Hệ thống sử dụng mô hình **Modular AI Agent (RAG + Text-to-SQL)**. Khi người dùng nhập câu hỏi vào ô chat, backend FastAPI không gửi trực tiếp sang LLM mà đi qua một luồng xử lý nghiêm ngặt được tối ưu hóa như sau:

```mermaid
graph TD
    User([Dược sĩ / Khách hàng]) -->|Hỏi câu hỏi tự nhiên| FE[React Frontend]
    FE -->|SSE Connection| BE[FastAPI API /api/chat]
    
    subgraph AI Pipeline Graph
        BE -->|1. Phân loại ý định| Router[Router Service]
        Router -->|Intent Classifier| Intent{Ý định của câu hỏi?}
        
        %% Luồng Structured CSDL
        Intent -->|PHARMACY_SQL| SQL_Gen[SQL Service - Dịch Text-to-SQL]
        SQL_Gen -->|Sinh SQL SELECT| SQL_Val{Kiểm tra SQL An Toàn?}
        SQL_Val -->|Không an toàn| Blocked[Chặn & Báo lỗi bảo mật]
        SQL_Val -->|Hợp lệ| SQLite[(SQLite Database)]
        SQLite -->|Lấy dữ liệu thô| LLM_Format[LLM Định dạng kết quả]
        
        %% Luồng Hỏi đáp Dược lý
        Intent -->|DRUG_QA| RAG_Query[RAG - Tìm kiếm ngữ cảnh trong kho]
        RAG_Query -->|Lấy thông tin hoạt chất| LLM_Consult[LLM Tư vấn Dược lý Lâm sàng]
        
        %% Luồng Trò chuyện chung
        Intent -->|GENERAL| LLM_General[LLM Trò chuyện thông dụng]
    end

    LLM_Format -->|Streaming từng Token| StreamOut[SSE Stream Generator]
    LLM_Consult -->|Streaming từng Token| StreamOut
    LLM_General -->|Streaming từng Token| StreamOut
    
    StreamOut -->|Cập nhật đồ thị Realtime| FE
```

### 1. Phân Luồng Ý Định (Query Routing)
*   **Mô tả**: Khi nhận câu hỏi, [router_service.py](file:///backend/app/services/router_service.py) sử dụng Gemini (`temperature=0.1`) để phân loại câu hỏi thành 3 nhóm:
    *   `PHARMACY_SQL`: Các câu hỏi cần tra cứu số liệu cụ thể trong database (doanh thu, tồn kho, tìm hóa đơn).
    *   `DRUG_QA`: Các câu hỏi tư vấn dược lý, cách dùng thuốc, hoạt chất.
    *   `GENERAL`: Chào hỏi, nói chuyện phiếm.
*   **Lợi ích**: Tối ưu hóa chi phí gọi API và tăng tốc độ xử lý bằng cách phân phối đúng luồng logic chuyên biệt.

### 2. Luồng Xử Lý Dữ Liệu Có Cấu Trúc (Safe Text-to-SQL Pipeline)
*   **Bước 1**: Nhận câu hỏi tự nhiên $\rightarrow$ Gửi sang [sql_service.py](file:///backend/app/services/sql_service.py) để sinh duy nhất 1 câu truy vấn SQLite `SELECT`.
*   **Bước 2 (Security Guardrails)**: Chạy qua bộ kiểm tra an toàn:
    *   *Chỉ đọc (Read-Only)*: Câu lệnh bắt đầu bằng `SELECT`.
    *   *Chặn phá hoại*: Từ chối thực thi nếu chứa từ khóa cấm (`DROP`, `DELETE`, `UPDATE`, `INSERT`...).
    *   *SQL Injection Protection*: Chặn ký tự phân tách câu lệnh `;`.
    *   *Giới hạn tài nguyên*: Ép mệnh đề `LIMIT 100` ở cuối để bảo vệ RAM hệ thống.
*   **Bước 3**: Thực thi câu lệnh an toàn trên SQLite DB $\rightarrow$ Trả về dữ liệu thô.
*   **Bước 4**: Gửi dữ liệu thô kèm câu hỏi gốc sang LLM để biên soạn thành câu trả lời tiếng Việt tự nhiên dạng bảng hoặc danh sách.

### 3. Luồng Hỏi Đáp Y Khoa (Modular RAG Pipeline)
*   **Bước 1**: Nhận câu hỏi tư vấn thuốc $\rightarrow$ Tách từ khóa chính để truy vấn nhanh danh mục thuốc liên quan trong SQLite.
*   **Bước 2**: Rút trích thông tin mô tả chi tiết của thuốc gồm: `ThanhPhan` (hoạt chất), `DangBaoChe`, `QuyCach` để làm ngữ cảnh (Context).
*   **Bước 3**: Gửi prompt kèm ngữ cảnh thực tế của cửa hàng sang LLM để trả lời chính xác, tránh việc LLM bị ảo giác (hallucination) khuyên dùng các loại thuốc không có trong kho.

### 4. Cơ Chế Realtime Streaming (SSE - Server-Sent Events)
*   Thay vì để người dùng chờ đợi trong im lặng, backend sử dụng giao thức **SSE (Server-Sent Events)** bắn ra các event payload dạng:
    *   `data: {"step": "triage_start"}` $\rightarrow$ Giao diện sáng nút ý định.
    *   `data: {"step": "sql_done", "sql": "..."}` $\rightarrow$ Giao diện tự động hiện khung code SQL đang chạy.
    *   `data: {"step": "complete", "answer": "..."}` $\rightarrow$ Trả ra câu trả lời cuối cùng.
*   Điều này giúp tăng tối đa trải nghiệm người dùng (UX) và giúp dược sĩ hiểu rõ AI đang suy luận như thế nào.

---

## 🌟 Các Tính Năng Cốt Lõi Khác

### 1. Bán Hàng Tại Quầy (POS Desk)
*   **Điều chỉnh giá linh hoạt**: Cho phép dược sĩ sửa giá trực tiếp trên từng sản phẩm trong giỏ hàng (`GiaBanCustom`). Hệ thống tự động tính toán lại hóa đơn và lưu thông tin giá bán thực tế (`GiaBanLucMua`) vào cơ sở dữ liệu.
*   **Quy đổi đơn vị tự động**: Tự động bóc tách quy cách đóng gói (ví dụ: *Hộp 10 vỉ x 10 viên*) bằng Regex để tính toán đơn giá tương ứng khi bán theo Vỉ hoặc Viên, đồng thời trừ kho chính xác theo đơn vị nhỏ nhất (viên).

### 2. Cảnh báo tương tác thuốc lai ghép (Hybrid Safety Checker)
*   *Lớp 1 (Rule-based)*: Code cứng so khớp hoạt chất để phát hiện ngay lập tức các tương tác nguy hiểm tính mạng (quá liều Paracetamol, dùng chồng chéo NSAIDs, phối hợp NSAID + Thuốc chống đông máu).
*   *Lớp 2 (LLM-based)*: Sử dụng Gemini để tư vấn thêm về các tương tác phụ và cách hướng dẫn bệnh nhân.

### 3. Số hóa đơn thuốc (Prescription OCR)
*   Sử dụng Gemini Vision phân tích ảnh chụp đơn thuốc của bác sĩ, bóc tách thông tin bệnh nhân/bác sĩ/danh sách thuốc và tự động ánh xạ (map) với SKU thực tế trong kho hàng.

### 4. Redis/In-Memory Caching & Test Suite
*   Cache các dữ liệu thống kê Dashboard ít thay đổi. Tự động giải phóng cache (Cache Invalidation) khi có thay đổi dữ liệu.
*   Bộ Test tự động hoàn chỉnh: PyTest (Backend) và Jest (Frontend).

---

## 🛠️ Công Nghệ Sử Dụng

*   **Backend**: FastAPI, SQLAlchemy (SQLite), Redis Caching, Google GenAI SDK (Gemini API).
*   **Frontend**: React.js (Vite), Vanilla CSS, Lucide Icons.
*   **Kiểm thử**: PyTest (Backend), Jest/Node assertions (Frontend).

---

## 🚀 Hướng Dẫn Cài Đặt & Chạy Dự Án

### 1. Cấu hình Backend
Di chuyển vào thư mục backend, tạo môi trường ảo và cài đặt thư viện:
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Tạo file `.env` từ file `.env.example` và cấu hình API Key của bạn:
```env
GOOGLE_API_KEY=your_gemini_api_key_here
```

Khởi tạo cơ sở dữ liệu SQLite và import dữ liệu mẫu (1327 sản phẩm dược phẩm):
```bash
python3 import_data.py
```

Khởi chạy server FastAPI:
```bash
python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 2. Cấu hình Frontend
Di chuyển vào thư mục frontend và khởi chạy:
```bash
cd ../frontend
npm install
npm run dev
```
Giao diện sẽ chạy tại địa chỉ: `http://localhost:5173`.

### 3. Chạy Kiểm Thử (Tests)
*   **Backend tests (PyTest)**:
    ```bash
    PYTHONPATH=. pytest tests/test_api.py
    ```
*   **Frontend tests (Node.js)**:
    ```bash
    node src/utils/cartUtils.test.js
    ```

---

<a name="english-version"></a>

# 💊 Smart Pharmacy POS & AI Copilot

A comprehensive, full-stack pharmacy management system (POS) integrated with a **specialized AI Copilot** designed to assist pharmacists with real-time sales price overrides, natural language database queries, clinical safety alerts, and handwritten prescription scanning (OCR).

## 🏗️ AI Pipeline Architecture

The system uses a **Modular AI Agent (RAG + Text-to-SQL)** approach. When a query is received, it follows a strict sequence of execution steps:

1.  **Intent Routing**: Classifies queries using Gemini (`temperature=0.1`) into `PHARMACY_SQL`, `DRUG_QA`, or `GENERAL` for optimized processing.
2.  **Safe Text-to-SQL**:
    *   Translates natural language to SQLite `SELECT` statements.
    *   Enforces security guardrails: Read-Only restriction (`SELECT` only), blocks query modifications (`DROP`, `DELETE`...), limits output records (`LIMIT 100`), and bars multiple statements (`;`).
    *   Executes on SQLite database, and hands the raw output back to the LLM to format into Markdown tables.
3.  **Modular RAG**:
    *   Extracts key medicine terms from the user query.
    *   Queries local SQLite databases to fetch matching drug specifications (`ThanhPhan`, `DangBaoChe`...).
    *   Feeds retrieved local database rows as context to Gemini, avoiding hallucinations.
4.  **Real-time Streaming (SSE)**:
    *   Server-Sent Events (SSE) stream the pipeline execution states (`triage_start`, `sql_done`, `complete`) to render a visual pipeline graph on the frontend, improving transparency.

## 🚀 Quick Start
1.  **Backend Setup**:
    ```bash
    cd backend
    python3 -m venv venv && source venv/bin/activate
    pip install -r requirements.txt
    python3 import_data.py
    python3 -m uvicorn app.main:app --reload
    ```
2.  **Frontend Setup**:
    ```bash
    cd frontend
    npm install
    npm run dev
    ```
3.  **Running Tests**:
    *   Backend: `PYTHONPATH=. pytest tests/test_api.py`
    *   Frontend: `node src/utils/cartUtils.test.js`
