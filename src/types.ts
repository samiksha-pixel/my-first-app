export type MemberRole = 'member' | 'watcher';

export interface Member {
  id: string;
  name: string;
  email?: string;
  role: MemberRole;
  avatarUrl?: string;
  online: boolean;
}

export interface TaskItem {
  id: string;
  listId: string;
  title: string;
  dueTime: string;
  assigneeId: string;
  assigneeName: string;
  assigneeAvatarUrl?: string;
  assigneeRole: MemberRole;
  completed: boolean;
  completedAt?: string;
  pingCount: number;
  lastPingedBy?: string;
  lastPingedAt?: string;
  createdAt: number;
}

export interface PingEvent {
  id: string;
  listId: string;
  taskId: string;
  taskTitle: string;
  taskDueTime: string;
  targetAssigneeId?: string;
  targetAssigneeName?: string;
  senderId: string;
  senderName: string;
  senderRole?: MemberRole;
  senderAvatarUrl?: string;
  createdAt: number;
  timeLabel: string;
  acknowledged: boolean;
}

export interface SharedList {
  id: string;
  title: string;
  code: string;
  members: Member[];
  tasks: TaskItem[];
  activePings: PingEvent[];
}

export interface SessionUser {
  id: string;
  name: string;
  email?: string;
  role: MemberRole;
  avatarUrl?: string;
  activeListId: string;
}

export type TaskFilter = 'all' | 'todo' | 'done';

export type NotificationPreviewMode = 'in-app' | 'lock-screen' | 'outside-app';
