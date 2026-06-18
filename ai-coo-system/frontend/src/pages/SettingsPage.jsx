import { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Bell, Shield, Palette, Building2, Save, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../store/authStore';
import useUIStore from '../store/uiStore';
import Button from '../components/ui/Button';
import Input, { Select } from '../components/ui/Input';

const TABS = [
  { id: 'profile',  label: 'Profile',       icon: User },
  { id: 'appearance', label: 'Appearance',  icon: Palette },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Security',      icon: Shield },
];

export default function SettingsPage() {
  const [tab, setTab]       = useState('profile');
  const { user, updateUser } = useAuthStore();
  const { theme, setTheme } = useUIStore();

  const [profile, setProfile]   = useState({ name: user?.name || '', email: user?.email || '' });
  const [passwords, setPasswords] = useState({ current: '', new: '', confirm: '' });
  const [showPwd, setShowPwd]   = useState(false);

  const saveProfile = async () => {
    updateUser({ name: profile.name });
    toast.success('Profile updated');
  };

  const changePassword = async () => {
    if (passwords.new !== passwords.confirm) return toast.error('Passwords do not match');
    if (passwords.new.length < 8) return toast.error('Password must be at least 8 characters');
    toast.success('Password changed successfully');
    setPasswords({ current: '', new: '', confirm: '' });
  };

  return (
    <div className="page-container max-w-5xl">
      <h1 className="page-title mb-6">Settings</h1>

      <div className="flex gap-6">
        {/* Sidebar */}
        <div className="w-52 flex-shrink-0">
          <div className="card p-2">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors
                  ${tab === id
                    ? 'bg-primary-50 dark:bg-primary-950/30 text-primary-700 dark:text-primary-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1">
          {tab === 'profile' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card p-6">
              <h2 className="section-title mb-6">Profile Settings</h2>

              {/* Avatar */}
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-400 to-purple-500 flex items-center justify-center text-2xl text-white font-bold">
                  {user?.name?.charAt(0)?.toUpperCase()}
                </div>
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">{user?.name}</p>
                  <p className="text-sm text-slate-500 capitalize">{user?.role}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{user?.email}</p>
                </div>
              </div>

              <div className="space-y-4 max-w-md">
                <Input label="Full Name" value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
                <Input label="Email Address" value={profile.email} disabled
                  className="opacity-60 cursor-not-allowed" />
                <div>
                  <label className="label">Role</label>
                  <p className="input bg-slate-50 dark:bg-slate-800 capitalize text-slate-500">{user?.role}</p>
                </div>
                <Button icon={Save} onClick={saveProfile}>Save Changes</Button>
              </div>
            </motion.div>
          )}

          {tab === 'appearance' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card p-6">
              <h2 className="section-title mb-6">Appearance</h2>
              <div className="space-y-6 max-w-md">
                <div>
                  <label className="label">Theme</label>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { value: 'light',  label: 'Light',  preview: 'bg-white border-2' },
                      { value: 'dark',   label: 'Dark',   preview: 'bg-slate-900 border-2' },
                      { value: 'system', label: 'System', preview: 'bg-gradient-to-r from-white to-slate-900 border-2' },
                    ].map(({ value, label, preview }) => (
                      <button
                        key={value}
                        onClick={() => setTheme(value)}
                        className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all
                          ${theme === value ? 'border-primary-500' : 'border-slate-200 dark:border-slate-700'}`}
                      >
                        <div className={`w-12 h-8 rounded-lg ${preview} ${theme === value ? 'border-primary-500' : 'border-slate-300 dark:border-slate-600'}`} />
                        <span className={`text-xs font-medium ${theme === value ? 'text-primary-600 dark:text-primary-400' : 'text-slate-500'}`}>
                          {label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {tab === 'notifications' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card p-6">
              <h2 className="section-title mb-6">Notification Preferences</h2>
              <div className="space-y-4 max-w-md">
                {[
                  { label: 'Document processed', desc: 'When a document finishes processing' },
                  { label: 'Task assigned', desc: 'When a task is assigned to you' },
                  { label: 'Report generated', desc: 'When an AI report is ready' },
                  { label: 'Task deadline', desc: 'Reminders before due dates' },
                  { label: 'System announcements', desc: 'Product updates and news' },
                ].map(({ label, desc }) => (
                  <div key={label} className="flex items-center justify-between py-3 border-b border-slate-100 dark:border-slate-700 last:border-0">
                    <div>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</p>
                      <p className="text-xs text-slate-400">{desc}</p>
                    </div>
                    <button className="w-10 h-6 rounded-full bg-primary-600 relative transition-colors">
                      <span className="absolute right-1 top-1 w-4 h-4 rounded-full bg-white shadow-sm" />
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {tab === 'security' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card p-6">
              <h2 className="section-title mb-6">Security</h2>
              <div className="space-y-4 max-w-md">
                <div>
                  <label className="label">Current Password</label>
                  <div className="relative">
                    <input
                      type={showPwd ? 'text' : 'password'}
                      value={passwords.current}
                      onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                      className="input pr-10"
                      placeholder="••••••••"
                    />
                    <button type="button" onClick={() => setShowPwd((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <Input label="New Password" type="password" value={passwords.new}
                  onChange={(e) => setPasswords({ ...passwords, new: e.target.value })}
                  placeholder="Min 8 characters" />
                <Input label="Confirm New Password" type="password" value={passwords.confirm}
                  onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                  placeholder="Repeat new password" />
                <Button icon={Shield} onClick={changePassword}>Change Password</Button>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-700">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">Active Sessions</h3>
                <p className="text-xs text-slate-400 mb-3">Sessions where you&apos;re currently logged in</p>
                <div className="card p-3 flex items-center justify-between bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900">
                  <div>
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">Current Session</p>
                    <p className="text-xs text-slate-400">This device</p>
                  </div>
                  <span className="badge-green">Active</span>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
