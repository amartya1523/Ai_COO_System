import { Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { motion } from 'framer-motion';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import useUIStore from '../../store/uiStore';
import useAuthStore from '../../store/authStore';
import { initSocket } from '../../services/socket';
import useNotificationStore from '../../store/notificationStore';
import { notificationsAPI } from '../../services/api';

const PAGE_TITLES = {
  '/dashboard':     'Dashboard',
  '/documents':     'Documents',
  '/chat':          'AI Chat',
  '/tasks':         'Tasks',
  '/agents':        'AI Agents',
  '/email':         'Email Generator',
  '/reports':       'Reports',
  '/search':        'Search',
  '/notifications': 'Notifications',
  '/settings':      'Settings',
  '/admin':         'Admin Panel',
};

export default function AppLayout() {
  const location = useLocation();
  const { sidebarCollapsed } = useUIStore();
  const { user }             = useAuthStore();
  const { addNotification, setNotifications, setUnreadCount } = useNotificationStore();

  const title = PAGE_TITLES[location.pathname] ||
    Object.entries(PAGE_TITLES).find(([k]) => location.pathname.startsWith(k))?.[1] || '';

  // Initialize Socket.IO and load notifications
  useEffect(() => {
    if (!user) return;

    const socket = initSocket(user._id, user.organization?._id);
    socket.on('notification', (n) => addNotification(n));

    // Load initial notifications
    notificationsAPI.getAll({ limit: 20 }).then(({ data }) => {
      setNotifications(data.data?.notifications || []);
      setUnreadCount(data.data?.unreadCount || 0);
    }).catch(() => {});

    return () => socket?.off('notification');
  }, [user]);

  const sidebarWidth = sidebarCollapsed ? 72 : 260;

  return (
    <div className="min-h-screen bg-surface-50 dark:bg-surface-950">
      <Sidebar />

      {/* Main content area */}
      <div
        className="transition-all duration-300 ease-in-out"
        style={{ marginLeft: sidebarWidth }}
      >
        <Topbar title={title} />

        {/* Page content */}
        <main className="pt-16 min-h-screen">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
