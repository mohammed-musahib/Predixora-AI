import React, { createContext, useCallback, useContext, useState } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const notify = useCallback(
    (message, type = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setToasts((prev) => [...prev.slice(-3), { id, message, type }])
      setTimeout(() => dismiss(id), 4200)
    },
    [dismiss]
  )

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        aria-live="polite"
      >
        {toasts.map((t) => {
          const styles = {
            success: 'border-l-4 border-l-ok border-line bg-surface text-ink',
            error: 'border-l-4 border-l-danger border-line bg-surface text-ink',
            info: 'border-l-4 border-l-navy border-line bg-surface text-ink',
          }[t.type]
          const iconCls = {
            success: 'text-ok',
            error: 'text-danger',
            info: 'text-navy',
          }[t.type]
          const Icon = {
            success: CheckCircle2,
            error: AlertCircle,
            info: Info,
          }[t.type]
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-md border px-3.5 py-3 shadow-popover ${styles}`}
            >
              <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconCls}`} />
              <p className="text-sm leading-snug flex-1">{t.message}</p>
              <button
                onClick={() => dismiss(t.id)}
                className="text-muted hover:text-ink transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
