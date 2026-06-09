"""
SQLAlchemy Models - Định nghĩa cấu trúc cơ sở dữ liệu SQLite.
"""
from datetime import datetime
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base

class Thuoc(Base):
    """Bảng lưu trữ danh mục thuốc và vật tư y tế."""
    __tablename__ = "Thuoc"

    ID = Column(Integer, primary_key=True, index=True)
    SKU = Column(String(50), unique=True, index=True, nullable=False)
    TenThuoc = Column(String(255), nullable=False)
    TenWeb = Column(String(500))
    ThanhPhan = Column(String(1000))
    HangSanXuat = Column(String(255))
    QuyCach = Column(String(255))
    DangBaoChe = Column(String(255))
    GiaBan = Column(Integer, default=0)
    DonViTinh = Column(String(50))
    DanhMuc = Column(String(255))
    AnhDaiDien = Column(String(500))
    SoLuongTon = Column(Integer, default=100)
    DaBan = Column(Integer, default=0)

    # Quan hệ
    items = relationship("ChiTietDonHang", back_populates="thuoc")


class DonHang(Base):
    """Bảng lưu trữ hóa đơn bán hàng."""
    __tablename__ = "DonHang"

    ID = Column(Integer, primary_key=True, index=True)
    MaDonHang = Column(String(50), unique=True, index=True, nullable=False)
    TenKhachHang = Column(String(255), default="Khách vãng lai")
    TongTien = Column(Integer, default=0)
    NgayTao = Column(DateTime, default=datetime.now)

    # Quan hệ
    details = relationship("ChiTietDonHang", back_populates="don_hang", cascade="all, delete-orphan")


class ChiTietDonHang(Base):
    """Bảng liên kết hóa đơn với các mặt hàng thuốc cụ thể."""
    __tablename__ = "ChiTietDonHang"

    ID = Column(Integer, primary_key=True, index=True)
    DonHangID = Column(Integer, ForeignKey("DonHang.ID", ondelete="CASCADE"), nullable=False)
    ThuocID = Column(Integer, ForeignKey("Thuoc.ID"), nullable=False)
    SoLuong = Column(Integer, default=1)
    GiaBanLucMua = Column(Integer, default=0)

    # Quan hệ
    don_hang = relationship("DonHang", back_populates="details")
    thuoc = relationship("Thuoc", back_populates="items")


class DonThuoc(Base):
    """Bảng lưu trữ thông tin các đơn thuốc bác sĩ được quét bằng AI."""
    __tablename__ = "DonThuoc"

    ID = Column(Integer, primary_key=True, index=True)
    TenKhachHang = Column(String(255))
    TenBacSi = Column(String(255))
    DuongDanAnh = Column(String(500), nullable=False)
    KetQuaAI = Column(String(4000))  # Lưu trữ dữ liệu JSON thô nhận từ Gemini Vision
    NgayQuet = Column(DateTime, default=datetime.now)
