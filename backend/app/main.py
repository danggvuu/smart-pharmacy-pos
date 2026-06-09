"""
Main API Module - Điểm khởi chạy của FastAPI, định nghĩa các API Endpoints.
"""
import os
import re
import json
import shutil
import asyncio
from typing import List, Optional
from datetime import datetime

from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import desc, func

# Import cấu hình, DB và AI services
from app.database import engine, Base, get_db
from app import models, schemas
from app.config import UPLOAD_DIR
from app.core.gemini import generate_text
from app.services.router_service import RouterService
from app.services.sql_service import SqlService
from app.services.ocr_service import OcrService
from app.services.interaction_service import InteractionService
from app.services.cache_service import cache_service

# 1. Khởi tạo cơ sở dữ liệu nếu chưa có
models.Base.metadata.create_all(bind=engine)

# 2. Khởi tạo ứng dụng FastAPI
app = FastAPI(
    title="AI Smart Pharmacy API",
    description="Hệ thống Quản lý Nhà thuốc Thông minh tích hợp AI",
    version="1.0.0"
)

# 3. Cấu hình CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount thư mục lưu ảnh đơn thuốc để client truy cập trực tiếp
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

# Khởi tạo các AI Services
router_service = RouterService()
sql_service = SqlService()
ocr_service = OcrService()
interaction_service = InteractionService()


# ==========================================
# 📋 1. API QUẢN LÝ KHO THUỐC (CRUD)
# ==========================================

