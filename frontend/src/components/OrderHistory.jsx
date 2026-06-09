import React from "react";
import { 
  FileText, 
  Search, 
  ChevronRight, 
  X, 
  Printer, 
  Clock,
  Trash2,
  Eye
} from "lucide-react";
import { api } from "../services/api";

export default function OrderHistory({ activeTab }) {
  const [orders, setOrders] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");

  // Chi tiết hóa đơn mở modal
  const [detailModalOpen, setDetailModalOpen] = React.useState(false);
  const [selectedOrder, setSelectedOrder] = React.useState(null);

  const fetchOrders = () => {
    setLoading(true);
    api.getOrders()
      .then((data) => {
        setOrders(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Lỗi lấy lịch sử đơn hàng:", err);
        setLoading(false);
      });
  };

  React.useEffect(() => {
    if (activeTab === "history") {
      fetchOrders();
    }
  }, [activeTab]);

  const handleDetailClick = (orderId) => {
    api.getOrderDetail(orderId)
      .then((data) => {
        setSelectedOrder(data);
        setDetailModalOpen(true);
      })
      .catch((err) => alert("Không thể lấy chi tiết hóa đơn: " + err.message));
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDeleteOrder = (orderId, orderCode) => {
    const confirmDelete = window.confirm(
      `⚠️ CẢNH BÁO HỦY ĐƠN: Bạn có chắc chắn muốn hủy hóa đơn ${orderCode}?\n\n` +
      `Hành động này sẽ:\n` +
      `1. Xóa hóa đơn này khỏi hệ thống vĩnh viễn.\n` +
      `2. Hoàn lại số lượng tồn kho của các mặt hàng trong đơn hàng này về kho dược phẩm.\n\n` +
      `Bạn có chắc chắn muốn tiếp tục?`
    );
    if (!confirmDelete) return;

    api.deleteOrder(orderId)
      .then(() => {
        alert(`🎉 Đã hủy hóa đơn ${orderCode} thành công và hoàn trả tồn kho.`);
        setDetailModalOpen(false);
        fetchOrders();
      })
      .catch((err) => {
        alert("Lỗi khi hủy hóa đơn: " + (err.response?.data?.detail || err.message));
      });
  };

  // Lọc hóa đơn theo mã đơn hoặc tên khách
  const filteredOrders = orders.filter((o) => 
    o.MaDonHang.toLowerCase().includes(search.toLowerCase()) ||
    o.TenKhachHang.toLowerCase().includes(search.toLowerCase())
  );

  // Tính toán số liệu thống kê doanh số
  const totalOrdersCount = filteredOrders.length;
  const totalRevenue = filteredOrders.reduce((sum, o) => sum + o.TongTien, 0);
  const avgOrderValue = totalOrdersCount > 0 ? Math.round(totalRevenue / totalOrdersCount) : 0;

  return (
    <div className="space-y-6">
      {/* ── SEARCH BAR & SUMMARY CARDS ── */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch justify-between">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center w-full lg:max-w-md">
          <div className="relative w-full">
            <input
              type="text"
              placeholder="Tìm theo Mã hóa đơn, Tên khách..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 text-sm"
            />
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          </div>
        </div>

        {/* ── QUICK SUMMARY STATS ── */}
        <div className="grid grid-cols-3 gap-3 w-full lg:w-auto flex-1 lg:max-w-2xl">
          <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
            <div className="min-w-0">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block truncate">Tổng hóa đơn</span>
              <span className="text-base font-black text-slate-800 mt-0.5 block">{totalOrdersCount}</span>
            </div>
            <div className="h-8 w-8 bg-slate-100 rounded-lg flex items-center justify-center text-slate-500 shrink-0 ml-2">
              <FileText className="h-4 w-4" />
            </div>
          </div>

          <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
            <div className="min-w-0">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block truncate">Doanh thu lọc</span>
              <span className="text-base font-black text-emerald-600 mt-0.5 block truncate">{totalRevenue.toLocaleString()} đ</span>
            </div>
            <div className="h-8 w-8 bg-emerald-50 rounded-lg flex items-center justify-center text-emerald-600 shrink-0 ml-2">
              <span className="font-bold text-sm">đ</span>
            </div>
          </div>

          <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
            <div className="min-w-0">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block truncate">Đơn trung bình</span>
              <span className="text-base font-black text-indigo-600 mt-0.5 block truncate">{avgOrderValue.toLocaleString()} đ</span>
            </div>
            <div className="h-8 w-8 bg-indigo-50 rounded-lg flex items-center justify-center text-indigo-600 shrink-0 ml-2">
              <Clock className="h-4 w-4" />
            </div>
          </div>
        </div>
      </div>

      {/* ── LIST ORDERS ── */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-emerald-500"></div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-4 px-6">Mã Hóa Đơn</th>
                  <th className="py-4 px-6">Tên Khách Hàng</th>
                  <th className="py-4 px-6">Ngày Giao Dịch</th>
                  <th className="py-4 px-6 text-right">Tổng Tiền Thanh Toán</th>
                  <th className="py-4 px-6 text-center">Hành Động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredOrders.length > 0 ? filteredOrders.map((order) => {
                  const dateFormatted = new Date(order.NgayTao).toLocaleString("vi-VN");
                  return (
                    <tr key={order.ID} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-4 px-6 font-bold text-slate-900 flex items-center">
                        <FileText className="h-4 w-4 mr-2 text-slate-400" />
                        {order.MaDonHang}
                      </td>
                      <td className="py-4 px-6 text-slate-600 font-medium">
                        {order.TenKhachHang}
                      </td>
                      <td className="py-4 px-6 text-slate-500">
                        {dateFormatted}
                      </td>
                      <td className="py-4 px-6 text-right font-bold text-emerald-600">
                        {order.TongTien.toLocaleString()} đ
                      </td>
                      <td className="py-4 px-6 text-center">
                        <div className="flex items-center justify-center space-x-2">
                          <button
                            onClick={() => handleDetailClick(order.ID)}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 font-bold rounded-lg text-[10px] transition-colors flex items-center gap-1 cursor-pointer"
                            title="Xem chi tiết hóa đơn"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Chi tiết</span>
                          </button>
                          
                          <button
                            onClick={() => handleDeleteOrder(order.ID, order.MaDonHang)}
                            className="px-2.5 py-1.5 bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-600 font-bold rounded-lg text-[10px] transition-colors flex items-center gap-1 cursor-pointer border border-transparent hover:border-rose-100"
                            title="Hủy hóa đơn & Hoàn kho"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Hủy</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan="5" className="py-12 text-center text-slate-400">Không tìm thấy lịch sử hóa đơn giao dịch nào.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── MODAL CHI TIẾT HÓA ĐƠN ── */}
      {detailModalOpen && selectedOrder && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 print:relative print:bg-white print:p-0 print:inset-auto">
          <div className="bg-white rounded-2xl w-full max-w-2xl p-6 shadow-xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200 print:shadow-none print:border-none print:w-full print:max-w-none">
            {/* Header modal */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4 print:hidden">
              <h3 className="text-base font-bold text-slate-900">Chi Tiết Hóa Đơn Bán Lẻ</h3>
              <button onClick={() => setDetailModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content hóa đơn */}
            <div className="space-y-6">
              {/* Thông tin đầu hóa đơn */}
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <h2 className="text-lg font-bold text-slate-950">NHÀ THUỐC SMART AI</h2>
                  <span className="text-xs text-slate-400 block">Địa chỉ: Chi nhánh Số 1 - Hà Nội</span>
                  <span className="text-xs text-slate-400 block">Điện thoại: 1900 xxxx</span>
                </div>
                <div className="text-right space-y-1">
                  <span className="block text-sm font-bold text-slate-900">{selectedOrder.MaDonHang}</span>
                  <span className="text-xs text-slate-400 flex items-center justify-end">
                    <Clock className="h-3.5 w-3.5 mr-1" />
                    {new Date(selectedOrder.NgayTao).toLocaleString("vi-VN")}
                  </span>
                </div>
              </div>

              <hr className="border-slate-100" />

              {/* Thông tin khách hàng */}
              <div className="text-xs space-y-1 text-slate-600">
                <div>
                  <span className="font-semibold text-slate-400 mr-2">Khách hàng:</span>
                  <span className="font-bold text-slate-800">{selectedOrder.TenKhachHang}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-400 mr-2">Dược sĩ phụ trách:</span>
                  <span className="font-bold text-slate-800">Dược Sĩ Trực Ca</span>
                </div>
              </div>

              {/* Bảng kê chi tiết sản phẩm */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      <th className="py-2.5 px-3">Tên Thuốc (SKU)</th>
                      <th className="py-2.5 px-3 text-right">Số Lượng</th>
                      <th className="py-2.5 px-3 text-right">Đơn Giá</th>
                      <th className="py-2.5 px-3 text-right">Thành Tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedOrder.details?.map((detail) => (
                      <tr key={detail.ID} className="text-slate-700">
                        <td className="py-3 px-3">
                          <span className="font-bold block text-slate-900">{detail.thuoc?.TenThuoc || "Không rõ sản phẩm"}</span>
                          <span className="text-[10px] text-slate-400 font-mono">SKU: {detail.thuoc?.SKU}</span>
                        </td>
                        <td className="py-3 px-3 text-right font-semibold">
                          {detail.SoLuong}
                        </td>
                        <td className="py-3 px-3 text-right text-slate-500">
                          {detail.GiaBanLucMua.toLocaleString()} đ
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-slate-900">
                          {(detail.GiaBanLucMua * detail.SoLuong).toLocaleString()} đ
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Tổng kết tiền */}
              <div className="flex justify-end pt-3">
                <div className="w-64 space-y-2 text-right">
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Tổng cộng:</span>
                    <span>{selectedOrder.TongTien.toLocaleString()} đ</span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Khấu trừ thuế (0%):</span>
                    <span>0 đ</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-slate-900 border-t border-slate-100 pt-2">
                    <span>Thực Thanh Toán:</span>
                    <span className="text-emerald-600 text-base">{selectedOrder.TongTien.toLocaleString()} đ</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer nút in */}
            <div className="flex justify-between items-center pt-6 mt-6 border-t border-slate-100 print:hidden">
              <button
                type="button"
                onClick={() => handleDeleteOrder(selectedOrder.ID, selectedOrder.MaDonHang)}
                className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors border border-rose-100 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Hủy Hóa Đơn (Hoàn Kho)
              </button>
              
              <div className="flex space-x-2">
                <button
                  type="button"
                  onClick={() => setDetailModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-600 rounded-xl text-xs font-medium hover:bg-slate-200 cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-medium hover:bg-emerald-700 flex items-center cursor-pointer"
                >
                  <Printer className="h-4 w-4 mr-1.5" />
                  In Hóa Đơn
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
