import { useCallback, useEffect, useState } from 'react';
import { DashboardScreen } from './components/DashboardScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { WelcomeScreen } from './components/WelcomeScreen';
import type { SessionUser, SharedList } from './types';
import { extractSixDigitCode } from './utils/roomLogic';

const SESSION_KEY = 'pingpal_session_v1';

interface StoredSession {
  user: SessionUser;
  listId: string;
}

export default function App() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [activeList, setActiveList] = useState<SharedList | null>(null);
  const [lists, setLists] = useState<SharedList[]>([]);
  const [initialCode, setInitialCode] = useState<string>('');
  const [bootstrapping, setBootstrapping] = useState(true);

  useEffect(() => {
    async function restoreSession() {
      const params = new URLSearchParams(window.location.search);
      const queryCode = params.get('code');
      const pathMatch = window.location.pathname.match(/\/join\/(\d{6})/);
      const detectedCode = extractSixDigitCode(queryCode || pathMatch?.[1] || '');
      if (detectedCode) {
        setInitialCode(detectedCode);
      }

      try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as StoredSession;
          const [listRes, userListsRes] = await Promise.all([
            fetch(`/api/lists/${parsed.listId}`),
            fetch(`/api/users/${parsed.user.id}/lists`),
          ]);
          if (listRes.ok) {
            const listData = await listRes.json();
            const userListsData = userListsRes.ok ? await userListsRes.json() : { lists: [] };
            const matchesInvite = !detectedCode || listData.list?.code === detectedCode;
            const stillMember = listData.list?.members?.some(
              (m: { id: string }) => m.id === parsed.user.id
            );
            if (listData.list && matchesInvite && stillMember) {
              setUser(parsed.user);
              setActiveList(listData.list);
              setLists(
                userListsData.lists && userListsData.lists.length > 0
                  ? userListsData.lists
                  : [listData.list]
              );
            } else if (!detectedCode) {
              localStorage.removeItem(SESSION_KEY);
            }
          } else {
            localStorage.removeItem(SESSION_KEY);
          }
        }
      } catch {
        localStorage.removeItem(SESSION_KEY);
      } finally {
        setBootstrapping(false);
      }
    }
    restoreSession();
  }, []);

  const persistSession = useCallback((nextUser: SessionUser, listId: string) => {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ user: nextUser, listId }));
    } catch {
      // Ignore storage failures
    }
  }, []);

  const handleAuthenticated = useCallback(
    (payload: { user: SessionUser; list: SharedList; lists: SharedList[] }) => {
      setUser(payload.user);
      setActiveList(payload.list);
      setLists(payload.lists && payload.lists.length > 0 ? payload.lists : [payload.list]);
      persistSession(payload.user, payload.list.id);
    },
    [persistSession]
  );

  const handleSelectList = useCallback(
    (nextList: SharedList) => {
      setUser((prevUser) => {
        if (!prevUser) return prevUser;
        const updatedUser = { ...prevUser, activeListId: nextList.id };
        persistSession(updatedUser, nextList.id);
        return updatedUser;
      });
      setActiveList(nextList);
      setLists((prev) => {
        const exists = prev.some((l) => l.id === nextList.id);
        return exists ? prev.map((l) => (l.id === nextList.id ? nextList : l)) : [...prev, nextList];
      });
    },
    [persistSession]
  );

  const handleListUpdated = useCallback((updated: SharedList) => {
    setActiveList(updated);
    setLists((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
  }, []);

  const handleSignOut = useCallback(() => {
    setUser(null);
    setActiveList(null);
    setLists([]);
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore
    }
  }, []);

  if (bootstrapping) {
    return (
      <>
        <OfflineIndicator />
        <div className="min-h-screen w-full bg-crisp-white flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-[16px] bg-light-secondary flex items-center justify-center shadow-sm">
              <span
                className="material-symbols-outlined material-symbols-filled text-[24px] text-light-on-secondary"
                aria-hidden="true"
              >
                notifications_active
              </span>
            </div>
            <span className="font-label text-[14px] font-semibold text-light-on-surface-variant">
              Loading PingPal...
            </span>
          </div>
        </div>
      </>
    );
  }

  if (!user || !activeList) {
    return (
      <>
        <OfflineIndicator />
        <WelcomeScreen initialCode={initialCode} onAuthenticated={handleAuthenticated} />
      </>
    );
  }

  return (
    <>
      <OfflineIndicator />
      <DashboardScreen
        key={activeList.id}
        user={user}
        initialList={activeList}
        lists={lists}
        onSelectList={handleSelectList}
        onListUpdated={handleListUpdated}
        onSignOut={handleSignOut}
      />
    </>
  );
}
