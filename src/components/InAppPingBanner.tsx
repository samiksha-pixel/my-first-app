import { Avatar } from './Avatar';
import type { PingEvent } from '../types';

interface InAppPingBannerProps {
  ping: PingEvent;
  currentUserId?: string;
  onDismiss: (pingId: string) => void;
  onMarkDone: (pingId: string) => void;
}

export function InAppPingBanner({
  ping,
  currentUserId,
  onDismiss,
  onMarkDone,
}: InAppPingBannerProps) {
  const isSelfSender = Boolean(currentUserId && ping.senderId === currentUserId);
  const recipientLabel =
    ping.targetAssigneeId && ping.targetAssigneeId !== currentUserId && ping.targetAssigneeName
      ? ping.targetAssigneeName
      : 'yourself';

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-banner-in p-4 rounded-[20px] bg-bubblegum-tint border border-bubblegum-pink shadow-[0_12px_28px_-4px_rgba(236,72,153,0.22)] flex flex-col gap-3"
    >
      <div className="flex items-start gap-3">
        <div className="relative shrink-0">
          <Avatar
            name={ping.senderName}
            avatarUrl={ping.senderAvatarUrl}
            role={ping.senderRole}
            size="md"
          />
          <span className="w-5 h-5 rounded-full bg-light-secondary text-light-on-secondary ring-2 ring-crisp-white absolute -bottom-1 -right-1 flex items-center justify-center">
            <span
              className="material-symbols-outlined material-symbols-filled text-[12px]"
              aria-hidden="true"
            >
              notifications_active
            </span>
          </span>
        </div>
        <div className="min-w-0 flex flex-col gap-1">
          <span className="font-label text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-light-secondary">
            Friendly Ping · {ping.timeLabel}
          </span>
          <p className="font-body text-[14px] leading-[20px] text-bubblegum-ink text-pretty">
            {isSelfSender ? (
              <>
                You pinged <strong className="font-semibold">{recipientLabel}</strong>: Don&apos;t
                forget to <strong className="font-semibold">{ping.taskTitle}</strong>!
              </>
            ) : (
              <>
                <strong className="font-semibold">{ping.senderName}</strong> pinged you: Don&apos;t
                forget to <strong className="font-semibold">{ping.taskTitle}</strong>!
              </>
            )}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onDismiss(ping.id)}
          className="min-h-[40px] py-2 px-3 rounded-[16px] bg-crisp-white text-sky-ink border border-light-outline-variant font-label text-[12px] font-semibold transition-transform duration-150 active:scale-95 hover:bg-light-surface whitespace-nowrap"
        >
          Got it
        </button>
        <button
          type="button"
          onClick={() => onMarkDone(ping.id)}
          className="min-h-[40px] py-2 px-3 rounded-full bg-light-secondary text-light-on-secondary shadow-sm flex items-center justify-center gap-1 font-label text-[12px] font-semibold transition-transform duration-150 active:scale-95 hover:opacity-95 whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            check
          </span>
          <span>Done</span>
        </button>
      </div>
    </div>
  );
}
