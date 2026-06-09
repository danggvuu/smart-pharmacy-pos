import React from "react";
import { 
  Search, 
  Plus, 
  Edit2, 
  Trash2, 
  ChevronLeft, 
  ChevronRight, 
  AlertCircle,
  X,
  Filter
} from "lucide-react";
import { api } from "../services/api";
import MedicineDetailModal from "./MedicineDetailModal";
import { getUnitOptions } from "../utils/cartUtils";

export default function Inventory({ activeTab }) {
  const [data, setData] = React.useState({ items: [], total: 0, categories: [] });
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [loading, setLoading] = React.useState(true);

  // Modal State
  const [editModalOpen, setEditModalOpen] = React.useState(false);
  const [createModalOpen, setCreateModalOpen] = React.useState(false);
  const [selectedDrug, setSelectedDrug] = React.useState(null);

  // Detail Modal State
  const [detailModalOpen, setDetailModalOpen] = React.useState(false);
  const [viewingDrug, setViewingDrug] = React.useState(null);

  // Form States
  const [editForm, setEditForm] = React.useState({ GiaBan: 0, SoLuongTon: 0 });
  const [editPriceUnit, setEditPriceUnit] = React.useState("");
  const [editPriceValue, setEditPriceValue] = React.useState(0);
  const [createForm, setCreateForm] = React.useState({
    SKU: "", TenThuoc: "", TenWeb: "", ThanhPhan: "", 
    HangSanXuat: "", QuyCach: "", DangBaoChe: "", 
    GiaBan: 0, DonViTinh: "Viên", DanhMuc: "Thuốc", SoLuongTon: 100
  });

  const fetchMedicines = () => {
    setLoading(true);
    api.getMedicines(page, 10, search, category)
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Lỗi lấy danh mục thuốc:", err);
        setLoading(false);
      });
  };

  React.useEffect(() => {
    if (activeTab === "inventory") {
      fetchMedicines();
    }
  }, [activeTab, page, category]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchMedicines();
  };

  const handleEditClick = (drug) => {
    setSelectedDrug(drug);
    const options = getUnitOptions(drug.QuyCach, drug.DonViTinh, drug.GiaBan);
    const firstUnitOpt = options[0];
    setEditForm({ GiaBan: drug.GiaBan, SoLuongTon: drug.SoLuongTon });
    setEditPriceUnit(firstUnitOpt?.unit || drug.DonViTinh || "Viên");
    setEditPriceValue(drug.GiaBan);
    setEditModalOpen(true);
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    api.updateMedicine(selectedDrug.ID, editForm)
      .then(() => {
        setEditModalOpen(false);
        fetchMedicines();
      })
      .catch((err) => alert("Lỗi khi cập nhật thuốc: " + err.message));
  };

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    api.createMedicine(createForm)
      .then(() => {
        setCreateModalOpen(false);
        setPage(1);
        setCreateForm({
          SKU: "", TenThuoc: "", TenWeb: "", ThanhPhan: "", 
          HangSanXuat: "", QuyCach: "", DangBaoChe: "", 
          GiaBan: 0, DonViTinh: "Viên", DanhMuc: "Thuốc", SoLuongTon: 100
        });
        fetchMedicines();
      })
      .catch((err) => alert("Lỗi khi thêm thuốc: " + err.response?.data?.detail || err.message));
  };

  const handleDeleteClick = (id, name) => {
    if (window.confirm(`Bạn có chắc chắn muốn xóa thuốc "${name}" khỏi danh mục kho?`)) {
      api.deleteMedicine(id)
        .then(() => fetchMedicines())
        .catch((err) => alert("Lỗi khi xóa: " + err.message));
    }
  };

  const totalPages = Math.ceil(data.total / 10);

  const getPageNumbers = () => {
    const pages = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);
      let start = Math.max(2, page - 1);
      let end = Math.min(totalPages - 1, page + 1);
      if (page <= 3) {
        end = 4;
      } else if (page >= totalPages - 2) {
        start = totalPages - 3;
      }
      if (start > 2) {
        pages.push("...");
      }
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
      if (end < totalPages - 1) {
        pages.push("...");
      }
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div className="space-y-6">
      {/* ── SEARCH & FILTER BAR ── */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Form tìm kiếm */}
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-96">
          <input
            type="text"
            placeholder="Tìm theo Tên thuốc, SKU, Hoạt chất..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
          />
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
        </form>

        {/* Cấu hình Lọc Danh mục & Thêm thuốc */}
        <div className="flex w-full md:w-auto items-center justify-end space-x-3">
          <div className="relative flex items-center bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-600">
            <Filter className="h-4 w-4 text-slate-400 mr-2" />
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="bg-transparent focus:outline-none text-sm cursor-pointer pr-4"
            >
              <option value="">Tất cả danh mục</option>
              {data.categories?.map((cat, idx) => (
                <option key={idx} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <button
            onClick={() => setCreateModalOpen(true)}
            className="flex items-center px-4 py-2.5 bg-emerald-600 text-white rounded-xl font-medium text-sm hover:bg-emerald-700 transition-all-300 shadow-md shadow-emerald-600/20"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Thêm Thuốc
          </button>
        </div>
      </div>

      {/* ── TABLE PRODUCTS LIST ── */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-emerald-500"></div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-4 px-6">Thuốc & SKU</th>
                  <th className="py-4 px-6">Thành Phần</th>
                  <th className="py-4 px-6">Danh Mục</th>
                  <th className="py-4 px-6 text-right">Giá Bán</th>
                  <th className="py-4 px-6 text-right">Tồn Kho</th>
                  <th className="py-4 px-6 text-center">Hành Động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {data.items?.length > 0 ? data.items.map((drug) => (
                  <tr key={drug.ID} className="hover:bg-slate-50/50 transition-colors">
                    {/* Tên thuốc & SKU */}
                    <td className="py-4 px-6">
                      <div className="flex items-center">
                        <div 
                          className="h-10 w-10 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700 font-bold overflow-hidden mr-3 cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={() => { setViewingDrug(drug); setDetailModalOpen(true); }}
                          title="Xem chi tiết"
                        >
                          {drug.AnhDaiDien ? (
                            <img src={drug.AnhDaiDien} alt={drug.TenThuoc} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            drug.TenThuoc[0]
                          )}
                        </div>
                        <div>
                          <span 
                            className="block font-bold text-slate-900 cursor-pointer hover:text-emerald-600 transition-colors"
                            onClick={() => { setViewingDrug(drug); setDetailModalOpen(true); }}
                            title="Xem chi tiết"
                          >
                            {drug.TenThuoc}
                          </span>
                          <span className="text-xs text-slate-400 font-mono">SKU: {drug.SKU}</span>
                        </div>
                      </div>
                    </td>

                    {/* Hoạt chất */}
                    <td className="py-4 px-6 text-slate-600 max-w-xs truncate">
                      {drug.ThanhPhan || "Chưa rõ thành phần"}
                    </td>

                    {/* Danh mục */}
                    <td className="py-4 px-6">
                      <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-700">
                        {drug.DanhMuc}
                      </span>
                    </td>

                    {/* Giá bán */}
                    <td className="py-4 px-6 text-right font-bold text-slate-900">
                      {drug.GiaBan.toLocaleString()} đ <span className="text-xs text-slate-400 font-normal">/{drug.DonViTinh}</span>
                    </td>

                    {/* Tồn kho */}
                    <td className="py-4 px-6 text-right">
                      {drug.SoLuongTon <= 10 ? (
                        <span className="inline-flex items-center text-xs font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md border border-orange-100">
                          <AlertCircle className="h-3 w-3 mr-1" />
                          Chỉ còn {drug.SoLuongTon}
                        </span>
                      ) : (
                        <span className="font-semibold text-slate-700">{drug.SoLuongTon}</span>
                      )}
                    </td>

                    {/* Hành động */}
                    <td className="py-4 px-6 text-center space-x-2">
                      <button
                        onClick={() => handleEditClick(drug)}
                        className="inline-flex items-center p-1.5 bg-slate-100 hover:bg-emerald-50 text-slate-500 hover:text-emerald-700 rounded-lg transition-colors"
                        title="Sửa kho/giá"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteClick(drug.ID, drug.TenThuoc)}
                        className="inline-flex items-center p-1.5 bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-700 rounded-lg transition-colors"
                        title="Xóa thuốc"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-slate-400">Không tìm thấy dược phẩm nào trong kho.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ── PAGINATION BAR ── */}
        {!loading && totalPages > 1 && (
          <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Hiển thị trang {page}/{totalPages} (Tổng cộng {data.total} thuốc)
            </span>
            <div className="flex items-center space-x-1.5">
              <button
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                disabled={page === 1}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              
              {getPageNumbers().map((p, idx) => {
                if (p === "...") {
                  return (
                    <span key={`dots-${idx}`} className="px-2 py-1 text-slate-400 text-xs font-semibold">
                      ...
                    </span>
                  );
                }
                return (
                  <button
                    key={`page-${p}`}
                    onClick={() => setPage(p)}
                    className={`px-3 py-1 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                      page === p
                        ? "bg-emerald-600 border-emerald-600 text-white shadow-md shadow-emerald-600/10"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-350"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}

              <button
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                disabled={page === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── MODAL CHỈNH SỬA TỒN KHO & GIÁ ── */}
      {editModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-900">Cập Nhật Kho & Giá Bán</h3>
              <button onClick={() => setEditModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <span className="block text-xs text-slate-400 font-semibold mb-1">Thuốc đang chọn</span>
                <span className="text-sm font-bold text-slate-900 block">{selectedDrug?.TenThuoc}</span>
                <span className="block text-xs text-slate-400 mt-0.5">Quy cách: {selectedDrug?.QuyCach || "Không có quy cách"}</span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-1">
                  <label className="block text-xs font-bold text-slate-500 mb-1">Đơn vị sửa giá</label>
                  <select
                    value={editPriceUnit}
                    onChange={(e) => {
                      const newUnit = e.target.value;
                      setEditPriceUnit(newUnit);
                      const options = getUnitOptions(selectedDrug?.QuyCach, selectedDrug?.DonViTinh, editForm.GiaBan);
                      const opt = options.find(o => o.unit === newUnit);
                      if (opt) {
                        setEditPriceValue(opt.price);
                      }
                    }}
                    className="w-full px-2 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-xs bg-white cursor-pointer"
                  >
                    {getUnitOptions(selectedDrug?.QuyCach, selectedDrug?.DonViTinh, editForm.GiaBan).map((opt) => (
                      <option key={opt.unit} value={opt.unit}>{opt.unit}</option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-bold text-slate-500 mb-1">Giá bán của {editPriceUnit} (đ)</label>
                  <input
                    type="number"
                    value={editPriceValue}
                    onChange={(e) => {
                      const val = parseInt(e.target.value) || 0;
                      setEditPriceValue(val);
                      const options = getUnitOptions(selectedDrug?.QuyCach, selectedDrug?.DonViTinh, 1);
                      const opt = options.find(o => o.unit === editPriceUnit);
                      const conversion = opt ? opt.conversion : 1;
                      const newBasePrice = Math.round(val / conversion);
                      setEditForm(prev => ({ ...prev, GiaBan: newBasePrice }));
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-semibold text-slate-900"
                    required
                  />
                </div>
              </div>

              {editPriceUnit !== selectedDrug?.DonViTinh && (
                <div className="bg-emerald-50/50 border border-emerald-100 p-2.5 rounded-xl text-[11px] text-emerald-800 font-medium">
                  <span>Quy đổi: <strong>{editPriceValue.toLocaleString()} đ/{editPriceUnit}</strong> tương đương <strong>{editForm.GiaBan.toLocaleString()} đ/{selectedDrug?.DonViTinh}</strong> (1 {editPriceUnit} = {
                    (() => {
                      const options = getUnitOptions(selectedDrug?.QuyCach, selectedDrug?.DonViTinh, 1);
                      const opt = options.find(o => o.unit === editPriceUnit);
                      return opt ? opt.conversion : 1;
                    })()
                  } {selectedDrug?.DonViTinh})</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Số Lượng Tồn Kho (đơn vị gốc: {selectedDrug?.DonViTinh})</label>
                <input
                  type="number"
                  value={editForm.SoLuongTon}
                  onChange={(e) => setEditForm({ ...editForm, SoLuongTon: parseInt(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  required
                />
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-600 rounded-xl text-sm font-medium hover:bg-slate-200"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700"
                >
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL THÊM THUỐC MỚI ── */}
      {createModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl w-full max-w-xl p-6 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-900">Thêm Dược Phẩm Mới Vào Danh Mục</h3>
              <button onClick={() => setCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* SKU */}
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Mã SKU (Duy nhất)</label>
                <input
                  type="text"
                  placeholder="Ví dụ: 00012345"
                  value={createForm.SKU}
                  onChange={(e) => setCreateForm({ ...createForm, SKU: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  required
                />
              </div>

              {/* Tên Thuốc */}
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Tên Thuốc Thương Mại</label>
                <input
                  type="text"
                  placeholder="Ví dụ: PANADOL EXTRA"
                  value={createForm.TenThuoc}
                  onChange={(e) => setCreateForm({ ...createForm, TenThuoc: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  required
                />
              </div>

              {/* Hoạt Chất */}
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-500 mb-1">Hoạt Chất & Hàm Lượng (Thành Phần)</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Paracetamol 500mg, Caffeine 65mg"
                  value={createForm.ThanhPhan}
                  onChange={(e) => setCreateForm({ ...createForm, ThanhPhan: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                />
              </div>

              {/* Hãng sản xuất */}
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Hãng Sản Xuất</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Sanofi"
                  value={createForm.HangSanXuat}
                  onChange={(e) => setCreateForm({ ...createForm, HangSanXuat: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                />
              </div>

              {/* Quy Cách Đóng Gói */}
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Quy Cách Đóng Gói</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Hộp 12 vỉ x 10 viên"
                  value={createForm.QuyCach}
                  onChange={(e) => setCreateForm({ ...createForm, QuyCach: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                />
              </div>

              {/* Danh Mục */}
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Nhóm Điều Trị (Danh Mục)</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Thuốc giảm đau, hạ sốt"
                  value={createForm.DanhMuc}
                  onChange={(e) => setCreateForm({ ...createForm, DanhMuc: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                />
              </div>

              {/* Dạng bào chế */}
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Dạng Bào Chế</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Viên nén sủi"
                  value={createForm.DangBaoChe}
                  onChange={(e) => setCreateForm({ ...createForm, DangBaoChe: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                />
              </div>

              {/* Đơn vị tính */}
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Đơn Vị Tính</label>
                <select
                  value={createForm.DonViTinh}
                  onChange={(e) => setCreateForm({ ...createForm, DonViTinh: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm bg-white"
                >
                  <option value="Viên">Viên</option>
                  <option value="Vỉ">Vỉ</option>
                  <option value="Hộp">Hộp</option>
                  <option value="Chai">Chai</option>
                  <option value="Ống">Ống</option>
                  <option value="Tuýp">Tuýp</option>
                  <option value="Gói">Gói</option>
                </select>
              </div>

              {/* Giá bán */}
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Giá Bán Lẻ (đ)</label>
                <input
                  type="number"
                  value={createForm.GiaBan}
                  onChange={(e) => setCreateForm({ ...createForm, GiaBan: parseInt(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  required
                />
              </div>

              {/* Số lượng tồn kho ban đầu */}
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Số Lượng Tồn Kho Ban Đầu</label>
                <input
                  type="number"
                  value={createForm.SoLuongTon}
                  onChange={(e) => setCreateForm({ ...createForm, SoLuongTon: parseInt(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  required
                />
              </div>

              {/* Link ảnh */}
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Đường Dẫn Hình Ảnh (Link URL)</label>
                <input
                  type="text"
                  placeholder="https://example.com/image.jpg"
                  value={createForm.AnhDaiDien}
                  onChange={(e) => setCreateForm({ ...createForm, AnhDaiDien: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                />
              </div>

              {/* Nút gửi */}
              <div className="md:col-span-2 flex justify-end space-x-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-600 rounded-xl text-sm font-medium hover:bg-slate-200"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700"
                >
                  Thêm Vào Kho
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailModalOpen && viewingDrug && (
        <MedicineDetailModal 
          medicine={viewingDrug} 
          onClose={() => setDetailModalOpen(false)} 
        />
      )}
    </div>
  );
}

