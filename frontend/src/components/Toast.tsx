import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Check, CircleAlert, X } from "lucide-react";

type ToastMessage = {
  id: number;
  message: string;
  kind: "success" | "error";
};

type ToastContextValue = {
  toast: (message: string, kind?: ToastMessage["kind"]) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ToastMessage[]>([]);
  const toast = useCallback((message: string, kind: ToastMessage["kind"] = "success") => {
    const id = Date.now() + Math.random();
    setMessages((current) => [...current, { id, message, kind }]);
  }, []);

  useEffect(() => {
    if (!messages.length) return;
    const timer = window.setTimeout(
      () => setMessages((current) => current.slice(1)),
      3600,
    );
    return () => window.clearTimeout(timer);
  }, [messages]);

  const dismiss = (id: number) =>
    setMessages((current) => current.filter((message) => message.id !== id));

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {messages.map((message) => (
          <div className={`toast toast-${message.kind}`} key={message.id} role="status">
            {message.kind === "success" ? <Check size={17} /> : <CircleAlert size={17} />}
            <span>{message.message}</span>
            <button
              className="icon-button toast-close"
              onClick={() => dismiss(message.id)}
              aria-label="Dismiss notification"
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider.");
  return context.toast;
}
