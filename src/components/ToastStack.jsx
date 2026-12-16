import { CheckCircle2, Info, X, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

export default function ToastStack() {
  const { toasts, dismissToast } = useApp();
  if (!toasts.length) return null;
  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => {
        const Icon = ICONS[toast.tone] || Info;
        return (
          <div key={toast.id} className={`toast toast--${toast.tone}`} role="status">
            <Icon size={20} className="toast__icon" />
            <div className="toast__content">
              {toast.title ? <strong>{toast.title}</strong> : null}
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              className="toast__close"
              onClick={() => dismissToast(toast.id)}
              aria-label="Fermer le message"
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
