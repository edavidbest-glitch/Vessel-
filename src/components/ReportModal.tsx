import { useState, type FormEvent } from 'react';
import { X, Flag, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { submitReport } from '../services/marketplaceService';
import { FIELD_LIMITS, type ReportTargetType } from '../types/marketplace';

interface ReportModalProps {
  open: boolean;
  targetType: ReportTargetType;
  targetId: string;
  targetLabel: string;
  onClose: () => void;
  onRequireAuth: () => void;
  onSubmitted: () => void;
}

const REASONS: Record<ReportTargetType, string[]> = {
  listing: [
    'Misleading description or photos',
    'Suspected counterfeit or prohibited item',
    'Unrealistic or deceptive pricing',
    'Duplicate or spam listing',
  ],
  user: [
    'Suspicious or fraudulent behaviour',
    'Harassment or abusive messages',
    'Impersonation',
  ],
  order: [
    'Item not as described',
    'Delayed or unfulfilled delivery',
    'Order dispute requiring review',
  ],
  booking: [
    'Equipment damaged or unavailable',
    'Deposit or return dispute',
    'No-show or communication issue',
  ],
};

export function ReportModal({
  open,
  targetType,
  targetId,
  targetLabel,
  onClose,
  onRequireAuth,
  onSubmitted,
}: ReportModalProps) {
  const { user } = useAuth();
  const [reason, setReason] = useState(REASONS[targetType][0]);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onClose();
      onRequireAuth();
      return;
    }
    if (!user.emailVerified) {
      setError('Please verify your email address before submitting a report.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await submitReport({
        reporterId: user.uid,
        targetType,
        targetId,
        reason,
        details,
      });
      onSubmitted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-t-3xl sm:rounded-2xl overflow-hidden animate-sheet-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Flag className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Report {targetType}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Submitting report for <span className="font-medium text-zinc-900 dark:text-zinc-100">{targetLabel}</span>
          </p>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Reason
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100"
            >
              {REASONS[targetType].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Details (optional)
            </label>
            <textarea
              rows={3}
              maxLength={FIELD_LIMITS.DETAILS_MAX}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Provide helpful context for our moderation team..."
              className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100"
            />
          </div>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit report
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
