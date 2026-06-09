import React from "react";
import { 
  Send, 
  Trash2, 
  Sparkles, 
  Bot, 
  User, 
  Cpu, 
  Database, 
  CheckCircle2, 
  Code
} from "lucide-react";
import { api } from "../services/api";

export default function Chatbot() {
  const [messages, setMessages] = React.useState([
    { 
      role: "bot", 
      content: "Xin chào Dược sĩ! Tôi là Trợ Lý Nhà Thuốc AI. Tôi có thể giúp bạn:\n\n* **Tra cứu báo cáo, tồn kho** bằng câu hỏi tự nhiên (Ví dụ: *'Thuốc ho Prospan còn bao nhiêu?'*, *'Doanh thu hôm nay?'*)\n* **Tư vấn sử dụng thuốc** (Ví dụ: *'Uống amoxicillin có bị dị ứng không?'*, *'Trẻ 3 tuổi dùng Decolgen thế nào?'*)\n* Trò chuyện tư vấn y học thông dụng khác.\n\nHôm nay bạn cần hỗ trợ gì?" 
    }
  ]);
  const [input, setInput] = React.useState("");
  
  // Pipeline State
  const [activeStep, setActiveStep] = React.useState("idle"); // idle, intent, sql, llm, complete
  const [detectedIntent, setDetectedIntent] = React.useState(null);
  const [generatedSql, setGeneratedSql] = React.useState("");
  const [sqlRows, setSqlRows] = React.useState(0);
  const [streamingAnswer, setStreamingAnswer] = React.useState("");

  const messagesEndRef = React.useRef(null);

  // Auto scroll
  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingAnswer]);

  const handleClearHistory = () => {
    setMessages([
      { role: "bot", content: "Lịch sử cuộc gọi đã được reset. Bạn có câu hỏi nào mới không?" }
    ]);
    resetPipeline();
  };

  const resetPipeline = () => {
    setActiveStep("idle");
    setDetectedIntent(null);
    setGeneratedSql("");
    setSqlRows(0);
    setStreamingAnswer("");
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage = input.trim();
    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setInput("");
    
    // Khởi tạo trạng thái luồng xử lý AI
    resetPipeline();
    setActiveStep("intent");

    try {
      // Dùng EventSource-like fetch để đọc SSE Stream
      const response = await fetch("http://localhost:8000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: userMessage,
          chat_history: messages.slice(-10) // Gửi 10 câu gần nhất làm ngữ cảnh
        }),
      });

      if (!response.body) {
        throw new Error("Không nhận được luồng stream dữ liệu từ API.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        
        // Cắt dữ liệu SSE theo dòng kép (\n\n)
        const lines = buffer.split("\n\n");
        buffer = lines.pop() || ""; // Dòng cuối cùng chưa hoàn chỉnh, giữ lại trong buffer

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const dataStr = line.replace("data: ", "").strip();
            if (!dataStr) continue;
            
            try {
              const payload = JSON.parse(dataStr);
              handlePipelineStep(payload);
            } catch (err) {
              console.error("Lỗi parse SSE JSON:", err);
            }
          }
        }
      }
    } catch (err) {
      console.error("Lỗi gọi API chat stream:", err);
      setMessages((prev) => [
        ...prev, 
        { role: "bot", content: "Lỗi kết nối máy chủ AI. Vui lòng tải lại trang hoặc kiểm tra backend." }
      ]);
      setActiveStep("idle");
    }
  };

  // ── XỬ LÝ TỪNG BƯỚC CỦA ĐỒ THỊ AI PIPELINE ──
  const handlePipelineStep = (payload) => {
    const { step, intent, sql, row_count, answer } = payload;

    switch (step) {
      case "intent_start":
        setActiveStep("intent");
        break;
      case "intent_done":
        setDetectedIntent(intent);
        if (intent === "PHARMACY_SQL") {
          setActiveStep("sql");
        } else {
          setActiveStep("llm");
        }
        break;
      case "sql_start":
        setActiveStep("sql");
        break;
      case "sql_done":
        setGeneratedSql(sql || "");
        setSqlRows(row_count || 0);
        setActiveStep("llm");
        break;
      case "llm_start":
        setActiveStep("llm");
        break;
      case "llm_done":
        break;
      case "complete":
        setActiveStep("complete");
        // Đẩy câu trả lời cuối cùng vào lịch sử chat
        setMessages((prev) => [...prev, { role: "bot", content: answer }]);
        setStreamingAnswer("");
        break;
      default:
        break;
    }

    // Nếu có câu trả lời bán thành phẩm trong sse payload
    if (answer && step !== "complete") {
      setStreamingAnswer(answer);
    }
  };

  // Nút hỏi nhanh gợi ý
  const suggestionPills = [
    "Thuốc ho Prospan còn bao nhiêu?",
    "Hôm nay bán được bao nhiêu tiền?",
    "Amoxicillin tương tác với thuốc gì?",
    "Trẻ em dùng Decolgen thế nào?"
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-120px)] overflow-hidden">
      {/* ── LEFT ZONE: CHAT CONVERSATION (lg:col-span-8) ── */}
      <section className="lg:col-span-8 flex flex-col h-full bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {/* Header khung chat */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center space-x-2">
            <div className="h-2 w-2 rounded-full bg-emerald-500 animate-ping"></div>
            <span className="text-sm font-bold text-slate-900 flex items-center">
              <Sparkles className="h-4 w-4 text-emerald-500 mr-1.5" />
              AI Pharmacy Assistant
            </span>
          </div>
          <button
            onClick={handleClearHistory}
            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 transition-colors"
            title="Reset lịch sử chat"
          >
            <Trash2 className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Khung tin nhắn hội thoại */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.map((msg, idx) => {
            const isBot = msg.role === "bot";
            return (
              <div key={idx} className={`flex items-start ${isBot ? "justify-start" : "justify-end"} space-x-3`}>
                {isBot && (
                  <div className="h-8 w-8 rounded-lg bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                    <Bot className="h-4.5 w-4.5" />
                  </div>
                )}
                
                <div className={`p-4 rounded-2xl max-w-[80%] text-sm leading-relaxed ${
                  isBot 
                    ? "bg-slate-50 border border-slate-200/60 text-slate-800 rounded-tl-none" 
                    : "bg-emerald-600 text-white rounded-tr-none shadow-md shadow-emerald-600/10"
                }`}>
                  {/* Hỗ trợ hiển thị markdown đơn giản */}
                  <div className="whitespace-pre-line prose prose-sm leading-relaxed">
                    {msg.content}
                  </div>
                </div>

                {!isBot && (
                  <div className="h-8 w-8 rounded-lg bg-slate-200 border border-slate-300 flex items-center justify-center text-slate-700 shrink-0">
                    <User className="h-4.5 w-4.5" />
                  </div>
                )}
              </div>
            );
          })}

          {/* Hiển thị câu trả lời đang stream */}
          {streamingAnswer && (
            <div className="flex items-start justify-start space-x-3">
              <div className="h-8 w-8 rounded-lg bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                <Bot className="h-4.5 w-4.5" />
              </div>
              <div className="p-4 rounded-2xl max-w-[80%] text-sm bg-slate-50 border border-slate-200/60 text-slate-800 rounded-tl-none">
                <div className="whitespace-pre-line animate-pulse">
                  {streamingAnswer}
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Khung đề xuất nhanh */}
        {messages.length === 1 && (
          <div className="px-6 py-2 flex flex-wrap gap-2">
            {suggestionPills.map((pill, idx) => (
              <button
                key={idx}
                onClick={() => setInput(pill)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 hover:border-emerald-200 text-xs font-semibold rounded-full transition-all-300"
              >
                {pill}
              </button>
            ))}
          </div>
        )}

        {/* Input gõ chat */}
        <form onSubmit={handleSend} className="p-4 border-t border-slate-100 bg-slate-50 flex items-center space-x-3">
          <input
            type="text"
            placeholder="Đặt câu hỏi: Tra cứu tồn kho, doanh thu hoặc tư vấn thuốc..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={activeStep !== "idle" && activeStep !== "complete"}
            className="flex-1 px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 text-sm bg-white disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!input.trim() || (activeStep !== "idle" && activeStep !== "complete")}
            className="p-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md disabled:opacity-50 transition-colors"
          >
            <Send className="h-4.5 w-4.5" />
          </button>
        </form>
      </section>

      {/* ── RIGHT ZONE: REALTIME AI PIPELINE GRAPH (lg:col-span-4) ── */}
      <section className="lg:col-span-4 bg-slate-900 rounded-2xl border border-slate-800 p-6 flex flex-col h-full text-slate-200 overflow-y-auto">
        <h3 className="text-sm font-bold text-white flex items-center mb-6 border-b border-slate-800 pb-3">
          <Cpu className="h-5 w-5 text-emerald-400 mr-2 animate-spin" style={{ animationDuration: '4s' }} />
          Luồng Phân Tích AI Agent (SSE)
        </h3>

        {/* SƠ ĐỒ ĐỒ THỊ BƯỚC XỬ LÝ (PIPELINE GRAPH) */}
        <div className="space-y-8 relative before:absolute before:left-6 before:top-4 before:bottom-4 before:w-[2px] before:bg-slate-800">
          
          {/* Node 1: INTENT CLASSIFIER */}
          <div className="flex items-start relative z-10">
            <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 border transition-all-300 ${
              activeStep === "intent" 
                ? "bg-amber-500/20 border-amber-500 text-amber-400 ai-pulse-active" 
                : activeStep !== "idle" && detectedIntent
                  ? "bg-emerald-500/20 border-emerald-500 text-emerald-400"
                  : "bg-slate-800 border-slate-700 text-slate-500"
            }`}>
              <Sparkles className="h-6 w-6" />
            </div>
            <div className="ml-4 space-y-1">
              <span className="text-xs font-bold text-white block uppercase tracking-wide">1. Phân loại ý định</span>
              <span className="text-xs text-slate-400 block">
                {activeStep === "intent" 
                  ? "Đang phân loại câu hỏi..." 
                  : detectedIntent 
                    ? `Phát hiện Intent: ${detectedIntent}` 
                    : "Đang chờ..."
                }
              </span>
            </div>
          </div>

          {/* Node 2: SQL QUERY GENERATOR (Chỉ kích hoạt nếu là SQL) */}
          {detectedIntent === "PHARMACY_SQL" && (
            <div className="flex items-start relative z-10 animate-in fade-in slide-in-from-top-4 duration-200">
              <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 border transition-all-300 ${
                activeStep === "sql" 
                  ? "bg-amber-500/20 border-amber-500 text-amber-400 ai-pulse-active" 
                  : activeStep === "llm" || activeStep === "complete"
                    ? "bg-emerald-500/20 border-emerald-500 text-emerald-400"
                    : "bg-slate-800 border-slate-700 text-slate-500"
              }`}>
                <Database className="h-6 w-6" />
              </div>
              <div className="ml-4 space-y-1 w-full overflow-hidden">
                <span className="text-xs font-bold text-white block uppercase tracking-wide">2. Dịch SQLite Query</span>
                <span className="text-xs text-slate-400 block">
                  {activeStep === "sql" 
                    ? "Đang phân tích SQLite SELECT..." 
                    : `Tìm thấy ${sqlRows} dòng dữ liệu`
                  }
                </span>
                
                {/* Khung code hiển thị SQL */}
                {generatedSql && (
                  <div className="mt-2 p-3 bg-slate-950 rounded-lg border border-slate-800 font-mono text-[10px] text-emerald-400 overflow-x-auto">
                    <div className="flex items-center text-slate-500 mb-1 border-b border-slate-900 pb-1">
                      <Code className="h-3 w-3 mr-1" />
                      SQLite code
                    </div>
                    {generatedSql}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Node 3: LLM FORMATTER */}
          <div className="flex items-start relative z-10">
            <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 border transition-all-300 ${
              activeStep === "llm" 
                ? "bg-amber-500/20 border-amber-500 text-amber-400 ai-pulse-active" 
                : activeStep === "complete"
                  ? "bg-emerald-500/20 border-emerald-500 text-emerald-400"
                  : "bg-slate-800 border-slate-700 text-slate-500"
            }`}>
              <Bot className="h-6 w-6" />
            </div>
            <div className="ml-4 space-y-1">
              <span className="text-xs font-bold text-white block uppercase tracking-wide">3. Định dạng câu trả lời</span>
              <span className="text-xs text-slate-400 block">
                {activeStep === "llm" 
                  ? "AI đang soạn thảo văn bản..." 
                  : activeStep === "complete" 
                    ? "Đã soạn thảo hoàn thành" 
                    : "Đang chờ..."
                }
              </span>
            </div>
          </div>

          {/* Node 4: COMPLETE RESPONSE */}
          <div className="flex items-start relative z-10">
            <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 border transition-all-300 ${
              activeStep === "complete"
                ? "bg-emerald-500/20 border-emerald-500 text-emerald-400"
                : "bg-slate-800 border-slate-700 text-slate-500"
            }`}>
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="ml-4 space-y-1">
              <span className="text-xs font-bold text-white block uppercase tracking-wide">4. Xuất kết quả</span>
              <span className="text-xs text-slate-400 block">
                {activeStep === "complete" ? "Đã trả lời xong" : "Đang chờ..."}
              </span>
            </div>
          </div>

        </div>
      </section>
    </div>
  );
}

// Bổ sung helper .strip() cho string để giống python
if (!String.prototype.strip) {
  String.prototype.strip = function() {
    return this.replace(/^\s+|\s+$/g, '');
  };
}
