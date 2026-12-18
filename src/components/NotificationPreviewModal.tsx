import { useEffect, useRef, useState } from 'react';
import type { PingEvent } from '../types';
import { Avatar } from './Avatar';

interface NotificationPreviewModalProps {
  open: boolean;
  initialSurface: 'lock-screen' | 'outside-app';
  listTitle: string;
  ping: PingEvent;
  onClose: () => void;
  onAcknowledge: (pingId: string) => void;
  onComplete: (pingId: string) => void;
}

export function NotificationPreviewModal({
  open,
  initialSurface,
  listTitle,
  ping,
  onClose,
  onAcknowledge,
  onComplete,
}: NotificationPreviewModalProps) {
  const [surface, setSurface] = useState<'lock-screen' | 'outside-app'>(initialSurface);
  const [completedLabel, setCompletedLabel] = useState(false);
  const doneTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (open) {
      setSurface(initialSurface);
      setCompletedLabel(false);
    }
    return () => {
      if (doneTimerRef.current !== null) {
        window.clearTimeout(doneTimerRef.current);
        doneTimerRef.current = null;
      }
    };
  }, [open, initialSurface]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function handleDoneClick() {
    if (completedLabel) return;
    setCompletedLabel(true);
    doneTimerRef.current = window.setTimeout(() => {
      doneTimerRef.current = null;
      onComplete(ping.id);
      onClose();
    }, 550);
  }

  function handleGotItClick() {
    onAcknowledge(ping.id);
    onClose();
  }

  const notificationCard = (timeText: string) => (
    <section
      role="status"
      aria-live="polite"
      aria-label="PingPal notification preview"
      className="rounded-[24px] overflow-hidden bg-gradient-to-b from-bubblegum-tint via-crisp-white to-crisp-white border border-bubblegum-pink/40 shadow-[0_20px_44px_-6px_rgba(244,114,182,0.40)] p-4 flex flex-col gap-3"
    >
      {/* Soft Top Meta Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded-full bg-light-secondary text-light-on-secondary flex items-center justify-center shadow-sm shrink-0">
            <span
              className="material-symbols-outlined material-symbols-filled text-[14px]"
              aria-hidden="true"
            >
              notifications_active
            </span>
          </span>
          <span className="font-label text-[12px] font-semibold text-light-secondary">
            PingPal
          </span>
          <span className="px-2 py-0.5 rounded-full bg-crisp-white text-bubblegum-ink font-label text-[12px] font-semibold shadow-sm whitespace-nowrap">
            Friendly Ping
          </span>
        </div>
        <span className="font-body text-[12px] text-light-on-surface-variant tabular-nums shrink-0">
          {timeText}
        </span>
      </div>

      {/* Sender & Task Message */}
      <div
        className="flex items-center gap-3 cursor-pointer rounded-[14px] transition-opacity hover:opacity-90"
        onClick={onClose}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onClose();
        }}
      >
        <div className="relative shrink-0">
          <Avatar
            name={ping.senderName}
            avatarUrl={ping.senderAvatarUrl}
            role={ping.senderRole}
            size="lg"
            ringClassName="ring-2 ring-crisp-white shadow-sm"
          />
          <span className="w-4 h-4 rounded-full bg-coral-pink ring-2 ring-crisp-white absolute -bottom-0.5 -right-0.5 flex items-center justify-center">
            <span
              className="material-symbols-outlined material-symbols-filled text-[10px] text-crisp-white"
              aria-hidden="true"
            >
              favorite
            </span>
          </span>
        </div>
        <div className="min-w-0 flex flex-col gap-0.5">
          <h3 className="font-title text-[16px] leading-[22px] font-semibold text-light-on-surface">
            {ping.senderName} pinged you
          </h3>
          <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant text-pretty">
            Don&apos;t forget to{' '}
            <strong className="font-semibold text-light-on-surface">{ping.taskTitle}</strong> ·{' '}
            {ping.taskDueTime}
          </p>
        </div>
      </div>

      {/* Quick Action Pills */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={handleGotItClick}
          className="min-h-[40px] py-2 px-3 rounded-full bg-bubblegum-tint text-bubblegum-ink font-label text-[12px] font-semibold transition-transform duration-150 hover:bg-light-secondary-container active:scale-95 whitespace-nowrap"
        >
          Got it
        </button>
        <button
          type="button"
          onClick={handleDoneClick}
          className="min-h-[40px] py-2 px-3 rounded-full bg-light-secondary text-light-on-secondary shadow-[0_6px_16px_-2px_rgba(180,19,109,0.35)] flex items-center justify-center gap-1 font-label text-[12px] font-semibold transition-transform duration-150 hover:opacity-95 active:scale-95 whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            check
          </span>
          <span>{completedLabel ? 'Completed!' : 'Done'}</span>
        </button>
      </div>
    </section>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-sky-ink/55 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Notification bar preview"
        className="animate-sheet-up relative z-10 w-full max-w-[390px] flex flex-col gap-3"
      >
        {/* Top Switcher Bar */}
        <div className="flex items-center justify-between gap-2 bg-crisp-white/95 backdrop-blur-md p-1.5 rounded-full shadow-lg">
          <div className="grid grid-cols-2 flex-1 p-0.5 rounded-full bg-light-surface-container-low">
            <button
              type="button"
              onClick={() => setSurface('lock-screen')}
              className={`min-h-[36px] px-3 py-1 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                surface === 'lock-screen'
                  ? 'bg-crisp-white text-light-on-surface shadow-sm'
                  : 'text-light-on-surface-variant'
              }`}
            >
              Lock Screen
            </button>
            <button
              type="button"
              onClick={() => setSurface('outside-app')}
              className={`min-h-[36px] px-3 py-1 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap ${
                surface === 'outside-app'
                  ? 'bg-crisp-white text-light-on-surface shadow-sm'
                  : 'text-light-on-surface-variant'
              }`}
            >
              Outside App
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface flex items-center justify-center hover:bg-light-outline-variant/60 shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Phone Viewport Preview matching Stitch HTML */}
        {surface === 'lock-screen' ? (
          <div className="h-[540px] max-h-[calc(100vh-110px)] w-full rounded-[32px] bg-light-on-surface text-crisp-white flex flex-col justify-between px-5 pt-7 pb-6 shadow-2xl border border-white/10">
            <header className="flex flex-col items-center text-center gap-1 pt-2">
              <span
                className="material-symbols-outlined text-[20px] text-crisp-white/80"
                aria-hidden="true"
              >
                lock
              </span>
              <span className="font-display text-[28px] leading-[34px] font-bold text-crisp-white tabular-nums">
                5:02 PM
              </span>
              <span className="font-body text-[12px] text-crisp-white/80">Friday, Dec 18</span>
            </header>

            <div className="my-auto">{notificationCard('Just now')}</div>

            <footer className="flex flex-col items-center gap-3 pb-1">
              <button
                type="button"
                onClick={onClose}
                className="font-body text-[12px] text-crisp-white/75 hover:text-crisp-white transition-colors"
              >
                Tap notification to open {listTitle}
              </button>
              <div className="w-32 h-1 rounded-full bg-crisp-white/40" aria-hidden="true" />
            </footer>
          </div>
        ) : (
          <div className="h-[540px] max-h-[calc(100vh-110px)] w-full rounded-[32px] bg-sky-blue text-light-on-surface flex flex-col justify-between px-5 pt-4 pb-6 shadow-2xl border border-white/40">
            <div className="flex flex-col gap-3">
              <header className="flex items-center justify-between px-2 text-sky-ink">
                <span className="font-label text-[12px] font-semibold tabular-nums">5:02</span>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    signal_cellular_alt
                  </span>
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    wifi
                  </span>
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    battery_full
                  </span>
                </div>
              </header>

              {notificationCard('Now')}
            </div>

            {/* Home Screen Context */}
            <div className="grid grid-cols-4 gap-4 px-2 opacity-65 my-auto">
              <div className="flex flex-col items-center gap-1">
                <div className="w-12 h-12 rounded-[16px] bg-crisp-white flex items-center justify-center shadow-sm">
                  <span className="material-symbols-outlined text-[22px] text-light-primary">
                    calendar_today
                  </span>
                </div>
                <span className="font-body text-[11px] text-sky-ink">Calendar</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <div className="w-12 h-12 rounded-[16px] bg-crisp-white flex items-center justify-center shadow-sm">
                  <span className="material-symbols-outlined text-[22px] text-light-primary">
                    mail
                  </span>
                </div>
                <span className="font-body text-[11px] text-sky-ink">Mail</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <div className="w-12 h-12 rounded-[16px] bg-crisp-white flex items-center justify-center shadow-sm">
                  <span className="material-symbols-outlined text-[22px] text-light-primary">
                    photo_camera
                  </span>
                </div>
                <span className="font-body text-[11px] text-sky-ink">Photos</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex flex-col items-center gap-1 group"
              >
                <div className="w-12 h-12 rounded-[16px] bg-light-secondary flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                  <span
                    className="material-symbols-outlined material-symbols-filled text-[22px] text-light-on-secondary"
                    aria-hidden="true"
                  >
                    notifications_active
                  </span>
                </div>
                <span className="font-body text-[11px] text-sky-ink font-medium">PingPal</span>
              </button>
            </div>

            {/* Bottom Dock */}
            <footer className="p-3 rounded-[20px] bg-crisp-white/75 flex items-center justify-around opacity-75">
              <div className="w-11 h-11 rounded-[16px] bg-crisp-white flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px] text-light-primary">
                  call
                </span>
              </div>
              <div className="w-11 h-11 rounded-[16px] bg-crisp-white flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px] text-light-primary">
                  chat_bubble
                </span>
              </div>
              <div className="w-11 h-11 rounded-[16px] bg-crisp-white flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px] text-light-primary">
                  explore
                </span>
              </div>
              <div className="w-11 h-11 rounded-[16px] bg-crisp-white flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px] text-light-primary">
                  settings
                </span>
              </div>
            </footer>
          </div>
        )}
      </div>
    </div>
  );
}
