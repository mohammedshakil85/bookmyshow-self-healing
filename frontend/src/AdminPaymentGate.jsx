import React from "react";

export default function AdminPaymentGate({ enabled, onToggle, notice, onCloseNotice }) {
  const isAdmin = React.useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get("admin") === "true";
    } catch (_) {
      return true;
    }
  }, []);

  return (
    <>
      {isAdmin && (
        <div className="fixed bottom-16 right-4 z-50 flex items-center gap-2 rounded-2xl bg-neutral-950/95 border border-white/20 px-3.5 py-2 text-xs text-white shadow-2xl">
          <span
            className={
              enabled
                ? "px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 font-bold"
                : "px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold"
            }
          >
            {enabled ? "PAY: ON" : "PAY: OFF"}
          </span>
          <button
            type="button"
            onClick={onToggle}
            className={
              enabled
                ? "px-3 py-1 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold transition cursor-pointer"
                : "px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition cursor-pointer"
            }
          >
            {enabled ? "Turn Payment OFF" : "Turn Payment ON"}
          </button>
        </div>
      )}

      {notice && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-neutral-950 border border-amber-400/35 p-5 text-neutral-100 shadow-2xl space-y-3">
            <div className="text-xs uppercase tracking-wider text-amber-300 font-semibold">
              Admin Payment Approval Required
            </div>
            <div className="text-base font-bold text-white">Real Payment Is Locked</div>
            <p className="text-xs text-neutral-300 leading-relaxed">{notice}</p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onCloseNotice}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
