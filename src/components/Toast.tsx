"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";

interface ToastContextType {
  show: (message: string) => void;
}

const ToastContext = createContext<ToastContextType>({ show: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  const show = useCallback((msg: string) => {
    setMessage(msg);
    setVisible(true);
    setTimeout(() => setVisible(false), 1800);
    setTimeout(() => setMessage(null), 2200);
  }, []);

  return (
    <ToastContext value={{ show }}>
      {children}
      {message && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-none fixed inset-x-0 z-[9999] flex justify-center px-5 transition-[opacity,transform] duration-200 bottom-[calc(80px+env(safe-area-inset-bottom,0px))] lg:bottom-10 ${
            visible ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
          }`}
        >
          <div className="whitespace-nowrap rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-on-ink">
            {message}
          </div>
        </div>
      )}
    </ToastContext>
  );
}
