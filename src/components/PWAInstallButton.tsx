import { useEffect, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'default' | 'compact';
}

export function PWAInstallButton({ variant = 'default' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!guideOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setGuideOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guideOpen]);

  if (isInstalled) return null;

  async function handlePress() {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setGuideOpen(true);
      }
      return;
    }
    setGuideOpen(true);
  }

  async function handleCopyAppLink() {
    const appUrl = window.location.origin;
    try {
      await navigator.clipboard.writeText(appUrl);
    } catch {
      // Clipboard fallback ignored cleanly
    }
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  }

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={handlePress}
          aria-label="Install Android App"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-crisp-white text-light-primary font-label text-[12px] font-semibold shadow-xs hover:bg-light-surface-container transition-colors whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            install_mobile
          </span>
          <span>Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handlePress}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-full bg-sky-blue text-sky-ink border border-periwinkle/30 font-label text-[13px] font-semibold shadow-xs hover:bg-light-primary-container transition-colors whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
            install_mobile
          </span>
          <span>Install Android App</span>
        </button>
      )}

      {guideOpen && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
          <div
            className="absolute inset-0 bg-sky-ink/35 backdrop-blur-[1px]"
            onClick={() => setGuideOpen(false)}
            aria-hidden="true"
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Install PingPal on Android"
            className="animate-sheet-up relative z-10 w-full max-w-[390px] md:max-w-[440px] bg-crisp-white rounded-t-[24px] md:rounded-[24px] px-5 pt-3 pb-6 shadow-[0_-12px_32px_-4px_rgba(15,23,42,0.16)] flex flex-col gap-4"
          >
            <div className="w-10 h-1.5 rounded-full bg-light-outline-variant mx-auto" aria-hidden="true" />

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-[14px] bg-light-secondary text-light-on-secondary flex items-center justify-center shrink-0">
                  <span
                    className="material-symbols-outlined material-symbols-filled text-[20px]"
                    aria-hidden="true"
                  >
                    android
                  </span>
                </div>
                <div className="min-w-0">
                  <h2 className="font-headline text-[19px] leading-[24px] font-bold text-light-on-surface">
                    Get PingPal on Android
                  </h2>
                  <p className="font-body text-[12px] text-light-on-surface-variant">
                    Runs full-screen from your home screen &amp; app drawer
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close install guide"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-crisp-white text-light-primary border border-light-outline-variant shadow-sm hover:bg-light-surface-container transition-colors shrink-0"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            {isIOS ? (
              <div className="p-4 rounded-[16px] bg-sky-blue text-sky-ink flex flex-col gap-2 text-[13px] font-body">
                <p className="font-semibold">Install on iPhone or iPad:</p>
                <ol className="list-decimal list-inside flex flex-col gap-1.5 text-sky-ink/90">
                  <li>Open this page in Safari.</li>
                  <li>Tap the Share icon at the bottom bar.</li>
                  <li>Select Add to Home Screen, then tap Add.</li>
                </ol>
              </div>
            ) : (
              <div className="p-4 rounded-[16px] bg-sky-blue text-sky-ink flex flex-col gap-2 text-[13px] font-body">
                <p className="font-semibold">Install on your Android phone in 3 quick taps:</p>
                <ol className="list-decimal list-inside flex flex-col gap-1.5 text-sky-ink/90">
                  <li>Open PingPal in Google Chrome on your Android device.</li>
                  <li>Tap the menu button (three dots) in the top-right corner.</li>
                  <li>Tap Install app or Add to Home screen to add the PingPal icon.</li>
                </ol>
              </div>
            )}

            <div className="flex flex-col gap-2">
              {isInstallable && (
                <button
                  type="button"
                  onClick={() => install()}
                  className="w-full min-h-[46px] py-3 px-5 rounded-[20px] bg-light-secondary text-light-on-secondary shadow-sm font-label text-[14px] font-semibold hover:opacity-95 active:scale-95 transition-transform whitespace-nowrap"
                >
                  Install Now
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyAppLink}
                className="w-full min-h-[46px] py-3 px-5 rounded-[20px] bg-light-primary text-light-on-primary shadow-sm font-label text-[14px] font-semibold hover:opacity-95 active:scale-95 transition-transform inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {copiedUrl ? 'check' : 'content_copy'}
                </span>
                <span>{copiedUrl ? 'App link copied!' : 'Copy link to open on Android'}</span>
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
