import { useEffect, useState, type FormEvent } from 'react';

interface CreateListModalProps {
  open: boolean;
  mode: 'create' | 'rename';
  initialTitle?: string;
  onClose: () => void;
  onSubmit: (title: string) => Promise<void>;
}

export function CreateListModal({
  open,
  mode,
  initialTitle = '',
  onClose,
  onSubmit,
}: CreateListModalProps) {
  const [title, setTitle] = useState(initialTitle);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTitle(mode === 'rename' ? initialTitle : '');
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a list name.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(title.trim());
      onClose();
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div
        className="absolute inset-0 bg-sky-ink/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'create' ? 'Create new shared list' : 'Rename shared list'}
        className="animate-sheet-up relative z-10 w-full max-w-[390px] md:max-w-[420px] bg-crisp-white rounded-t-[24px] md:rounded-[24px] px-5 pt-3 pb-6 shadow-[0_-12px_32px_-4px_rgba(15,23,42,0.16)] flex flex-col gap-4"
      >
        <div className="w-10 h-1.5 rounded-full bg-light-outline-variant mx-auto" aria-hidden="true" />

        <div className="flex items-center justify-between gap-3">
          <h2 className="font-headline text-[20px] leading-[26px] tracking-[-0.15px] font-bold text-light-on-surface">
            {mode === 'create' ? 'New Shared List' : 'Rename List'}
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

        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px] font-semibold text-light-on-surface">
              List name
            </span>
            <input
              type="text"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Weekend Errands"
              className="w-full px-4 py-3 rounded-[14px] bg-light-surface border border-light-outline-variant font-body text-[14px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-periwinkle focus:ring-2 focus:ring-sky-blue focus:outline-none"
            />
          </label>

          {mode === 'create' && (
            <p className="font-body text-[12px] text-light-on-surface-variant">
              A fresh 6-digit invite code will be created automatically so 2–3 members or a Watcher can join.
            </p>
          )}

          {error && (
            <p role="alert" className="text-[12px] text-light-error font-body">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] py-3 px-5 rounded-[20px] bg-light-primary text-light-on-primary shadow-sm font-label text-[14px] font-semibold hover:opacity-95 active:scale-95 transition-transform whitespace-nowrap"
          >
            {submitting
              ? 'Saving...'
              : mode === 'create'
                ? 'Create List'
                : 'Save List Name'}
          </button>
        </form>
      </section>
    </div>
  );
}
