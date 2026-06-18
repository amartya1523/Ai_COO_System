import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Users, Building2, BarChart3, Shield, Activity,
  UserPlus, Mail, MoreHorizontal, CheckCircle, XCircle,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';
import { adminAPI } from '../services/api';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Input, { Select } from '../components/ui/Input';
import { CardSkeleton } from '../components/ui/Skeleton';

const TABS = [
  { id: 'overview',   label: 'Overview',     icon: BarChart3 },
  { id: 'users',      label: 'Users',        icon: Users },
  { id: 'audit',      label: 'Audit Logs',   icon: Activity },
  { id: 'organization', label: 'Organization', icon: Building2 },
];

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
}

export default function AdminPage() {
  const [tab, setTab]         = useState('overview');
  const [inviteModal, setInviteModal] = useState(false);
  const [inviteForm, setInviteForm]   = useState({ email: '', role: 'employee' });
  const qc = useQueryClient();

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => adminAPI.getUsageStats().then((r) => r.data.data),
    enabled: tab === 'overview',
  });

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => adminAPI.getUsers({ limit: 50 }).then((r) => r.data.data),
    enabled: tab === 'users',
  });

  const { data: logsData, isLoading: logsLoading } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => adminAPI.getAuditLogs({ limit: 50 }).then((r) => r.data.data),
    enabled: tab === 'audit',
  });

  const { data: orgData } = useQuery({
    queryKey: ['admin-org'],
    queryFn: () => adminAPI.getOrganization().then((r) => r.data.data),
    enabled: tab === 'organization',
  });

  const inviteMutation = useMutation({
    mutationFn: (d) => adminAPI.inviteUser(d),
    onSuccess: () => {
      toast.success(`Invitation sent to ${inviteForm.email}`);
      setInviteModal(false);
      setInviteForm({ email: '', role: 'employee' });
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: ({ id, ...d }) => adminAPI.updateUser(id, d),
    onSuccess: () => {
      toast.success('User updated');
      qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });

  const org = stats?.organization;

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Shield className="w-6 h-6 text-primary-500" />
            Admin Panel
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">Manage your organization</p>
        </div>
        {tab === 'users' && (
          <Button size="sm" icon={UserPlus} onClick={() => setInviteModal(true)}>Invite User</Button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200 dark:border-slate-700 mb-6">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors
              ${tab === id
                ? 'border-primary-600 text-primary-600 dark:text-primary-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {statsLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {Array.from({ length: 3 }).map((_, i) => <CardSkeleton key={i} />)}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                {
                  label: 'Storage Usage',
                  value: formatBytes(org?.storageUsed),
                  sub: `of ${formatBytes(org?.storageLimit)}`,
                  pct: Math.round((org?.storageUsed / org?.storageLimit) * 100),
                  color: 'bg-blue-500',
                },
                {
                  label: 'AI Tokens Used',
                  value: (org?.aiTokensUsed || 0).toLocaleString(),
                  sub: `of ${(org?.aiTokenLimit || 0).toLocaleString()}`,
                  pct: Math.round((org?.aiTokensUsed / org?.aiTokenLimit) * 100),
                  color: 'bg-purple-500',
                },
                {
                  label: 'Plan',
                  value: org?.plan?.charAt(0).toUpperCase() + org?.plan?.slice(1) || 'Free',
                  sub: 'Current subscription',
                  pct: null,
                  color: 'bg-green-500',
                },
              ].map(({ label, value, sub, pct, color }) => (
                <div key={label} className="card p-5">
                  <p className="text-sm text-slate-500 mb-1">{label}</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
                  <p className="text-xs text-slate-400 mb-3">{sub}</p>
                  {pct !== null && (
                    <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div className={`h-2 ${color} rounded-full`} style={{ width: `${Math.min(100, pct)}%` }} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Users by role */}
          {stats?.users?.length > 0 && (
            <div className="card p-5">
              <h3 className="section-title mb-4">Users by Role</h3>
              <div className="grid grid-cols-3 gap-4">
                {stats.users.map((r) => (
                  <div key={r._id} className="text-center p-4 bg-slate-50 dark:bg-slate-800 rounded-xl">
                    <p className="text-2xl font-bold text-slate-900 dark:text-white">{r.count}</p>
                    <p className="text-sm text-slate-500 capitalize mt-1">{r._id}s</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Users */}
      {tab === 'users' && (
        <div className="card overflow-hidden">
          {usersLoading ? (
            <div className="p-4 space-y-3">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-14 skeleton rounded" />)}</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                  {['User', 'Role', 'Status', 'Joined', 'Actions'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                {usersData?.users?.map((user) => (
                  <tr key={user._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold">
                          {user.name?.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium text-slate-700 dark:text-slate-200">{user.name}</p>
                          <p className="text-xs text-slate-400">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={user.role}
                        onChange={(e) => updateUserMutation.mutate({ id: user._id, role: e.target.value })}
                        className="text-xs border border-slate-200 dark:border-slate-600 rounded-lg px-2 py-1 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        <option value="admin">Admin</option>
                        <option value="manager">Manager</option>
                        <option value="employee">Employee</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`badge ${user.isActive ? 'badge-green' : 'badge-red'}`}>
                        {user.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-400 text-xs">
                      {formatDistanceToNow(new Date(user.createdAt), { addSuffix: true })}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => updateUserMutation.mutate({ id: user._id, isActive: !user.isActive })}
                        className={`text-xs font-medium px-3 py-1 rounded-lg transition-colors
                          ${user.isActive
                            ? 'text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20'
                            : 'text-green-600 hover:bg-green-50 dark:hover:bg-green-950/20'
                          }`}
                      >
                        {user.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Audit Logs */}
      {tab === 'audit' && (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                {['Action', 'Resource', 'User', 'Status', 'Time'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {logsLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>{Array.from({ length: 5 }).map((_, j) => (
                    <td key={j} className="px-4 py-3"><div className="h-4 skeleton rounded" /></td>
                  ))}</tr>
                ))
              ) : logsData?.logs?.map((log) => (
                <tr key={log._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-200">{log.action}</td>
                  <td className="px-4 py-3 text-slate-500">{log.resource}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs">{log.user?.name || 'System'}</td>
                  <td className="px-4 py-3">
                    {log.status === 'success'
                      ? <CheckCircle className="w-4 h-4 text-green-500" />
                      : <XCircle className="w-4 h-4 text-red-500" />
                    }
                  </td>
                  <td className="px-4 py-3 text-slate-400 text-xs">
                    {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Organization */}
      {tab === 'organization' && orgData && (
        <div className="card p-6 max-w-xl">
          <h3 className="section-title mb-4">Organization Details</h3>
          <div className="space-y-3 text-sm">
            {[
              { label: 'Name', value: orgData.name },
              { label: 'Industry', value: orgData.industry || 'Not set' },
              { label: 'Size', value: orgData.size || 'Not set' },
              { label: 'Owner', value: orgData.owner?.name },
              { label: 'Members', value: orgData.members?.length },
              { label: 'Plan', value: orgData.subscription?.plan },
            ].map(({ label, value }) => (
              <div key={label} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-700 last:border-0">
                <span className="text-slate-500">{label}</span>
                <span className="font-medium text-slate-900 dark:text-white capitalize">{value || '—'}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Invite Modal */}
      <Modal
        open={inviteModal}
        onClose={() => setInviteModal(false)}
        title="Invite Team Member"
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setInviteModal(false)}>Cancel</Button>
            <Button size="sm" icon={Mail} loading={inviteMutation.isPending}
              onClick={() => inviteMutation.mutate(inviteForm)}>
              Send Invite
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Email Address" type="email" value={inviteForm.email}
            onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
            placeholder="colleague@company.com" />
          <Select label="Role" value={inviteForm.role}
            onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}>
            <option value="employee">Employee</option>
            <option value="manager">Manager</option>
            <option value="admin">Admin</option>
          </Select>
        </div>
      </Modal>
    </div>
  );
}
