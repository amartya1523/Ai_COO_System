import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Bell, CheckCheck, Trash2, FileText, CheckSquare,
  BarChart3, Brain, AlertCircle, Info,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { notificationsAPI } from '../services/api';
import useNotificationStore from '../store/notificationStore';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';

const TYPE_CONFIG = {
  document_processed:  { icon: FileText,    color: 'text-blue-500',   bg: 'bg-blue-50 dark:bg-blue-950/20' },
  ai_report_generated: { icon: BarChart3,   color: 'text-purple-500', bg: 'bg-purple-50 dark:bg-purple-950/20' },
  task_assigned:       { icon: CheckSquare, color: 'text-green-500',  bg: 'bg-green-50 dark:bg-green-950/20' },
  task_deadline:       { icon: AlertCircle, color: 'text-orange-500', bg: 'bg-orange-50 dark:bg-orange-950/20' },
  invoice_overdue:     { icon: AlertCircle, color: 'text-red-500',    bg: 'bg-red-50 dark:bg-red-950/20' },
  ai_insight:          { icon: Brain,       color: 'text-primary-500', bg: 'bg-primary-50 dark:bg-primary-950/20' },
  system:              { icon: Info,        color: 'text-slate-500',  bg: 'bg-slate-50 dark:bg-slate-800' },
};

export default function NotificationsPage() {
  const qc = useQueryClient();
  const { notifications, setNotifications, markRead, markAllRead } = useNotificationStore();

  const { isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsAPI.getAll({ limit: 50 }).then(({ data }) => {
      setNotifications(data.data?.notifications || []);
      return data.data;
    }),
  });

  const markReadMutation = useMutation({
    mutationFn: (ids) => notificationsAPI.markRead({ ids }),
    onSuccess: (_, ids) => markRead(ids),
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsAPI.markRead({ all: true }),
    onSuccess: markAllRead,
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => notificationsAPI.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const unread = notifications.filter((n) => !n.isRead);

  return (
    <div className="page-container max-w-3xl">
      <div className="page-header">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="text-sm text-slate-500 mt-0.5">{unread.length} unread</p>
        </div>
        {unread.length > 0 && (
          <Button variant="secondary" size="sm" icon={CheckCheck} loading={markAllMutation.isPending}
            onClick={() => markAllMutation.mutate()}>
            Mark all read
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="card p-4 animate-pulse flex items-start gap-3">
              <div className="w-10 h-10 skeleton rounded-xl flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 skeleton rounded w-3/4" />
                <div className="h-3 skeleton rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" description="You're all caught up! Notifications will appear here." />
      ) : (
        <div className="space-y-2">
          {notifications.map((notification, i) => {
            const config = TYPE_CONFIG[notification.type] || TYPE_CONFIG.system;
            const Icon = config.icon;

            return (
              <motion.div
                key={notification._id}
                initial={{ opacity: 0, x: -5 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.03 }}
                className={`card p-4 flex items-start gap-3 cursor-pointer transition-all hover:shadow-card-md group
                  ${!notification.isRead ? 'border-l-2 border-l-primary-500' : ''}`}
                onClick={() => !notification.isRead && markReadMutation.mutate([notification._id])}
              >
                <div className={`w-10 h-10 rounded-xl ${config.bg} flex items-center justify-center flex-shrink-0`}>
                  <Icon className={`w-5 h-5 ${config.color}`} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className={`text-sm font-medium ${!notification.isRead ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}>
                        {notification.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {notification.message}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {!notification.isRead && (
                        <div className="w-2 h-2 rounded-full bg-primary-500" />
                      )}
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(notification._id); }}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-red-500 transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1.5">
                    {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
