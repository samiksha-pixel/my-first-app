import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import type { Member, PingEvent, SessionUser, SharedList, TaskItem } from './src/types.ts';
import { extractSixDigitCode } from './src/utils/roomLogic.ts';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'pingpal-store.json');

interface StoreData {
  lists: SharedList[];
}

function createInitialStore(): StoreData {
  const maya: Member = {
    id: 'user-maya',
    name: 'Maya',
    role: 'member',
    online: false,
  };
  const leo: Member = {
    id: 'user-leo',
    name: 'Leo',
    role: 'member',
    online: false,
  };
  const sam: Member = {
    id: 'watcher-sam',
    name: 'Sam',
    role: 'member',
    online: false,
  };

  const defaultListId = 'list-daily-essentials';
  const defaultList: SharedList = {
    id: defaultListId,
    title: 'Daily Essentials',
    code: '849201',
    members: [maya, leo, sam],
    tasks: [
      {
        id: 'task-1',
        listId: defaultListId,
        title: 'Pick up prescription',
        dueTime: '5:00 PM',
        assigneeId: maya.id,
        assigneeName: maya.name,
        assigneeRole: 'member',
        completed: false,
        pingCount: 0,
        createdAt: Date.now() - 400000,
      },
      {
        id: 'task-2',
        listId: defaultListId,
        title: 'Drop off dry cleaning',
        dueTime: '6:30 PM',
        assigneeId: leo.id,
        assigneeName: leo.name,
        assigneeRole: 'member',
        completed: false,
        pingCount: 0,
        createdAt: Date.now() - 300000,
      },
      {
        id: 'task-3',
        listId: defaultListId,
        title: 'Pay electricity bill',
        dueTime: '8:00 PM',
        assigneeId: maya.id,
        assigneeName: maya.name,
        assigneeRole: 'member',
        completed: false,
        pingCount: 0,
        createdAt: Date.now() - 200000,
      },
      {
        id: 'task-4',
        listId: defaultListId,
        title: 'Water balcony plants',
        dueTime: '8:30 PM',
        assigneeId: sam.id,
        assigneeName: sam.name,
        assigneeRole: 'member',
        completed: false,
        pingCount: 0,
        createdAt: Date.now() - 100000,
      },
      {
        id: 'task-5',
        listId: defaultListId,
        title: 'Take morning vitamins',
        dueTime: '8:15 AM',
        assigneeId: maya.id,
        assigneeName: maya.name,
        assigneeRole: 'member',
        completed: true,
        completedAt: 'Done at 8:15 AM',
        pingCount: 0,
        createdAt: Date.now() - 500000,
      },
    ],
    activePings: [],
  };

  return {
    lists: [defaultList],
  };
}

function loadStore(): StoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createInitialStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    const lists = Array.isArray(parsed.lists) && parsed.lists.length > 0
      ? parsed.lists
      : createInitialStore().lists;

    // Reset online presence on server boot; live SSE connections set online=true
    for (const list of lists) {
      list.members = list.members.map((m) => ({
        ...m,
        role: 'member',
        online: false,
      }));
    }
    return { lists };
  } catch {
    return createInitialStore();
  }
}

