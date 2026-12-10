import { useState, useEffect, useRef } from "react";
import { MessageCircle, Send, X, Sparkles, RefreshCw } from "lucide-react";
import { createPortal } from "react-dom";
import api from "../api/axios.js";
import Markdown from "./Markdown.jsx";

const SAMPLES = [
  "Which day of the week am I most consistent?",
  "What is my best performing category?",
  "Why do I keep failing my exercise habit?",
];

export default function AIChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([{ role: "assistant", content: "Hi — ask me anything about your habit data. Try one of the examples below." }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);
  const busyRef = useRef(false);
  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
  }, [messages, open, loading]);
  const send = async (text) => {
    const q = (text ?? input).trim();
    if (!q || busyRef.current) return;
    busyRef.current = true;
    setInput("");
    setMessages(m => [...m, { role: "user", content: q }]);
    setLoading(true);
    try {
      const res = await api.post("/ai/chat", { question: q });
      setMessages(m => [...m, { role: "assistant", content: res.data.content }]);
    } catch {
      setMessages(m => [...m, { role: "assistant", content: "Sorry, I couldn't answer that right now." }]);
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  };
  return createPortal(<>
    <button type="button" onClick={() => setOpen(o => !o)} aria-label={open ? "Close AI Chat" : "AI Chat"} aria-expanded={open}
      className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:bottom-6 right-3 md:right-6 z-40 w-12 h-12 md:w-14 md:h-14 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-xl flex items-center justify-center">
      {open ? <X size={22}/> : <MessageCircle size={22}/>}
    </button>
    {open && <section aria-label="Habit Analysis chat" className="fixed inset-x-2 bottom-[calc(8rem+env(safe-area-inset-bottom,0px))] md:left-auto md:right-6 md:bottom-24 z-40 md:w-[380px] min-w-0 h-[min(60dvh,520px)] glass-strong rounded-2xl flex flex-col shadow-2xl overflow-hidden">
      <header className="px-3 py-2 border-b divider flex items-center gap-2 shrink-0">
        <div className="w-8 h-8 shrink-0 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center"><Sparkles size={14}/></div>
        <div className="flex-1 min-w-0"><div className="text-sm font-medium">Habit Analysis</div><div className="text-xs text-muted">AI-powered insights</div></div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="w-[44px] h-[44px] shrink-0 flex items-center justify-center"><X size={18}/></button>
      </header>
      <div ref={scrollRef} className="flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain px-3 py-3 space-y-3" role="log" aria-live="polite">
        {messages.map((m,i) => <div key={i} className={`flex min-w-0 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
          <div className={`min-w-0 max-w-[90%] rounded-2xl px-3 py-2 text-sm leading-relaxed [overflow-wrap:anywhere] [&_pre]:overflow-x-auto [&_table]:block [&_table]:overflow-x-auto ${m.role === "user" ? "bg-gradient-to-br from-brand-500 to-brand-700 text-white rounded-br-md whitespace-pre-wrap" : "glass rounded-bl-md"}`}>
            {m.role === "user" ? m.content : <Markdown>{m.content}</Markdown>}
          </div></div>)}
        {loading && <div className="glass rounded-xl px-3 py-2 text-sm text-soft flex items-center gap-2"><RefreshCw size={12} className="animate-spin"/>Thinking...</div>}
        {messages.length === 1 && <div className="space-y-2">{SAMPLES.map(s => <button type="button" key={s} onClick={() => send(s)} className="block w-full min-h-[44px] text-left text-xs rounded-lg glass px-3 py-2 text-soft">{s}</button>)}</div>}
      </div>
      <form onSubmit={e => {e.preventDefault(); send();}} className="p-2 border-t divider flex gap-2 shrink-0 min-w-0">
        <input className="input flex-1 min-w-0" aria-label="Ask about your habits" placeholder="Ask about your habits..." value={input} onChange={e => setInput(e.target.value)}/>
        <button type="submit" aria-label="Send message" className="btn-primary shrink-0 w-[44px] h-[44px] !px-0" disabled={loading || !input.trim()}><Send size={16}/></button>
      </form>
    </section>}
  </>, document.body);
}
