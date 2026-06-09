import axios from "axios";

// Đặt địa chỉ gốc của FastAPI Backend
const API_BASE_URL = "http://localhost:8000/api";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

export const api = {
  // ── 📋 KHO THUỐC (INVENTORY) ──────────────────────────────────────
  getMedicines: async (page = 1, limit = 10, search = "", category = "") => {
    const params = { page, limit };
    if (search) params.q = search;
    if (category) params.category = category;
    
    const response = await apiClient.get("/medicines", { params });
    return response.data;
  },

  getMedicineDetail: async (id) => {
    const response = await apiClient.get(`/medicines/${id}`);
    return response.data;
  },

  createMedicine: async (data) => {
    const response = await apiClient.post("/medicines", data);
    return response.data;
  },

  updateMedicine: async (id, data) => {
    const response = await apiClient.put(`/medicines/${id}`, data);
    return response.data;
  },

  deleteMedicine: async (id) => {
    const response = await apiClient.delete(`/medicines/${id}`);
    return response.data;
  },

  // ── 💰 HÓA ĐƠN & BÁN HÀNG (POS) ──────────────────────────────────
  createOrder: async (orderData) => {
    const response = await apiClient.post("/orders", orderData);
    return response.data;
  },

  getOrders: async () => {
    const response = await apiClient.get("/orders");
    return response.data;
  },

  getOrderDetail: async (id) => {
    const response = await apiClient.get(`/orders/${id}`);
    return response.data;
  },

  deleteOrder: async (id) => {
    const response = await apiClient.delete(`/orders/${id}`);
    return response.data;
  },

  // ── 📊 DASHBOARD ────────────────────────────────────────────────
  getDashboardStats: async () => {
    const response = await apiClient.get("/dashboard/stats");
    return response.data;
  },

  // ── 🤖 TÍNH NĂNG AI ──────────────────────────────────────────────
  scanPrescription: async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    
    const response = await axios.post(`${API_BASE_URL}/prescription/scan`, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  },

  checkInteraction: async (medicineIds) => {
    const response = await apiClient.post("/prescription/check-interaction", {
      medicine_ids: medicineIds,
    });
    return response.data;
  },
  
  // Trả về URL API gốc (dành cho SSE stream hoặc hiển thị ảnh)
  baseApiUrl: "http://localhost:8000",
};
