import React from "react";
import { X, Shield, Package, Tag, FileText, ShoppingCart } from "lucide-react";
import { getUnitOptions } from "../utils/cartUtils";

export default function MedicineDetailModal({ medicine, onClose, onAddToCart }) {
  if (!medicine) return null;

  const options = React.useMemo(() => {
    return getUnitOptions(medicine.QuyCach || medicine.specification, medicine.DonViTinh || medicine.unit, medicine.GiaBan || medicine.price);
  }, [medicine]);
  
  const [selectedUnit, setSelectedUnit] = React.useState(options[0]);
  
  React.useEffect(() => {
    setSelectedUnit(options[0]);
  }, [options]);

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 overflow-y-auto animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl border border-slate-200/80 flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 p-4 shrink-0 bg-slate-50/50">
          <div className="flex items-center space-x-2">
            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded-full uppercase">
              {medicine.DanhMuc}
            </span>
            <span className="text-xs text-slate-400 font-mono">SKU: {medicine.SKU}</span>
          </div>
          <button 
            onClick={onClose} 
            className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 p-1.5 rounded-lg transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Top Info: Image & Basic details */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Image Zone */}
            <div className="md:col-span-5 h-48 bg-slate-50 border border-slate-100 rounded-xl overflow-hidden flex items-center justify-center relative shrink-0">
              {medicine.AnhDaiDien ? (
                <img 
                  src={medicine.AnhDaiDien} 
                  alt={medicine.TenThuoc} 
                  className="h-full w-full object-contain p-2"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="text-slate-300 font-bold text-6xl uppercase">
                  {medicine.TenThuoc[0]}
                </div>
              )}
            </div>

            {/* Basic Info Zone */}
            <div className="md:col-span-7 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <h2 className="text-lg font-bold text-slate-900 leading-snug">
                  {medicine.TenThuoc}
                </h2>
                <div className="flex items-center space-x-4 text-xs text-slate-500">
                  <span className="flex items-center">
                    <Shield className="h-3.5 w-3.5 mr-1 text-emerald-500" />
                    Hãng: <strong className="text-slate-700 ml-1">{medicine.HangSanXuat}</strong>
                  </span>
                  <span className="flex items-center">
                    <Package className="h-3.5 w-3.5 mr-1 text-blue-500" />
                    Quy cách: <strong className="text-slate-700 ml-1">{medicine.QuyCach}</strong>
                  </span>
                </div>
              </div>

              {/* Price Tag */}
              <div className="bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-100/50">
                <span className="text-[10px] text-emerald-600 font-bold uppercase block tracking-wider mb-0.5">Giá Bán Lẻ ({selectedUnit?.unit})</span>
                <div className="flex items-baseline space-x-1">
                  <span className="text-2xl font-black text-emerald-600">
                    {(selectedUnit?.price || medicine.GiaBan).toLocaleString()}
                  </span>
                  <span className="text-xs font-bold text-emerald-600">đ / {selectedUnit?.unit || medicine.DonViTinh}</span>
                </div>
              </div>

              {/* Chọn đơn vị bán */}
              {options.length > 1 && (
                <div className="space-y-1.5">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Chọn Đơn Vị Bán</span>
                  <div className="flex flex-wrap gap-1.5">
                    {options.map((opt) => (
                      <button
                        key={opt.unit}
                        type="button"
                        onClick={() => setSelectedUnit(opt)}
                        className={`px-3 py-1 border text-xs font-bold transition-all duration-200 cursor-pointer rounded-lg ${
                          selectedUnit?.unit === opt.unit
                            ? "bg-emerald-600 border-emerald-600 text-white shadow-md shadow-emerald-600/10"
                            : "bg-white border-slate-200 text-slate-600 hover:border-slate-350 hover:bg-slate-50"
                        }`}
                      >
                        {opt.unit} ({(opt.price).toLocaleString()} đ)
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Stock status */}
              <div className="flex items-center justify-between text-xs border-t border-slate-100 pt-3">
                <span className="text-slate-400">
                  Tồn kho: <strong className="text-slate-700">{medicine.SoLuongTon} {medicine.DonViTinh}</strong>
                </span>
                <span className="text-slate-400">
                  Đã bán: <strong className="text-slate-700">{medicine.DaBan} {medicine.DonViTinh}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Section: Active Ingredients */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/50 space-y-2">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center">
              <Tag className="h-4 w-4 text-emerald-500 mr-1.5 shrink-0" />
              Thành Phần Hoạt Chất
            </h4>
            <div className="text-sm font-semibold text-slate-800 bg-white px-3 py-2 border border-slate-100 rounded-lg">
              {medicine.ThanhPhan || "Chưa có thông tin hoạt chất chính"}
            </div>
          </div>

          {/* Section: Formulation & Unit */}
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="border border-slate-100 p-3 rounded-xl bg-white space-y-1">
              <span className="text-slate-400 font-semibold block">Dạng Bào Chế</span>
              <span className="font-bold text-slate-800">{medicine.DangBaoChe || "Chưa rõ"}</span>
            </div>
            <div className="border border-slate-100 p-3 rounded-xl bg-white space-y-1">
              <span className="text-slate-400 font-semibold block">Đơn Vị Tính Kê Đơn</span>
              <span className="font-bold text-slate-800">{medicine.DonViTinh}</span>
            </div>
          </div>

          {/* Section: Web Description / User manual */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center">
              <FileText className="h-4 w-4 text-emerald-500 mr-1.5 shrink-0" />
              Chỉ Định & Mô Tả Chi Tiết (Từ Long Châu)
            </h4>
            <div className="text-sm leading-relaxed text-slate-600 bg-slate-50/50 p-4 border border-slate-100 rounded-xl max-h-48 overflow-y-auto">
              {medicine.TenWeb || "Chưa có tờ hướng dẫn sử dụng và mô tả đầy đủ của sản phẩm."}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-100 p-4 shrink-0 bg-slate-50/50 flex justify-end space-x-2">
          <button 
            onClick={onClose}
            className="px-4 py-2 bg-slate-200/80 text-slate-700 hover:bg-slate-200 rounded-xl text-sm font-bold transition-colors"
          >
            Đóng
          </button>
          {onAddToCart && (
            <button 
              onClick={() => {
                onAddToCart(medicine, 1, selectedUnit);
                onClose();
              }}
              className="px-4 py-2 bg-emerald-600 text-white hover:bg-emerald-700 rounded-xl text-sm font-bold shadow-md shadow-emerald-600/10 flex items-center transition-colors cursor-pointer"
            >
              <ShoppingCart className="h-4 w-4 mr-1.5" />
              Thêm Vào Giỏ
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
