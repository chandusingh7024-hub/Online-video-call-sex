import { useState, type FormEvent } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import type { PeerSummary, ReportReason } from '../types/sakhi';
import { REPORT_REASONS } from '../utils/matching';

interface ReportModalProps {
  open: boolean;
  peer: PeerSummary | null;
  roomId: string;
  reporterId: string;
  onClose: () => void;
  onSubmitted: (reportedPeerId: string, message: string) => void;
}

export function ReportModal({
  open,
  peer,
  roomId,
  reporterId,
  onClose,
  onSubmitted,
}: ReportModalProps) {
  const [reason, setReason] = useState<ReportReason>(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportedPeerId: peer?.id ?? 'unknown',
          reportedPeerName: peer?.displayName ?? 'Room Member',
          roomId,
          reason,
          details,
          reporterId,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Could not submit your report. Please try again.');
        setSubmitting(false);
        return;
      }

      setDetails('');
      setSubmitting(false);
      onSubmitted(peer?.id ?? '', data.message || 'Report submitted and peer blocked.');
    } catch {
      setError('Network error while saving your report. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="w-full max-w-md bg-surface rounded-2xl border border-line p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2 text-berry mb-1">
              <ShieldAlert className="w-5 h-5" />
              <span className="text-xs font-semibold">Safety report</span>
            </div>
            <h2 id="report-modal-title" className="font-display text-xl font-semibold text-ink">
              Report {peer ? peer.displayName : 'this member'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-ink-muted mb-5">
          Submitting a report immediately disconnects you from this member and prevents future
          matches with them.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="report-reason" className="block text-sm font-medium text-ink mb-1.5">
              Reason
            </label>
            <select
              id="report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as ReportReason)}
              className="w-full min-h-[44px] px-3 rounded-lg border border-line bg-canvas text-sm text-ink focus:outline-none focus:ring-2 focus:ring-berry/30 focus:border-berry"
            >
              {REPORT_REASONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-details" className="block text-sm font-medium text-ink mb-1.5">
              Additional details (optional)
            </label>
            <textarea
              id="report-details"
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Share anything that helps keep Sakhi safe..."
              className="w-full px-3 py-2.5 rounded-lg border border-line bg-canvas text-sm text-ink focus:outline-none focus:ring-2 focus:ring-berry/30 focus:border-berry resize-none"
            />
          </div>

          {error && (
            <p className="text-sm text-berry bg-berry-soft/60 px-3 py-2 rounded-lg" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-ink-muted hover:text-ink rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-berry hover:bg-berry-dark disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Report & Block'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
