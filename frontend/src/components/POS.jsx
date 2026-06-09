import React from "react";
import { 
  Search, 
  Trash2, 
  UploadCloud, 
  FileText, 
  Check, 
  AlertTriangle,
  Info,
  ShieldCheck,
  ShoppingBag,
  Plus,
  Minus,
  Edit2
} from "lucide-react";
import { api } from "../services/api";
import MedicineDetailModal from "./MedicineDetailModal";
import { getUnitOptions } from "../utils/cartUtils";

// Helper to parse simple markdown bold/italic inside cells
function formatMarkdownToHtml(markdownStr) {
  if (!markdownStr) return "";
  
  // Escape HTML tags to prevent XSS
  let html = markdownStr
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
    
  // Replace bold **text** -> <strong>text</strong>
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-slate-950">$1</strong>');
  
  // Replace italic *text* -> <em>text</em>
  html = html.replace(/\*(.*?)\*/g, '<em class="italic text-slate-800">$1</em>');
  
  return html;
}

// Custom Markdown parser that converts tables, bullet points, headers into beautiful Tailwind HTML
function parseInteractionReport(report) {
  if (!report || !report.details) return "";
  
  // Replace double-escaped newlines with actual newlines to split correctly
  const cleanedDetails = report.details.replace(/\\n/g, "\n");
  const lines = cleanedDetails.split("\n");
  let htmlResult = [];
  
  let inTable = false;
  let tableHeaders = [];
  let tableRows = [];
  
  const severity = report.severity || "AN_TOAN";
  
  // Style config based on severity
  const theme = {
    NGUY_HIEM: {
      tableBorder: "border-rose-200/50",
      theadBg: "bg-rose-100",
      theadText: "text-rose-900",
      rowHover: "hover:bg-rose-50/50",
      rowBg: "bg-white",
      tdText: "text-rose-950",
      bulletClass: "text-rose-950",
      paraClass: "text-rose-950/90",
    },
    CANH_BAO: {
      tableBorder: "border-amber-200/50",
      theadBg: "bg-amber-100",
      theadText: "text-amber-900",
      rowHover: "hover:bg-amber-50/50",
      rowBg: "bg-white",
      tdText: "text-amber-950",
      bulletClass: "text-amber-955",
      paraClass: "text-amber-955/90",
    },
    AN_TOAN: {
      tableBorder: "border-emerald-200/50",
      theadBg: "bg-emerald-100",
      theadText: "text-emerald-900",
      rowHover: "hover:bg-emerald-50/50",
      rowBg: "bg-white",
      tdText: "text-emerald-950",
      bulletClass: "text-emerald-955",
      paraClass: "text-emerald-955/90",
    }
  }[severity] || {
    tableBorder: "border-slate-200",
    theadBg: "bg-slate-50",
    theadText: "text-slate-700",
    rowHover: "hover:bg-slate-50",
    rowBg: "bg-white",
    tdText: "text-slate-600",
    bulletClass: "text-slate-700",
    paraClass: "text-slate-700"
  };

  const renderTableHtml = (headers, rows) => {
    let tableHtml = `<div class="overflow-x-auto my-3 border ${theme.tableBorder} rounded-xl shadow-sm bg-white/95 backdrop-blur-sm">`;
    tableHtml += `<table class="min-w-full divide-y ${theme.tableBorder} text-[11px]">`;
    
    // Header
    tableHtml += `<thead class="${theme.theadBg}"><tr>`;
    headers.forEach(h => {
      tableHtml += `<th class="px-3 py-2 text-left font-bold ${theme.theadText} uppercase tracking-wider text-[10px]">${formatMarkdownToHtml(h)}</th>`;
    });
    tableHtml += `</tr></thead>`;
    
    // Body
    tableHtml += `<tbody class="divide-y ${theme.tableBorder} ${theme.rowBg}">`;
    rows.forEach(row => {
      tableHtml += `<tr class="${theme.rowHover} transition-colors">`;
      row.forEach(cell => {
        tableHtml += `<td class="px-3 py-2.5 ${theme.tdText} font-medium whitespace-pre-wrap">${formatMarkdownToHtml(cell)}</td>`;
      });
      tableHtml += `</tr>`;
    });
    tableHtml += `</tbody></table></div>`;
    return tableHtml;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    
    // Detect table row if it contains "|"
    if (line.includes('|')) {
      let cells = line.split('|').map(c => c.trim());
      if (cells[0] === "") cells.shift();
      if (cells[cells.length - 1] === "") cells.pop();
      
      // Check if it is a separator/divider row (e.g. |---|---| or ---|---|)
      const isDivider = cells.length > 0 && cells.every(c => c.match(/^:?-+:?$/));
      
      if (isDivider) {
        i++;
        continue;
      }
      
      if (!inTable) {
        inTable = true;
        tableHeaders = cells;
      } else {
        tableRows.push(cells);
      }
      i++;
    } else {
      if (inTable) {
        htmlResult.push(renderTableHtml(tableHeaders, tableRows));
        inTable = false;
        tableHeaders = [];
        tableRows = [];
      }
      
      if (line) {
        if (line.startsWith('### ')) {
          htmlResult.push(`<h4 class="font-bold text-xs text-slate-900 mt-3 mb-1">${formatMarkdownToHtml(line.substring(4))}</h4>`);
        } else if (line.startsWith('## ')) {
          htmlResult.push(`<h3 class="font-bold text-sm text-slate-900 mt-4 mb-1.5">${formatMarkdownToHtml(line.substring(3))}</h3>`);
        } else if (line.startsWith('# ')) {
          htmlResult.push(`<h2 class="font-bold text-base text-slate-950 mt-4 mb-2">${formatMarkdownToHtml(line.substring(2))}</h2>`);
        } else if (line.startsWith('- ') || line.startsWith('* ')) {
          htmlResult.push(`<li class="ml-4 list-disc ${theme.bulletClass} leading-relaxed my-0.5">${formatMarkdownToHtml(line.substring(2))}</li>`);
        } else if (line.match(/^\d+\.\s/)) {
          const match = line.match(/^(\d+)\.\s(.*)/);
          htmlResult.push(`<li class="ml-4 list-decimal ${theme.bulletClass} leading-relaxed my-0.5">${formatMarkdownToHtml(match[2])}</li>`);
        } else {
          htmlResult.push(`<p class="${theme.paraClass} leading-relaxed my-1">${formatMarkdownToHtml(line)}</p>`);
        }
      }
      i++;
    }
  }
  
  if (inTable) {
    htmlResult.push(renderTableHtml(tableHeaders, tableRows));
  }
  
  return htmlResult.join("\n");
}



