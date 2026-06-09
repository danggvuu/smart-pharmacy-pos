"""
Import Data Script - Khởi tạo bảng dữ liệu và nạp 1337 loại thuốc từ JSON vào SQLite.
"""
import os
import sys
import json

# Thêm đường dẫn hiện tại vào sys.path để python nhận diện được app module
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.database import engine, Base, SessionLocal
from app.models import Thuoc

def import_medicines():
    # 1. Tạo các bảng dữ liệu nếu chưa tồn tại
    print("🔨 Đang khởi tạo các bảng dữ liệu SQLite...")
    Base.metadata.create_all(bind=engine)
    print("✅ Đã tạo bảng thành công.")

    # 2. Đọc file medicines.json
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    json_path = os.path.join(base_dir, "data", "medicines.json")
    
    if not os.path.exists(json_path):
        print(f"❌ Không tìm thấy file dữ liệu tại: {json_path}")
        return

    print(f"📖 Đang đọc dữ liệu từ file: {json_path}")
    with open(json_path, "r", encoding="utf-8") as f:
        medicines = json.load(f)

    print(f"📦 Tìm thấy {len(medicines)} thuốc mẫu trong file JSON.")

    # 3. Nạp vào cơ sở dữ liệu
    db = SessionLocal()
    try:
        # Kiểm tra xem đã có dữ liệu chưa để tránh import trùng
        existing_count = db.query(Thuoc).count()
        if existing_count > 0:
            print(f"⚠️ Đã có sẵn {existing_count} thuốc trong DB. Hủy import để tránh trùng lặp.")
            return

        print("⚡ Bắt đầu nạp dữ liệu vào bảng Thuoc...")
        inserted_count = 0
        
        for idx, item in enumerate(medicines, 1):
            sku = item.get("sku")
            if not sku:
                continue

            thuoc = Thuoc(
                SKU=sku,
                TenThuoc=item.get("name", ""),
                TenWeb=item.get("webName", ""),
                ThanhPhan=item.get("ingredients", ""),
                HangSanXuat=item.get("brand", "Không rõ"),
                QuyCach=item.get("specification", ""),
                DangBaoChe=item.get("dosageForm", ""),
                GiaBan=item.get("price", 0),
                DonViTinh=item.get("unit", "Viên"),
                DanhMuc=item.get("category", "Khác"),
                AnhDaiDien=item.get("image", ""),
                SoLuongTon=100,  # Số lượng tồn kho ban đầu mặc định là 100
                DaBan=0
            )
            db.add(thuoc)
            inserted_count += 1

            if idx % 200 == 0:
                db.commit()
                print(f"  Processed {idx}/{len(medicines)} items...")

        db.commit()
        print(f"🎉 Đã nạp thành công {inserted_count} thuốc vào cơ sở dữ liệu SQLite!")

    except Exception as e:
        db.rollback()
        print(f"❌ Đã xảy ra lỗi trong quá trình import: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    import_medicines()
