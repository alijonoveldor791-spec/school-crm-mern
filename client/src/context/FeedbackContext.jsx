import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, ShieldAlert, X } from 'lucide-react';

const FeedbackContext = createContext(null);
const LOG_STORAGE_KEY = 'etirof-action-log';

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  closeOnBackdrop = true,
  size = 'md',
  footer
}) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = setTimeout(() => {
      const focusable = panelRef.current?.querySelectorAll(
        'button, [href], input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (focusable?.length) focusable[0].focus();
    }, 20);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose?.();
      } else if (e.key === 'Tab' && panelRef.current) {
        const focusable = Array.from(
          panelRef.current.querySelectorAll(
            'button:not(:disabled), [href], input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const widthCls = size === 'lg' ? 'max-w-2xl' : size === 'sm' ? 'max-w-md' : 'max-w-lg';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-[fadeIn_160ms_ease-out]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] transition-opacity"
        onClick={() => {
          if (closeOnBackdrop) onClose?.();
        }}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        className={`relative z-10 w-full ${widthCls} bg-white dark:bg-[#101E33] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden transform transition-all duration-200 animate-[scaleIn_180ms_cubic-bezier(0.16,1,0.3,1)]`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h3 id="modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {title}
            </h3>
            {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 max-h-[75vh] overflow-y-auto">{children}</div>
        {footer && (
          <div className="px-6 py-4 bg-slate-50/70 dark:bg-[#0B1524]/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({ dialog, onClose, onConfirm }) {
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setAck(false);
    setBusy(false);
  }, [dialog]);

  if (!dialog) return null;
  const { title, description, summary = [], danger = false, confirmLabel = 'Tasdiqlash' } = dialog;
  const canConfirm = !busy && (!danger || ack);

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={Boolean(dialog)}
      onClose={() => {
        if (!busy) onClose();
      }}
      closeOnBackdrop={false}
      size="sm"
      title={title}
      footer={
        <>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="h-10 px-4 rounded-lg text-sm font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101E33] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 transition-colors"
          >
            Bekor qilish
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            className={`inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg text-sm font-medium text-white disabled:opacity-45 disabled:cursor-not-allowed transition-colors ${
              danger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-navy hover:bg-navy-600 dark:bg-gold dark:hover:bg-gold-600 dark:text-slate-950'
            }`}
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{busy ? 'Bajarilmoqda...' : confirmLabel}</span>
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              danger
                ? 'bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400'
                : 'bg-navy-50 text-navy dark:bg-gold/15 dark:text-gold'
            }`}
          >
            {danger ? <ShieldAlert className="w-5 h-5" /> : <Info className="w-5 h-5" />}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-1">{description}</p>
        </div>

        {summary.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1524] divide-y divide-slate-200/70 dark:divide-slate-800 text-xs">
            {summary.map((item, idx) => (
              <div key={idx} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">{item.label}</span>
                <span className="font-medium text-slate-900 dark:text-slate-100 text-right truncate max-w-[60%]">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        )}

        {danger && (
          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/60 dark:bg-red-950/30 cursor-pointer text-xs text-red-800 dark:text-red-300">
            <input
              type="checkbox"
              checked={ack}
              onChange={(e) => setAck(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-red-300 text-red-600 focus:ring-red-500"
            />
            <span>Tushundim, ushbu amalni tasdiqlayman.</span>
          </label>
        )}
      </div>
    </Modal>
  );
}

export function FeedbackProvider({ actorName = 'admin', children }) {
  const [dialog, setDialog] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [actionLog, setActionLog] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(LOG_STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const actorRef = useRef(actorName);
  actorRef.current = actorName;

  const notify = useCallback(({ type = 'info', title, message }) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const recordLog = useCallback((entry) => {
    setActionLog((prev) => {
      const next = [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          time: new Date().toISOString(),
          user: entry.user || actorRef.current || 'admin',
          action: entry.action,
          target: entry.target || '',
          type: entry.type || 'info'
        },
        ...prev
      ].slice(0, 100);
      localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const clearActionLog = useCallback(() => {
    setActionLog([]);
    localStorage.removeItem(LOG_STORAGE_KEY);
  }, []);

  const confirmAction = useCallback((options) => {
    setDialog(options);
  }, []);

  const handleConfirm = async () => {
    if (!dialog) return;
    try {
      const result = await dialog.onConfirm?.();
      recordLog({
        action: dialog.logAction || dialog.title,
        target: dialog.logTarget || dialog.summary?.map((s) => `${s.label}: ${s.value}`).join(' · ') || '',
        type: dialog.danger ? 'danger' : 'success'
      });
      notify({
        type: 'success',
        title: dialog.successTitle || 'Amal bajarildi',
        message: dialog.successMessage || `${dialog.title} muvaffaqiyatli tasdiqlandi.`
      });
      setDialog(null);
      return result;
    } catch (err) {
      notify({
        type: 'error',
        title: 'Xatolik yuz berdi',
        message: err?.message || 'Amalni bajarib bo‘lmadi.'
      });
      setDialog(null);
    }
  };

  return (
    <FeedbackContext.Provider value={{ confirmAction, notify, actionLog, recordLog, clearActionLog }}>
      {children}

      <ConfirmDialog dialog={dialog} onClose={() => setDialog(null)} onConfirm={handleConfirm} />

      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2.5 w-full max-w-sm pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => {
          const isSuccess = t.type === 'success';
          const isError = t.type === 'error';
          const Icon = isSuccess ? CheckCircle2 : isError ? AlertTriangle : Info;
          return (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101E33] shadow-lg animate-[scaleIn_160ms_ease-out]"
            >
              <Icon
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  isSuccess
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : isError
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-navy dark:text-gold'
                }`}
              />
              <div className="min-w-0 flex-1">
                {t.title && <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{t.title}</p>}
                {t.message && <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{t.message}</p>}
              </div>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                aria-label="Yopish"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </FeedbackContext.Provider>
  );
}

export const useFeedback = () => {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback must be used within FeedbackProvider');
  return ctx;
};
