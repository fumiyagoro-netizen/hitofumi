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
          style={{
            position: "fixed",
            bottom: 100,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 9999,
            pointerEvents: "none",
            opacity: visible ? 1 : 0,
            transition: "opacity 0.3s ease",
            fontFamily: "var(--font-gothic), sans-serif",
          }}
        >
          <div
            style={{
              padding: "10px 24px",
              borderRadius: 9999,
              whiteSpace: "nowrap",
              background: "rgba(0,0,0,0.85)",
              color: "rgba(255,255,255,0.9)",
              fontSize: 13,
              backdropFilter: "blur(12px)",
              boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
            }}
          >
            {message}
          </div>
        </div>
      )}
    </ToastContext>
  );
}
