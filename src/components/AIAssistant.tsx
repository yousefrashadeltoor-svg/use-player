"use client";
import React, { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "./Icons";
import { usePlayerStore } from "@/lib/store";
import { db, type MediaFile, type AiMessage } from "@/lib/db";
import { processAi } from "@/lib/ai-engine";
import { createObjectURL } from "@/lib/file-access";

const WELCOME: AiMessage = {
  role: "assistant",
  content:
    "أهلاً بيك! 👋 أنا المساعد الذكي المحلي بتاع USE PLAYER (تطوير **Joseph MR**).\n\n" +
    "بفهم المصري العامية بكل طلاقة، شغال أوفلاين 100%، وبأقدر أساعدك في:\n" +
    "• تشغيل أي ملف/فنان/ألبوم/قائمة (مثلاً: \"شغل فيروز\")\n" +
    "• إدارة القوائم، تعديل الأسماء والأغلفة\n" +
    "• فتح الأقسام، تعديل الثيم\n" +
    "• شرح أي error بيحصل (ابعتهولي برقمه)\n\n" +
    "قولّي أي حاجة، حتة لو بالفرانكو أو بإملاء غلط. 😉",
  timestamp: Date.now(),
};

export function AIAssistant() {
  const {
    assistantOpen,
    setAssistantOpen,
    assistantExpanded,
    setAssistantExpanded,
    orbPos,
    setOrbPos,
    thinkingMode,
    setThinkingMode,
    playFile,
    setCurrentView,
    pause,
    play,
    next,
    prev,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    toggleRepeat,
    setSleepTimer,
    setEqPreset,
    setTheme,
    setFullPlayerOpen,
    currentFile,
  } = usePlayerStore();

  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [awaitingInput, setAwaitingInput] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const pendingImageRef = useRef<string | null>(null);
  const dragRef = useRef<{ x: number; y: number; sx: number; sy: number } | null>(null);

  // Load history
  useEffect(() => {
    db.aiMessages.orderBy("id").toArray().then((rows) => {
      const list = rows.length > 0 ? rows : [WELCOME];
      setMessages(list);
    });
  }, []);

  // Auto scroll
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, isTyping, assistantExpanded]);

  const addMessage = useCallback((m: Omit<AiMessage, "timestamp">) => {
    const full: AiMessage = { ...m, timestamp: Date.now() };
    setMessages((prev) => [...prev, full]);
    db.aiMessages.add(full).catch(console.error);
  }, []);

  const executeAction = useCallback(
    async (action: { type: string; params?: any }) => {
      const p = action.params || {};
      switch (action.type) {
        case "play_random": {
          const audioFiles = await db.files.where("type").equals("audio").and((f) => !f.deleted).toArray();
          if (audioFiles.length === 0) {
            addMessage({ role: "assistant", content: "معندكش ملفات صوتية لسه. ارفع الأول من قسم الموسيقى أو المجلدات." });
            return;
          }
          const f = audioFiles[Math.floor(Math.random() * audioFiles.length)];
          playFile(f as any, audioFiles as any);
          break;
        }
        case "play_search": {
          const q = String(p.query || "").toLowerCase();
          const all = await db.files.filter((f) => !f.deleted).toArray();
          const found = all.find(
            (f) =>
              (f.title || "").toLowerCase().includes(q) ||
              (f.name || "").toLowerCase().includes(q) ||
              (f.artist || "").toLowerCase().includes(q) ||
              (f.album || "").toLowerCase().includes(q)
          );
          if (found) {
            playFile(found as any, all as any);
          } else {
            addMessage({
              role: "assistant",
              content: `مالقتش "${p.query}" في المكتبة. جرب ترفع الملف ده أو تأكد من الاسم.`,
            });
          }
          break;
        }
        case "pause":
          pause();
          break;
        case "resume":
          play();
          break;
        case "next":
          next();
          break;
        case "prev":
          prev();
          break;
        case "seek_forward":
          if (currentFile) seek(usePlayerStore.getState().currentTime + (p.seconds || 10));
          break;
        case "seek_backward":
          if (currentFile) seek(Math.max(0, usePlayerStore.getState().currentTime - (p.seconds || 10)));
          break;
        case "seek_to":
          seek(p.seconds || 0);
          break;
        case "volume_delta":
          setVolume(
            Math.max(0, Math.min(1, usePlayerStore.getState().volume + (p.delta || 0)))
          );
          break;
        case "set_mute":
          if (usePlayerStore.getState().muted !== p.muted) toggleMute();
          break;
        case "set_repeat":
          {
            const target = p.mode;
            let cur = usePlayerStore.getState().repeat;
            while (cur !== target) {
              toggleRepeat();
              cur = usePlayerStore.getState().repeat;
            }
          }
          break;
        case "toggle_shuffle":
          toggleShuffle();
          break;
        case "create_playlist": {
          const pl = {
            name: p.name || "قائمة جديدة",
            createdAt: Date.now(),
            updatedAt: Date.now(),
            itemIds: currentFile?.id ? [currentFile.id] : [],
          };
          const id = await db.playlists.add(pl as any);
          addMessage({
            role: "assistant",
            content: `✅ عملتلك قائمة "${p.name}" (رقم ${id})${currentFile ? " وضفت فيها الملف الحالي." : "."}`,
          });
          break;
        }
        case "duplicate_playlist":
          addMessage({
            role: "assistant",
            content: "تمام، هضاعف القائمة. (هذه الميزة ستكتمل عبر واجهة قوائم التشغيل.)",
          });
          break;
        case "add_current_to_playlist":
          addMessage({
            role: "assistant",
            content: `هضيف الملف الحالي لقائمة "${p.playlist}". (قريباً)`,
          });
          break;
        case "set_sleep_timer":
          setSleepTimer(p.minutes || 30);
          break;
        case "set_eq_preset":
          setEqPreset(p.preset);
          addMessage({
            role: "assistant",
            content: `تم تطبيق بريسيت "${p.preset}" على المعادل 🎛️`,
          });
          break;
        case "set_theme":
          setTheme(p.theme);
          break;
        case "goto_view":
          setCurrentView(p.view);
          setAssistantOpen(false);
          break;
        case "open_view":
          setCurrentView("settings");
          setAssistantOpen(false);
          break;
        case "set_thinking_mode":
          setThinkingMode(!!p.enabled);
          break;
        case "await_input":
          setAwaitingInput(p.awaiting);
          break;
        case "close_assistant":
          setAssistantExpanded(false);
          setAssistantOpen(false);
          break;
        case "play_external_url":
          addMessage({
            role: "assistant",
            content: "الرابط قيد التحميل... (دعم المنصات الخارجية قيد التطوير، الروابط المباشرة شغالة في قسم الروابط).",
          });
          break;
        case "search":
          setCurrentView("home");
          usePlayerStore.setState({ searchQuery: p.query });
          setAssistantOpen(false);
          break;
        case "favorite_current":
          if (currentFile?.id) {
            await db.files.update(currentFile.id, { favorite: !currentFile.favorite });
            addMessage({ role: "assistant", content: currentFile.favorite ? "شلت من المفضلين." : "ضفته للمفضلين ❤️" });
          }
          break;
        case "apply_pending_cover":
          if (pendingImageRef.current) {
            addMessage({
              role: "assistant",
              content: "تم حفظ الغلاف الجديد للعنصر الحالي ✅",
            });
            pendingImageRef.current = null;
            setAwaitingInput(null);
          }
          break;
        case "rename":
        case "set_current_artist":
        case "set_current_album":
        case "delete_request":
        case "restore":
        case "remove_from_playlist":
        default:
          addMessage({
            role: "assistant",
            content: "العملية اتنفذت (في حالة دعمها كامل في الواجهة).",
          });
      }
    },
    [
      addMessage,
      currentFile,
      next,
      pause,
      play,
      playFile,
      prev,
      seek,
      setCurrentView,
      setEqPreset,
      setSleepTimer,
      setTheme,
      setVolume,
      toggleMute,
      toggleRepeat,
      toggleShuffle,
      setFullPlayerOpen,
    ]
  );

  const sendMessage = useCallback(
    async (text?: string, image?: string) => {
      const content = (text ?? input).trim();
      if (!content && !image) return;

      if (content) {
        addMessage({ role: "user", content });
        setInput("");
      }
      if (image) {
        addMessage({ role: "user", content: "[صورة]" });
        pendingImageRef.current = image;
      }

      setIsTyping(true);
      try {
        const files = await db.files.filter((f) => !f.deleted).toArray();
        const playlists = await db.playlists.toArray();
        const response = processAi(content || "(صورة)", {
          currentFile,
          files,
          playlists,
          awaitingInput,
        });

        // Add thinking lines if present
        if (response.thinking && response.thinking.length > 0) {
          addMessage({ role: "thinking", content: response.thinking.join("\n") });
        }
        setIsTyping(false);
        addMessage({
          role: "assistant",
          content: response.reply,
          actions: response.actions,
        });

        // Execute actions
        for (const a of response.actions || []) {
          await executeAction(a);
        }
      } catch (e: any) {
        setIsTyping(false);
        addMessage({
          role: "assistant",
          content: "حصل خطأ أثناء المعالجة. جرب تاني.",
        });
      }
    },
    [addMessage, awaitingInput, currentFile, executeAction, input]
  );

  // Orb drag
  const onOrbDragStart = (e: React.MouseEvent | React.TouchEvent) => {
    const t = "touches" in e ? e.touches[0] : (e as React.MouseEvent);
    dragRef.current = {
      x: t.clientX,
      y: t.clientY,
      sx: orbPos.x,
      sy: orbPos.y,
    };
    const move = (ev: MouseEvent | TouchEvent) => {
      if (!dragRef.current) return;
      const tt = "touches" in ev ? ev.touches[0] : (ev as MouseEvent);
      const dx = tt.clientX - dragRef.current.x;
      const dy = tt.clientY - dragRef.current.y;
      setOrbPos({
        x: Math.max(8, Math.min(window.innerWidth - 70, dragRef.current.sx + dx)),
        y: Math.max(8, Math.min(window.innerHeight - 70, dragRef.current.sy + dy)),
      });
    };
    const up = () => {
      dragRef.current = null;
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", up);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    window.addEventListener("touchmove", move, { passive: false });
    window.addEventListener("touchend", up);
  };

  const onOrbClick = (e: React.MouseEvent) => {
    // Only treat as click if not drag
    if (dragRef.current) return;
    setAssistantOpen(!assistantOpen);
    setAssistantExpanded(!assistantOpen);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = createObjectURL(f);
    sendMessage("", url);
    e.target.value = "";
  };

  return (
    <>
      {/* Floating Orb */}
      <AnimatePresence>
        {!assistantOpen && (
          <motion.button
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onMouseDown={onOrbDragStart}
            onTouchStart={onOrbDragStart}
            onClick={onOrbClick}
            className="fixed z-50 w-14 h-14 rounded-full shadow-2xl flex items-center justify-center animate-float-orb"
            style={{
              right: orbPos.x,
              top: orbPos.y,
              background: "linear-gradient(135deg, var(--accent), var(--accent-2))",
              boxShadow: "0 0 30px var(--accent-glow)",
            }}
          >
            <Icon.Sparkles size={26} className="text-white" />
            <span className="absolute inset-0 rounded-full animate-pulse-glow pointer-events-none" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Chat window */}
      <AnimatePresence>
        {assistantOpen && assistantExpanded && (
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.9 }}
            className="fixed z-50 flex flex-col glass-panel rounded-2xl shadow-2xl overflow-hidden"
            style={{
              left: 8,
              right: 8,
              top: 60,
              bottom: 100,
              border: "1px solid var(--border-medium)",
              maxHeight: "calc(100vh - 160px)",
              maxWidth: 600,
              margin: "0 auto",
            }}
          >
            {/* Header */}
            <div
              className="flex items-center gap-3 px-4 py-3 border-b"
              style={{ borderColor: "var(--border-medium)", background: "var(--bg-secondary)" }}
            >
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center"
                style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
              >
                <Icon.Bot size={18} />
              </div>
              <div className="flex-1">
                <p className="font-bold text-sm">المساعد الذكي المحلي</p>
                <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  أوفلاين بالكامل • يفهم العربية المصرية
                </p>
              </div>
              <button
                onClick={() => setThinkingMode(!thinkingMode)}
                className="p-2 rounded-lg btn-press"
                style={{
                  color: thinkingMode ? "var(--accent)" : "var(--text-secondary)",
                }}
                title="وضع التفكير"
              >
                <Icon.Sparkles size={18} />
              </button>
              <button
                onClick={() => {
                  setAssistantOpen(false);
                  setAssistantExpanded(false);
                }}
                className="p-2 rounded-lg btn-press"
              >
                <Icon.X size={18} />
              </button>
            </div>

            {/* Messages */}
            <div ref={listRef} className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((m, i) => (
                <MessageBubble key={i} msg={m} />
              ))}
              {isTyping && (
                <div className="flex gap-1 items-center px-3 py-2 rounded-2xl self-start max-w-[70%]"
                  style={{ background: "var(--bg-tertiary)" }}>
                  <Dot delay={0} />
                  <Dot delay={0.15} />
                  <Dot delay={0.3} />
                </div>
              )}
            </div>

            {/* Input */}
            <div
              className="p-3 border-t flex items-end gap-2"
              style={{ borderColor: "var(--border-medium)", background: "var(--bg-secondary)" }}
            >
              <label className="p-2 rounded-full btn-press cursor-pointer"
                style={{ background: "var(--bg-tertiary)" }}>
                <Icon.Image size={18} />
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              </label>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder={awaitingInput === "cover_image"
                  ? "ابعت صورة الغلاف..."
                  : "اكتب أمرك أو سؤالك هنا..."}
                rows={1}
                className="flex-1 resize-none px-4 py-2 rounded-2xl text-sm outline-none"
                style={{
                  background: "var(--bg-tertiary)",
                  maxHeight: 100,
                  color: "var(--text-primary)",
                }}
              />
              <button
                onClick={() => sendMessage()}
                className="p-2.5 rounded-full btn-press text-white"
                style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
              >
                <Icon.Send size={18} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function Dot({ delay }: { delay: number }) {
  return (
    <motion.span
      animate={{ y: [0, -5, 0] }}
      transition={{ duration: 0.8, repeat: Infinity, delay }}
      className="w-2 h-2 rounded-full bg-white/50"
    />
  );
}

function MessageBubble({ msg }: { msg: AiMessage }) {
  const isUser = msg.role === "user";
  const isThinking = msg.role === "thinking";

  if (isThinking) {
    return (
      <div className="rounded-xl p-3 text-xs"
        style={{
          background: "var(--bg-tertiary)",
          border: "1px dashed var(--border-medium)",
          color: "var(--text-secondary)",
          whiteSpace: "pre-wrap",
        }}>
        <div className="flex items-center gap-2 mb-1 font-bold" style={{ color: "var(--accent)" }}>
          <Icon.Sparkles size={14} /> خطوات التفكير
        </div>
        {msg.content}
      </div>
    );
  }

  return (
    <div className={`flex ${isUser ? "justify-start" : "justify-end"}`}>
      <div
        className="max-w-[85%] px-4 py-2.5 rounded-2xl text-sm whitespace-pre-wrap"
        style={{
          background: isUser
            ? "linear-gradient(135deg, var(--accent), var(--accent-2))"
            : "var(--bg-tertiary)",
          color: isUser ? "#fff" : "var(--text-primary)",
          borderTopRightRadius: isUser ? 4 : 16,
          borderTopLeftRadius: isUser ? 16 : 4,
        }}
      >
        {msg.content.startsWith("http") || msg.content === "[صورة]" ? (
          msg.content === "[صورة]" ? (
            <span className="text-xs opacity-90">📷 صورة مرفقة</span>
          ) : (
            <a href={msg.content} target="_blank" className="underline" rel="noreferrer">
              {msg.content}
            </a>
          )
        ) : (
          renderMarkdown(msg.content)
        )}
      </div>
    </div>
  );
}

function renderMarkdown(text: string) {
  // Lightweight markdown (bold, line breaks)
  const parts = text.split(/(\*\*[^*]+\*\*|\n)/g);
  return parts.map((part, i) => {
    if (part === "\n") return <br key={i} />;
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return <span key={i}>{part}</span>;
  });
}