function saveStore(store: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

function formatTimeNow(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function generateUniqueCode(store: StoreData): string {
  for (let i = 0; i < 25; i++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    if (!store.lists.some((l) => l.code === code)) {
      return code;
    }
  }
  return String(Date.now()).slice(-6);
}

interface SseClientEntry {
  res: Response;
  memberId?: string;
}

const store: StoreData = loadStore();
const sseClients = new Map<string, Set<SseClientEntry>>();

function broadcastListUpdate(list: SharedList, ping?: PingEvent): void {
  const clients = sseClients.get(list.id);
  if (!clients || clients.size === 0) return;
  const payload = JSON.stringify({
    type: ping ? 'ping' : 'sync',
    list,
    ping: ping ?? null,
  });
  for (const client of clients) {
    client.res.write(`data: ${payload}\n\n`);
  }
}

function isMemberConnected(listId: string, memberId: string): boolean {
  const clients = sseClients.get(listId);
  if (!clients) return false;
  for (const client of clients) {
    if (client.memberId === memberId) return true;
  }
  return false;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Create a brand new shared server room & code with no login required
  app.post('/api/lists/create', (req: Request, res: Response) => {
    const title = String(req.body?.title ?? '').trim() || 'Shared Targets';
    const rawName = String(req.body?.name ?? '').trim();
    const displayName = rawName ? rawName.slice(0, 32) : 'Host';

    const creatorId = `member-${crypto.randomUUID().slice(0, 8)}`;
    const listId = `list-${crypto.randomUUID().slice(0, 8)}`;
    const code = generateUniqueCode(store);

    const creator: Member = {
      id: creatorId,
      name: displayName,
      role: 'member',
      online: true,
    };

    const newList: SharedList = {
      id: listId,
      title: title.slice(0, 60),
      code,
      members: [creator],
      tasks: [],
      activePings: [],
    };

    store.lists.push(newList);
    saveStore(store);

    const sessionUser: SessionUser = {
      id: creator.id,
      name: creator.name,
      role: 'member',
      activeListId: newList.id,
    };

    res.status(201).json({
      user: sessionUser,
      list: newList,
      lists: [newList],
    });
  });

  // Join an existing server room over the internet using a 6-digit code or invite link
  app.post('/api/lists/join', (req: Request, res: Response) => {
    const rawCode = String(req.body?.code ?? '');
    const rawName = String(req.body?.name ?? '').trim();
    const code = extractSixDigitCode(rawCode);

    if (code.length !== 6) {
      res.status(400).json({ error: 'Enter a valid 6-digit room code or invite link (try 849 201).' });
      return;
    }

    const list = store.lists.find((l) => l.code === code);
    if (!list) {
      res.status(404).json({ error: `No room found for code ${code}. Double-check the code or create a new room.` });
      return;
    }

    let member: Member | undefined;
    if (rawName) {
      member = list.members.find((m) => m.name.toLowerCase() === rawName.toLowerCase());
    } else if (code === '849201') {
      member = list.members.find((m) => m.name.toLowerCase() === 'sam') ?? list.members[0];
    }

    if (!member) {
      const displayName = rawName ? rawName.slice(0, 32) : `Friend ${list.members.length + 1}`;
      member = {
        id: `member-${crypto.randomUUID().slice(0, 8)}`,
        name: displayName,
        role: 'member',
        online: true,
      };
      list.members.push(member);
    } else {
      member.online = true;
    }

    saveStore(store);
    broadcastListUpdate(list);

    const memberLists = store.lists.filter((l) =>
      l.members.some((m) => m.id === member!.id)
    );

    const sessionUser: SessionUser = {
      id: member.id,
      name: member.name,
      role: 'member',
      avatarUrl: member.avatarUrl,
      activeListId: list.id,
    };

    res.json({
      user: sessionUser,
      list,
      lists: memberLists.length > 0 ? memberLists : [list],
    });
  });

  app.get('/api/users/:userId/lists', (req: Request, res: Response) => {
    const userId = req.params.userId;
    const memberLists = store.lists.filter((l) =>
      l.members.some((m) => m.id === userId)
    );
    res.json({ lists: memberLists });
  });

  app.get('/api/lists/:listId', (req: Request, res: Response) => {
    const list = store.lists.find((l) => l.id === req.params.listId);
    if (!list) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    res.json({ list });
  });

  app.patch('/api/lists/:listId', (req: Request, res: Response) => {
    const list = store.lists.find((l) => l.id === req.params.listId);
    if (!list) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    const title = String(req.body?.title ?? '').trim();
    if (!title) {
      res.status(400).json({ error: 'List title is required.' });
      return;
    }
    list.title = title.slice(0, 60);
    saveStore(store);
    broadcastListUpdate(list);
    res.json({ list });
  });

  app.delete('/api/lists/:listId/members/:memberId', (req: Request, res: Response) => {
    const list = store.lists.find((l) => l.id === req.params.listId);
    if (!list) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    if (list.members.length <= 1) {
      res.status(400).json({ error: 'At least one member must remain in the room.' });
      return;
    }
    list.members = list.members.filter((m) => m.id !== req.params.memberId);
    saveStore(store);
    broadcastListUpdate(list);
    res.json({ list });
  });

  // Add another shared room while already in a session
  app.post('/api/lists', (req: Request, res: Response) => {
    const title = String(req.body?.title ?? '').trim();
    const userId = String(req.body?.userId ?? '').trim() || `member-${crypto.randomUUID().slice(0, 8)}`;
    const fallbackName = String(req.body?.userName ?? '').trim();

    if (!title) {
      res.status(400).json({ error: 'List title is required.' });
      return;
    }

    let existingMember: Member | undefined;
    for (const l of store.lists) {
      const found = l.members.find((m) => m.id === userId);
      if (found) {
        existingMember = found;
        break;
      }
    }

    const code = generateUniqueCode(store);
    const creatorMember: Member = {
      id: userId,
      name: existingMember?.name || fallbackName || 'Host',
      role: 'member',
      avatarUrl: existingMember?.avatarUrl,
      online: true,
    };

    const newList: SharedList = {
      id: `list-${crypto.randomUUID().slice(0, 8)}`,
      title: title.slice(0, 60),
      code,
      members: [creatorMember],
      tasks: [],
      activePings: [],
    };
    store.lists.push(newList);
    saveStore(store);
    res.status(201).json({ list: newList });
  });

  app.post('/api/lists/:listId/tasks', (req: Request, res: Response) => {
    const list = store.lists.find((l) => l.id === req.params.listId);
    if (!list) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    const title = String(req.body?.title ?? '').trim();
    const dueTime = String(req.body?.dueTime ?? '').trim() || 'Today';
    const assigneeId = String(req.body?.assigneeId ?? '').trim();

    if (!title) {
      res.status(400).json({ error: 'Target title is required.' });
      return;
    }

    const assignee = list.members.find((m) => m.id === assigneeId) ?? list.members[0];
    const newTask: TaskItem = {
      id: `task-${crypto.randomUUID().slice(0, 8)}`,
      listId: list.id,
      title: title.slice(0, 120),
      dueTime: dueTime.slice(0, 40),
      assigneeId: assignee?.id ?? 'member-host',
      assigneeName: assignee?.name ?? 'Member',
      assigneeAvatarUrl: assignee?.avatarUrl,
      assigneeRole: assignee?.role ?? 'member',
      completed: false,
      pingCount: 0,
      createdAt: Date.now(),
    };

    list.tasks.unshift(newTask);
    saveStore(store);
    broadcastListUpdate(list);
    res.status(201).json({ task: newTask, list });
  });

  app.patch('/api/lists/:listId/tasks/:taskId', (req: Request, res: Response) => {
    const list = store.lists.find((l) => l.id === req.params.listId);
    if (!list) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    const task = list.tasks.find((t) => t.id === req.params.taskId);
    if (!task) {
      res.status(404).json({ error: 'Target not found.' });
      return;
    }

    if (typeof req.body?.completed === 'boolean') {
      task.completed = req.body.completed;
      if (task.completed) {
        task.completedAt = `Done at ${formatTimeNow()}`;
        list.activePings = list.activePings.map((p) =>
          p.taskId === task.id ? { ...p, acknowledged: true } : p
        );
      } else {
        task.completedAt = undefined;
      }
    }

    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      task.title = req.body.title.trim().slice(0, 120);
    }

    if (typeof req.body?.dueTime === 'string' && req.body.dueTime.trim()) {
      task.dueTime = req.body.dueTime.trim().slice(0, 40);
    }

    if (typeof req.body?.assigneeId === 'string' && req.body.assigneeId.trim()) {
      const nextAssignee = list.members.find((m) => m.id === req.body.assigneeId);
      if (nextAssignee) {
        task.assigneeId = nextAssignee.id;
        task.assigneeName = nextAssignee.name;
        task.assigneeAvatarUrl = nextAssignee.avatarUrl;
        task.assigneeRole = nextAssignee.role;
      }
    }

    list.activePings = list.activePings.map((p) =>
      p.taskId === task.id
        ? {
            ...p,
            taskTitle: task.title,
            taskDueTime: task.dueTime,
            targetAssigneeId: task.assigneeId,
            targetAssigneeName: task.assigneeName,
          }
        : p
    );

    saveStore(store);
    broadcastListUpdate(list);
    res.json({ task, list });
  });

  app.delete('/api/lists/:listId/tasks/:taskId', (req: Request, res: Response) => {
    const list = store.lists.find((l) => l.id === req.params.listId);
    if (!list) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    list.tasks = list.tasks.filter((t) => t.id !== req.params.taskId);
    list.activePings = list.activePings.filter((p) => p.taskId !== req.params.taskId);
    saveStore(store);
    broadcastListUpdate(list);
    res.json({ list });
  });

  app.post('/api/lists/:listId/tasks/:taskId/ping', (req: Request, res: Response) => {
    const list = store.lists.find((l) => l.id === req.params.listId);
    if (!list) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    const task = list.tasks.find((t) => t.id === req.params.taskId);
    if (!task) {
      res.status(404).json({ error: 'Target not found.' });
      return;
    }

    const senderId = String(req.body?.senderId ?? '');
    const sender = list.members.find((m) => m.id === senderId);
    const senderName = String(req.body?.senderName ?? sender?.name ?? 'Someone');
    const senderRole = sender?.role ?? 'member';
    const senderAvatarUrl = sender?.avatarUrl;

    task.pingCount += 1;
    task.lastPingedBy = senderName;
    task.lastPingedAt = 'Just now';

    const ping: PingEvent = {
      id: `ping-${crypto.randomUUID().slice(0, 8)}`,
      listId: list.id,
      taskId: task.id,
      taskTitle: task.title,
      taskDueTime: task.dueTime,
      targetAssigneeId: task.assigneeId,
      targetAssigneeName: task.assigneeName,
      senderId,
      senderName,
      senderRole,
      senderAvatarUrl,
      createdAt: Date.now(),
      timeLabel: 'Just now',
      acknowledged: false,
    };

    list.activePings = [ping, ...list.activePings].slice(0, 20);
    saveStore(store);
    broadcastListUpdate(list, ping);
    res.status(201).json({ ping, task, list });
  });

  app.post('/api/lists/:listId/pings/:pingId/ack', (req: Request, res: Response) => {
    const list = store.lists.find((l) => l.id === req.params.listId);
    if (!list) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    const ping = list.activePings.find((p) => p.id === req.params.pingId);
    if (ping) {
      ping.acknowledged = true;
      if (req.body?.markDone) {
        const task = list.tasks.find((t) => t.id === ping.taskId);
        if (task) {
          task.completed = true;
          task.completedAt = `Done at ${formatTimeNow()}`;
        }
      }
      saveStore(store);
      broadcastListUpdate(list);
    }
    res.json({ list });
  });

  app.get('/api/events/:listId', (req: Request, res: Response) => {
    const listId = req.params.listId;
    const memberId = typeof req.query.memberId === 'string' ? req.query.memberId : undefined;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    if (!sseClients.has(listId)) {
      sseClients.set(listId, new Set());
    }
    const entry: SseClientEntry = { res, memberId };
    sseClients.get(listId)!.add(entry);

    const list = store.lists.find((l) => l.id === listId);
    if (list && memberId) {
      const member = list.members.find((m) => m.id === memberId);
      if (member && !member.online) {
        member.online = true;
        broadcastListUpdate(list);
      }
    }

    const keepAlive = setInterval(() => {
      res.write(': keep-alive\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.get(listId)?.delete(entry);
      if (list && memberId && !isMemberConnected(listId, memberId)) {
        const member = list.members.find((m) => m.id === memberId);
        if (member && member.online) {
          member.online = false;
          broadcastListUpdate(list);
        }
      }
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PingPal server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