@app.get("/api/medicines", response_model=schemas.PaginatedThuocResponse)
def get_medicines(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1),
    q: Optional[str] = None,
    category: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Lấy danh sách thuốc phân trang, hỗ trợ lọc và tìm kiếm."""
    query = db.query(models.Thuoc)
    
    if q:
        query = query.filter(
            (models.Thuoc.TenThuoc.ilike(f"%{q}%")) |
            (models.Thuoc.SKU.ilike(f"%{q}%")) |
            (models.Thuoc.ThanhPhan.ilike(f"%{q}%"))
        )
    if category:
        query = query.filter(models.Thuoc.DanhMuc == category)

    total = query.count()
    offset = (page - 1) * limit
    items = query.order_by(models.Thuoc.ID).offset(offset).limit(limit).all()

    # Lấy danh sách các danh mục duy nhất để lọc ở frontend
    categories = db.query(models.Thuoc.DanhMuc).distinct().all()
    categories_list = [c[0] for c in categories if c[0]]

    return {
        "total": total,
        "page": page,
        "limit": limit,
        "items": items,
        "categories": categories_list
    }


@app.get("/api/medicines/{id}", response_model=schemas.ThuocResponse)
def get_medicine_detail(id: int, db: Session = Depends(get_db)):
    """Lấy chi tiết một loại thuốc."""
    drug = db.query(models.Thuoc).filter(models.Thuoc.ID == id).first()
    if not drug:
        raise HTTPException(status_code=404, detail="Không tìm thấy thuốc.")
    return drug


@app.post("/api/medicines", response_model=schemas.ThuocResponse)
def create_medicine(payload: schemas.ThuocCreate, db: Session = Depends(get_db)):
    """Thêm mới một sản phẩm thuốc vào kho thủ công."""
    existing = db.query(models.Thuoc).filter(models.Thuoc.SKU == payload.SKU).first()
    if existing:
        raise HTTPException(status_code=400, detail="Mã SKU này đã tồn tại.")

    new_drug = models.Thuoc(**payload.model_dump())
    db.add(new_drug)
    db.commit()
    db.refresh(new_drug)
    cache_service.delete("dashboard_stats")
    return new_drug


@app.put("/api/medicines/{id}", response_model=schemas.ThuocResponse)
def update_medicine(id: int, payload: schemas.ThuocUpdate, db: Session = Depends(get_db)):
    """Cập nhật thông tin chi tiết của thuốc (Giá bán, số lượng tồn kho...)."""
    drug = db.query(models.Thuoc).filter(models.Thuoc.ID == id).first()
    if not drug:
        raise HTTPException(status_code=404, detail="Không tìm thấy thuốc.")

    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(drug, key, value)

    db.commit()
    db.refresh(drug)
    cache_service.delete("dashboard_stats")
    return drug


@app.delete("/api/medicines/{id}")
def delete_medicine(id: int, db: Session = Depends(get_db)):
    """Xóa một loại thuốc khỏi danh mục kho."""
    drug = db.query(models.Thuoc).filter(models.Thuoc.ID == id).first()
    if not drug:
        raise HTTPException(status_code=404, detail="Không tìm thấy thuốc.")

    db.delete(drug)
    db.commit()
    cache_service.delete("dashboard_stats")
    return {"message": f"Đã xóa thành công sản phẩm {drug.TenThuoc}."}


# ==========================================
# 💰 2. API QUẢN LÝ BÁN HÀNG & HÓA ĐƠN
# ==========================================

@app.post("/api/orders", response_model=schemas.DonHangResponse)
def create_order(payload: schemas.DonHangCreate, db: Session = Depends(get_db)):
    """Tạo mới hóa đơn bán hàng và cập nhật số lượng tồn kho."""
    if not payload.Items:
        raise HTTPException(status_code=400, detail="Giỏ hàng trống, không thể thanh toán.")

    # Tạo mã đơn hàng duy nhất: DH + timestamp
    timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
    ma_don_hang = f"DH{timestamp}"

    # Tạo hóa đơn nháp để tính tổng tiền
    new_order = models.DonHang(
        MaDonHang=ma_don_hang,
        TenKhachHang=payload.TenKhachHang,
        TongTien=0
    )
    db.add(new_order)
    db.flush()  # Lấy ID của DonHang

    tong_tien = 0
    for item in payload.Items:
        drug = db.query(models.Thuoc).filter(models.Thuoc.ID == item.ThuocID).first()
        if not drug:
            raise HTTPException(status_code=404, detail=f"Không tìm thấy thuốc với ID {item.ThuocID}.")
        
        # Kiểm tra hàng tồn kho
        if drug.SoLuongTon < item.SoLuong:
            raise HTTPException(
                status_code=400, 
                detail=f"Sản phẩm {drug.TenThuoc} chỉ còn {drug.SoLuongTon} sản phẩm tồn kho, không đủ bán {item.SoLuong}."
            )

        # Trừ kho & tăng DaBan
        drug.SoLuongTon -= item.SoLuong
        drug.DaBan += item.SoLuong

        # Tính toán chi tiết
        gia_ban_luc_mua = item.GiaBanCustom if item.GiaBanCustom is not None else drug.GiaBan
        thanh_tien = gia_ban_luc_mua * item.SoLuong
        tong_tien += thanh_tien

        order_item = models.ChiTietDonHang(
            DonHangID=new_order.ID,
            ThuocID=item.ThuocID,
            SoLuong=item.SoLuong,
            GiaBanLucMua=gia_ban_luc_mua
        )
        db.add(order_item)

    # Cập nhật tổng tiền hóa đơn
    new_order.TongTien = tong_tien
    db.commit()
    db.refresh(new_order)
    cache_service.delete("dashboard_stats")
    return new_order


@app.get("/api/orders", response_model=List[schemas.DonHangResponse])
def get_orders(db: Session = Depends(get_db)):
    """Lấy danh sách các hóa đơn đã xuất bán."""
    orders = db.query(models.DonHang).order_by(desc(models.DonHang.NgayTao)).all()
    return orders


@app.get("/api/orders/{id}", response_model=schemas.DonHangResponse)
def get_order_detail(id: int, db: Session = Depends(get_db)):
    """Lấy chi tiết một hóa đơn và danh sách mặt hàng đã bán."""
    order = db.query(models.DonHang).filter(models.DonHang.ID == id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Không tìm thấy hóa đơn.")
    return order


@app.delete("/api/orders/{id}")
def delete_order(id: int, db: Session = Depends(get_db)):
    """Xóa một hóa đơn (hủy đơn) và hoàn trả số lượng tồn kho cho các thuốc tương ứng."""
    order = db.query(models.DonHang).filter(models.DonHang.ID == id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Không tìm thấy hóa đơn.")
        
    # Hoàn trả tồn kho cho các thuốc trong đơn hàng
    for item in order.details:
        thuoc = db.query(models.Thuoc).filter(models.Thuoc.ID == item.ThuocID).first()
        if thuoc:
            thuoc.SoLuongTon += item.SoLuong
            thuoc.DaBan = max(0, thuoc.DaBan - item.SoLuong)
            
    db.delete(order)
    db.commit()
    cache_service.delete("dashboard_stats")
    return {"message": "Đã xóa hóa đơn thành công và hoàn trả số lượng tồn kho."}


# ==========================================
# 📊 3. API DASHBOARD THỐNG KÊ
# ==========================================

@app.get("/api/dashboard/stats")
def get_dashboard_stats(db: Session = Depends(get_db)):
    """API lấy chỉ số thống kê phục vụ màn hình Dashboard."""
    cache_key = "dashboard_stats"
    cached_data = cache_service.get(cache_key)
    if cached_data is not None:
        return cached_data

    # 1. Tổng doanh thu
    total_revenue = db.query(func.sum(models.DonHang.TongTien)).scalar() or 0
    # 2. Tổng số đơn hàng
    total_orders = db.query(models.DonHang).count()
    # 3. Tổng số lượng thuốc trong danh mục
    total_medicines = db.query(models.Thuoc).count()
    # 4. Số lượng thuốc sắp hết hàng (tồn kho dưới 20)
    low_stock_count = db.query(models.Thuoc).filter(models.Thuoc.SoLuongTon < 20).count()

    # 5. Top 5 thuốc bán chạy nhất
    top_selling_raw = db.query(models.Thuoc).order_by(desc(models.Thuoc.DaBan)).limit(5).all()
    top_selling = [
        {
            "name": t.TenThuoc,
            "sold": t.DaBan,
            "stock": t.SoLuongTon,
            "category": t.DanhMuc
        }
        for t in top_selling_raw
    ]

    # 6. Biểu đồ doanh thu 7 ngày gần nhất
    recent_sales = db.query(
        func.strftime('%Y-%m-%d', models.DonHang.NgayTao).label('date'),
        func.sum(models.DonHang.TongTien).label('amount'),
        func.count(models.DonHang.ID).label('count')
    ).group_by('date').order_by('date').limit(7).all()

    sales_trend = [
        {"date": r.date, "amount": r.amount, "count": r.count}
        for r in recent_sales
    ]

    result = {
        "total_revenue": total_revenue,
        "total_orders": total_orders,
        "total_medicines": total_medicines,
        "low_stock_count": low_stock_count,
        "top_selling": top_selling,
        "sales_trend": sales_trend
    }
    cache_service.set(cache_key, result, ttl=60)
    return result


# ==========================================
# 🤖 4. API TÍNH NĂNG AI (SSE + OCR + CHECK INTERACTION)
# ==========================================

# Request model cho Chat AI
class ChatRequest(BaseModel):
    question: str
    chat_history: Optional[list] = None


async def chat_stream_generator(question: str, chat_history: list, db: Session):
    """Generator sinh SSE streaming events cho frontend."""
    try:
        # 1. INTENT START
        yield f"data: {json.dumps({'step': 'intent_start'}, ensure_ascii=False)}\n\n"
        await asyncio.sleep(0.1)

        # PHÂN LOẠI INTENT
        intent = router_service.classify(question)
        yield f"data: {json.dumps({'step': 'intent_done', 'intent': intent}, ensure_ascii=False)}\n\n"
        await asyncio.sleep(0.1)

        # 2. XỬ LÝ THEO TỪNG LUỒNG
        if intent == "PHARMACY_SQL":
            # Luồng SQL
            yield f"data: {json.dumps({'step': 'sql_start'}, ensure_ascii=False)}\n\n"
            await asyncio.sleep(0.1)

            sql_result = sql_service.query(question)
            
            yield f"data: {json.dumps({'step': 'sql_done', 'row_count': sql_result['row_count'], 'sql': sql_result['sql']}, ensure_ascii=False)}\n\n"
            await asyncio.sleep(0.1)

            yield f"data: {json.dumps({'step': 'llm_start'}, ensure_ascii=False)}\n\n"
            await asyncio.sleep(0.1)
            
            yield f"data: {json.dumps({'step': 'llm_done'}, ensure_ascii=False)}\n\n"
            await asyncio.sleep(0.1)

            yield f"data: {json.dumps({'step': 'complete', 'answer': sql_result['answer'], 'intent': 'PHARMACY_SQL'}, ensure_ascii=False)}\n\n"

        elif intent == "DRUG_QA":
            # Luồng Drug QA (tư vấn thuốc có kèm context DB)
            yield f"data: {json.dumps({'step': 'llm_start'}, ensure_ascii=False)}\n\n"
            await asyncio.sleep(0.1)

            # Tách từ trong câu hỏi để tìm kiếm nhanh trong DB SQLite làm context
            words = re.findall(r'\b\w+\b', question.lower())
            matched_drugs = []
            for word in words:
                if len(word) >= 4 and word not in ["uống", "thuốc", "viên", "bệnh", "dùng", "triệu", "chứng", "giúp", "dưới"]:
                    drugs = db.query(models.Thuoc).filter(
                        (models.Thuoc.TenThuoc.ilike(f"%{word}%")) | 
                        (models.Thuoc.ThanhPhan.ilike(f"%{word}%"))
                    ).limit(3).all()
                    matched_drugs.extend(drugs)

            # Lọc trùng lặp thuốc
            unique_drugs = {d.ID: d for d in matched_drugs}.values()
            
            context_parts = []
            for d in unique_drugs:
                context_parts.append(
                    f"Thuốc: {d.TenThuoc}\n"
                    f"Thành phần: {d.ThanhPhan}\n"
                    f"Hãng sản xuất: {d.HangSanXuat}\n"
                    f"Quy cách: {d.QuyCach}\n"
                    f"Dạng bào chế: {d.DangBaoChe}\n"
                    f"Mô tả: {d.TenWeb or 'Chưa có mô tả'}\n"
                )
            context = "\n\n".join(context_parts)

            prompt = f"""Bạn là dược sĩ tư vấn thông thái của hệ thống Nhà thuốc Thông minh.
