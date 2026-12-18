import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2 rounded-full bg-light-secondary text-light-on-secondary shadow-[0_10px_24px_-4px_rgba(236,72,153,0.45)] font-label text-[12px] font-semibold whitespace-nowrap"
    >
      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
        wifi_off
      </span>
      <span>Offline mode — reconnect to sync live pings</span>
    </div>
  );
}
