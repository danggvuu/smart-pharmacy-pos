"""
Configuration Module - Quản lý tất cả cấu hình và biến môi trường của hệ thống.
"""
import os
from dotenv import load_dotenv

# Tìm đường dẫn gốc của backend
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load_dotenv(dotenv_path=os.path.join(BASE_DIR, ".env"))

# ── API KEY & CONFIG GEMINI ──────────────────────────────────────────
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY")
GEMINI_BASE_URL = os.getenv("GEMINI_BASE_URL")  # Dùng khi cấu hình custom proxy
GEMINI_MODEL = "gemini-2.5-flash"

# ── LOCAL LLM CONFIG (OLLAMA) ────────────────────────────────────────
# Set thành True trong file .env để chuyển hoàn toàn sang dùng LLM chạy Offline trong máy
USE_LOCAL_LLM = os.getenv("USE_LOCAL_LLM", "False").lower() == "true"
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:7b")
OLLAMA_VISION_MODEL = os.getenv("OLLAMA_VISION_MODEL", "llava")

# ── DATABASE CONFIG ──────────────────────────────────────────────────
# Mặc định sử dụng SQLite trong thư mục gốc của backend
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{os.path.join(BASE_DIR, 'pharmacy.db')}")

# ── UPLOAD DIRECTORY FOR PRESCRIPTIONS ───────────────────────────────
UPLOAD_DIR = os.path.join(BASE_DIR, "storage", "prescriptions")
os.makedirs(UPLOAD_DIR, exist_ok=True)

# ── SAFETY SETTINGS FOR SQL ──────────────────────────────────────────
# Giới hạn số lượng bản ghi trả về cho truy vấn Text-to-SQL
SQL_MAX_ROWS = 30