Nhiệm vụ: Trả lời câu hỏi của người dùng một cách chuyên nghiệp, chính xác và dễ hiểu.

Dưới đây là thông tin về một số loại thuốc có sẵn trong kho liên quan đến câu hỏi của bạn (nếu có):
<Thư viện thuốc của cửa hàng>
{context if context else "Không tìm thấy thông tin thuốc liên quan trực tiếp trong kho."}
</Thư viện thuốc của cửa hàng>

Hãy sử dụng thông tin trên kết hợp với kiến thức y dược chính xác của bạn để trả lời câu hỏi. 
- Luôn đưa ra lời khuyên cẩn thận cho bệnh nhân (ví dụ: liều dùng, chống chỉ định).
- Trả lời ngắn gọn, có cấu trúc rõ ràng dạng gạch đầu dòng.

Câu hỏi của dược sĩ/bệnh nhân: "{question}"

Câu trả lời:"""

            answer = generate_text(prompt, temperature=0.3)

            yield f"data: {json.dumps({'step': 'llm_done'}, ensure_ascii=False)}\n\n"
            await asyncio.sleep(0.1)

            yield f"data: {json.dumps({'step': 'complete', 'answer': answer, 'intent': 'DRUG_QA'}, ensure_ascii=False)}\n\n"

        else:
            # Luồng chát chung GENERAL
            yield f"data: {json.dumps({'step': 'llm_start'}, ensure_ascii=False)}\n\n"
            await asyncio.sleep(0.1)

            prompt = f"""Bạn là trợ lý ảo thông thái của hệ thống Nhà thuốc Thông minh. 
