"use client";
import { X } from "lucide-react";

export type Toast = { id: number; message: string; kind: "info" | "warn" };

// Short notices at the bottom of the screen. Failures ("warn") stay until dismissed so the Error ID can be read or
// copied; everything else clears itself (see pushToast in HomesEngine.tsx).
export default function ToastStack({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  if (!toasts.length) return null;
  return (
    <div className="hm-toasts">
      {toasts.map((t) => (
        <div key={t.id} className="hm-toast" role={t.kind === "warn" ? "alert" : "status"}>
          <span>{t.message}</span>
          <button type="button" aria-label="Dismiss" onClick={() => onDismiss(t.id)}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
