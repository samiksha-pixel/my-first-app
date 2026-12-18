import { useEffect, useState, type FormEvent } from 'react';
import type { Member, TaskItem } from '../types';
import { Avatar } from './Avatar';

interface TaskEditModalProps {
  task: TaskItem | null;
  members: Member[];
  onClose: () => void;
  onSave: (
    taskId: string,
    payload: { title: string; dueTime: string; assigneeId: string }
  ) => Promise<void>;
  onDelete: (taskId: string) => Promise<void>;
}

export function TaskEditModal({
  task,
  members,
  onClose,
  onSave,
  onDelete,
}: TaskEditModalProps) {
  const [title, setTitle] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDueTime(task.dueTime);
      setAssigneeId(task.assigneeId);
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task?.id]);

  useEffect(() => {
    if (!task) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [task, onClose]);

  if (!task) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!task) return;
    if (!title.trim()) {
      setError('Please enter a task title.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(task.id, {
        title: title.trim(),
        dueTime: dueTime.trim() || 'Today',
        assigneeId: assigneeId || task.assigneeId,
      });
      onClose();
    } catch {
      setError('Could not save changes.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!task) return;
    setSaving(true);
    setError(null);
    try {
      await onDelete(task.id);
      onClose();
    } catch {
      setError('Could not delete task.');
      setSaving(false);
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
        aria-label="Edit task"
        className="animate-sheet-up relative z-10 w-full max-w-[390px] md:max-w-[430px] bg-crisp-white rounded-t-[24px] md:rounded-[24px] px-5 pt-3 pb-6 shadow-[0_-12px_32px_-4px_rgba(15,23,42,0.16)] flex flex-col gap-4"
      >
        <div className="w-10 h-1.5 rounded-full bg-light-outline-variant mx-auto" aria-hidden="true" />

        <div className="flex items-center justify-between gap-3">
          <h2 className="font-headline text-[20px] leading-[26px] tracking-[-0.15px] font-bold text-light-on-surface">
            Edit Target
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
              Target title
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-3 rounded-[14px] bg-light-surface border border-light-outline-variant font-body text-[14px] text-light-on-surface focus:border-periwinkle focus:ring-2 focus:ring-sky-blue focus:outline-none"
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
              className="w-full px-4 py-3 rounded-[14px] bg-light-surface border border-light-outline-variant font-body text-[14px] text-light-on-surface focus:border-periwinkle focus:ring-2 focus:ring-sky-blue focus:outline-none"
            />
          </label>

          {members.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-[12px] font-semibold text-light-on-surface">
                Assigned to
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

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={handleDelete}
              className="min-h-[46px] py-3 px-4 rounded-[20px] bg-light-surface-container-low text-light-error font-label text-[14px] font-semibold hover:bg-bubblegum-tint transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                delete
              </span>
              <span>Delete</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] py-3 px-4 rounded-[20px] bg-light-primary text-light-on-primary shadow-sm font-label text-[14px] font-semibold hover:opacity-95 active:scale-95 transition-transform whitespace-nowrap"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
