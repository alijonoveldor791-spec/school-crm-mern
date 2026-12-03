import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import AppShell from './components/layout/AppShell';
import { AlertBanner, LoadingSkeleton } from './components/ui/Primitives';
import BranchesPage from './pages/BranchesPage';
import DashboardPage from './pages/DashboardPage';
import EntriesPage from './pages/EntriesPage';
import GroupsPage from './pages/GroupsPage';
import ImportPage from './pages/ImportPage';
import LoginPage from './pages/LoginPage';
import PaymentsPage from './pages/PaymentsPage';
import StudentsPage from './pages/StudentsPage';
import TeachersPayrollPage from './pages/TeachersPayrollPage';
import { api } from './utils/api';

const EMPTY_DATA = {
  branches: [],
  students: [],
  bills: [],
  entries: [],
  groups: [],
  charges: [],
  teachers: [],
  salaries: []
};

function App() {
  const [me, setMe] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [page, setPage] = useState('Dashboard');
  const [data, setData] = useState(EMPTY_DATA);
  const [loading, setLoading] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');
  const [activeBranch, setActiveBranch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [preselectedStudent, setPreselectedStudent] = useState(null);
  const [offline, setOffline] = useState(() => !navigator.onLine);
  const [dark, setDark] = useState(() => localStorage.getItem('etirof-theme') === 'dark');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('etirof-theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const user = await api('me');
      setMe(user);
      const keys = ['branches', 'students', 'bills', 'entries', 'groups', 'charges', 'teachers', 'salaries'];
      const entries = await Promise.all(keys.map(async (k) => [k, await api(k)]));
      setData(Object.fromEntries(entries));
      setErr('');
    } catch (e) {
      setMe(null);
      if (e.message && e.message !== 'Kirish talab qilinadi') setErr(e.message);
    } finally {
      setLoading(false);
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setErr('');
    setLoginBusy(true);
    try {
      await api('login', Object.fromEntries(new FormData(e.target)));
      e.target.reset();
      await loadAll();
    } catch (error) {
      setErr(error.message);
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api('logout', {});
    } catch {
      // ignore
    }
    setMe(null);
    setData(EMPTY_DATA);
    setActiveBranch('');
    setErr('');
    setNotice('');
  };

  const submitForm = async (e, path, extra = {}) => {
    e.preventDefault();
    setErr('');
    setNotice('');
    try {
      await api(path, { ...Object.fromEntries(new FormData(e.target)), ...extra });
      e.target.reset();
      await loadAll();
      setNotice('Ma’lumot saqlandi.');
    } catch (error) {
      setErr(error.message);
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1524] p-6">
        <div className="w-full max-w-md bg-white dark:bg-[#101E33] rounded-2xl border border-slate-200 dark:border-slate-800">
          <LoadingSkeleton rows={4} />
        </div>
      </div>
    );
  }

  if (!me) {
    return (
      <LoginPage
        onSubmit={handleLogin}
        error={err}
        loading={loginBusy}
        dark={dark}
        onToggleDark={() => setDark((d) => !d)}
      />
    );
  }

  return (
    <AppShell
      me={me}
      page={page}
      onNavigate={(p) => {
        setPage(p);
        setErr('');
        setNotice('');
      }}
      branches={data.branches}
      activeBranch={activeBranch}
      onBranchChange={setActiveBranch}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      dark={dark}
      onToggleDark={() => setDark((d) => !d)}
      offline={offline}
      onLogout={handleLogout}
    >
      {err && <AlertBanner type="error" message={err} onClose={() => setErr('')} />}
      {notice && <AlertBanner type="success" message={notice} onClose={() => setNotice('')} />}

      {loading && !data.branches.length && !data.students.length ? (
        <div className="bg-white dark:bg-[#101E33] border border-slate-200 dark:border-slate-800 rounded-xl">
          <LoadingSkeleton rows={6} />
        </div>
      ) : (
        <>
          {page === 'Dashboard' && (
            <DashboardPage me={me} data={data} activeBranch={activeBranch} onNavigate={setPage} />
          )}
          {page === 'Filiallar' && (
            <BranchesPage me={me} data={data} submitForm={submitForm} offline={offline} />
          )}
          {page === 'O‘quvchilar' && (
            <StudentsPage
              data={data}
              activeBranch={activeBranch}
              globalSearch={searchQuery}
              submitForm={submitForm}
              offline={offline}
              onPayStudent={(st) => {
                setPreselectedStudent(st);
                setPage('To‘lovlar');
              }}
            />
          )}
          {page === 'Guruhlar' && (
            <GroupsPage data={data} activeBranch={activeBranch} submitForm={submitForm} offline={offline} />
          )}
          {page === 'Excel import' && (
            <ImportPage
              data={data}
              activeBranch={activeBranch}
              onImported={loadAll}
              onError={setErr}
              offline={offline}
            />
          )}
          {page === 'To‘lovlar' && (
            <PaymentsPage
              data={data}
              activeBranch={activeBranch}
              preselectedStudent={preselectedStudent}
              onClearPreselected={() => setPreselectedStudent(null)}
              onRefresh={loadAll}
              submitForm={submitForm}
              onError={setErr}
              offline={offline}
            />
          )}
          {page === 'Kirim-chiqim' && (
            <EntriesPage
              data={data}
              activeBranch={activeBranch}
              globalSearch={searchQuery}
              submitForm={submitForm}
              offline={offline}
            />
          )}
          {page === 'O‘qituvchilar' && (
            <TeachersPayrollPage data={data} activeBranch={activeBranch} submitForm={submitForm} offline={offline} />
          )}
        </>
      )}
    </AppShell>
  );
}

createRoot(document.getElementById('root')).render(<App />);
