import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { CircleAlert, Check } from "lucide-react";

type Tone = "done" | "error";
interface Message {
  id: number;
  text: string;
  tone: Tone;
}

const ToastContext = createContext<(text: string, tone?: Tone) => void>(() => {});

/** Short messages such as "Deal saved", and errors that need no field. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<Message | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useCallback((text: string, tone: Tone = "done") => {
    clearTimeout(timer.current);
    setMessage({ id: Date.now(), text, tone });
    timer.current = setTimeout(() => setMessage(null), tone === "error" ? 7000 : 3200);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        className="pointer-events-none fixed bottom-6 left-1/2 z-[70] -translate-x-1/2"
        role="status"
        aria-live="polite"
      >
        {message ? (
          <div
            key={message.id}
            data-testid="toast"
            className={`pointer-events-auto flex max-w-[560px] items-center gap-2.5 rounded-xl px-4 py-3 font-semibold shadow-dialog animate-[toast-in_160ms_ease-out] ${
              message.tone === "error" ? "bg-raspberry-dark text-white" : "bg-message text-message-text"
            }`}
          >
            {message.tone === "error" ? (
              <CircleAlert size={18} aria-hidden />
            ) : (
              <Check size={18} className="text-message-tick" aria-hidden />
            )}
            {message.text}
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
