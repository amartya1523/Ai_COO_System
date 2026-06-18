import { NavLink, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, FileText, MessageSquare, CheckSquare, Bot,
  BarChart3, Search, Bell, Settings, ChevronLeft, Zap,
  Users, Building2, Brain, LogOut, FolderOpen, Mail,
} from 'lucide-react';
import useUIStore from '../../store/uiStore';
import useAuthStore from '../../store/authStore';
import useNotificationStore from '../../store/notificationStore';
import { authAPI } from '../../services/api';
import toast from 'react-hot-toast';

const NAV_ITEMS = [
  { section: 'Main', items: [
    { path: '/dashboard',  icon: LayoutDashboard, label: 'Dashboard' },
    { path: '/documents',  icon: FolderOpen,      label: 'Documents' },
    { path: '/chat',       icon: MessageSquare,   label: 'AI Chat' },
    { path: '/tasks',      icon: CheckSquare,     label: 'Tasks' },
  ]},
  { section: 'AI Tools', items: [
    { path: '/agents',     icon: Bot,             label: 'AI Agents' },
    { path: '/email',      icon: Mail,            label: 'Email Generator' },
    { path: '/reports',    icon: BarChart3,       label: 'Reports' },
  ]},
  { section: 'System', items: [
    { path: '/search',     icon: Search,          label: 'Search' },
    { path: '/notifications', icon: Bell,         label: 'Notifications', badge: true },
    { path: '/settings',   icon: Settings,        label: 'Settings' },
  ]},
];

export default function Sidebar() {
  const { sidebarOpen, sidebarCollapsed, toggleSidebarCollapsed } = useUIStore();
  const { user, logout } = useAuthStore();
  const { unreadCount } = useNotificationStore();

  const handleLogout = async () => {
    try {
      await authAPI.logout();
    } finally {
      logout();
      toast.success('Logged out successfully');
    }
  };

  const collapsed = sidebarCollapsed;

  return (
    <AnimatePresence>
      {sidebarOpen && (
        <motion.aside
          initial={{ x: -280 }}
          animate={{ x: 0, width: collapsed ? 72 : 260 }}
          exit={{ x: -280 }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className="fixed left-0 top-0 bottom-0 z-40 flex flex-col bg-white dark:bg-surface-900 border-r border-slate-200 dark:border-slate-700/50 overflow-hidden"
          style={{ width: collapsed ? 72 : 260 }}
        >
          {/* Logo */}
          <div className="flex items-center gap-3 px-4 h-16 border-b border-slate-200 dark:border-slate-700/50 flex-shrink-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center flex-shrink-0">
              <Brain className="w-4 h-4 text-white" />
            </div>
            {!collapsed && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="overflow-hidden">
                <p className="font-bold text-slate-900 dark:text-white text-sm leading-tight">AI COO</p>
                <p className="text-[10px] text-slate-400 leading-tight">Business OS</p>
              </motion.div>
            )}
            <button
              onClick={toggleSidebarCollapsed}
              className="ml-auto p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex-shrink-0"
            >
              <motion.div animate={{ rotate: collapsed ? 180 : 0 }} transition={{ duration: 0.2 }}>
                <ChevronLeft className="w-4 h-4" />
              </motion.div>
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
            {NAV_ITEMS.map((section) => (
              <div key={section.section}>
                {!collapsed && (
                  <p className="px-2 mb-2 text-[10px] uppercase tracking-widest font-semibold text-slate-400 dark:text-slate-500">
                    {section.section}
                  </p>
                )}
                <div className="space-y-0.5">
                  {section.items.map((item) => (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      className={({ isActive }) =>
                        isActive ? 'sidebar-link-active' : 'sidebar-link'
                      }
                      title={collapsed ? item.label : undefined}
                    >
                      <item.icon className="w-5 h-5 flex-shrink-0" />
                      {!collapsed && (
                        <span className="flex-1 text-sm">{item.label}</span>
                      )}
                      {!collapsed && item.badge && unreadCount > 0 && (
                        <span className="bg-primary-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      )}
                      {collapsed && item.badge && unreadCount > 0 && (
                        <span className="absolute top-1 right-1 w-2 h-2 bg-primary-500 rounded-full" />
                      )}
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}

            {/* Admin section */}
            {user?.role === 'admin' && (
              <div>
                {!collapsed && (
                  <p className="px-2 mb-2 text-[10px] uppercase tracking-widest font-semibold text-slate-400">Admin</p>
                )}
                <div className="space-y-0.5">
                  <NavLink
                    to="/admin"
                    className={({ isActive }) => isActive ? 'sidebar-link-active' : 'sidebar-link'}
                    title={collapsed ? 'Admin Panel' : undefined}
                  >
                    <Building2 className="w-5 h-5 flex-shrink-0" />
                    {!collapsed && <span className="text-sm">Admin Panel</span>}
                  </NavLink>
                </div>
              </div>
            )}
          </nav>

          {/* User Profile */}
          <div className="border-t border-slate-200 dark:border-slate-700/50 p-3 flex-shrink-0">
            <div className={`flex items-center gap-3 ${collapsed ? 'justify-center' : ''}`}>
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              {!collapsed && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{user?.name}</p>
                  <p className="text-xs text-slate-400 capitalize">{user?.role}</p>
                </motion.div>
              )}
              {!collapsed && (
                <button
                  onClick={handleLogout}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
