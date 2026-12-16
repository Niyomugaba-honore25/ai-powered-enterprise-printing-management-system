import React, { useEffect, useState } from 'react';
import { LockKeyhole, ShieldCheck, PowerOff, ScrollText } from 'lucide-react';
import api from '../api';
import { RolePermission, SecurityLog, SecurityPolicy, UserSession } from '../types';
import { StatusBadge } from '../components/Badge';
import { usePreferences } from '../context/PreferencesContext';

export const SecurityControlPage: React.FC = () => {
  const { t } = usePreferences();
  const [encryption, setEncryption] = useState<Record<string, string | number>>({});
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [permissions, setPermissions] = useState<RolePermission[]>([]);
  const [policies, setPolicies] = useState<SecurityPolicy[]>([]);
  const [logs, setLogs] = useState<SecurityLog[]>([]);

  const load = async () => {
    const [eRes, sRes, permRes, polRes, lRes] = await Promise.all([
      api.get('/security/encryption-status'),
      api.get('/security/sessions'),
      api.get('/security/permissions'),
      api.get('/security/policies'),
      api.get('/security/logs'),
    ]);
    setEncryption(eRes.data);
    setSessions(sRes.data);
    setPermissions(permRes.data);
    setPolicies(polRes.data);
    setLogs(lRes.data);
  };

  useEffect(() => {
    load();
  }, []);

  const revokeSession = async (id: string) => {
    await api.post(`/security/sessions/${id}/revoke`);
    await load();
  };

  const togglePermission = async (p: RolePermission) => {
    await api.put(`/security/permissions/${p.id}`, { allowed: !p.allowed });
    await load();
  };

  const updatePolicy = async (p: SecurityPolicy, nextValue: string) => {
    await api.put(`/security/policies/${p.id}`, { policyValue: nextValue });
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t('m5Title')}</h1>
        <p className="text-sm text-slate-500">{t('m5Sub')}</p>
      </div>

      {/* Encryption Status */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="card p-4 border-emerald-200 bg-emerald-50/40">
          <div className="text-xs text-slate-500 flex items-center gap-1.5"><LockKeyhole className="w-3.5 h-3.5 text-emerald-600" /> Document Encryption</div>
          <div className="text-sm font-bold text-emerald-800 mt-1">{encryption.documentContentEncryption}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">Password Hashing</div>
          <div className="text-sm font-bold text-slate-900 mt-1">{encryption.passwordHashing}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">Session Token Guard</div>
          <div className="text-sm font-bold text-slate-900 mt-1">{encryption.transportToken}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs text-slate-500">Active Sessions</div>
          <div className="text-sm font-bold text-indigo-700 mt-1">{encryption.activeSessionsCount} Online</div>
        </div>
      </div>

      {/* Active Sessions */}
      <div className="card p-6">
        <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-indigo-600" /> {t('activeSessions')}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2 pr-4">User</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">IP Address</th>
                <th className="py-2 pr-4">Created</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sessions.slice(0, 12).map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">{s.user.fullName} ({s.user.username})</td>
                  <td className="py-2.5 pr-4 font-mono">{s.user.role}</td>
                  <td className="py-2.5 pr-4">{s.ipAddress}</td>
                  <td className="py-2.5 pr-4">{new Date(s.createdAt).toLocaleString()}</td>
                  <td className="py-2.5 pr-4">
                    <StatusBadge value={s.revoked ? 'CANCELLED' : 'ACTIVE'} />
                  </td>
                  <td className="py-2.5">
                    {!s.revoked && (
                      <button onClick={() => revokeSession(s.id)} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 font-semibold inline-flex items-center gap-1">
                        <PowerOff className="w-3 h-3" /> Terminate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* RBAC Matrix & Policies */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">{t('rbacMatrix')}</h2>
          {permissions.map((p) => (
            <div key={p.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-200 text-xs">
              <div>
                <div className="font-bold text-slate-900">{p.role} → {p.permissionKey}</div>
                <div className="text-slate-500">{p.description}</div>
              </div>
              <button
                onClick={() => togglePermission(p)}
                className={`px-3 py-1 rounded-lg font-semibold ${p.allowed ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}
              >
                {p.allowed ? 'Allowed' : 'Blocked'}
              </button>
            </div>
          ))}
        </div>

        <div className="card p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">{t('secPolicies')}</h2>
          {policies.map((pol) => (
            <div key={pol.id} className="p-3 rounded-xl border border-slate-200 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">{pol.policyKey}</span>
                <span className="text-slate-400">Updated by {pol.updatedBy}</span>
              </div>
              <p className="text-slate-500">{pol.description}</p>
              <div className="flex gap-2">
                <input
                  defaultValue={pol.policyValue}
                  onBlur={(e) => {
                    if (e.target.value !== pol.policyValue) updatePolicy(pol, e.target.value);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 font-mono text-xs flex-1"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Security Logs */}
      <div className="card p-6">
        <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
          <ScrollText className="w-4 h-4 text-slate-600" /> {t('secLogs')}
        </h2>
        <div className="overflow-x-auto max-h-80">
          <table className="w-full text-xs text-left">
            <thead className="uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2 pr-4">Time</th>
                <th className="py-2 pr-4">User</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">IP</th>
                <th className="py-2">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2 pr-4 text-slate-500 whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="py-2 pr-4 font-mono">{l.username || '-'}</td>
                  <td className="py-2 pr-4 font-semibold">{l.action}</td>
                  <td className="py-2 pr-4"><StatusBadge value={l.status} /></td>
                  <td className="py-2 pr-4 font-mono">{l.ipAddress}</td>
                  <td className="py-2 text-slate-600">{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
