import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  LayoutDashboard, FileText, CheckSquare, Brain, TrendingUp,
  Zap, Activity, Clock, AlertCircle, Upload, Plus, BarChart3,
  Folder, MessageSquare,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { dashboardAPI } from '../services/api';
import StatsCard from '../components/ui/StatsCard';
import { CardSkeleton } from '../components/ui/Skeleton';
import useAuthStore from '../store/authStore';
import Button from '../components/ui/Button';
import { StatusBadge, PriorityBadge } from '../components/ui/Badge';

const CHART_COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981'];

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export default function DashboardPage() {
  const { user }   = useAuthStore();
  const navigate   = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn:  () => dashboardAPI.getData().then((r) => r.data.data),
    refetchInterval: 60000,
  });

  const { data: insightsData, isLoading: insightsLoading } = useQuery({
    queryKey: ['dashboard-insights'],
    queryFn:  () => dashboardAPI.getInsights().then((r) => r.data.data),
    staleTime: 5 * 60 * 1000,
  });

  const stats = data?.stats;

  // Task breakdown for pie chart
  const taskChartData = stats ? [
    { name: 'To Do',       value: stats.tasks.todo },
    { name: 'In Progress', value: stats.tasks.inProgress },
    { name: 'Review',      value: stats.tasks.review },
    { name: 'Done',        value: stats.tasks.completed },
  ].filter((d) => d.value > 0) : [];

  const quickActions = [
    { label: 'Upload Document', icon: Upload,       to: '/documents',  color: 'bg-blue-500' },
    { label: 'New Chat',        icon: MessageSquare, to: '/chat',       color: 'bg-purple-500' },
    { label: 'Create Task',     icon: Plus,          to: '/tasks',      color: 'bg-green-500' },
    { label: 'Generate Report', icon: BarChart3,     to: '/reports',    color: 'bg-orange-500' },
  ];

  return (
    <div className="page-container">
      {/* Header */}
      <div className="page-header mb-8">
        <div>
          <h1 className="page-title">
            Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'},{' '}
            <span className="gradient-text">{user?.name?.split(' ')[0]}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Here&apos;s what&apos;s happening with your business today.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" icon={BarChart3} onClick={() => navigate('/reports')}>
            Generate Report
          </Button>
          <Button size="sm" icon={Upload} onClick={() => navigate('/documents')}>
            Upload
          </Button>
        </div>
      </div>

      {/* Health Score Banner */}
      {!isLoading && data?.healthScore !== undefined && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="card p-4 mb-6 bg-gradient-to-r from-primary-600 to-purple-700 border-0 text-white"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                <Activity className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-primary-100">Business Health Score</p>
                <p className="text-2xl font-bold">{data.healthScore}/100</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-primary-100">
                {data.healthScore >= 70 ? 'Excellent' : data.healthScore >= 50 ? 'Good' : 'Needs Attention'}
              </p>
              <div className="w-32 h-2 bg-white/20 rounded-full mt-1">
                <div
                  className="h-2 bg-white rounded-full transition-all duration-500"
                  style={{ width: `${data.healthScore}%` }}
                />
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <CardSkeleton key={i} />)
        ) : (
          <>
            <StatsCard title="Total Documents" value={stats?.documents.total || 0}
              subtitle={`${stats?.documents.thisMonth || 0} this month`}
              icon={FileText} color="blue" trend="up" trendValue="+12%" />
            <StatsCard title="Pending Tasks" value={stats?.tasks.pending || 0}
              subtitle={`${stats?.tasks.completed || 0} completed`}
              icon={CheckSquare} color="orange" />
            <StatsCard title="Storage Used" value={formatBytes(stats?.storage.used)}
              subtitle={`of ${formatBytes(stats?.storage.limit)}`}
              icon={Folder} color="purple"
              trendValue={`${stats?.storage.percentage || 0}%`} />
            <StatsCard title="AI Tokens Used" value={(stats?.aiTokens.used || 0).toLocaleString()}
              subtitle={`of ${(stats?.aiTokens.limit || 0).toLocaleString()} limit`}
              icon={Brain} color="green"
              trendValue={`${stats?.aiTokens.percentage || 0}%`} />
          </>
        )}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {quickActions.map(({ label, icon: Icon, to, color }) => (
          <Link key={to} to={to}>
            <motion.div
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
              className="card p-4 flex items-center gap-3 cursor-pointer hover:shadow-card-md transition-all"
            >
              <div className={`w-9 h-9 rounded-lg ${color} flex items-center justify-center flex-shrink-0`}>
                <Icon className="w-4 h-4 text-white" />
              </div>
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</span>
            </motion.div>
          </Link>
        ))}
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Task Distribution */}
        <div className="card p-5">
          <h3 className="section-title mb-4">Task Distribution</h3>
          {taskChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={taskChartData} cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                  dataKey="value" nameKey="name" paddingAngle={3}>
                  {taskChartData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => [v, 'Tasks']} />
                <Legend iconType="circle" iconSize={8} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center text-sm text-slate-400">
              No tasks yet
            </div>
          )}
        </div>

        {/* Recent Tasks */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="section-title">My Tasks</h3>
            <Link to="/tasks" className="text-xs text-primary-600 dark:text-primary-400 hover:underline">View all</Link>
          </div>
          <div className="space-y-3">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 animate-pulse">
                  <div className="w-2 h-2 rounded-full skeleton" />
                  <div className="flex-1 h-4 skeleton rounded" />
                </div>
              ))
            ) : data?.recentTasks?.length ? (
              data.recentTasks.map((task) => (
                <Link key={task._id} to={`/tasks`}
                  className="flex items-start gap-2 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors group">
                  <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                    task.priority === 'urgent' ? 'bg-red-500' :
                    task.priority === 'high' ? 'bg-orange-500' :
                    task.priority === 'medium' ? 'bg-yellow-500' : 'bg-blue-500'
                  }`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-700 dark:text-slate-200 truncate group-hover:text-primary-600">{task.title}</p>
                    {task.dueDate && (
                      <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        {formatDistanceToNow(new Date(task.dueDate), { addSuffix: true })}
                      </p>
                    )}
                  </div>
                  <StatusBadge status={task.status} />
                </Link>
              ))
            ) : (
              <p className="text-sm text-slate-400 text-center py-4">No tasks assigned</p>
            )}
          </div>
        </div>

        {/* AI Insights */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center">
              <Brain className="w-3.5 h-3.5 text-white" />
            </div>
            <h3 className="section-title">AI Insights</h3>
          </div>
          {insightsLoading ? (
            <div className="space-y-3 animate-pulse">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-3 skeleton rounded" style={{ width: `${70 + i * 5}%` }} />
              ))}
            </div>
          ) : (
            <div className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-[12] whitespace-pre-wrap">
              {insightsData?.insights || 'AI insights will appear here once you have more business data.'}
            </div>
          )}
        </div>
      </div>

      {/* Recent Documents */}
      <div className="card p-5 mt-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="section-title">Recent Documents</h3>
          <Link to="/documents" className="text-xs text-primary-600 dark:text-primary-400 hover:underline">View all</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700">
                {['Name', 'Type', 'Size', 'Uploaded', 'Status'].map((h) => (
                  <th key={h} className="pb-2 text-left text-xs font-medium text-slate-400 pr-4">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <td key={j} className="py-3 pr-4"><div className="h-4 skeleton rounded" /></td>
                    ))}
                  </tr>
                ))
              ) : data?.recentDocuments?.length ? (
                data.recentDocuments.map((doc) => (
                  <tr key={doc._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-3 pr-4">
                      <span className="font-medium text-slate-700 dark:text-slate-200 truncate max-w-[200px] block">
                        {doc.originalName}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="badge-gray uppercase text-[10px]">{doc.extension}</span>
                    </td>
                    <td className="py-3 pr-4 text-slate-500">{formatBytes(doc.size)}</td>
                    <td className="py-3 pr-4 text-slate-400 text-xs">
                      {formatDistanceToNow(new Date(doc.createdAt), { addSuffix: true })}
                    </td>
                    <td className="py-3"><StatusBadge status={doc.status} /></td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={5} className="py-8 text-center text-slate-400 text-sm">No documents yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
