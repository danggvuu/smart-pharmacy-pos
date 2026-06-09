import React from "react";
import { 
  LayoutDashboard, 
  ShoppingBag, 
  Pill, 
  FileText, 
  MessageSquare, 
  Activity, 
  Database,
  Menu,
  X
} from "lucide-react";

export default function Layout({ children, activeTab, setActiveTab }) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [apiOnline, setApiOnline] = React.useState(true);

  // Kiểm tra kết nối backend
  React.useEffect(() => {
    fetch("http://localhost:8000/")
      .then(() => setApiOnline(true))
      .catch(() => setApiOnline(false));
  }, [activeTab]);

  const menuItems = [
    { id: "dashboard", label: "Bảng Thống Kê", icon: LayoutDashboard },
    { id: "pos", label: "Bán Hàng (POS)", icon: ShoppingBag },
    { id: "inventory", label: "Kho Dược Phẩm", icon: Pill },
    { id: "history", label: "Lịch Sử Hóa Đơn", icon: FileText },
    { id: "chatbot", label: "Trợ Lý Dược Sĩ AI", icon: MessageSquare },
  ];

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
      {/* ── SIDEBAR DESKTOP ── */}
      <aside className="hidden md:flex flex-col w-64 bg-slate-900 text-slate-100 border-r border-slate-800 z-10">
        {/* LOGO */}
        <div className="h-16 flex items-center px-6 border-b border-slate-800 bg-slate-950">
          <Activity className="h-6 w-6 text-emerald-400 mr-3 animate-pulse" />
          <span className="text-lg font-bold tracking-wider text-white">AI PHARMACY</span>
        </div>

        {/* MENU */}
        <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all-300 ${
                  isActive 
                    ? "bg-emerald-600 text-white shadow-lg shadow-emerald-900/30" 
                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                }`}
              >
                <Icon className={`mr-3 h-5 w-5 ${isActive ? "text-white" : "text-slate-400"}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* FOOTER - STATUS CONNECTIONS */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/50">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center">
              <Database className="h-3.5 w-3.5 mr-1.5" />
              SQLite DB
            </span>
            <span className="flex items-center">
              <span className={`h-2 w-2 rounded-full mr-1.5 ${apiOnline ? "bg-emerald-500 animate-ping" : "bg-rose-500"}`}></span>
              {apiOnline ? "Kết nối" : "Ngoại tuyến"}
            </span>
          </div>
        </div>
      </aside>

      {/* ── SIDEBAR MOBILE ── */}
      {mobileOpen && (
        <div className="fixed inset-0 flex z-40 md:hidden" role="dialog">
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)}></div>
          <aside className="relative flex flex-col w-64 max-w-xs bg-slate-900 text-slate-100 h-full">
            <div className="h-16 flex items-center justify-between px-6 border-b border-slate-800 bg-slate-950">
              <span className="text-lg font-bold tracking-wider text-white">AI PHARMACY</span>
              <button onClick={() => setMobileOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-4 py-6 space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileOpen(false);
                    }}
                    className={`w-full flex items-center px-4 py-3 text-sm font-medium rounded-xl ${
                      isActive ? "bg-emerald-600 text-white" : "text-slate-400 hover:bg-slate-800"
                    }`}
                  >
                    <Icon className="mr-3 h-5 w-5" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* ── MAIN CONTENT AREA ── */}
      <div className="flex flex-col flex-1 w-0 overflow-hidden">
        {/* HEADER */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 z-10 shadow-sm">
          <button onClick={() => setMobileOpen(true)} className="md:hidden text-slate-500 hover:text-slate-800">
            <Menu className="h-6 w-6" />
          </button>
          
          <div className="flex items-center space-x-4">
            <h1 className="text-lg font-bold text-slate-900 hidden md:block">
              {menuItems.find((m) => m.id === activeTab)?.label}
            </h1>
          </div>
          
          <div className="flex items-center space-x-3">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-sm font-semibold text-slate-950">Dược Sĩ Trực Ca</span>
              <span className="text-xs text-slate-500">Chi nhánh Số 1</span>
            </div>
            <div className="h-10 w-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-800 font-bold border border-emerald-200">
              DS
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <main className="flex-1 overflow-y-auto p-6 bg-slate-50">
          {children}
        </main>
      </div>
    </div>
  );
}
