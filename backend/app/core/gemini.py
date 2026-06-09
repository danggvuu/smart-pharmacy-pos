"""
Gemini & Ollama Client Wrapper - Quản lý kết nối tới Google Gemini API và Local Ollama.
"""
from google import genai
from google.genai import types
from PIL import Image
import io
import urllib.request
import urllib.parse
import json
import base64
from app.config import (
    GOOGLE_API_KEY, GEMINI_BASE_URL, GEMINI_MODEL,
    USE_LOCAL_LLM, OLLAMA_BASE_URL, OLLAMA_MODEL, OLLAMA_VISION_MODEL
)

def _create_client() -> genai.Client:
    """Tạo client kết nối Gemini API (nếu được kích hoạt)."""
    if USE_LOCAL_LLM:
        print(f"🦙 Sử dụng Local LLM (Ollama) tại: {OLLAMA_BASE_URL}")
        return None

    if not GOOGLE_API_KEY:
        print("⚠️ CẢNH BÁO: Chưa cấu hình GOOGLE_API_KEY trong file .env! Chuyển sang dùng Ollama làm mặc định.")
        return None

    if GEMINI_BASE_URL:
        print(f"🔗 Gemini client: Kết nối qua Proxy base_url: {GEMINI_BASE_URL}")
        return genai.Client(
            api_key=GOOGLE_API_KEY,
            http_options=types.HttpOptions(base_url=GEMINI_BASE_URL)
        )
    else:
        print("🔗 Gemini client: Kết nối trực tiếp Google API chính thức.")
        return genai.Client(api_key=GOOGLE_API_KEY)

# Khởi tạo singleton client
client = _create_client()


def _generate_text_ollama(prompt: str, temperature: float = 0.2, json_format: bool = False) -> str:
    """Sinh văn bản ngoại tuyến qua API của Ollama."""
    url = f"{OLLAMA_BASE_URL}/api/generate"
    data = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
        "options": {
            "temperature": temperature
        }
    }
    if json_format:
        data["format"] = "json"

    req = urllib.request.Request(
        url,
        data=json.dumps(data).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    try:
        with urllib.request.urlopen(req, timeout=45) as response:
            res_data = json.loads(response.read().decode("utf-8"))
            return res_data.get("response", "").strip()
    except Exception as e:
        print(f"❌ Lỗi kết nối Ollama: {e}")
        return f"Chưa cấu hình API Key và không thể kết nối tới Ollama tại {OLLAMA_BASE_URL}. Hãy khởi chạy ứng dụng Ollama và pull model {OLLAMA_MODEL} để chạy offline hoàn toàn."


def _generate_with_image_ollama(prompt: str, image_bytes: bytes, temperature: float = 0.1, json_format: bool = False) -> str:
    """Phân tích hình ảnh ngoại tuyến qua mô hình Vision của Ollama (như llava)."""
    base64_image = base64.b64encode(image_bytes).decode('utf-8')
    url = f"{OLLAMA_BASE_URL}/api/generate"
    data = {
        "model": OLLAMA_VISION_MODEL,
        "prompt": prompt,
        "images": [base64_image],
        "stream": False,
        "options": {
            "temperature": temperature
        }
    }
    if json_format:
        data["format"] = "json"

    req = urllib.request.Request(
        url,
        data=json.dumps(data).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as response:
            res_data = json.loads(response.read().decode("utf-8"))
            return res_data.get("response", "").strip()
    except Exception as e:
        print(f"❌ Lỗi kết nối Ollama Vision: {e}")
        return f"Chưa cấu hình API Key và không thể kết nối tới Ollama Vision tại {OLLAMA_BASE_URL}. Hãy chạy Ollama và pull model {OLLAMA_VISION_MODEL}."


def generate_text(prompt: str, temperature: float = 0.2, model: str = GEMINI_MODEL, json_format: bool = False) -> str:
    """
    Sinh văn bản từ prompt sử dụng model Gemini hoặc Ollama.
    """
    if USE_LOCAL_LLM or not GOOGLE_API_KEY:
        return _generate_text_ollama(prompt, temperature, json_format)

    if not client:
        return "Lỗi: Chưa cấu hình API Key cho Gemini và chế độ Local LLM không bật."

    try:
        config = types.GenerateContentConfig(
            temperature=temperature,
            response_mime_type="application/json" if json_format else None
        )
        response = client.models.generate_content(
            model=model,
            contents=prompt,
            config=config
        )
        return response.text.strip() if response.text else ""
    except Exception as e:
        print(f"❌ Lỗi khi gọi Gemini generate_text: {e}")
        return ""


def generate_with_image(prompt: str, image_bytes: bytes, temperature: float = 0.1, model: str = GEMINI_MODEL, json_format: bool = False) -> str:
    """
    Phân tích hình ảnh (Vision) kèm prompt sử dụng model Gemini hoặc Ollama.
    """
    if USE_LOCAL_LLM or not GOOGLE_API_KEY:
        return _generate_with_image_ollama(prompt, image_bytes, temperature, json_format)

    if not client:
        return "Lỗi: Chưa cấu hình API Key cho Gemini và chế độ Local LLM không bật."

    try:
        # Chuyển đổi bytes ảnh sang đối tượng PIL Image
        image = Image.open(io.BytesIO(image_bytes))
        
        config = types.GenerateContentConfig(
            temperature=temperature,
            response_mime_type="application/json" if json_format else None
        )
        
        response = client.models.generate_content(
            model=model,
            contents=[prompt, image],
            config=config
        )
        return response.text.strip() if response.text else ""
    except Exception as e:
        print(f"❌ Lỗi khi gọi Gemini Vision generate_with_image: {e}")
        return ""