export default function POS({ activeTab }) {
  const [cart, setCart] = React.useState([]);
  const [customerName, setCustomerName] = React.useState("Khách vãng lai");
  const [editingPriceItemId, setEditingPriceItemId] = React.useState(null);
  
  // Search Catalog State
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchResults, setSearchResults] = React.useState([]);
  
  // OCR Scan Prescription State
  const [scanning, setScanning] = React.useState(false);
  const [scanResult, setScanResult] = React.useState(null);
  
  // AI Interaction Checker State
  const [checkingInteraction, setCheckingInteraction] = React.useState(false);
  const [interactionReport, setInteractionReport] = React.useState(null);

  // Detail Modal State
  const [detailModalOpen, setDetailModalOpen] = React.useState(false);
  const [viewingDrug, setViewingDrug] = React.useState(null);

  // AI Interaction Advisory Modal State
  const [interactionModalOpen, setInteractionModalOpen] = React.useState(false);

  // Recommendations State
  const [recommendedDrugs, setRecommendedDrugs] = React.useState([]);
  const [allCategories, setAllCategories] = React.useState([]);
  const [selectedCategory, setSelectedCategory] = React.useState("");

  // Tải các gợi ý thuốc mặc định ban đầu & danh mục
  React.useEffect(() => {
    api.getMedicines(1, 6, "", "")
      .then((res) => {
        setRecommendedDrugs(res.items || []);
        if (res.categories) {
          setAllCategories(res.categories);
        }
      })
      .catch((error) => console.error("Lỗi lấy thuốc gợi ý:", error));
  }, []);

  // 1. Tìm kiếm thuốc trong danh mục kho nhanh (cho Dược sĩ chọn thủ công)
  React.useEffect(() => {
    if (searchQuery.trim().length >= 2 || selectedCategory) {
      api.getMedicines(1, 15, searchQuery, selectedCategory)
        .then((res) => setSearchResults(res.items || []))
        .catch((err) => console.error(err));
    } else {
      setSearchResults([]);
    }
  }, [searchQuery, selectedCategory]);

  // 2. Tự động kiểm tra tương tác thuốc mỗi khi giỏ hàng thay đổi
  React.useEffect(() => {
    if (cart.length >= 2) {
      setCheckingInteraction(true);
      const medicineIds = cart.map((item) => item.ID);
      api.checkInteraction(medicineIds)
        .then((report) => {
          setInteractionReport(report);
          setCheckingInteraction(false);
        })
        .catch((err) => {
          console.error("Lỗi kiểm tra tương tác:", err);
          setCheckingInteraction(false);
        });
    } else {
      setInteractionReport(null);
    }
  }, [cart]);

  // 3. Thêm sản phẩm vào giỏ hàng
  const addToCart = (drug, quantity = 1, selectedUnit = null) => {
    const options = getUnitOptions(drug.QuyCach || drug.specification, drug.DonViTinh || drug.unit, drug.GiaBan || drug.price);
    const unit = selectedUnit || options[0];

    setCart((prev) => {
      const existing = prev.find((item) => item.ID === drug.ID);
      if (existing) {
        const existingBaseUnits = existing.quantity * (existing.selectedUnit?.conversion || 1);
        const addedBaseUnits = quantity * unit.conversion;
        const newTotalBaseUnits = existingBaseUnits + addedBaseUnits;

        if (newTotalBaseUnits > drug.SoLuongTon) {
          alert(`Sản phẩm ${drug.TenThuoc} chỉ còn ${drug.SoLuongTon} sản phẩm (đơn vị gốc) trong kho.`);
          return prev;
        }
        
        if (existing.selectedUnit?.unit === unit.unit) {
          return prev.map((item) => 
            item.ID === drug.ID ? { ...item, quantity: item.quantity + quantity } : item
          );
        } else {
          const newQty = Math.round(newTotalBaseUnits / unit.conversion) || 1;
          return prev.map((item) => 
            item.ID === drug.ID ? { ...item, quantity: newQty, selectedUnit: unit } : item
          );
        }
      }
      
      const totalBaseUnits = quantity * unit.conversion;
      if (totalBaseUnits > drug.SoLuongTon) {
        alert(`Sản phẩm ${drug.TenThuoc} chỉ còn ${drug.SoLuongTon} sản phẩm (đơn vị gốc) trong kho.`);
        return prev;
      }
      return [...prev, { ...drug, quantity, selectedUnit: unit }];
    });
  };

  // 4. Thay đổi số lượng sản phẩm trong giỏ hàng
  const updateQuantity = (drugId, amount) => {
    setCart((prev) => 
      prev.map((item) => {
        if (item.ID === drugId) {
          const newQty = item.quantity + amount;
          if (newQty <= 0) return null;
          
          const totalBaseUnits = newQty * (item.selectedUnit?.conversion || 1);
          if (totalBaseUnits > item.SoLuongTon) {
            alert(`Sản phẩm chỉ còn ${item.SoLuongTon} sản phẩm trong kho.`);
            return item;
          }
          return { ...item, quantity: newQty };
        }
        return item;
      }).filter(Boolean)
    );
  };

  // 4.5. Thay đổi đơn vị bán của sản phẩm trong giỏ hàng
  const handleCartUnitChange = (drugId, unitName) => {
    setCart((prev) => 
      prev.map((item) => {
        if (item.ID === drugId) {
          const options = getUnitOptions(item.QuyCach || item.specification, item.DonViTinh || item.unit, item.GiaBan || item.price);
          const newUnit = options.find((o) => o.unit === unitName) || item.selectedUnit;
          
          const totalBaseUnits = item.quantity * newUnit.conversion;
          if (totalBaseUnits > item.SoLuongTon) {
            alert(`Sản phẩm ${item.TenThuoc} chỉ còn ${item.SoLuongTon} sản phẩm (đơn vị gốc) trong kho. Việc chuyển sang bán theo ${unitName} cần ${totalBaseUnits} sản phẩm, vượt quá tồn kho.`);
            return item;
          }
          return { ...item, selectedUnit: newUnit, customPrice: undefined };
        }
        return item;
      })
    );
  };

  // 4.6. Lưu giá bán tùy chỉnh được nhập từ giỏ hàng
  const saveCustomPrice = (drugId, price) => {
    setCart((prev) => 
      prev.map((item) => {
        if (item.ID === drugId) {
          const finalPrice = isNaN(price) || price <= 0 ? undefined : price;
          return { ...item, customPrice: finalPrice };
        }
        return item;
      })
    );
    setEditingPriceItemId(null);
  };

  // 5. Xóa khỏi giỏ hàng
  const removeFromCart = (drugId) => {
    setCart((prev) => prev.filter((item) => item.ID !== drugId));
  };

  // 6. Xử lý quét đơn thuốc ảnh bằng AI
  const handlePrescriptionUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setScanning(true);
    setScanResult(null);

    try {
      const res = await api.scanPrescription(file);
      setScanResult(res);
      if (res.patient_name && res.patient_name !== "Khách vãng lai") {
        setCustomerName(res.patient_name);
      }
    } catch (err) {
      alert("Lỗi khi tải đơn thuốc lên phân tích: " + err.message);
    } finally {
      setScanning(false);
    }
  };

  // 7. Nạp tất cả thuốc đã map từ đơn quét vào giỏ hàng
  const loadScanToCart = () => {
    if (!scanResult || !scanResult.medicines) return;
    
    let addedCount = 0;
    scanResult.medicines.forEach((med) => {
      if (med.matched) {
        // Tạo object thuốc giả lập từ kết quả match để add vào giỏ
        const drugObj = {
          ID: med.medicine_id,
          SKU: med.sku,
          TenThuoc: med.name,
          GiaBan: med.price,
          DonViTinh: med.unit,
          SoLuongTon: med.stock,
          AnhDaiDien: med.image
        };
        addToCart(drugObj, med.requested_qty);
        addedCount++;
      }
    });

    if (addedCount > 0) {
      alert(`Đã nạp ${addedCount} sản phẩm khớp từ đơn thuốc vào giỏ hàng POS.`);
    } else {
      alert("Không có sản phẩm nào khớp thành công để nạp.");
    }
  };

  // 8. Tiến hành Thanh toán & Lưu đơn
  const handleCheckout = () => {
    if (cart.length === 0) {
      alert("Giỏ hàng trống!");
      return;
    }

    if (interactionReport?.severity === "NGUY_HIEM") {
      const confirmCheckout = window.confirm(
        "CẢNH BÁO NGUY HIỂM: AI phát hiện tương tác thuốc có hại nghiêm trọng trong giỏ hàng. Bạn vẫn chắc chắn muốn thanh toán đơn hàng này?"
      );
      if (!confirmCheckout) return;
    }

    const orderPayload = {
      TenKhachHang: customerName,
      Items: cart.map((item) => ({
        ThuocID: item.ID,
        SoLuong: item.quantity * (item.selectedUnit?.conversion || 1),
        GiaBanCustom: item.customPrice !== undefined ? Math.round(item.customPrice / (item.selectedUnit?.conversion || 1)) : null
      }))
    };

    api.createOrder(orderPayload)
      .then((res) => {
        alert(`🎉 Thanh toán thành công! Mã đơn hàng: ${res.MaDonHang}. Tổng tiền: ${res.TongTien.toLocaleString()} đ`);
        // Reset POS
        setCart([]);
        setCustomerName("Khách vãng lai");
        setScanResult(null);
        setSearchQuery("");
      })
      .catch((err) => alert("Lỗi khi thanh toán: " + (err.response?.data?.detail || err.message)));
  };

  const totalCartPrice = cart.reduce((sum, item) => {
    const price = item.customPrice !== undefined ? item.customPrice : (item.selectedUnit?.price || item.GiaBan);
    return sum + (price * item.quantity);
  }, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-120px)] overflow-hidden">
      {/* ── LEFT ZONE: SHOPPING CART (lg:col-span-7) ── */}
      <section className="lg:col-span-7 flex flex-col h-full bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {/* Tiêu đề & Tên khách */}
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/50">
          <span className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-emerald-500 mr-1" />
            Giỏ Hàng POS Hiện Tại
            {cart.length >= 2 && !checkingInteraction && interactionReport && (
              <button
                onClick={() => setInteractionModalOpen(true)}
                className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider transition-all duration-300 border cursor-pointer ${
                  interactionReport.severity === "NGUY_HIEM"
                    ? "bg-rose-100 text-rose-800 border-rose-200 hover:bg-rose-200 animate-pulse shadow-sm shadow-rose-100"
                    : interactionReport.severity === "CANH_BAO"
                      ? "bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-200 shadow-sm shadow-amber-100"
                      : "bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200 shadow-sm"
                }`}
                title="Nhấp để xem tư vấn tương tác thuốc"
              >
                {interactionReport.severity === "NGUY_HIEM" ? (
                  <AlertTriangle className="h-3 w-3 text-rose-600" />
                ) : interactionReport.severity === "CANH_BAO" ? (
                  <Info className="h-3 w-3 text-amber-600" />
                ) : (
                  <ShieldCheck className="h-3 w-3 text-emerald-600" />
                )}
                Tương tác: {interactionReport.severity === "NGUY_HIEM" ? "Nguy hiểm" : interactionReport.severity === "CANH_BAO" ? "Cảnh báo" : "An toàn"}
              </button>
            )}
            {checkingInteraction && (
              <span className="flex items-center text-[10px] text-slate-400 font-medium ml-2">
                <span className="animate-spin rounded-full h-2.5 w-2.5 border-t border-b border-emerald-500 mr-1"></span>
                AI đang quét...
              </span>
            )}
          </span>
          <div className="flex items-center space-x-2 w-full sm:w-auto">
            <span className="text-xs text-slate-400 font-semibold whitespace-nowrap">Khách hàng:</span>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
            />
          </div>
        </div>

        {/* Danh sách các sản phẩm trong giỏ hàng */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length > 0 ? cart.map((item) => (
            <div key={item.ID} className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200/60 rounded-xl hover:bg-slate-50/80 transition-colors">
              <div className="flex items-center space-x-3 max-w-[50%]">
                <div 
                  className="h-9 w-9 bg-emerald-100 rounded-lg flex items-center justify-center font-bold text-emerald-800 text-xs shrink-0 overflow-hidden cursor-pointer hover:opacity-80 transition-opacity"
                  onClick={() => { setViewingDrug(item); setDetailModalOpen(true); }}
                  title="Xem chi tiết"
                >
                  {item.AnhDaiDien ? (
                    <img src={item.AnhDaiDien} alt={item.TenThuoc} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    item.TenThuoc[0]
                  )}
                </div>
                <div className="truncate min-w-0 flex-1">
                  <span 
                    className="block font-bold text-slate-900 truncate cursor-pointer hover:text-emerald-600 transition-colors"
                    onClick={() => { setViewingDrug(item); setDetailModalOpen(true); }}
                    title="Xem chi tiết"
                  >
                    {item.TenThuoc}
                  </span>
                  <div className="flex items-center space-x-2 mt-0.5">
                    {editingPriceItemId === item.ID ? (
                      <input
                        type="number"
                        defaultValue={item.customPrice !== undefined ? item.customPrice : (item.selectedUnit?.price || item.GiaBan)}
                        onBlur={(e) => saveCustomPrice(item.ID, parseInt(e.target.value))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            saveCustomPrice(item.ID, parseInt(e.target.value));
                          } else if (e.key === "Escape") {
                            setEditingPriceItemId(null);
                          }
                        }}
                        className="w-20 px-1.5 py-0.5 border border-emerald-500 rounded text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white font-semibold"
                        autoFocus
                      />
                    ) : (
                      <span 
                        onClick={() => setEditingPriceItemId(item.ID)}
                        className="text-xs text-slate-500 font-medium hover:text-emerald-600 cursor-pointer flex items-center gap-1 group"
                        title="Nhấp để sửa giá đơn vị này"
                      >
                        {item.customPrice !== undefined ? (
                          <span className="text-emerald-600 font-semibold flex items-center">
                            {item.customPrice.toLocaleString()} đ
                            <span className="text-[9px] text-emerald-500 font-medium ml-1 bg-emerald-50 px-1 py-0.5 rounded border border-emerald-100">(đã chỉnh)</span>
                          </span>
                        ) : (
                          <span>{(item.selectedUnit?.price || item.GiaBan).toLocaleString()} đ</span>
                        )}
                        <Edit2 className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity text-slate-400" />
                      </span>
                    )}
                    <span className="text-[10px] text-slate-300">|</span>
                    <select
                      value={item.selectedUnit?.unit || item.DonViTinh || item.unit}
                      onChange={(e) => handleCartUnitChange(item.ID, e.target.value)}
                      className="px-1 py-0.5 border border-slate-200 rounded-md text-[10px] bg-white text-slate-500 font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                    >
                      {getUnitOptions(item.QuyCach || item.specification, item.DonViTinh || item.unit, item.GiaBan || item.price).map((opt) => (
                        <option key={opt.unit} value={opt.unit}>{opt.unit}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Điều khiển số lượng */}
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => updateQuantity(item.ID, -1)}
                  className="p-1 bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 rounded-md transition-colors"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-8 text-center font-bold text-slate-800 text-sm">{item.quantity}</span>
                <button
                  onClick={() => updateQuantity(item.ID, 1)}
                  className="p-1 bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 rounded-md transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Tính tiền & Xóa */}
              <div className="flex items-center space-x-4">
                <span className="font-bold text-slate-900 text-sm">
                  {(((item.customPrice !== undefined ? item.customPrice : (item.selectedUnit?.price || item.GiaBan))) * item.quantity).toLocaleString()} đ
                </span>
                <button
                  onClick={() => removeFromCart(item.ID)}
                  className="text-slate-400 hover:text-rose-600 p-1"
                >
                  <Trash2 className="h-4.5 w-4.5" />
                </button>
              </div>
            </div>
          )) : (
            <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-2">
              <ShoppingBag className="h-12 w-12 text-slate-300" />
              <span>Chưa có sản phẩm nào trong giỏ hàng.</span>
            </div>
          )}
        </div>

        {/* ── REALTIME AI INTERACTION WARNING PANEL ── */}
        {cart.length >= 2 && (
          <div className="p-3 border-t border-slate-100 bg-slate-50/50">
            {checkingInteraction ? (
              <div className="flex items-center space-x-2 py-1.5 text-xs text-slate-400">
                <div className="animate-spin rounded-full h-3.5 w-3.5 border-t border-b border-emerald-500 mr-1.5"></div>
                <span>AI đang kiểm tra tương tác thuốc chéo...</span>
              </div>
            ) : interactionReport && interactionReport.severity !== "AN_TOAN" ? (
              <div 
                onClick={() => setInteractionModalOpen(true)}
                className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs cursor-pointer shadow-sm hover:shadow-md transition-all duration-300 ${
                  interactionReport.severity === "NGUY_HIEM" 
                    ? "bg-rose-50 border-rose-200/60 text-rose-850 hover:bg-rose-100/20" 
                    : "bg-amber-50 border-amber-200/60 text-amber-850 hover:bg-amber-100/20"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {interactionReport.severity === "NGUY_HIEM" ? (
                    <AlertTriangle className="h-5 w-5 shrink-0 text-rose-500 animate-pulse" />
                  ) : (
                    <Info className="h-5 w-5 shrink-0 text-amber-500" />
                  )}
                  <div className="truncate">
                    <span className="font-bold text-slate-900 block text-xs">{interactionReport.warning_title}</span>
                    <span className="text-[11px] text-slate-400 block font-medium">Nhấp vào đây để xem tư vấn giải pháp từ Dược sĩ AI</span>
                  </div>
                </div>
                
                <span className={`px-2 py-1 rounded-lg text-[10px] font-extrabold uppercase shrink-0 transition-colors ${
                  interactionReport.severity === "NGUY_HIEM"
                    ? "bg-rose-100 hover:bg-rose-200 text-rose-800"
                    : "bg-amber-100 hover:bg-amber-200 text-amber-800"
                }`}>
                  Xem Tư Vấn →
                </span>
              </div>
            ) : interactionReport ? (
              <div className="p-2.5 bg-emerald-50/50 border border-emerald-100 rounded-xl flex items-center gap-2 text-xs text-emerald-800">
                <ShieldCheck className="h-4.5 w-4.5 text-emerald-500 shrink-0" />
                <span className="font-semibold">Không phát hiện tương tác có hại. Giỏ hàng an toàn.</span>
              </div>
            ) : null}
          </div>
        )}

        {/* Thanh toán & Checkout */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 space-y-4">
          <div className="flex items-center justify-between font-bold text-lg text-slate-900">
            <span>Tổng Giá Trị:</span>
            <span className="text-xl text-emerald-600">{totalCartPrice.toLocaleString()} đ</span>
          </div>
          <button
            onClick={handleCheckout}
            disabled={cart.length === 0}
            className="w-full py-3 bg-emerald-600 text-white font-bold rounded-xl shadow-lg shadow-emerald-600/25 hover:bg-emerald-700 disabled:opacity-50 disabled:shadow-none transition-all-300"
          >
            Thanh Toán & Đóng Hóa Đơn
          </button>
        </div>
      </section>

      {/* ── RIGHT ZONE: DRUG SEARCH & OCR UPLOAD (lg:col-span-5) ── */}
      <section className="lg:col-span-5 flex flex-col h-full space-y-6 overflow-hidden">
        {/* 1. Tra cứu & Thêm thuốc thủ công */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col overflow-hidden h-[45%]">
          <h3 className="text-sm font-bold text-slate-950 mb-3 flex items-center">
            <Search className="h-4.5 w-4.5 text-slate-400 mr-2" />
            Tra Cứu & Thêm Nhanh
          </h3>

          {/* Hộp tìm kiếm và lọc danh mục chức năng */}
          <div className="flex flex-col sm:flex-row gap-2 mb-2">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Nhập tên thuốc, hoạt chất..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 text-xs bg-slate-50/50"
              />
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            </div>

            <div className="w-full sm:w-40 shrink-0">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 text-xs cursor-pointer"
              >
                <option value="">Tất cả nhóm</option>
                {allCategories.map((cat, idx) => (
                  <option key={idx} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Lọc nhanh theo Nhóm chức năng chính */}
          <div className="flex items-center space-x-1.5 overflow-x-auto pb-2 mb-1 scrollbar-none text-[9px] shrink-0">
            {[
              { label: "Kháng viêm", value: "Thuốc kháng viêm" },
              { label: "Đông máu", value: "Thuốc chống đông máu" },
              { label: "Hạ sốt", value: "Thuốc giảm đau hạ sốt" },
              { label: "Kháng sinh", value: "Thuốc kháng sinh" },
              { label: "Dị ứng", value: "Thuốc chống dị ứng" }
            ].map((cat) => (
              <button
                key={cat.value}
                onClick={() => setSelectedCategory(selectedCategory === cat.value ? "" : cat.value)}
                className={`px-2.5 py-1 rounded-full font-bold whitespace-nowrap transition-all duration-200 ${
                  selectedCategory === cat.value
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 text-xs">
             {searchResults.length > 0 ? searchResults.map((drug) => (
              <div key={drug.ID} className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-1 rounded-lg transition-colors">
                <div 
                  className="max-w-[70%] cursor-pointer"
                  onClick={() => { setViewingDrug(drug); setDetailModalOpen(true); }}
                  title="Xem chi tiết"
                >
                  <span className="font-bold text-slate-900 block truncate hover:text-emerald-600 transition-colors">{drug.TenThuoc}</span>
                  <span className="text-slate-400 block truncate">{drug.ThanhPhan || "Hoạt chất: Chưa cập nhật"}</span>
                  <span className="text-slate-500 font-medium">{drug.GiaBan.toLocaleString()} đ - Tồn: {drug.SoLuongTon}</span>
                </div>
                <button
                  onClick={() => addToCart(drug)}
                  className="p-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100 text-emerald-700 rounded-lg transition-colors flex items-center justify-center shrink-0 ml-2"
                  title="Thêm vào giỏ"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            )) : searchQuery.trim().length >= 2 ? (
              <div className="text-center text-slate-400 py-6">Không tìm thấy sản phẩm thuốc phù hợp.</div>
            ) : (
              <div className="space-y-3 py-2">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Gợi ý thuốc bán chạy</span>
                <div className="grid grid-cols-1 gap-2">
                  {recommendedDrugs.map((drug) => (
                    <div key={drug.ID} className="p-2 border border-slate-100 hover:border-emerald-200/80 bg-slate-50/40 hover:bg-emerald-50/10 rounded-xl flex items-center justify-between transition-all duration-200">
                      <div 
                        className="max-w-[75%] cursor-pointer"
                        onClick={() => { setViewingDrug(drug); setDetailModalOpen(true); }}
                        title="Xem chi tiết"
                      >
                        <span className="font-bold text-slate-800 block truncate hover:text-emerald-600 transition-colors">{drug.TenThuoc}</span>
                        <span className="text-[10px] text-slate-400 block truncate">{drug.ThanhPhan || "Chưa rõ hoạt chất"}</span>
                      </div>
                      <button
                        onClick={() => addToCart(drug)}
                        className="p-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100 text-emerald-700 rounded-lg transition-colors"
                        title="Thêm nhanh"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 2. Quét Đơn Thuốc Ảnh bằng AI (OCR) */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col overflow-hidden h-[55%]">
          <h3 className="text-sm font-bold text-slate-950 mb-3 flex items-center">
            <FileText className="h-4.5 w-4.5 text-slate-400 mr-2" />
            Số Hóa Đơn Thuốc Bằng AI (OCR)
          </h3>
          
          {/* Vùng upload */}
          <div className="border-2 border-dashed border-slate-200 hover:border-emerald-400 rounded-2xl p-4 text-center cursor-pointer transition-colors relative bg-slate-50/50">
            <input
              type="file"
              accept="image/*"
              onChange={handlePrescriptionUpload}
              className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
            />
            <div className="flex flex-col items-center justify-center space-y-2">
              <UploadCloud className="h-8 w-8 text-slate-400" />
              <span className="text-xs font-semibold text-slate-600 block">Kéo thả hoặc nhấn chọn ảnh đơn thuốc</span>
              <span className="text-[10px] text-slate-400">Hỗ trợ JPG, PNG (AI tự động quét chữ viết tay)</span>
            </div>
          </div>

          {/* Hiển thị kết quả quét */}
          <div className="flex-1 overflow-y-auto mt-4 text-xs">
            {scanning ? (
              <div className="flex flex-col items-center justify-center py-8 space-y-2">
                <div className="animate-spin rounded-full h-7 w-7 border-t-2 border-b-2 border-emerald-500"></div>
                <span className="text-slate-500 font-medium">AI Vision đang đọc & dịch đơn thuốc...</span>
              </div>
            ) : scanResult ? (
              <div className="space-y-4">
                {/* Meta bệnh nhân & bác sĩ */}
                <div className="p-3 bg-slate-50 border border-slate-200/60 rounded-xl space-y-1">
                  <div>
                    <span className="text-slate-400 font-semibold mr-1.5">Bệnh nhân:</span>
                    <span className="font-bold text-slate-800">{scanResult.patient_name}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-semibold mr-1.5">Bác sĩ kê đơn:</span>
                    <span className="font-bold text-slate-800">{scanResult.doctor_name}</span>
                  </div>
                </div>

                {/* Danh sách thuốc trong đơn và trạng thái khớp kho */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">Danh sách thuốc trích xuất:</span>
                    <button
                      onClick={loadScanToCart}
                      className="px-2 py-1 bg-emerald-600 text-white rounded-lg font-bold text-[10px] hover:bg-emerald-700 transition-colors shadow-md shadow-emerald-600/10"
                    >
                      Nạp Vào Giỏ Hàng
                    </button>
                  </div>
                  
                  <div className="space-y-2">
                    {scanResult.medicines?.map((med, idx) => (
                      <div key={idx} className="p-2.5 border border-slate-100 rounded-xl bg-white flex items-center justify-between">
                        <div className="max-w-[70%]">
                          <span className="font-bold text-slate-900 block truncate">{med.raw_name}</span>
                          <span className="text-slate-400 block font-medium truncate">Kê: {med.requested_qty} viên | {med.dosage}</span>
                          {med.matched ? (
                            <span className="text-[10px] text-emerald-600 font-bold block mt-0.5">
                              ✓ Khớp kho: {med.name} (Tồn: {med.stock})
                            </span>
                          ) : (
                            <span className="text-[10px] text-rose-500 font-bold block mt-0.5">
                              ✗ Không tìm thấy thuốc tương ứng trong kho
                            </span>
                          )}
                        </div>
                        {med.matched ? (
                          <div className="h-6 w-6 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                            <Check className="h-4.5 w-4.5" />
                          </div>
                        ) : (
                          <div className="h-6 w-6 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500 font-bold">
                            !
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center text-slate-400 py-8">Chưa tải đơn thuốc lên.</div>
            )}
          </div>
        </div>
      </section>

      {detailModalOpen && viewingDrug && (
        <MedicineDetailModal 
          medicine={viewingDrug} 
          onClose={() => setDetailModalOpen(false)}
          onAddToCart={addToCart}
        />
      )}

      {/* Modal chi tiết tương tác thuốc */}
      {interactionModalOpen && interactionReport && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[85vh]">
            {/* Header */}
            <div className={`p-5 border-b flex items-center justify-between shrink-0 ${
              interactionReport.severity === "NGUY_HIEM"
                ? "bg-rose-50 border-rose-100 text-rose-900"
                : interactionReport.severity === "CANH_BAO"
                  ? "bg-amber-50 border-amber-100 text-amber-900"
                  : "bg-emerald-50 border-emerald-100 text-emerald-900"
            }`}>
              <div className="flex items-center gap-2.5">
                {interactionReport.severity === "NGUY_HIEM" ? (
                  <AlertTriangle className="h-6 w-6 text-rose-500 animate-pulse shrink-0" />
                ) : interactionReport.severity === "CANH_BAO" ? (
                  <Info className="h-6 w-6 text-amber-500 shrink-0" />
                ) : (
                  <ShieldCheck className="h-6 w-6 text-emerald-500 shrink-0" />
                )}
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">{interactionReport.warning_title}</h3>
                  <p className="text-xs text-slate-500 font-medium">Báo cáo tư vấn tương tác thuốc chéo từ Dược sĩ AI</p>
                </div>
              </div>
              
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                interactionReport.severity === "NGUY_HIEM"
                  ? "bg-rose-100 text-rose-800 border border-rose-200"
                  : interactionReport.severity === "CANH_BAO"
                    ? "bg-amber-100 text-amber-800 border border-amber-200"
                    : "bg-emerald-100 text-emerald-800 border border-emerald-200"
              }`}>
                {interactionReport.severity === "NGUY_HIEM" ? "Nguy hiểm" : interactionReport.severity === "CANH_BAO" ? "Cảnh báo" : "An toàn"}
              </span>
            </div>
            
            {/* Nội dung chi tiết */}
            <div className="p-6 overflow-y-auto flex-1 text-xs">
              <div 
                className="leading-relaxed text-slate-700" 
                dangerouslySetInnerHTML={{ __html: parseInteractionReport(interactionReport) }} 
              />
            </div>
            
            {/* Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
              <button
                onClick={() => setInteractionModalOpen(false)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl shadow-sm text-xs transition-colors cursor-pointer"
              >
                Đóng tư vấn
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
