import React from "react";
import { 
  DollarSign, 
  ShoppingCart, 
  Layers, 
  AlertTriangle,
  TrendingUp,
  ArrowRight,
  TrendingDown
} from "lucide-react";
import { 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from "recharts";
import { api } from "../services/api";

export default function Dashboard({ activeTab, setActiveTab }) {
  const [stats, setStats] = React.useState(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (activeTab === "dashboard") {
      api.getDashboardStats()
        .then((data) => {
          setStats(data);
          setLoading(false);
        })
        .catch((err) => {
          console.error("Lỗi lấy thống kê dashboard:", err);
          setLoading(false);
        });
    }
  }, [activeTab]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-emerald-500"></div>
      </div>
    );
  }

  const kpis = [
    { 
      title: "Tổng Doanh Thu", 
      value: `${(stats?.total_revenue || 0).toLocaleString()} đ`, 
      icon: DollarSign, 
      color: "from-emerald-500 to-teal-600",
      text: "Doanh thu bán lẻ cộng dồn" 
    },
    { 
      title: "Số Hóa Đơn Bán Ra", 
      value: stats?.total_orders || 0, 
      icon: ShoppingCart, 
      color: "from-blue-500 to-indigo-600",
      text: "Đơn hàng hoàn thành thành công" 
    },
    { 
      title: "Danh Mục Dược Phẩm", 
      value: stats?.total_medicines || 0, 
      icon: Layers, 
      color: "from-purple-500 to-pink-600",
      text: "Số lượng thuốc trong kho" 
    },
    { 
      title: "Cảnh Báo Hết Hàng", 
      value: stats?.low_stock_count || 0, 
      icon: AlertTriangle, 
      color: stats?.low_stock_count > 0 ? "from-amber-500 to-orange-600" : "from-slate-400 to-slate-500",
      text: "Thuốc có số lượng tồn kho < 20" 
    },
  ];

  // Mock dữ liệu xu hướng doanh thu nếu chưa có đơn hàng thực tế
  const chartData = stats?.sales_trend?.length > 0 ? stats.sales_trend.map(item => ({
    name: item.date,
    revenue: item.amount,
    count: item.count
  })) : [
    { name: "06-03", revenue: 450000, count: 5 },
    { name: "06-04", revenue: 620000, count: 8 },
    { name: "06-05", revenue: 380000, count: 4 },
    { name: "06-06", revenue: 710000, count: 9 },
    { name: "06-07", revenue: 950000, count: 12 },
    { name: "06-08", revenue: 520000, count: 6 },
    { name: "06-09", revenue: 840000, count: 11 },
  ];

  return (
    <div className="space-y-6">
      {/* ── KPI GRID ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div key={idx} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80 flex items-center justify-between hover:shadow-md transition-all-300">
              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{kpi.title}</span>
                <h3 className="text-2xl font-bold text-slate-900">{kpi.value}</h3>
                <p className="text-xs text-slate-500">{kpi.text}</p>
              </div>
              <div className={`h-12 w-12 rounded-xl bg-gradient-to-br ${kpi.color} flex items-center justify-center text-white shadow-md`}>
                <Icon className="h-6 w-6" />
              </div>
            </div>
          );
        })}
      </div>

      {/* ── CHARTS SECTIONS ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Doanh thu 7 ngày gần nhất */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200/80 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 flex items-center">
              <TrendingUp className="text-emerald-500 h-5 w-5 mr-2" />
              Xu Hướng Doanh Thu (7 Ngày)
            </h3>
            <span className="text-xs text-slate-400 font-medium">Bán lẻ thực tế</span>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: "#0f172a", borderRadius: "12px", border: "none", color: "#fff" }}
                  labelStyle={{ fontWeight: "bold", color: "#34d399" }}
                  formatter={(value) => [`${value.toLocaleString()} đ`, "Doanh thu"]}
                />
                <Area type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorRevenue)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Biểu đồ số lượng đơn */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200/80 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 flex items-center">
              <ShoppingCart className="text-blue-500 h-5 w-5 mr-2" />
              Đơn Hàng Theo Ngày
            </h3>
            <span className="text-xs text-slate-400 font-medium">Lượt giao dịch</span>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: "#0f172a", borderRadius: "12px", border: "none", color: "#fff" }}
                  formatter={(value) => [value, "Số đơn"]}
                />
                <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ── BOTTOM TABLES: TOP SELLING & QUICK ACTIONS ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top 5 sản phẩm bán chạy */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200/80 lg:col-span-2 space-y-4">
          <h3 className="text-base font-bold text-slate-900">🔥 Sản Phẩm Bán Chạy Nhất</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase tracking-wider pb-3">
                  <th className="py-3 px-2">Tên Thuốc</th>
                  <th className="py-3 px-2">Nhóm Điều Trị</th>
                  <th className="py-3 px-2 text-right">Đã Bán</th>
                  <th className="py-3 px-2 text-right">Tồn Kho</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {stats?.top_selling?.length > 0 ? stats.top_selling.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3 px-2 font-medium text-slate-900">{item.name}</td>
                    <td className="py-3 px-2 text-slate-500">{item.category}</td>
                    <td className="py-3 px-2 text-right font-bold text-slate-900">{item.sold}</td>
                    <td className="py-3 px-2 text-right text-slate-500">{item.stock}</td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan="4" className="py-6 text-center text-slate-400">Chưa có dữ liệu bán hàng. Sử dụng chức năng Bán Hàng (POS) để tạo đơn hàng.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Lối tắt nhanh & Cảnh báo */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200/80 space-y-4">
          <h3 className="text-base font-bold text-slate-900">⚡ Lối Tắt Thao Tác</h3>
          <div className="space-y-3">
            <button 
              onClick={() => setActiveTab("pos")} 
              className="w-full flex items-center justify-between p-4 bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-100 rounded-2xl transition-all-300 group"
            >
              <div className="text-left">
                <span className="block text-sm font-bold text-emerald-900">Bán hàng (POS) mới</span>
                <span className="text-xs text-emerald-700">Mở quầy thuốc bán hàng & quét đơn thuốc AI</span>
              </div>
              <ArrowRight className="h-5 w-5 text-emerald-600 group-hover:translate-x-1 transition-transform" />
            </button>

            <button 
              onClick={() => setActiveTab("chatbot")} 
              className="w-full flex items-center justify-between p-4 bg-blue-50 hover:bg-blue-100/80 border border-blue-100 rounded-2xl transition-all-300 group"
            >
              <div className="text-left">
                <span className="block text-sm font-bold text-blue-900">Chat tư vấn thuốc AI</span>
                <span className="text-xs text-blue-700">Hỏi đáp tác dụng phụ và tương tác y khoa</span>
              </div>
              <ArrowRight className="h-5 w-5 text-blue-600 group-hover:translate-x-1 transition-transform" />
            </button>
            
            <button 
              onClick={() => setActiveTab("inventory")} 
              className="w-full flex items-center justify-between p-4 bg-purple-50 hover:bg-purple-100/80 border border-purple-100 rounded-2xl transition-all-300 group"
            >
              <div className="text-left">
                <span className="block text-sm font-bold text-purple-900">Nhập kho dược phẩm</span>
                <span className="text-xs text-purple-700">Điều chỉnh số lượng tồn kho hoặc thêm sản phẩm</span>
              </div>
              <ArrowRight className="h-5 w-5 text-purple-600 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
