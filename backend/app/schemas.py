"""
Pydantic Schemas - Xác thực dữ liệu và định nghĩa dữ liệu đầu ra API.
"""
from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field

# ── SCHEMAS CHO THUỐC ────────────────────────────────────────────────
class ThuocBase(BaseModel):
    SKU: str
    TenThuoc: str
    TenWeb: Optional[str] = None
    ThanhPhan: Optional[str] = None
    HangSanXuat: Optional[str] = None
    QuyCach: Optional[str] = None
    DangBaoChe: Optional[str] = None
    GiaBan: int = 0
    DonViTinh: Optional[str] = None
    DanhMuc: Optional[str] = None
    AnhDaiDien: Optional[str] = None
    SoLuongTon: int = 100

class ThuocCreate(ThuocBase):
    pass

class ThuocUpdate(BaseModel):
    TenThuoc: Optional[str] = None
    ThanhPhan: Optional[str] = None
    GiaBan: Optional[int] = None
    SoLuongTon: Optional[int] = None
    AnhDaiDien: Optional[str] = None

class ThuocResponse(ThuocBase):
    ID: int
    DaBan: int

    class Config:
        from_attributes = True


class PaginatedThuocResponse(BaseModel):
    total: int
    page: int
    limit: int
    items: List[ThuocResponse]
    categories: List[str]


# ── SCHEMAS CHO CHI TIẾT ĐƠN HÀNG ────────────────────────────────────
class ChiTietDonHangBase(BaseModel):
    ThuocID: int
    SoLuong: int = Field(..., gt=0)

class ChiTietDonHangCreate(ChiTietDonHangBase):
    GiaBanCustom: Optional[int] = None

class ChiTietDonHangResponse(BaseModel):
    ID: int
    ThuocID: int
    SoLuong: int
    GiaBanLucMua: int
    thuoc: Optional[ThuocResponse] = None

    class Config:
        from_attributes = True


# ── SCHEMAS CHO ĐƠN HÀNG (HÓA ĐƠN) ───────────────────────────────────
class DonHangCreate(BaseModel):
    TenKhachHang: Optional[str] = "Khách vãng lai"
    Items: List[ChiTietDonHangCreate]

class DonHangResponse(BaseModel):
    ID: int
    MaDonHang: str
    TenKhachHang: str
    TongTien: int
    NgayTao: datetime
    details: List[ChiTietDonHangResponse] = []

    class Config:
        from_attributes = True


# ── SCHEMAS CHO ĐƠN THUỐC ĐÃ QUÉT ────────────────────────────────────
class DonThuocResponse(BaseModel):
    ID: int
    TenKhachHang: Optional[str] = None
    TenBacSi: Optional[str] = None
    DuongDanAnh: str
    KetQuaAI: Optional[str] = None
    NgayQuet: datetime

    class Config:
        from_attributes = True
