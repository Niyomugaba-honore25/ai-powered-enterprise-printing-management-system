import React, { useEffect, useState } from 'react';
import { UserPlus, Building2, Upload, Shield } from 'lucide-react';
import api, { formatRwf } from '../api';
import { AuthUser, Department, Role, UserAccount } from '../types';
import { StatusBadge } from '../components/Badge';
import { usePreferences } from '../context/PreferencesContext';

export const OrgManagementPage: React.FC<{ user: AuthUser }> = ({ user }) => {
  const { t } = usePreferences();
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [activity, setActivity] = useState<Array<{ userId: number; fullName: string; role: string; departmentName: string; jobCount: number; totalPages: number; monthlyPageQuota: number; totalCost: number }>>([]);
  const [tab, setTab] = useState<'users' | 'departments' | 'activity'>('users');

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('Print@2026');
  const [role, setRole] = useState<Role>('USER');
  const [departmentId, setDepartmentId] = useState<number>(1);
  const [monthlyPageQuota, setMonthlyPageQuota] = useState(1000);

  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptBudget, setDeptBudget] = useState(400000);

  const [csvText, setCsvText] = useState('fullName,username,email,role,departmentCode\nAlice Mukamana,alice,alice@printaudit.local,USER,FIN');
  const [showCsv, setShowCsv] = useState(false);
  const [msg, setMsg] = useState('');

  const isAdmin = user.role === 'ADMIN';

  const load = async () => {
    const [uRes, dRes, aRes] = await Promise.all([
      api.get('/org/users'),
      api.get('/org/departments'),
      api.get('/org/users/activity-summary'),
    ]);
    setUsers(uRes.data);
    setDepartments(dRes.data);
    setActivity(aRes.data);
  };

  useEffect(() => {
    load();
  }, []);

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/org/users', { fullName, username, email, password, role, departmentId, monthlyPageQuota });
    setFullName(''); setUsername(''); setEmail('');
    setMsg('User created successfully.');
    await load();
  };

  const toggleStatus = async (u: UserAccount) => {
    const next = u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    await api.patch(`/org/users/${u.id}/status`, { status: next });
    await load();
  };

  const createDept = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/org/departments', { name: deptName, code: deptCode, monthlyBudget: deptBudget, alertThresholdPct: 80 });
    setDeptName(''); setDeptCode('');
    setMsg('Department created successfully.');
    await load();
  };

  const importCsv = async () => {
    const { data } = await api.post('/org/users/bulk-import', { csv: csvText });
    setMsg(`Imported ${data.imported} user(s). Errors: ${(data.errors || []).length}`);
    setShowCsv(false);
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('m7Title')}</h1>
          <p className="text-sm text-slate-500">{t('m7Sub')}</p>
        </div>
        <div className="flex gap-2">
          {(['users', 'departments', 'activity'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold capitalize ${
                tab === t ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{msg}</div>}

      {tab === 'users' && (
        <div className="space-y-6">
          {isAdmin && (
            <div className="card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2"><UserPlus className="w-4 h-4 text-indigo-600" /> {t('registerUser')}</h2>
                <button onClick={() => setShowCsv(!showCsv)} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" /> {t('bulkCsv')}
                </button>
              </div>

              {showCsv && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <textarea rows={4} value={csvText} onChange={(e) => setCsvText(e.target.value)} className="w-full p-2.5 rounded-lg border border-slate-200 font-mono text-xs" />
                  <button onClick={importCsv} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold">Run Bulk Import</button>
                </div>
              )}

              <form onSubmit={createUser} className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" required />
                <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" required />
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" required />
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" required />
                <select value={role} onChange={(e) => setRole(e.target.value as Role)} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                  <option value="USER">USER</option>
                  <option value="IT_ADMIN">IT_ADMIN</option>
                  <option value="AUDITOR">AUDITOR</option>
                  <option value="MANAGEMENT">MANAGEMENT</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
                <select value={departmentId} onChange={(e) => setDepartmentId(Number(e.target.value))} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
                <input type="number" value={monthlyPageQuota} onChange={(e) => setMonthlyPageQuota(Number(e.target.value))} placeholder={t('quotaLabel')} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold">{t('addUserBtn')}</button>
              </form>
            </div>
          )}

          <div className="card p-6 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 pr-4">Name</th>
                  <th className="py-2.5 pr-4">Username</th>
                  <th className="py-2.5 pr-4">Role</th>
                  <th className="py-2.5 pr-4">Department</th>
                  <th className="py-2.5 pr-4">Quota</th>
                  <th className="py-2.5 pr-4">Status</th>
                  {isAdmin && <th className="py-2.5">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4 font-semibold text-slate-900">{u.fullName}<div className="text-xs font-normal text-slate-500">{u.email}</div></td>
                    <td className="py-3 pr-4 font-mono text-xs">{u.username}</td>
                    <td className="py-3 pr-4"><span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md"><Shield className="w-3 h-3" /> {u.role}</span></td>
                    <td className="py-3 pr-4 text-slate-600">{u.department?.name || '-'}</td>
                    <td className="py-3 pr-4">{u.monthlyPageQuota} pgs/mo</td>
                    <td className="py-3 pr-4"><StatusBadge value={u.status} /></td>
                    {isAdmin && (
                      <td className="py-3">
                        <button onClick={() => toggleStatus(u)} className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold">
                          {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'departments' && (
        <div className="space-y-6">
          {isAdmin && (
            <form onSubmit={createDept} className="card p-6 grid grid-cols-1 md:grid-cols-4 gap-4">
              <input value={deptName} onChange={(e) => setDeptName(e.target.value)} placeholder="Department Name" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" required />
              <input value={deptCode} onChange={(e) => setDeptCode(e.target.value)} placeholder="Code (e.g. MKT)" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" required />
              <input type="number" value={deptBudget} onChange={(e) => setDeptBudget(Number(e.target.value))} placeholder="Monthly Budget (RWF)" className="px-3 py-2 rounded-xl border border-slate-200 text-sm" required />
              <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold flex items-center justify-center gap-2">
                <Building2 className="w-4 h-4" /> Add Department
              </button>
            </form>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {departments.map((d) => (
              <div key={d.id} className="card p-5 space-y-2">
                <div className="flex justify-between items-center">
                  <h3 className="font-bold text-slate-900">{d.name}</h3>
                  <span className="font-mono text-xs px-2 py-0.5 bg-slate-100 rounded">{d.code}</span>
                </div>
                <p className="text-xs text-slate-600">Monthly Budget: <strong>{formatRwf(d.monthlyBudget)}</strong></p>
                <p className="text-xs text-slate-500">Alert Threshold: {d.alertThresholdPct}% • Members: {users.filter((u) => u.department?.id === d.id).length}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <div className="card p-6 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 pr-4">Employee</th>
                <th className="py-2.5 pr-4">Department</th>
                <th className="py-2.5 pr-4">Role</th>
                <th className="py-2.5 pr-4">Jobs</th>
                <th className="py-2.5 pr-4">Pages / Quota</th>
                <th className="py-2.5">Total Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activity.map((a) => (
                <tr key={a.userId}>
                  <td className="py-3 pr-4 font-semibold text-slate-900">{a.fullName}</td>
                  <td className="py-3 pr-4 text-slate-600">{a.departmentName}</td>
                  <td className="py-3 pr-4 text-xs font-mono">{a.role}</td>
                  <td className="py-3 pr-4">{a.jobCount}</td>
                  <td className="py-3 pr-4">{a.totalPages} / {a.monthlyPageQuota}</td>
                  <td className="py-3 font-semibold">{formatRwf(a.totalCost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
