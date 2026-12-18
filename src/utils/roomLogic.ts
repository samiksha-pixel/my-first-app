import type { TaskFilter, TaskItem } from '../types';

/**
 * Extracts a 6-digit room code from a raw code, spaced code ("849 201"),
 * or full invite URL (even when hostnames contain long numeric project IDs).
 */
export function extractSixDigitCode(input: string): string {
  const cleaned = input.trim();
  if (!cleaned) return '';

  const queryMatch = cleaned.match(/[?&]code=(\d{3}\s?\d{3})/i);
  if (queryMatch) {
    return queryMatch[1].replace(/\s+/g, '');
  }

  const joinPathMatch = cleaned.match(/\/join\/(\d{3}\s?\d{3})/i);
  if (joinPathMatch) {
    return joinPathMatch[1].replace(/\s+/g, '');
  }

  const tailMatch = cleaned.match(/(\d{3}\s?\d{3})\s*$/);
  if (tailMatch) {
    return tailMatch[1].replace(/\s+/g, '');
  }

  const standaloneMatch = cleaned.match(/(?:^|[^0-9])(\d{3}\s?\d{3})(?:[^0-9]|$)/);
  if (standaloneMatch) {
    return standaloneMatch[1].replace(/\s+/g, '');
  }

  return cleaned.replace(/\D/g, '').slice(0, 6);
}

export function formatRoomCode(code: string): string {
  const digits = code.replace(/\D/g, '').slice(0, 6);
  if (digits.length !== 6) return digits;
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)}`;
}

export function buildShareInviteUrl(origin: string, code: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanCode = code.replace(/\D/g, '').slice(0, 6);
  return `${cleanOrigin}/?code=${cleanCode}`;
}

export function filterTasks(tasks: TaskItem[], filter: TaskFilter): TaskItem[] {
  if (filter === 'todo') return tasks.filter((t) => !t.completed);
  if (filter === 'done') return tasks.filter((t) => t.completed);
  return tasks;
}

export function computeTaskStats(tasks: TaskItem[]): {
  total: number;
  completed: number;
  remaining: number;
} {
  const completed = tasks.filter((t) => t.completed).length;
  return {
    total: tasks.length,
    completed,
    remaining: tasks.length - completed,
  };
}
