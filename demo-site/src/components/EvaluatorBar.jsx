import { useEffect, useId, useState } from 'react';
import { getTrackerDebugState, identifyVisitor, subscribeTracker } from '../tracker/tracker';

export function EvaluatorBar() {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState(() => getTrackerDebugState());
  const [email, setEmail] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const panelId = useId();

  useEffect(() => {
    setState(getTrackerDebugState());
    return subscribeTracker(setState);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const handleIdentify = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const res = await identifyVisitor(email);
      setStatusMsg(
        res.identified
          ? `Identified: ${res.contactName} (${res.companyName})`
          : 'No matching CRM contact found; session stays anonymous.'
      );
      setEmail('');
    } catch {
      setStatusMsg('Unable to reach MarketPulse backend.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed bottom-3 right-3 z-40 max-w-[calc(100vw-1.5rem)]">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          aria-controls={panelId}
          className="inline-flex items-center gap-2 rounded-lg border border-stone-700 bg-[#12181a] px-3.5 py-2 text-xs font-medium text-stone-100 shadow-md transition-colors hover:bg-[#062022]"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              state.identity?.identified ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
            aria-hidden="true"
          />
          <span className="truncate max-w-[220px]">
            {state.identity?.identified
              ? `Tracked: ${state.identity.companyName || state.identity.email}`
              : 'Telemetry Simulator'}
          </span>
        </button>
      ) : (
        <section
          id={panelId}
          aria-label="MarketPulse Telemetry Simulator"
          className="w-80 max-w-full rounded-xl border border-stone-700 bg-[#12181a] p-4 text-xs text-stone-200 shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-stone-700 pb-2.5">
            <span className="font-semibold text-white">MarketPulse Telemetry</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded px-1.5 py-0.5 text-stone-400 hover:bg-stone-800 hover:text-white"
            >
              Minimize
            </button>
          </div>

          <dl className="mt-3 space-y-1.5 text-[11px] text-stone-400">
            <div className="flex items-center justify-between gap-2">
              <dt>Session</dt>
              <dd className="font-mono text-stone-200 truncate max-w-[175px]">
                {state.sessionId || 'pending'}
              </dd>
            </div>
            {state.campaignTag && (
              <div className="flex items-center justify-between gap-2">
                <dt>Campaign</dt>
                <dd className="font-mono text-teal-200">{state.campaignTag}</dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <dt>Identity</dt>
              <dd className="font-medium text-white truncate max-w-[175px]">
                {state.identity?.identified
                  ? `${state.identity.contactName || state.identity.email}${
                      state.identity.companyName ? ` · ${state.identity.companyName}` : ''
                    }`
                  : 'Anonymous'}
              </dd>
            </div>
          </dl>

          <form onSubmit={handleIdentify} className="mt-3 flex gap-1.5">
            <label htmlFor="eval-visitor-email" className="sr-only">
              CRM contact email to identify session
            </label>
            <input
              id="eval-visitor-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="CRM contact email…"
              className="flex-1 rounded-md border border-stone-600 bg-stone-900 px-2.5 py-1.5 text-base sm:text-xs text-white placeholder:text-stone-400 focus:border-teal-200 focus-visible:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-md bg-[#0f5c5c] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#0c4a4a] disabled:opacity-60"
            >
              {busy ? '…' : 'Identify'}
            </button>
          </form>

          <div
            role="status"
            aria-live="polite"
            className="mt-2 min-h-[1rem] text-[11px] text-stone-300"
          >
            {statusMsg}
          </div>
        </section>
      )}
    </div>
  );
}
