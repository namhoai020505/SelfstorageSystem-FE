import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  LifeBuoy,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../hooks/useAuth";
import aiSupportApi, { isAiRequestCanceled } from "../services/api/aiSupportApi";
import ChibiKnightAvatar from "./ChibiKnightAvatar";

const DEFAULT_LIMITS = {
  maxMessageLength: 1000,
  maxHistoryTurns: 6,
  maxHistoryMessageLength: 1000,
  maxRequestsPerMinute: 10,
  maxRequestsPerHour: 60,
};

const SESSION_STORAGE_KEY = "tk_ai_support_session_v1";
const MAX_STORED_MESSAGES = 20;
const MAX_TEXTAREA_HEIGHT = 184;

function KnightSpeechBubble({ isVi, onOpen, onDismiss }) {
  return (
    <div className="knight-speech-bubble pointer-events-auto absolute right-0 bottom-full mb-1.5 h-[108px] w-[240px] sm:right-full sm:bottom-2 sm:mr-2 sm:mb-0 sm:h-[116px] sm:w-[258px]">
      <button
        type="button"
        onClick={onOpen}
        aria-label={
          isVi
            ? "Mở khung trò chuyện với Kỵ sĩ hỗ trợ AI"
            : "Open chat with AI Support Knight"
        }
        className="group/bubble relative flex h-full w-full cursor-pointer items-center justify-center px-9 pt-4 pb-5 text-center transition-transform duration-200 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 active:scale-[0.98]"
      >
        {/* Manga-style spiky comic speech bubble */}
        <svg
          viewBox="0 0 254 114"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_8px_18px_rgba(37,99,235,0.2)] dark:drop-shadow-[0_8px_22px_rgba(37,99,235,0.36)]"
        >
          <path
            d="M 122 5 Q 148 20, 174 8 Q 192 25, 222 17 Q 214 38, 240 46 Q 219 60, 228 76 Q 236 90, 250 102 Q 227 96, 211 88 Q 198 89, 192 106 Q 168 92, 144 108 Q 118 93, 92 106 Q 68 90, 40 99 Q 36 78, 12 75 Q 27 58, 9 42 Q 34 36, 30 16 Q 57 25, 74 9 Q 98 21, 122 5 Z"
            className="fill-white stroke-zinc-900 transition-colors group-hover/bubble:stroke-blue-600 dark:fill-zinc-900 dark:stroke-blue-400 dark:group-hover/bubble:stroke-blue-300"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        </svg>

        <div className="relative z-[1] flex flex-col items-center gap-0.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wide text-blue-600 uppercase dark:text-blue-400">
            <Sparkles className="h-2.5 w-2.5" />
            {isVi ? "Kỵ sĩ hỗ trợ AI" : "AI Support Knight"}
          </span>
          <p className="m-0 text-[11.5px] leading-snug font-semibold text-zinc-900 dark:text-zinc-100">
            {isVi
              ? "Chào bạn! Có gì thắc mắc cứ hỏi mình nhé!"
              : "Hi there! Have any questions? Just ask me!"}
          </p>
        </div>
      </button>

      <button
        type="button"
        onClick={onDismiss}
        title={isVi ? "Ẩn lời chào" : "Hide greeting"}
        aria-label={isVi ? "Ẩn lời chào" : "Hide greeting"}
        className="absolute top-0.5 right-2 z-[2] inline-flex h-5 w-5 items-center justify-center rounded-full border border-zinc-300 bg-white/95 text-zinc-500 shadow-xs transition hover:border-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

function createMsgId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizeStoredMessages(items) {
  if (!Array.isArray(items)) return [];
  return items
    .filter(
      (m) =>
        m &&
        typeof m.id === "string" &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.length > 0 &&
        !m.excludeFromHistory &&
        !m.redacted &&
        !m.pendingModeration
    )
    .slice(-MAX_STORED_MESSAGES)
    .map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      outOfScope: Boolean(m.outOfScope),
      suggestSupportTicket: Boolean(m.suggestSupportTicket),
      suggestedAction: typeof m.suggestedAction === "string" ? m.suggestedAction : null,
      sensitiveInputDetected: false,
      excludeFromHistory: false,
      pendingModeration: false,
    }));
}

