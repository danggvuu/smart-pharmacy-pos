# 💊 Smart Pharmacy POS & AI Copilot (Hệ thống Quản lý Bán lẻ & Trợ lý AI Nhà thuốc)

[English Version Below](#english-version)

Hệ thống quản lý nhà thuốc toàn diện (Full-stack Pharmacy POS) tích hợp **Trợ lý AI chuyên dụng (AI Copilot)** hỗ trợ dược sĩ tra cứu báo cáo, kiểm tra tương tác thuốc chéo, và số hóa đơn thuốc từ ảnh chụp.

---

## 🌟 Các Tính Năng Cốt Lõi

### 1. Bán Hàng Tại Quầy (POS Desk)
*   **Điều chỉnh giá linh hoạt**: Cho phép dược sĩ sửa giá trực tiếp trên từng sản phẩm trong giỏ hàng (`GiaBanCustom`). Hệ thống tự động tính toán lại hóa đơn và lưu thông tin giá bán thực tế (`GiaBanLucMua`) vào cơ sở dữ liệu.
*   **Quy đổi đơn vị tự động**: Tự động bóc tách quy cách đóng gói (ví dụ: *Hộp 10 vỉ x 10 viên*) bằng Regex để tính toán đơn giá tương ứng khi bán theo Vỉ hoặc Viên, đồng thời trừ kho chính xác theo đơn vị nhỏ nhất (viên).

### 2. Trợ Lý Dược Sĩ AI (SSE Chatbot)
*   **Phân luồng ý định (Query Routing)**: Tự động phân loại câu hỏi của dược sĩ thành các luồng xử lý chuyên biệt (`PHARMACY_SQL` để tra cứu số liệu, `DRUG_QA` để tư vấn dược lý, `GENERAL` để hội thoại thông thường).
*   **Dịch ngôn ngữ tự nhiên sang SQL (Text-to-SQL)**: Tra cứu kho hàng, doanh thu trực tiếp bằng câu hỏi tự nhiên. Tích hợp các lớp bảo mật nghiêm ngặt (chỉ cho phép `SELECT`, chặn ký tự `;` gây SQL Injection, và ép `LIMIT` bảo vệ tài nguyên).
*   **Cảnh báo tương tác thuốc lai ghép (Hybrid Safety Checker)**:
    *   *Lớp 1 (Rule-based)*: Code cứng so khớp hoạt chất để phát hiện ngay lập tức các tương tác nguy hiểm tính mạng (quá liều Paracetamol, dùng chồng chéo NSAIDs, phối hợp NSAID + Thuốc chống đông máu).
    *   *Lớp 2 (LLM-based)*: Sử dụng Gemini để tư vấn thêm về các tương tác phụ và cách hướng dẫn bệnh nhân.
*   **Số hóa đơn thuốc (Prescription OCR)**: Sử dụng Gemini Vision phân tích ảnh chụp đơn thuốc của bác sĩ, bóc tách thông tin bệnh nhân/bác sĩ/danh sách thuốc và tự động ánh xạ (map) với SKU thực tế trong kho hàng.
*   **Đồ thị luồng suy luận thời gian thực**: Sử dụng giao thức **Server-Sent Events (SSE)** để hiển thị trực quan các bước xử lý của AI trên giao diện frontend.

### 3. Tối Ưu Hiệu Năng & Kiểm Thử
*   **Redis/In-Memory Caching**: Cache các dữ liệu thống kê Dashboard ít thay đổi. Tự động giải phóng cache (Cache Invalidation) khi có thay đổi dữ liệu (tạo hóa đơn mới, cập nhật kho thuốc).
*   **Bộ Test tự động**:
    *   *Backend*: Viết bằng **PyTest** kiểm thử toàn bộ API, luồng trừ kho và cache.
    *   *Frontend*: Viết bằng **Node.js** kiểm thử giải thuật tách chiết quy cách và tính toán giỏ hàng.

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

## 🌟 Key Features
1.  **POS Cashier Desk**: Inline custom price overrides, automatic packaging unit conversions (Box $\rightarrow$ Blister $\rightarrow$ Tablet) using Regex parser, and accurate stock decrements.
2.  **AI Copilot (SSE Chatbot)**:
    *   *Intent Routing*: Classifies user questions into SQL queries, Medical QA, or general chat.
    *   *Text-to-SQL*: Query sales revenue and database inventories using natural language safely (read-only enforcement, limits resource consumption, anti-SQL injection).
    *   *Hybrid Clinical Checker*: Hardcoded clinical rules filter active safety hazards (e.g., Paracetamol/NSAID duplication, anticoagulant interactions) before invoking Gemini for details.
    *   *Prescription OCR*: Scans prescription images, parses metadata, and maps medical items to database SKUs.
    *   *Real-time SSE Pipeline Graph*: Employs Server-Sent Events (SSE) to render live AI reasoning stages on the UI.
3.  **Performance & Testing**:
    *   *Caching*: Redis / in-memory cache for dashboard analytics with automatic invalidation on database modifications.
    *   *Automation*: Automated PyTest integration test coverage for backend and Jest/Node.js testing for frontend pricing math.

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
