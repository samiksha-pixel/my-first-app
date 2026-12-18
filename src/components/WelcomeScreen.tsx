import { useState, type FormEvent } from 'react';
import type { SessionUser, SharedList } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface WelcomeScreenProps {
  initialCode?: string;
  onAuthenticated: (payload: { user: SessionUser; list: SharedList; lists: SharedList[] }) => void;
}

export function WelcomeScreen({ initialCode = '', onAuthenticated }: WelcomeScreenProps) {
  const [inviteInput, setInviteInput] = useState(initialCode);
  const [joinName, setJoinName] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinLoading, setJoinLoading] = useState(false);

  const [roomTitle, setRoomTitle] = useState('');
  const [hostName, setHostName] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [createLoading, setCreateLoading] = useState(false);

  async function handleJoinSubmit(e: FormEvent) {
    e.preventDefault();
    setJoinError(null);
    setJoinLoading(true);
    try {
      const response = await fetch('/api/lists/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: inviteInput, name: joinName }),
      });
      const data = await response.json();
      if (!response.ok) {
        setJoinError(data.error || 'Could not find a room with that code.');
        return;
      }
      onAuthenticated(data);
    } catch {
      setJoinError('Unable to reach the server right now.');
    } finally {
      setJoinLoading(false);
    }
  }

  async function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    if (!roomTitle.trim()) {
      setCreateError('Please enter a name for your target room.');
      return;
    }
    setCreateError(null);
    setCreateLoading(true);
    try {
      const response = await fetch('/api/lists/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: roomTitle.trim(), name: hostName.trim() }),
      });
      const data = await response.json();
      if (!response.ok) {
        setCreateError(data.error || 'Could not create room. Please try again.');
        return;
      }
      onAuthenticated(data);
    } catch {
      setCreateError('Unable to reach the server right now.');
    } finally {
      setCreateLoading(false);
    }
  }

  return (
    <div className="min-h-screen w-full bg-crisp-white text-light-on-surface flex flex-col justify-between">
      <div className="w-full max-w-[420px] lg:max-w-5xl mx-auto px-5 py-7 lg:py-14 flex-1 flex flex-col justify-between gap-7 lg:gap-12">
        {/* Brand Header */}
        <header className="flex flex-col items-center text-center gap-2.5 pt-2">
          <div className="w-14 h-14 rounded-[20px] bg-light-secondary flex items-center justify-center shadow-[0_8px_22px_-4px_rgba(236,72,153,0.35)]">
            <span
              className="material-symbols-outlined material-symbols-filled text-[28px] text-light-on-secondary"
              aria-hidden="true"
            >
              notifications_active
            </span>
          </div>
          <div className="flex flex-col gap-1 max-w-md">
            <h1 className="font-display text-[30px] leading-[36px] lg:text-[38px] lg:leading-[44px] tracking-[-0.25px] font-bold text-light-on-surface text-balance">
              PingPal
            </h1>
            <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant text-pretty">
              Connect live with a 6-digit room code—no account or sign-in needed.
            </p>
          </div>
        </header>

        {/* Main Code-Only Dual Entry */}
        <main className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-stretch">
          {/* Join Existing Server Room by Code (Soft Blue 30%) */}
          <section
            aria-label="Join with room code"
            className="p-6 lg:p-7 rounded-[20px] bg-sky-blue text-sky-ink flex flex-col justify-between gap-5 shadow-[0_6px_20px_-4px_rgba(59,130,246,0.16)]"
          >
            <div className="flex flex-col gap-1.5">
              <h2 className="font-headline text-[22px] leading-[28px] tracking-[-0.15px] font-bold text-sky-ink text-balance">
                Join with a room code
              </h2>
              <p className="font-body text-[13px] leading-[19px] text-sky-ink/85 text-pretty">
                Enter your friend&apos;s 6-digit code or paste an invite link to join their server room and ping them on targets.
              </p>
            </div>

            <form className="flex flex-col gap-3.5" onSubmit={handleJoinSubmit}>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-sky-ink">
                  Room code or invite link
                </span>
                <input
                  type="text"
                  required
                  value={inviteInput}
                  onChange={(e) => setInviteInput(e.target.value)}
                  placeholder="Paste invite link or 6-digit code"
                  className="w-full px-4 py-3 rounded-[14px] bg-crisp-white border border-light-outline-variant font-body text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-periwinkle focus:ring-2 focus:ring-periwinkle focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-sky-ink">
                  Your name
                </span>
                <input
                  type="text"
                  value={joinName}
                  onChange={(e) => setJoinName(e.target.value)}
                  placeholder="Your first name (e.g. Sam)"
                  className="w-full px-4 py-3 rounded-[14px] bg-crisp-white/90 border border-light-outline-variant font-body text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-periwinkle focus:ring-2 focus:ring-periwinkle focus:outline-none"
                />
              </label>

              <div className="flex items-center justify-between text-[12px] text-sky-ink/80">
                <span>Try shared demo room:</span>
                <button
                  type="button"
                  onClick={() => setInviteInput('849 201')}
                  className="min-h-[32px] px-2 font-code font-bold tracking-[2px] text-light-primary hover:underline tabular-nums"
                >
                  849 201
                </button>
              </div>

              {joinError && (
                <p role="alert" className="text-[12px] leading-[16px] text-light-error font-body">
                  {joinError}
                </p>
              )}

              <button
                type="submit"
                disabled={joinLoading}
                className="w-full min-h-[48px] py-3 px-5 rounded-[20px] bg-light-primary text-light-on-primary font-label text-[14px] font-semibold shadow-sm transition-transform duration-150 ease-out hover:opacity-95 active:scale-95 disabled:opacity-60 whitespace-nowrap"
              >
                {joinLoading ? 'Connecting...' : 'Join Room'}
              </button>
            </form>
          </section>

          {/* Create a Brand New Shared Target Room (Crisp White 60% + Pink 10% CTA) */}
          <section
            aria-label="Create a new shared room"
            className="p-6 lg:p-7 rounded-[20px] bg-crisp-white border border-light-outline-variant shadow-[0_8px_24px_-4px_rgba(59,130,246,0.10)] flex flex-col justify-between gap-5"
          >
            <div className="flex flex-col gap-1.5">
              <h2 className="font-headline text-[22px] leading-[28px] tracking-[-0.15px] font-bold text-light-on-surface text-balance">
                Start a new room
              </h2>
              <p className="font-body text-[13px] leading-[19px] text-light-on-surface-variant text-pretty">
                Create a fresh target list and get a live 6-digit code to share with someone else over the internet.
              </p>
            </div>

            <form className="flex flex-col gap-3.5" onSubmit={handleCreateSubmit}>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-light-on-surface">
                  Target list name
                </span>
                <input
                  type="text"
                  required
                  value={roomTitle}
                  onChange={(e) => setRoomTitle(e.target.value)}
                  placeholder="e.g. Daily Targets"
                  className="w-full px-4 py-3 rounded-[14px] bg-light-surface border border-light-outline-variant font-body text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-periwinkle focus:ring-2 focus:ring-sky-blue focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] leading-[16px] tracking-[0.2px] font-semibold text-light-on-surface">
                  Your name
                </span>
                <input
                  type="text"
                  value={hostName}
                  onChange={(e) => setHostName(e.target.value)}
                  placeholder="Your first name (e.g. Maya)"
                  className="w-full px-4 py-3 rounded-[14px] bg-light-surface border border-light-outline-variant font-body text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-periwinkle focus:ring-2 focus:ring-sky-blue focus:outline-none"
                />
              </label>

              <p className="font-body text-[12px] leading-[16px] text-light-on-surface-variant">
                Instant 6-digit server code · Real-time ping notifications
              </p>

              {createError && (
                <p role="alert" className="text-[12px] leading-[16px] text-light-error font-body">
                  {createError}
                </p>
              )}

              <button
                type="submit"
                disabled={createLoading}
                className="w-full min-h-[48px] py-3 px-5 rounded-[20px] bg-light-secondary text-light-on-secondary font-label text-[14px] font-semibold shadow-[0_6px_18px_-4px_rgba(236,72,153,0.35)] transition-transform duration-150 ease-out hover:opacity-95 active:scale-95 disabled:opacity-60 whitespace-nowrap"
              >
                {createLoading ? 'Creating room...' : 'Create Room & Get Code'}
              </button>
            </form>
          </section>
        </main>

        <footer className="flex flex-col items-center gap-3 text-center">
          <PWAInstallButton />
          <p className="font-body text-[12px] leading-[16px] text-light-on-surface-variant">
            No sign-in required · Live multi-device target sync &amp; friendly pings
          </p>
        </footer>
      </div>
    </div>
  );
}