function loadSavedSession(expectedUserId) {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return { isOpen: false, messages: [] };
    const parsed = JSON.parse(raw);
    if (!parsed || (parsed.userId ?? null) !== (expectedUserId ?? null)) {
      return { isOpen: false, messages: [] };
    }
    return {
      isOpen: Boolean(parsed.isOpen),
      messages: sanitizeStoredMessages(parsed.messages),
    };
  } catch {
    return { isOpen: false, messages: [] };
  }
}

function clearSavedSession() {
  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted browsing modes
  }
}

function saveSession(userId, isOpen, messages) {
  try {
    const safeMessages = sanitizeStoredMessages(messages);
    if (!isOpen && safeMessages.length === 0) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        userId: userId ?? null,
        isOpen: Boolean(isOpen),
        messages: safeMessages,
      })
    );
  } catch {
    // Ignore storage quota or access errors
  }
}

/**
 * Safe inline renderer supporting **bold** text and line breaks without raw HTML injection.
 */
function SafeFormattedText({ text }) {
  const lines = String(text || "").split("\n");
  return (
    <div className="space-y-1.5 break-words leading-relaxed">
      {lines.map((line, lineIdx) => {
        if (!line.trim()) {
          return <div key={lineIdx} className="h-1" />;
        }
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={lineIdx} className="m-0">
            {parts.map((part, partIdx) => {
              if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
                return (
                  <strong key={partIdx} className="font-semibold text-zinc-950 dark:text-white">
                    {part.slice(2, -2)}
                  </strong>
                );
              }
              return <span key={partIdx}>{part}</span>;
            })}
          </p>
        );
      })}
    </div>
  );
}

function getActionMeta(action, suggestSupportTicket, isVi) {
  if (action === "open_urgent_check_in_ticket") {
    return {
      label: isVi ? "Mở mục Hỗ trợ Check-in khẩn" : "Open Urgent Check-in Assistance",
      route: "/my-units",
      guestRoute: "/support",
      icon: LifeBuoy,
    };
  }
  if (action === "open_compensation_claim") {
    return {
      label: isVi ? "Đi tới Hỗ trợ & Khiếu nại bồi thường" : "Go to Support & Compensation Claim",
      route: "/support",
      guestRoute: "/support",
      icon: ShieldAlert,
    };
  }
  if (action === "browse_facilities") {
    return {
      label: isVi ? "Xem cơ sở & bảng giá trực tiếp" : "Browse Facilities & Live Rates",
      route: "/units",
      guestRoute: "/units",
      icon: Building2,
    };
  }
  if (action === "open_support_ticket" || suggestSupportTicket) {
    return {
      label: isVi ? "Mở trang gửi Support Ticket" : "Open Support Ticket Page",
      route: "/support",
      guestRoute: "/support",
      icon: LifeBuoy,
    };
  }
  return null;
}