Người dùng đang chào hỏi hoặc nói chuyện chung ngoài chuyên môn. Hãy trả lời ngắn gọn, thân thiện và lịch sự.
Giới thiệu bạn có thể giúp gì (tra cứu doanh thu, kiểm tra tồn kho bằng cách hỏi tự nhiên, quét đơn thuốc bằng ảnh, check tương tác thuốc chéo, tư vấn sử dụng thuốc).

Câu nói của người dùng: "{question}"

Trả lời:"""
            answer = generate_text(prompt, temperature=0.5)

            yield f"data: {json.dumps({'step': 'llm_done'}, ensure_ascii=False)}\n\n"
            await asyncio.sleep(0.1)

            yield f"data: {json.dumps({'step': 'complete', 'answer': answer, 'intent': 'GENERAL'}, ensure_ascii=False)}\n\n"

    except Exception as e:
        yield f"data: {json.dumps({'step': 'complete', 'answer': f'Lỗi hệ thống: {e}', 'intent': 'ERROR'}, ensure_ascii=False)}\n\n"


@app.post("/api/chat")
async def chat_ai(body: ChatRequest, db: Session = Depends(get_db)):
    """Chat với AI - SSE Streaming hiển thị Pipeline Graph realtime."""
    return StreamingResponse(
        chat_stream_generator(body.question, body.chat_history or [], db),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        }
    )


@app.post("/api/prescription/scan")
async def scan_prescription(file: UploadFile = File(...), db: Session = Depends(get_db)):
    """Tải đơn thuốc (ảnh) -> dùng Gemini Vision phân tích -> map kho hàng."""
    try:
        # 1. Lưu file ảnh vào thư mục storage/prescriptions
        file_extension = os.path.splitext(file.filename)[1]
        unique_filename = f"rx_{datetime.now().strftime('%Y%m%d%H%M%S')}{file_extension}"
        file_path = os.path.join(UPLOAD_DIR, unique_filename)
        
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        # Đọc bytes ảnh để gửi lên Gemini
        with open(file_path, "rb") as f:
            image_bytes = f.read()

        # 2. Phân tích qua OCR Service
        result = ocr_service.scan_prescription(image_bytes, db)
        
        # 3. Lưu lịch sử quét đơn vào DB
        new_rx_log = models.DonThuoc(
            TenKhachHang=result.get("patient_name"),
            TenBacSi=result.get("doctor_name"),
            DuongDanAnh=f"/uploads/{unique_filename}",
            KetQuaAI=json.dumps(result.get("medicines"), ensure_ascii=False)
        )
        db.add(new_rx_log)
        db.commit()

        return {
            "id": new_rx_log.ID,
            "patient_name": result.get("patient_name"),
            "doctor_name": result.get("doctor_name"),
            "image_url": f"/uploads/{unique_filename}",
            "medicines": result.get("medicines")
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Lỗi khi quét đơn thuốc: {str(e)}")


# Request model cho Check Interaction
class InteractionRequest(BaseModel):
    medicine_ids: List[int]


@app.post("/api/prescription/check-interaction")
def check_drug_interaction(body: InteractionRequest, db: Session = Depends(get_db)):
    """Kiểm tra tương tác chéo giữa các hoạt chất của thuốc trong giỏ hàng."""
    result = interaction_service.check_interaction(body.medicine_ids, db)
    return result


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
