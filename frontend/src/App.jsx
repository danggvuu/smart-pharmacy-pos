import React, { useState } from "react";
import Layout from "./components/Layout";
import Dashboard from "./components/Dashboard";
import POS from "./components/POS";
import Inventory from "./components/Inventory";
import OrderHistory from "./components/OrderHistory";
import Chatbot from "./components/Chatbot";

function App() {
  // Quản lý tab đang hiển thị hoạt động
  const [activeTab, setActiveTab] = useState("dashboard");

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
      <div style={{ display: activeTab === "dashboard" ? "block" : "none" }}>
        <Dashboard activeTab={activeTab} setActiveTab={setActiveTab} />
      </div>
      <div style={{ display: activeTab === "pos" ? "block" : "none" }}>
        <POS activeTab={activeTab} />
      </div>
      <div style={{ display: activeTab === "inventory" ? "block" : "none" }}>
        <Inventory activeTab={activeTab} />
      </div>
      <div style={{ display: activeTab === "history" ? "block" : "none" }}>
        <OrderHistory activeTab={activeTab} />
      </div>
      <div style={{ display: activeTab === "chatbot" ? "block" : "none" }}>
        <Chatbot activeTab={activeTab} />
      </div>
    </Layout>
  );
}

export default App;