export default function ThreeKnightAiChatbot() {
  const { lang } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isVi = lang === "vi";

  const [isOpen, setIsOpen] = useState(() => loadSavedSession(user?.id ?? null).isOpen);
  const [calloutDismissed, setCalloutDismissed] = useState(false);
  const [greetingData, setGreetingData] = useState(null);
  const [greetingLoading, setGreetingLoading] = useState(false);
  const [greetingError, setGreetingError] = useState(null);
  const [messages, setMessages] = useState(() => loadSavedSession(user?.id ?? null).messages);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [lastError, setLastError] = useState(null);
  const [lastFailedMessage, setLastFailedMessage] = useState(null);

  const activeAbortRef = useRef(null);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const loadedLangRef = useRef(null);
  const prevUserIdRef = useRef(user?.id ?? null);

  const limits = greetingData?.limits ?? DEFAULT_LIMITS;
  const isAvailable = greetingData?.isAvailable ?? true;

  // Detect focused facilityId when customer is browsing a facility/storage page
  const focusedFacilityId = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const raw = params.get("facilityId") || params.get("facility");
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }, [location.search]);

  // Clear temporary chat state whenever user logs out or switches account
  useEffect(() => {
    const currentUserId = user?.id ?? null;
    if (prevUserIdRef.current !== currentUserId) {
      const prevUserId = prevUserIdRef.current;
      prevUserIdRef.current = currentUserId;
      activeAbortRef.current?.abort();
      setInput("");
      setLastError(null);
      setLastFailedMessage(null);
      setSending(false);
      if (prevUserId !== null || currentUserId === null) {
        clearSavedSession();
        setMessages([]);
      } else {
        const restored = loadSavedSession(currentUserId);
        if (restored.messages.length === 0) {
          clearSavedSession();
        }
        setMessages(restored.messages);
      }
    }
  }, [user?.id]);

  // Persist verified non-sensitive turns in per-tab sessionStorage (wiped on tab close/logout/reset)
  useEffect(() => {
    if (authLoading) return;
    saveSession(user?.id ?? null, isOpen, messages);
  }, [authLoading, user?.id, isOpen, messages]);

  // Cancel any in-flight request on unmount
  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
    };
  }, []);

  const loadGreeting = useCallback(
    async (targetLang) => {
      const controller = new AbortController();
      setGreetingLoading(true);
      setGreetingError(null);
      try {
        const data = await aiSupportApi.getGreeting(targetLang, { signal: controller.signal });
        setGreetingData(data);
        loadedLangRef.current = targetLang;
      } catch (err) {
        if (!isAiRequestCanceled(err)) {
          setGreetingError(
            err?.message ||
              (targetLang === "en"
                ? "Unable to connect to the Support Knight right now."
                : "Hiện chưa thể kết nối tới Kỵ sĩ hỗ trợ.")
          );
        }
      } finally {
        setGreetingLoading(false);
      }
    },
    []
  );

  // Lazily fetch greeting when widget opens or language changes while open
  useEffect(() => {
    if (!isOpen) return;
    if (loadedLangRef.current !== lang || !greetingData) {
      loadGreeting(lang);
    }
  }, [isOpen, lang, greetingData, loadGreeting]);

  // Auto-scroll to latest message
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, sending, lastError, isOpen]);

  // Auto-expand textarea height to fit multi-line input so users can read everything they type
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const nextHeight = Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT);
    el.style.height = `${Math.max(36, nextHeight)}px`;
    el.style.overflowY = el.scrollHeight > MAX_TEXTAREA_HEIGHT ? "auto" : "hidden";
  }, [input, isOpen]);

  const handleClose = () => {
    setIsOpen(false);
  };

  const handleReset = () => {
    activeAbortRef.current?.abort();
    clearSavedSession();
    setSending(false);
    setMessages([]);
    setLastError(null);
    setLastFailedMessage(null);
    setInput("");
  };

  const handleNavigateAction = (route, guestRoute) => {
    const target = user ? route : guestRoute || route;
    setIsOpen(false);
    navigate(target);
  };

  const sendMessage = async (rawText, options = {}) => {
    const trimmed = String(rawText ?? "").trim();
    if (!trimmed || sending) return;

    const { replaceMsgId = null } = options;

    if (trimmed.length > limits.maxMessageLength) {
      setLastError({
        status: 422,
        message: isVi
          ? `Nội dung câu hỏi không được vượt quá ${limits.maxMessageLength} ký tự.`
          : `Message cannot exceed ${limits.maxMessageLength} characters.`,
        canRetry: false,
      });
      return;
    }

    // Build clean recent history strictly with role "user" | "assistant" (excluding hidden/pending turns)
    const maxTurns = Math.max(0, limits.maxHistoryTurns ?? DEFAULT_LIMITS.maxHistoryTurns);
    const maxHistLen = limits.maxHistoryMessageLength ?? DEFAULT_LIMITS.maxHistoryMessageLength;
    const historyPayload =
      maxTurns > 0
        ? messages
            .filter(
              (m) =>
                m.id !== replaceMsgId &&
                !m.excludeFromHistory &&
                !m.pendingModeration &&
                (m.role === "user" || m.role === "assistant")
            )
            .slice(-maxTurns)
            .map((m) => ({
              role: m.role,
              content: m.content.slice(0, maxHistLen),
            }))
        : [];

    const userMsgId = createMsgId();
    setMessages((prev) => [
      ...(replaceMsgId ? prev.filter((m) => m.id !== replaceMsgId) : prev),
      {
        id: userMsgId,
        role: "user",
        content: trimmed,
        excludeFromHistory: false,
        pendingModeration: true,
      },
    ]);
    setInput("");
    setLastError(null);
    setLastFailedMessage(null);
    setSending(true);

    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    try {
      const replyData = await aiSupportApi.chat(
        {
          message: trimmed,
          history: historyPayload,
          facilityId: focusedFacilityId,
          language: lang,
        },
        { signal: controller.signal }
      );

      setMessages((prev) => {
        // Security: if BE detected sensitive credentials/card data, redact the user's bubble & exclude both turns from future history and sessionStorage
        const updated = prev.map((m) => {
          if (m.id !== userMsgId) return m;
          if (replyData.sensitiveInputDetected) {
            return {
              ...m,
              content: isVi
                ? "[Đã ẩn nội dung nhạy cảm vì lý do bảo mật]"
                : "[Sensitive content hidden for your security]",
              excludeFromHistory: true,
              redacted: true,
              pendingModeration: false,
            };
          }
          return { ...m, pendingModeration: false };
        });

        return [
          ...updated,
          {
            id: createMsgId(),
            role: "assistant",
            content: replyData.reply,
            outOfScope: Boolean(replyData.outOfScope),
            suggestSupportTicket: Boolean(replyData.suggestSupportTicket),
            suggestedAction: replyData.suggestedAction || null,
            sensitiveInputDetected: Boolean(replyData.sensitiveInputDetected),
            excludeFromHistory: Boolean(replyData.sensitiveInputDetected),
            pendingModeration: false,
          },
        ];
      });
    } catch (err) {
      if (isAiRequestCanceled(err)) {
        return;
      }

      const status = err?.status ?? 0;
      const errorCode = err?.raw?.errorCode || "";
      const fallbackMessage =
        status === 429
          ? isVi
            ? "Bạn vừa hỏi khá nhanh trong thời gian ngắn. Cho Kỵ sĩ hỗ trợ nghỉ lấy hơi một chút rồi thử lại sau ít giây nhé!"
            : "You've sent quite a few questions in a short time. Please give the Support Knight a few seconds and try again!"
          : status === 503
          ? isVi
            ? "Kỵ sĩ hỗ trợ đang tạm bận một chút. Bạn có thể thử lại hoặc mở trang Support Ticket để nhân viên giúp nhé."
            : "Support Knight is temporarily busy. You can retry or submit a Support Ticket for direct help."
          : isVi
          ? "Chưa thể kết nối tới Kỵ sĩ hỗ trợ lúc này. Bạn thử lại hoặc gửi Support Ticket để nhân viên giúp nhé."
          : "Unable to reach the Support Knight right now. Please try again or submit a Support Ticket.";

      setLastError({
        status,
        errorCode,
        message: err?.message || fallbackMessage,
        canRetry: status === 0 || status === 503,
      });
      setLastFailedMessage({ id: userMsgId, text: trimmed });
      // Remove unsent user turn if validation rejected it so user can edit and resend
      if (status === 422) {
        setMessages((prev) => prev.filter((m) => m.id !== userMsgId));
        setInput(trimmed);
        setLastFailedMessage(null);
      }
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const assistantTitle =
    greetingData?.assistantName ||
    (isVi ? "Kỵ sĩ hỗ trợ Three Knight Storage" : "Three Knight Storage Support Knight");

  return (
    <div className="pointer-events-none fixed inset-0 z-50">
      {/* Chat Drawer Panel */}
      {isOpen && (
        <section
          aria-label={assistantTitle}
          className="pointer-events-auto fixed bottom-4 right-3 left-3 flex h-[min(600px,calc(100vh-96px))] flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white/97 shadow-[0_20px_56px_rgba(15,23,42,0.24)] backdrop-blur-xl transition-all sm:left-auto sm:right-[84px] sm:bottom-24 sm:w-[392px] dark:border-zinc-800 dark:bg-zinc-950/97 dark:shadow-[0_24px_64px_rgba(0,0,0,0.68)]"
        >
          {/* Header */}
          <header className="relative flex items-center justify-between gap-2.5 border-b border-zinc-200/80 bg-gradient-to-r from-[#18181B] via-[#1e2436] to-[#1d4ed8] px-3.5 py-3 text-white dark:border-zinc-800">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 p-0.5 shadow-inner backdrop-blur-sm">
                <ChibiKnightAvatar className="h-10 w-10" isThinking={sending} />
                <span
                  className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#18181B] ${
                    isAvailable ? "bg-emerald-400" : "bg-amber-400"
                  }`}
                />
              </div>
              <div className="min-w-0">
                <h2
                  title={assistantTitle}
                  className="truncate text-[13px] font-bold tracking-tight text-white"
                >
                  {assistantTitle}
                </h2>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-white/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-blue-100">
                    <Sparkles className="h-2.5 w-2.5" />
                    AI
                  </span>
                  <p className="truncate text-[11px] text-blue-100/85">
                    {isVi
                      ? "Đồng hành hướng dẫn dịch vụ kho"
                      : "Your self-storage guide"}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleReset}
                  title={isVi ? "Cuộc trò chuyện mới" : "New conversation"}
                  aria-label={isVi ? "Cuộc trò chuyện mới" : "New conversation"}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handleClose}
                title={isVi ? "Thu gọn Kỵ sĩ hỗ trợ" : "Close Support Knight"}
                aria-label={isVi ? "Thu gọn Kỵ sĩ hỗ trợ" : "Close Support Knight"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/15 hover:text-white"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          </header>

          {/* Compact 1-line Guidance Notice */}
          <div className="flex items-center gap-1.5 border-b border-blue-100/80 bg-blue-50/70 px-3.5 py-1.5 text-[11px] leading-snug text-blue-900 dark:border-blue-950/60 dark:bg-blue-950/35 dark:text-blue-100">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
            <span>
              {greetingData?.scopeNotice ||
                (isVi
                  ? "Kỵ sĩ hỗ trợ chỉ cung cấp thông tin và hướng dẫn sử dụng dịch vụ Three Knight Storage."
                  : "Support Knight provides Three Knight Storage service information and guidance only.")}
            </span>
          </div>

          {/* Messages Body */}
          <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3.5">
            {/* Initial Greeting Bubble */}
            {greetingLoading && !greetingData ? (
              <div className="flex items-start gap-2">
                <ChibiKnightAvatar className="mt-0.5 h-7 w-7" isThinking showShield={false} />
                <div className="rounded-2xl rounded-tl-sm border border-zinc-200/80 bg-zinc-50 px-3 py-2 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                  {isVi ? "Kỵ sĩ hỗ trợ đang khởi động..." : "Support Knight is warming up..."}
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2">
                <ChibiKnightAvatar className="mt-0.5 h-7 w-7" showShield={false} />
                <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-zinc-200/85 bg-zinc-50/95 px-3.5 py-2.5 text-[12.5px] text-zinc-800 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-200">
                  <SafeFormattedText
                    text={
                      greetingData?.greeting ||
                      (isVi
                        ? "Chào bạn! Mình là Kỵ sĩ hỗ trợ của Three Knight Storage đây. Bạn đang cần tìm hiểu về giá thuê, cách đặt kho, check-in/check-out, chuyển cơ sở hay cách gửi ticket hỗ trợ? Cứ hỏi mình nhé!"
                        : "Hi there! I'm your Support Knight at Three Knight Storage. Feel free to ask me anything about published rates, renting, check-in/check-out, transfers, or submitting a support ticket!")
                    }
                  />
                  {!isAvailable && (
                    <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11.5px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                      {isVi
                        ? "Kỵ sĩ hỗ trợ hiện chưa sẵn sàng trên máy chủ. Bạn có thể gửi Support Ticket để nhân viên giúp trực tiếp nhé."
                        : "Support Knight is currently unavailable on the server. Please submit a Support Ticket for direct help."}
                    </div>
                  )}
                </div>
              </div>
            )}

            {greetingError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-[11.5px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                {greetingError}
              </div>
            )}

            {/* Quick Suggested Prompts before first message */}
            {messages.length === 0 && isAvailable && (greetingData?.suggestedPrompts?.length ?? 0) > 0 && (
              <div className="space-y-1.5 pl-9">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                  {isVi ? "Gợi ý câu hỏi nhanh" : "Quick questions"}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {greetingData.suggestedPrompts.map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={sending}
                      onClick={() => sendMessage(prompt)}
                      className="rounded-xl border border-blue-200/80 bg-white px-2.5 py-1.5 text-left text-[11.5px] font-medium text-blue-700 shadow-2xs transition hover:border-blue-400 hover:bg-blue-50 disabled:opacity-50 dark:border-blue-900/70 dark:bg-zinc-900 dark:text-blue-300 dark:hover:border-blue-700 dark:hover:bg-blue-950/50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Conversation Messages */}
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              const actionMeta = !isUser
                ? getActionMeta(msg.suggestedAction, msg.suggestSupportTicket, isVi)
                : null;
              const ActionIcon = actionMeta?.icon;

              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2 ${isUser ? "justify-end" : "justify-start"}`}
                >
                  {!isUser && <ChibiKnightAvatar className="mt-0.5 h-7 w-7" showShield={false} />}

                  <div
                    className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-[12.5px] shadow-2xs ${
                      isUser
                        ? msg.redacted
                          ? "rounded-tr-sm border border-amber-200 bg-amber-50 italic text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
                          : "rounded-tr-sm bg-[#2563EB] text-white"
                        : msg.sensitiveInputDetected
                        ? "rounded-tl-sm border border-amber-300 bg-amber-50/95 text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100"
                        : "rounded-tl-sm border border-zinc-200/85 bg-zinc-50/95 text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-200"
                    }`}
                  >
                    {msg.sensitiveInputDetected && (
                      <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        <span>{isVi ? "Cảnh báo bảo mật" : "Security Warning"}</span>
                      </div>
                    )}

                    {msg.outOfScope && (
                      <div className="mb-1.5 inline-flex items-center rounded-md bg-zinc-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                        {isVi ? "Ngoài phạm vi dịch vụ Three Knight Storage" : "Outside Three Knight Storage scope"}
                      </div>
                    )}

                    {isUser ? (
                      <p className="m-0 whitespace-pre-wrap break-words leading-relaxed">{msg.content}</p>
                    ) : (
                      <SafeFormattedText text={msg.content} />
                    )}

                    {actionMeta && (
                      <button
                        type="button"
                        onClick={() => handleNavigateAction(actionMeta.route, actionMeta.guestRoute)}
                        className="mt-2.5 inline-flex w-full items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/90 px-3 py-2 text-left text-[11.5px] font-semibold text-blue-700 transition hover:bg-blue-100 dark:border-blue-800/80 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-900/60"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {ActionIcon && <ActionIcon className="h-3.5 w-3.5 shrink-0" />}
                          <span>{actionMeta.label}</span>
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Typing Indicator */}
            {sending && (
              <div className="flex items-start gap-2">
                <ChibiKnightAvatar className="mt-0.5 h-7 w-7" isThinking showShield={false} />
                <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-zinc-200/80 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-500 [animation-delay:-0.2s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-500 [animation-delay:-0.1s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-500" />
                  <span className="ml-1 text-[11px]">
                    {isVi ? "Kỵ sĩ hỗ trợ đang tra cứu..." : "Support Knight is checking live info..."}
                  </span>
                </div>
              </div>
            )}

            {/* Friendly Error Card with Retry & Ticket Fallback */}
            {lastError && (
              <div className="rounded-xl border border-red-200 bg-red-50/90 p-3 text-[12px] text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                  <p className="m-0 leading-snug">{lastError.message}</p>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {lastError.canRetry && lastFailedMessage?.text && (
                    <button
                      type="button"
                      onClick={() =>
                        sendMessage(lastFailedMessage.text, { replaceMsgId: lastFailedMessage.id })
                      }
                      className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-red-700"
                    >
                      {isVi ? "Thử lại" : "Retry"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleNavigateAction("/support", "/support")}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 transition hover:bg-red-50 dark:border-red-800 dark:bg-zinc-900 dark:text-red-300"
                  >
                    <LifeBuoy className="h-3 w-3" />
                    <span>{isVi ? "Gửi Support Ticket" : "Submit Support Ticket"}</span>
                  </button>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Composer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-zinc-200/85 bg-white/95 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/95"
          >
            <div className="flex items-end gap-2 rounded-xl border border-zinc-200 bg-zinc-50/90 p-1.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15 dark:border-zinc-800 dark:bg-zinc-900">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                disabled={sending || !isAvailable}
                maxLength={limits.maxMessageLength}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  !isAvailable
                    ? isVi
                      ? "Kỵ sĩ hỗ trợ đang tạm nghỉ — bạn vui lòng gửi Support Ticket..."
                      : "Support Knight is resting — please use Support Ticket..."
                    : isVi
                    ? "Hỏi Kỵ sĩ về giá kho, cách thuê, check-in, chuyển cơ sở..."
                    : "Ask Support Knight about rates, renting, check-in, transfers..."
                }
                className="max-h-[184px] min-h-[36px] flex-1 resize-none bg-transparent px-2 py-1.5 text-[12.5px] leading-relaxed text-zinc-900 outline-none placeholder:text-zinc-400 disabled:cursor-not-allowed dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
              <button
                type="submit"
                disabled={sending || !isAvailable || !input.trim()}
                aria-label={isVi ? "Gửi câu hỏi" : "Send message"}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white shadow-xs transition hover:bg-[#1d4ed8] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-1 flex items-center justify-between px-1 text-[10.5px] text-zinc-400 dark:text-zinc-500">
              <button
                type="button"
                onClick={() => handleNavigateAction("/support", "/support")}
                className="inline-flex items-center gap-1 font-medium text-zinc-500 transition hover:text-blue-600 dark:text-zinc-400 dark:hover:text-blue-400"
              >
                <LifeBuoy className="h-3 w-3" />
                <span>{isVi ? "Cần nhân viên? Mở Support Ticket" : "Need staff? Open Support Ticket"}</span>
              </button>
              <span>
                {input.length}/{limits.maxMessageLength}
              </span>
            </div>
          </form>
        </section>
      )}

      {/* Floating Chibi Knight Launcher (positioned cleanly beside FloatingContactDock) */}
      <div className="pointer-events-auto fixed right-[76px] bottom-6 flex items-center sm:right-[84px]">
        <div className="group relative flex items-center">
          {/* Comic-style animated greeting bubble when closed */}
          {!isOpen && !calloutDismissed && (
            <KnightSpeechBubble
              isVi={isVi}
              onOpen={() => setIsOpen(true)}
              onDismiss={() => setCalloutDismissed(true)}
            />
          )}

          {/* Fallback desktop hover tooltip if greeting bubble was dismissed */}
          {!isOpen && calloutDismissed && (
            <span
              role="tooltip"
              className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-xl border border-zinc-200 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-all duration-150 translate-x-1 group-hover:translate-x-0 group-hover:opacity-100 group-focus-within:translate-x-0 group-focus-within:opacity-100 dark:border-zinc-700 dark:bg-zinc-100 dark:text-zinc-950 lg:inline-flex"
            >
              {isVi ? "Hỏi Kỵ sĩ hỗ trợ Three Knight Storage" : "Ask Three Knight Storage Support Knight"}
            </span>
          )}

          <button
            type="button"
            onClick={() => (isOpen ? handleClose() : setIsOpen(true))}
            aria-expanded={isOpen}
            aria-label={isVi ? "Mở Kỵ sĩ hỗ trợ Three Knight Storage" : "Open Three Knight Storage Support Knight"}
            title={isVi ? "Kỵ sĩ hỗ trợ Three Knight Storage" : "Three Knight Storage Support Knight"}
            className="knight-float-btn relative flex h-[60px] w-[60px] items-center justify-center rounded-2xl border-2 border-blue-500/75 bg-gradient-to-br from-[#18181B] via-[#1f2937] to-[#1d4ed8] p-1 shadow-[0_12px_30px_rgba(37,99,235,0.34)] transition-transform duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 active:scale-95 dark:border-blue-400/70 dark:shadow-[0_14px_34px_rgba(37,99,235,0.45)] dark:focus-visible:ring-offset-zinc-950"
          >
            <ChibiKnightAvatar className="h-[50px] w-[50px]" isThinking={sending} />
            {/* Status dot */}
            <span
              className={`absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white shadow-xs dark:border-zinc-950 ${
                isAvailable ? "bg-emerald-500" : "bg-amber-500"
              }`}
            >
              {isAvailable && (
                <span className="h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              )}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
