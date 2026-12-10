import { createContext, useCallback, useContext, useEffect, useState, } from "react";
import { Check, CircleAlert, X } from "lucide-react";
const ToastContext = createContext(null);
export function ToastProvider({ children }) {
    const [messages, setMessages] = useState([]);
    const toast = useCallback((message, kind = "success") => {
        const id = Date.now() + Math.random();
        setMessages((current) => {
            if (current.some((m) => m.message === message && m.kind === kind)) {
                return current;
            }
            return [...current, { id, message, kind }];
        });
    }, []);
    useEffect(() => {
        if (!messages.length)
            return;
        const timer = window.setTimeout(() => setMessages((current) => current.slice(1)), 3600);
        return () => window.clearTimeout(timer);
    }, [messages]);
    const dismiss = (id) => setMessages((current) => current.filter((message) => message.id !== id));
    return (<ToastContext.Provider value={{ toast }}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {messages.map((message) => (<div className={`toast toast-${message.kind}`} key={message.id} role="status">
            {message.kind === "success" ? <Check size={17}/> : <CircleAlert size={17}/>}
            <span>{message.message}</span>
            <button className="icon-button toast-close" onClick={() => dismiss(message.id)} aria-label="Dismiss notification">
              <X size={15}/>
            </button>
          </div>))}
      </div>
    </ToastContext.Provider>);
}
export function useToast() {
    const context = useContext(ToastContext);
    if (!context)
        throw new Error("useToast must be used inside ToastProvider.");
    return context.toast;
}
