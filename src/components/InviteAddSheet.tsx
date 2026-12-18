import { useEffect, useState, type FormEvent } from 'react';
import type { Member } from '../types';
import { buildShareInviteUrl, formatRoomCode } from '../utils/roomLogic';
import { Avatar } from './Avatar';

interface InviteAddSheetProps {
  open: boolean;
  initialTab: 'task' | 'watcher';
  listTitle: string;
  code: string;
  members: Member[];
  defaultAssigneeId: string;
  onClose: () => void;
  onAddTask: (payload: { title: string; dueTime: string; assigneeId: string }) => Promise<void>;
}

export function InviteAddSheet({
  open,
  initialTab,
  listTitle,
  code,
  members,
  defaultAssigneeId,
  onClose,
  onAddTask,
}: InviteAddSheetProps) {
  const [tab, setTab] = useState<'task' | 'watcher'>(initialTab);
  const [copied, setCopied] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const [taskTitle, setTaskTitle] = useState('');
  const [dueTime, setDueTime] = useState('Today, 3:00 PM');
  const [assigneeId, setAssigneeId] = useState(defaultAssigneeId);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setCopied(false);
      setShareFeedback(null);
      setError(null);
      setAssigneeId(defaultAssigneeId || members[0]?.id || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const formattedCode = formatRoomCode(code);
  const fullInviteUrl =
    typeof window !== 'undefined'
      ? buildShareInviteUrl(window.location.origin, code)
      : `https://pingpal.app/?code=${code}`;
  const displayLink =
    typeof window !== 'undefined' ? `${window.location.host}/?code=${code}` : `pingpal.app/?code=${code}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(fullInviteUrl);
    } catch {
      // Clipboard may be unavailable in restricted contexts; feedback still confirms action
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleShare() {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Join "${listTitle}" on PingPal`,
          text: `Help me stay on track in "${listTitle}"! Use code ${formattedCode} or open the invite link:`,
          url: fullInviteUrl,
        });
        setShareFeedback('Invite shared!');
        setTimeout(() => setShareFeedback(null), 2000);
        return;
      } catch {
        // Fallback to clipboard copy if share sheet dismissed
      }
    }
    await handleCopy();
    setShareFeedback('Invite link copied to clipboard!');
    setTimeout(() => setShareFeedback(null), 2200);
  }

  async function handleTaskSubmit(e: FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) {
      setError('Please enter a task title.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onAddTask({
        title: taskTitle.trim(),
        dueTime: dueTime.trim() || 'Today',
        assigneeId: assigneeId || members[0]?.id || 'user-maya',
      });
      setTaskTitle('');
      setDueTime('Today, 3:00 PM');
      onClose();
    } catch {
      setError('Could not add task. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      {/* Scrim */}
      <div
        className="absolute inset-0 bg-sky-ink/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Bottom Sheet / Modal */}
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Invite and Add"
        className="animate-sheet-up relative z-10 w-full max-w-[390px] md:max-w-[430px] bg-crisp-white rounded-t-[24px] md:rounded-[24px] px-5 pt-3 pb-6 shadow-[0_-12px_32px_-4px_rgba(15,23,42,0.16)] flex flex-col gap-5"
      >
        {/* Drag Handle */}
        <div className="w-10 h-1.5 rounded-full bg-light-outline-variant mx-auto" aria-hidden="true" />

        {/* Modal Header & Close */}
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-headline text-[20px] leading-[26px] tracking-[-0.15px] font-bold text-light-on-surface">
            Invite &amp; Add
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-crisp-white text-light-primary border border-light-outline-variant shadow-sm hover:bg-light-surface-container transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Tabs: Add Task | Add Person / Watcher */}
        <div
          className="grid grid-cols-2 p-1 rounded-[16px] bg-light-surface-container-low"
          role="tablist"
          aria-label="Sheet mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'task'}
            onClick={() => setTab('task')}
            className={`min-h-[40px] py-2 px-2 rounded-[8px] font-label text-[12px] font-semibold transition-colors duration-150 whitespace-nowrap ${
              tab === 'task'
                ? 'bg-crisp-white text-light-on-surface shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Add Target
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'watcher'}
            onClick={() => setTab('watcher')}
            className={`min-h-[40px] py-2 px-2 rounded-[8px] font-label text-[12px] font-semibold transition-colors duration-150 whitespace-nowrap ${
              tab === 'watcher'
                ? 'bg-crisp-white text-light-on-surface shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Share Room Code
          </button>
        </div>

        {tab === 'watcher' ? (
          <div className="flex flex-col gap-4">
            <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant text-pretty">
              Share this code or link over the internet so another person can join your room and ping targets—no login needed!
            </p>

            {/* Bold 6-Digit Room Code */}
            <div className="p-4 rounded-[20px] bg-sky-blue text-sky-ink flex flex-col items-center gap-1">
              <span className="font-label text-[12px] font-semibold text-sky-ink">
                6-Digit Room Code
              </span>
              <span className="font-code text-[24px] leading-[32px] tracking-[4px] font-bold text-sky-ink tabular-nums">
                {formattedCode}
              </span>
            </div>

            {/* Copyable Invite Link */}
            <div className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Server Invite Link
              </span>
              <div className="flex items-center justify-between gap-2 p-2 pl-4 rounded-[14px] bg-light-surface border border-light-outline-variant">
                <span className="font-body text-[14px] text-light-on-surface truncate">
                  {displayLink}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] rounded-[8px] bg-sky-blue text-sky-ink shrink-0 font-label text-[12px] font-semibold transition-transform duration-150 active:scale-95 whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    {copied ? 'check' : 'content_copy'}
                  </span>
                  <span>{copied ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {shareFeedback && (
              <p className="font-body text-[12px] text-success text-center">{shareFeedback}</p>
            )}

            {/* Current Circle Members */}
            {members.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {members.map((m) => (
                  <span
                    key={m.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface border border-light-outline-variant text-[12px] font-body text-light-on-surface"
                  >
                    <Avatar
                      name={m.name}
                      avatarUrl={m.avatarUrl}
                      role={m.role}
                      size="xs"
                      ringClassName=""
                    />
                    <span>{m.name}</span>
                  </span>
                ))}
              </div>
            )}

            {/* Share Link Primary Action */}
            <button
              type="button"
              onClick={handleShare}
              className="w-full min-h-[46px] py-3 px-5 rounded-[20px] bg-light-primary text-light-on-primary shadow-sm flex items-center justify-center gap-2 font-label text-[14px] font-semibold transition-transform duration-150 hover:opacity-95 active:scale-95 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                ios_share
              </span>
              <span>Share Link</span>
            </button>
          </div>
        ) : (
          <form className="flex flex-col gap-4" onSubmit={handleTaskSubmit}>
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Target title
              </span>
              <input
                type="text"
                autoFocus
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="e.g. Call dentist before 3 PM"
                className="w-full px-4 py-3 rounded-[14px] bg-light-surface border border-light-outline-variant font-body text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-periwinkle focus:ring-2 focus:ring-sky-blue focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Due time
              </span>
              <input
                type="text"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                placeholder="Today, 3:00 PM"
                className="w-full px-4 py-3 rounded-[14px] bg-light-surface border border-light-outline-variant font-body text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-periwinkle focus:ring-2 focus:ring-sky-blue focus:outline-none"
              />
            </label>

            {members.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="font-label text-[12px] font-semibold text-light-on-surface">
                  Assign to
                </span>
                <div className="flex flex-wrap gap-2">
                  {members.map((member) => {
                    const selected = member.id === assigneeId;
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => setAssigneeId(member.id)}
                        className={`inline-flex items-center gap-2 min-h-[38px] px-3 py-1.5 rounded-full border text-[12px] font-label font-semibold transition-colors whitespace-nowrap ${
                          selected
                            ? 'bg-sky-blue border-periwinkle text-sky-ink'
                            : 'bg-light-surface border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                        }`}
                      >
                        <Avatar
                          name={member.name}
                          avatarUrl={member.avatarUrl}
                          role={member.role}
                          size="xs"
                          ringClassName=""
                        />
                        <span>{member.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {error && (
              <p role="alert" className="text-[12px] text-light-error font-body">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] py-3 px-5 rounded-[20px] bg-light-secondary text-light-on-secondary shadow-sm flex items-center justify-center gap-2 font-label text-[14px] font-semibold transition-transform duration-150 hover:opacity-95 active:scale-95 disabled:opacity-60 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add_task
              </span>
              <span>{submitting ? 'Adding...' : 'Add Target'}</span>
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
