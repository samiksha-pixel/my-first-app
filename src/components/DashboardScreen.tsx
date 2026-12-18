import { useEffect, useMemo, useRef, useState } from 'react';
import type { PingEvent, SessionUser, SharedList, TaskFilter, TaskItem } from '../types';
import {
  buildShareInviteUrl,
  computeTaskStats,
  filterTasks,
  formatRoomCode,
} from '../utils/roomLogic';
import { playPingChime } from '../utils/sound';
import { Avatar } from './Avatar';
import { CreateListModal } from './CreateListModal';
import { InAppPingBanner } from './InAppPingBanner';
import { InviteAddSheet } from './InviteAddSheet';
import { NotificationPreviewModal } from './NotificationPreviewModal';
import { PWAInstallButton } from './PWAInstallButton';
import { TaskEditModal } from './TaskEditModal';

interface DashboardScreenProps {
  user: SessionUser;
  initialList: SharedList;
  lists: SharedList[];
  onSelectList: (list: SharedList) => void;
  onListUpdated: (list: SharedList) => void;
  onSignOut: () => void;
}

const SOUND_PREF_KEY = 'pingpal_sound_enabled';

export function DashboardScreen({
  user,
  initialList,
  lists,
  onSelectList,
  onListUpdated,
  onSignOut,
}: DashboardScreenProps) {
  const [list, setList] = useState<SharedList>(initialList);
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SOUND_PREF_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const onListUpdatedRef = useRef(onListUpdated);
  onListUpdatedRef.current = onListUpdated;

  const [pingedTaskIdFeedback, setPingedTaskIdFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [listModal, setListModal] = useState<{ open: boolean; mode: 'create' | 'rename' }>({
    open: false,
    mode: 'create',
  });
  const [sheetState, setSheetState] = useState<{ open: boolean; tab: 'task' | 'watcher' }>({
    open: false,
    tab: 'task',
  });
  const [previewState, setPreviewState] = useState<{
    open: boolean;
    surface: 'lock-screen' | 'outside-app';
  }>({
    open: false,
    surface: 'lock-screen',
  });
  const [codeCopied, setCodeCopied] = useState(false);

  useEffect(() => {
    setList(initialList);
  }, [initialList]);

  function toggleSound() {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SOUND_PREF_KEY, String(next));
      } catch {
        // Ignore storage error
      }
      if (next) playPingChime();
      return next;
    });
  }

  // Subscribe to real-time SSE updates for this shared room
  useEffect(() => {
    let active = true;
    const eventSource = new EventSource(
      `/api/events/${list.id}?memberId=${encodeURIComponent(user.id)}`
    );

    eventSource.onmessage = (event) => {
      if (!active) return;
      try {
        const data = JSON.parse(event.data) as {
          type: 'sync' | 'ping';
          list?: SharedList;
          ping?: PingEvent | null;
        };
        if (data.list) {
          setList(data.list);
          onListUpdatedRef.current(data.list);
        }
        if (data.type === 'ping' && data.ping) {
          if (soundEnabledRef.current) {
            playPingChime();
          }
          if (
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted' &&
            document.hidden
          ) {
            new Notification(`PingPal · ${data.ping.senderName} pinged you`, {
              body: `Don't forget to ${data.ping.taskTitle} (${data.ping.taskDueTime})`,
            });
          }
        }
      } catch {
        // Ignore malformed SSE heartbeats
      }
    };

    return () => {
      active = false;
      eventSource.close();
    };
  }, [list.id, user.id]);

  const { completed: completedCount, remaining: remainingCount } = useMemo(
    () => computeTaskStats(list.tasks),
    [list.tasks]
  );

  const filteredTasks = useMemo(
    () => filterTasks(list.tasks, filter),
    [list.tasks, filter]
  );

  const activeBannerPing = useMemo(
    () => list.activePings.find((p) => !p.acknowledged) ?? null,
    [list.activePings]
  );

  const previewPing: PingEvent = useMemo(() => {
    if (activeBannerPing) return activeBannerPing;
    const firstPending = list.tasks.find((t) => !t.completed) ?? list.tasks[0];
    const maya = list.members[0];
    return {
      id: 'preview-ping',
      listId: list.id,
      taskId: firstPending?.id ?? 'task-1',
      taskTitle: firstPending?.title ?? 'Pick up prescription',
      taskDueTime: firstPending?.dueTime ?? '5:00 PM',
      senderId: maya?.id ?? 'user-maya',
      senderName: maya?.name ?? 'Maya',
      senderAvatarUrl: maya?.avatarUrl,
      senderRole: maya?.role,
      createdAt: Date.now(),
      timeLabel: 'Just now',
      acknowledged: false,
    };
  }, [activeBannerPing, list]);

  async function handleToggleTask(task: TaskItem) {
    const previousList = list;
    const nextCompleted = !task.completed;
    setList((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === task.id
          ? {
              ...t,
              completed: nextCompleted,
              completedAt: nextCompleted ? 'Done just now' : undefined,
            }
          : t
      ),
      activePings: nextCompleted
        ? prev.activePings.map((p) => (p.taskId === task.id ? { ...p, acknowledged: true } : p))
        : prev.activePings,
    }));

    try {
      setActionError(null);
      const response = await fetch(`/api/lists/${list.id}/tasks/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: nextCompleted }),
      });
      if (response.ok) {
        const data = await response.json();
        if (data.list) {
          setList(data.list);
          onListUpdated(data.list);
        }
      } else {
        setList(previousList);
        setActionError('Could not update task status.');
      }
    } catch {
      setList(previousList);
      setActionError('Connection issue while updating task.');
    }
  }

  async function handlePingTask(task: TaskItem) {
    if (soundEnabled) playPingChime();
    setPingedTaskIdFeedback(task.id);
    setTimeout(() => {
      setPingedTaskIdFeedback((curr) => (curr === task.id ? null : curr));
    }, 1800);

    try {
      setActionError(null);
      const response = await fetch(`/api/lists/${list.id}/tasks/${task.id}/ping`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderId: user.id,
          senderName: user.name,
        }),
      });
      if (response.ok) {
        const data = await response.json();
        if (data.list) {
          setList(data.list);
          onListUpdated(data.list);
        }
      } else {
        setActionError('Could not send ping.');
      }
    } catch {
      setActionError('Connection issue while sending ping.');
    }
  }

  async function handleAddTask(payload: { title: string; dueTime: string; assigneeId: string }) {
    const response = await fetch(`/api/lists/${list.id}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw new Error('Failed to create task');
    }
    const data = await response.json();
    if (data.list) {
      setList(data.list);
      onListUpdated(data.list);
    }
  }

  async function handleEditTask(
    taskId: string,
    payload: { title: string; dueTime: string; assigneeId: string }
  ) {
    const response = await fetch(`/api/lists/${list.id}/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw new Error('Failed to update task');
    }
    const data = await response.json();
    if (data.list) {
      setList(data.list);
      onListUpdated(data.list);
    }
  }

  async function handleDeleteTask(taskId: string) {
    const response = await fetch(`/api/lists/${list.id}/tasks/${taskId}`, {
      method: 'DELETE',
    });
    if (!response.ok) {
      throw new Error('Failed to delete task');
    }
    const data = await response.json();
    if (data.list) {
      setList(data.list);
      onListUpdated(data.list);
    }
  }

  async function handleQuickDeleteTask(task: TaskItem) {
    const previousList = list;
    setList((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== task.id),
      activePings: prev.activePings.filter((p) => p.taskId !== task.id),
    }));
    if (editingTask?.id === task.id) {
      setEditingTask(null);
    }
    try {
      setActionError(null);
      await handleDeleteTask(task.id);
    } catch {
      setList(previousList);
      setActionError(`Could not remove "${task.title}".`);
    }
  }

  async function handleCreateOrRenameList(title: string) {
    if (listModal.mode === 'rename') {
      const response = await fetch(`/api/lists/${list.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      if (!response.ok) throw new Error('Failed to rename list');
      const data = await response.json();
      if (data.list) {
        setList(data.list);
        onListUpdated(data.list);
      }
      return;
    }

    const response = await fetch('/api/lists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, userId: user.id, userName: user.name }),
    });
    if (!response.ok) throw new Error('Failed to create list');
    const data = await response.json();
    if (data.list) {
      onSelectList(data.list);
    }
  }

  async function handleRemoveMember(memberId: string) {
    try {
      setActionError(null);
      const response = await fetch(`/api/lists/${list.id}/members/${memberId}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        const data = await response.json();
        if (data.list) {
          setList(data.list);
          onListUpdated(data.list);
        }
      } else {
        setActionError('Could not remove member.');
      }
    } catch {
      setActionError('Connection issue while removing member.');
    }
  }

  async function handleAcknowledgePing(pingId: string, markDone = false) {
    setList((prev) => ({
      ...prev,
      activePings: prev.activePings.map((p) =>
        p.id === pingId ? { ...p, acknowledged: true } : p
      ),
    }));

    if (pingId === 'preview-ping') {
      if (markDone) {
        const targetTask = list.tasks.find((t) => t.id === previewPing.taskId);
        if (targetTask && !targetTask.completed) {
          await handleToggleTask(targetTask);
        }
      }
      return;
    }

    try {
      setActionError(null);
      const response = await fetch(`/api/lists/${list.id}/pings/${pingId}/ack`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markDone }),
      });
      if (response.ok) {
        const data = await response.json();
        if (data.list) {
          setList(data.list);
          onListUpdated(data.list);
        }
      } else {
        setActionError('Could not update ping status.');
      }
    } catch {
      setActionError('Connection issue while updating ping.');
    }
  }

  async function handleCopyCode() {
    const url = buildShareInviteUrl(window.location.origin, list.code);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Ignore
    }
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 1800);
  }

  async function handleEnableNotifications() {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    setPreviewState({ open: true, surface: 'outside-app' });
  }

  const formattedCode = formatRoomCode(list.code);

  return (
    <div className="min-h-screen w-full bg-light-surface text-light-on-surface flex flex-col pb-28">
      <div className="w-full max-w-[390px] lg:max-w-5xl mx-auto flex flex-col">
        {/* Top In-App Ping Banner (Ping_Notification_Preview.html) */}
        {activeBannerPing && (
          <div className="px-5 pt-4 pb-1">
            <InAppPingBanner
              ping={activeBannerPing}
              currentUserId={user.id}
              onDismiss={(id) => handleAcknowledgePing(id, false)}
              onMarkDone={(id) => handleAcknowledgePing(id, true)}
            />
          </div>
        )}

        {/* Top Soft Blue Header (Shared_To-Do_Dashboard.html) */}
        <header
          className={`bg-sky-blue text-sky-ink px-5 pt-6 pb-5 shadow-[0_6px_20px_-4px_rgba(59,130,246,0.14)] flex flex-col gap-4 ${
            activeBannerPing
              ? 'mx-5 mt-2 rounded-[20px]'
              : 'rounded-b-[24px] lg:mx-5 lg:mt-5 lg:rounded-[24px]'
          }`}
        >
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center gap-1 min-w-0">
                <h1 className="font-headline text-[20px] leading-[26px] sm:text-[24px] sm:leading-[30px] tracking-[-0.25px] font-bold text-sky-ink truncate">
                  {list.title}
                </h1>
                <button
                  type="button"
                  onClick={() => setListModal({ open: true, mode: 'rename' })}
                  aria-label="Rename room"
                  className="w-7 h-7 rounded-full text-sky-ink/60 hover:text-sky-ink hover:bg-crisp-white/60 flex items-center justify-center shrink-0 transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    edit
                  </span>
                </button>
              </div>
              <p className="font-body text-[12px] leading-[16px] text-sky-ink tabular-nums">
                {list.members.length} {list.members.length === 1 ? 'member' : 'members'} ·{' '}
                {remainingCount === 0
                  ? 'All targets done today!'
                  : `${remainingCount} ${remainingCount === 1 ? 'target' : 'targets'} left today`}
              </p>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Overlapping Member Avatars */}
              <button
                type="button"
                onClick={() => setSheetState({ open: true, tab: 'watcher' })}
                className="flex items-center -space-x-2 rounded-full focus-visible:outline-2 focus-visible:outline-periwinkle"
                aria-label={`Members: ${list.members.map((m) => m.name).join(', ')}`}
              >
                {list.members.slice(0, 3).map((member) => (
                  <Avatar
                    key={member.id}
                    name={member.name}
                    avatarUrl={member.avatarUrl}
                    role={member.role}
                    size="sm"
                    online={member.online}
                  />
                ))}
                {list.members.length > 3 && (
                  <span className="w-8 h-8 rounded-full bg-crisp-white text-light-primary font-label text-[11px] font-bold ring-2 ring-crisp-white flex items-center justify-center tabular-nums">
                    +{list.members.length - 3}
                  </span>
                )}
              </button>

              {/* Share / Invite Icon Button */}
              <button
                type="button"
                onClick={() => setSheetState({ open: true, tab: 'watcher' })}
                aria-label="Share or invite member"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-crisp-white text-light-primary shadow-sm transition-transform duration-150 hover:bg-light-surface-container active:scale-95"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  person_add
                </span>
              </button>
            </div>
          </div>

          {/* List Switcher Row when user has multiple lists or is a member */}
          {(lists.length > 1 || user.role === 'member') && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {lists.map((item) => {
                const isActive = item.id === list.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (!isActive) onSelectList(item);
                    }}
                    className={`px-3 py-1.5 rounded-full font-label text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-crisp-white text-light-primary shadow-xs'
                        : 'bg-crisp-white/50 text-sky-ink hover:bg-crisp-white/80'
                    }`}
                  >
                    {item.title}
                  </button>
                );
              })}
              {user.role === 'member' && (
                <button
                  type="button"
                  onClick={() => setListModal({ open: true, mode: 'create' })}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-primary/10 text-light-primary font-label text-[12px] font-semibold hover:bg-light-primary/15 transition-colors whitespace-nowrap shrink-0"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    add
                  </span>
                  <span>New list</span>
                </button>
              )}
            </div>
          )}

          {/* Subtle Member / Alert Utility Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sky-ink/10 text-[12px] font-body text-sky-ink/85">
            <div className="flex items-center gap-2 min-w-0">
              <span className="truncate">Connected as {user.name}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={handleCopyCode}
                aria-label={`Copy room code ${formattedCode}`}
                className="font-code font-bold text-light-primary hover:underline tabular-nums whitespace-nowrap"
              >
                {codeCopied ? 'Copied!' : `Code ${formattedCode}`}
              </button>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={toggleSound}
                aria-label={soundEnabled ? 'Mute ping sound' : 'Unmute ping sound'}
                title={soundEnabled ? 'Ping chime on' : 'Ping chime muted'}
                className="inline-flex items-center justify-center w-7 h-7 rounded-full hover:bg-crisp-white/60 text-sky-ink transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {soundEnabled ? 'volume_up' : 'volume_off'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewState({ open: true, surface: 'lock-screen' })}
                className="inline-flex items-center gap-1 font-label font-semibold text-light-primary hover:underline whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  notifications
                </span>
                <span>Alert previews</span>
              </button>
              <PWAInstallButton variant="compact" />
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onSignOut}
                className="font-label font-semibold text-sky-ink hover:underline whitespace-nowrap"
              >
                Switch room
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Grid (1-col mobile matching Stitch, 2-col desktop) */}
        <main className="px-5 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Target List Column */}
          <section className="lg:col-span-7 flex flex-col gap-4" aria-label="Today's Targets">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-headline text-[20px] leading-[26px] tracking-[-0.15px] font-bold text-light-on-surface">
                Today&apos;s Targets
              </h2>
              <span className="font-label text-[12px] font-semibold text-light-primary tabular-nums">
                {completedCount} / {list.tasks.length} done
              </span>
            </div>

            {/* Clean Task Filter Tabs */}
            <div
              className="grid grid-cols-3 p-1 rounded-[14px] bg-light-surface-container-low"
              role="tablist"
              aria-label="Filter tasks"
            >
              {(
                [
                  { id: 'all', label: `All (${list.tasks.length})` },
                  { id: 'todo', label: `To Do (${remainingCount})` },
                  { id: 'done', label: `Done (${completedCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[36px] py-1.5 px-2 rounded-[10px] font-label text-[12px] font-semibold tabular-nums transition-colors whitespace-nowrap ${
                    filter === tab.id
                      ? 'bg-crisp-white text-light-on-surface shadow-xs'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* All-Done Celebration Card */}
            {list.tasks.length > 0 && remainingCount === 0 && filter !== 'done' && (
              <div className="p-4 rounded-[20px] bg-sky-blue text-sky-ink flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-full bg-crisp-white text-light-secondary flex items-center justify-center shrink-0 shadow-xs">
                    <span
                      className="material-symbols-outlined material-symbols-filled text-[20px]"
                      aria-hidden="true"
                    >
                      celebration
                    </span>
                  </span>
                  <div className="flex flex-col">
                    <span className="font-title text-[15px] font-semibold">
                      All caught up for today!
                    </span>
                    <span className="font-body text-[12px] text-sky-ink/80">
                      Everyone in {list.title} finished their tasks.
                    </span>
                  </div>
                </div>
              </div>
            )}

            {actionError && (
              <div
                role="alert"
                className="px-4 py-2.5 rounded-[14px] bg-bubblegum-tint border border-bubblegum-pink/50 text-light-error text-[12px] font-body flex items-center justify-between gap-2"
              >
                <span>{actionError}</span>
                <button
                  type="button"
                  onClick={() => setActionError(null)}
                  className="font-label font-semibold text-light-on-surface hover:underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {filteredTasks.length === 0 ? (
              <div className="p-6 rounded-[20px] bg-crisp-white border border-light-outline-variant text-center flex flex-col items-center gap-2">
                <span
                  className="material-symbols-outlined text-[32px] text-periwinkle"
                  aria-hidden="true"
                >
                  task_alt
                </span>
                <p className="font-title text-[16px] font-semibold text-light-on-surface">
                  {filter === 'done'
                    ? 'No completed targets yet'
                    : filter === 'todo'
                      ? 'Nothing left to do'
                      : 'No targets yet'}
                </p>
                <p className="font-body text-[13px] text-light-on-surface-variant">
                  {filter === 'all'
                    ? 'Tap + Add in the bottom right to create your first target.'
                    : 'Switch filter tabs or add a new target.'}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {filteredTasks.map((task) => {
                  const isHighlightedPing =
                    !task.completed &&
                    (activeBannerPing?.taskId === task.id || task.pingCount > 0);
                  const isJustPinged = pingedTaskIdFeedback === task.id;

                  if (task.completed) {
                    return (
                      <article
                        key={task.id}
                        className="p-4 rounded-[20px] bg-light-secondary text-light-on-secondary shadow-[0_4px_16px_-2px_rgba(236,72,153,0.22)] flex items-center justify-between gap-3 transition-colors duration-150"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => handleToggleTask(task)}
                            aria-label={`Mark ${task.title} as undone`}
                            className="p-2 -m-2 flex items-center justify-center shrink-0 rounded-xl"
                          >
                            <span className="w-6 h-6 rounded-[8px] bg-crisp-white border-2 border-crisp-white flex items-center justify-center transition-colors duration-150">
                              <span
                                className="material-symbols-outlined text-[16px] text-light-secondary"
                                aria-hidden="true"
                              >
                                check
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingTask(task)}
                            className="min-w-0 flex flex-col gap-1 text-left flex-1 focus-visible:outline-2 focus-visible:outline-crisp-white rounded-lg"
                          >
                            <h3 className="font-title text-[16px] leading-[22px] font-semibold text-light-on-secondary">
                              {task.title}
                            </h3>
                            <div className="flex items-center gap-2">
                              <Avatar
                                name={task.assigneeName}
                                avatarUrl={task.assigneeAvatarUrl}
                                role={task.assigneeRole}
                                size="xs"
                                ringClassName="ring-1 ring-crisp-white"
                              />
                              <span className="font-body text-[12px] leading-[16px] text-light-on-secondary tabular-nums">
                                {task.assigneeName} · {task.completedAt || 'Done'}
                              </span>
                            </div>
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-label text-[12px] font-semibold text-light-secondary px-2.5 py-1 rounded-full bg-crisp-white shrink-0 whitespace-nowrap">
                            Done
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuickDeleteTask(task)}
                            aria-label={`Remove ${task.title}`}
                            title={`Remove ${task.title}`}
                            className="inline-flex items-center justify-center w-10 h-10 -mr-1.5 rounded-full text-light-on-secondary/90 hover:text-light-on-secondary hover:bg-crisp-white/20 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-crisp-white"
                          >
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        </div>
                      </article>
                    );
                  }

                  return (
                    <article
                      key={task.id}
                      className={`p-4 rounded-[20px] bg-crisp-white text-light-on-surface flex items-center justify-between gap-3 transition-all duration-150 ${
                        isHighlightedPing
                          ? 'border-2 border-bubblegum-pink shadow-[0_6px_20px_-4px_rgba(236,72,153,0.14)]'
                          : 'shadow-[0_4px_16px_-2px_rgba(59,130,246,0.08)]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => handleToggleTask(task)}
                          aria-label={`Mark ${task.title} as done`}
                          className="p-2 -m-2 flex items-center justify-center shrink-0 rounded-xl group"
                        >
                          <span className="w-6 h-6 rounded-[8px] border-2 border-periwinkle flex items-center justify-center transition-colors duration-150 group-hover:bg-sky-blue/40">
                            <span
                              className="material-symbols-outlined text-[16px] text-crisp-white hidden"
                              aria-hidden="true"
                            >
                              check
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingTask(task)}
                          className="min-w-0 flex flex-col gap-1 text-left flex-1 hover:opacity-80 transition-opacity focus-visible:outline-2 focus-visible:outline-periwinkle rounded-lg"
                        >
                          <h3 className="font-title text-[16px] leading-[22px] font-semibold text-light-on-surface">
                            {task.title}
                          </h3>
                          <div className="flex items-center gap-2">
                            <Avatar
                              name={task.assigneeName}
                              avatarUrl={task.assigneeAvatarUrl}
                              role={task.assigneeRole}
                              size="xs"
                              ringClassName=""
                            />
                            <span
                              className={`font-body text-[12px] leading-[16px] tabular-nums ${
                                isHighlightedPing
                                  ? 'text-light-secondary font-medium'
                                  : 'text-light-on-surface-variant'
                              }`}
                            >
                              {isHighlightedPing && task.lastPingedBy
                                ? `Pinged by ${task.lastPingedBy} · ${task.dueTime}`
                                : `${task.assigneeName} · ${task.dueTime}`}
                            </span>
                          </div>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {task.pingCount > 0 && (
                          <span
                            role="status"
                            aria-label={`${task.pingCount} pings`}
                            className="inline-flex items-center justify-center min-w-[24px] h-[24px] px-1 rounded-full bg-bubblegum-tint text-light-secondary font-label text-[12px] font-semibold tabular-nums"
                          >
                            {task.pingCount}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handlePingTask(task)}
                          aria-label={`Ping ${task.assigneeName} about ${task.title}`}
                          className="inline-flex items-center justify-center gap-1 px-3 py-2 min-h-[38px] rounded-full bg-light-secondary text-light-on-secondary shadow-sm shrink-0 transition-transform duration-150 ease-out hover:opacity-95 active:scale-95 whitespace-nowrap"
                        >
                          <span
                            className="material-symbols-outlined text-[16px]"
                            aria-hidden="true"
                          >
                            notifications_active
                          </span>
                          <span className="font-label text-[12px] font-semibold">
                            {isJustPinged ? 'Pinged!' : 'Ping'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickDeleteTask(task)}
                          aria-label={`Remove ${task.title}`}
                          title={`Remove ${task.title}`}
                          className="inline-flex items-center justify-center w-10 h-10 -mr-1.5 rounded-full text-light-on-surface-variant hover:text-light-error hover:bg-bubblegum-tint transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-periwinkle"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Desktop Sidebar: Circle Info, Recent Nudges & Notification Bar Previews */}
          <aside className="hidden lg:flex lg:col-span-5 flex-col gap-5">
            {/* Shared Circle & Invite Code Card */}
            <section className="p-5 rounded-[20px] bg-crisp-white border border-light-outline-variant shadow-[0_4px_16px_-2px_rgba(59,130,246,0.08)] flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-col">
                  <h2 className="font-headline text-[18px] font-bold text-light-on-surface">
                    Shared Room
                  </h2>
                  <span className="font-body text-[12px] text-light-on-surface-variant">
                    Connected via server code
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSheetState({ open: true, tab: 'watcher' })}
                  className="font-label text-[12px] font-semibold text-light-primary hover:underline"
                >
                  Share Code
                </button>
              </div>

              <div className="flex flex-col gap-2.5">
                {list.members.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between gap-3 py-1"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={member.name}
                        avatarUrl={member.avatarUrl}
                        role={member.role}
                        size="sm"
                        online={member.online}
                      />
                      <div className="min-w-0 flex flex-col">
                        <span className="font-title text-[14px] font-semibold text-light-on-surface truncate">
                          {member.name}
                        </span>
                        <span className="font-body text-[12px] text-light-on-surface-variant">
                          {member.id === user.id ? 'You (Connected)' : 'Room Member'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-body text-[12px] text-light-on-surface-variant">
                        {member.online ? 'Online' : 'Offline'}
                      </span>
                      {member.id !== user.id && list.members.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(member.id)}
                          aria-label={`Remove ${member.name}`}
                          className="w-7 h-7 rounded-full text-light-on-surface-variant hover:text-light-error hover:bg-bubblegum-tint flex items-center justify-center transition-colors"
                        >
                          <span
                            className="material-symbols-outlined text-[15px]"
                            aria-hidden="true"
                          >
                            close
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3.5 rounded-[16px] bg-sky-blue text-sky-ink flex items-center justify-between gap-3">
                <div className="flex flex-col">
                  <span className="font-label text-[11px] font-semibold text-sky-ink/80">
                    Room Code
                  </span>
                  <span className="font-code text-[18px] font-bold tracking-[3px] tabular-nums">
                    {formattedCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-[10px] bg-crisp-white text-light-primary font-label text-[12px] font-semibold shadow-xs hover:bg-light-surface-container transition-colors whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    {codeCopied ? 'check' : 'content_copy'}
                  </span>
                  <span>{codeCopied ? 'Copied!' : 'Copy link'}</span>
                </button>
              </div>
            </section>

            {/* Off-Screen & Outside-App Notification Bar Previews */}
            <section className="p-5 rounded-[20px] bg-bubblegum-tint border border-bubblegum-pink/40 flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-[18px] font-bold text-bubblegum-ink">
                  Friendly Ping Previews
                </h2>
                <p className="font-body text-[13px] leading-[18px] text-bubblegum-ink/80">
                  See how nudges appear on Lock Screen and Outside-App notification bars.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPreviewState({ open: true, surface: 'lock-screen' })}
                  className="min-h-[42px] px-3 py-2 rounded-[14px] bg-crisp-white text-light-on-surface border border-bubblegum-pink/30 font-label text-[12px] font-semibold flex items-center justify-center gap-1.5 hover:bg-light-surface transition-colors whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    lock
                  </span>
                  <span>Lock Screen</span>
                </button>
                <button
                  type="button"
                  onClick={handleEnableNotifications}
                  className="min-h-[42px] px-3 py-2 rounded-[14px] bg-light-secondary text-light-on-secondary font-label text-[12px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    notifications_active
                  </span>
                  <span>Outside App</span>
                </button>
              </div>
            </section>

            {/* Recent Nudges Activity Log */}
            {list.activePings.length > 0 && (
              <section className="p-5 rounded-[20px] bg-crisp-white border border-light-outline-variant shadow-[0_4px_16px_-2px_rgba(59,130,246,0.06)] flex flex-col gap-3">
                <h2 className="font-headline text-[16px] font-bold text-light-on-surface">
                  Recent Nudges
                </h2>
                <div className="flex flex-col gap-2.5">
                  {list.activePings.slice(0, 4).map((ping) => (
                    <div
                      key={ping.id}
                      className="flex items-center justify-between gap-2 text-[12px] font-body"
                    >
                      <span className="text-light-on-surface truncate">
                        <strong className="font-semibold">{ping.senderName}</strong> pinged{' '}
                        <strong className="font-semibold">{ping.taskTitle}</strong>
                      </span>
                      <span className="text-light-on-surface-variant shrink-0 tabular-nums">
                        {ping.acknowledged ? 'Seen' : 'New'}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </aside>
        </main>
      </div>

      {/* Floating Action Button (+ Add) at bottom right */}
      <div className="fixed bottom-6 right-5 lg:right-8 pointer-events-none z-20">
        <button
          type="button"
          onClick={() => setSheetState({ open: true, tab: 'task' })}
          className="pointer-events-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-light-secondary text-light-on-secondary shadow-[0_12px_28px_-4px_rgba(236,72,153,0.45)] transition-transform duration-150 ease-out hover:opacity-95 active:scale-95 whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
            add
          </span>
          <span className="font-title text-[16px] font-semibold">Add</span>
        </button>
      </div>

      {/* Invite & Add Bottom Sheet (Add_Member___Share_Link.html) */}
      <InviteAddSheet
        open={sheetState.open}
        initialTab={sheetState.tab}
        listTitle={list.title}
        code={list.code}
        members={list.members}
        defaultAssigneeId={user.id}
        onClose={() => setSheetState((prev) => ({ ...prev, open: false }))}
        onAddTask={handleAddTask}
      />

      {/* Task Edit / Delete Modal */}
      <TaskEditModal
        task={editingTask}
        members={list.members}
        onClose={() => setEditingTask(null)}
        onSave={handleEditTask}
        onDelete={handleDeleteTask}
      />

      {/* Create / Rename Shared List Modal */}
      <CreateListModal
        open={listModal.open}
        mode={listModal.mode}
        initialTitle={list.title}
        onClose={() => setListModal((prev) => ({ ...prev, open: false }))}
        onSubmit={handleCreateOrRenameList}
      />

      {/* Off-Screen & Outside-App Notification Bar Previews */}
      <NotificationPreviewModal
        open={previewState.open}
        initialSurface={previewState.surface}
        listTitle={list.title}
        ping={previewPing}
        onClose={() => setPreviewState((prev) => ({ ...prev, open: false }))}
        onAcknowledge={(id) => handleAcknowledgePing(id, false)}
        onComplete={(id) => handleAcknowledgePing(id, true)}
      />
    </div>
  );
}
