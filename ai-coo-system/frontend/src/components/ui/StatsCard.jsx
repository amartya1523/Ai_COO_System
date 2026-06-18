import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export default function StatsCard({ title, value, subtitle, icon: Icon, trend, trendValue, color = 'primary', loading }) {
  const colorMap = {
    primary: 'from-primary-500 to-primary-600',
    green:   'from-emerald-500 to-emerald-600',
    orange:  'from-orange-500 to-orange-600',
    purple:  'from-purple-500 to-purple-600',
    rose:    'from-rose-500 to-rose-600',
    blue:    'from-blue-500 to-blue-600',
  };

  const bgMap = {
    primary: 'bg-primary-50 dark:bg-primary-950/30',
    green:   'bg-emerald-50 dark:bg-emerald-950/30',
    orange:  'bg-orange-50 dark:bg-orange-950/30',
    purple:  'bg-purple-50 dark:bg-purple-950/30',
    rose:    'bg-rose-50 dark:bg-rose-950/30',
    blue:    'bg-blue-50 dark:bg-blue-950/30',
  };

  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus;
  const trendColor = trend === 'up' ? 'text-emerald-500' : trend === 'down' ? 'text-red-500' : 'text-slate-400';

  if (loading) {
    return (
      <div className="card p-5 animate-pulse">
        <div className="flex items-center justify-between mb-4">
          <div className="h-4 skeleton rounded w-1/3" />
          <div className="w-10 h-10 rounded-xl skeleton" />
        </div>
        <div className="h-8 skeleton rounded w-1/2 mb-1" />
        <div className="h-3 skeleton rounded w-2/3" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      className="card p-5 cursor-default"
    >
      <div className="flex items-start justify-between mb-4">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</p>
        {Icon && (
          <div className={`w-10 h-10 rounded-xl ${bgMap[color]} flex items-center justify-center flex-shrink-0`}>
            <Icon className={`w-5 h-5 bg-gradient-to-br ${colorMap[color]} bg-clip-text`} style={{ color: 'currentcolor' }} />
          </div>
        )}
      </div>

      <div className="space-y-1">
        <p className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{value}</p>
        <div className="flex items-center gap-2">
          {trendValue && (
            <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${trendColor}`}>
              <TrendIcon className="w-3 h-3" />
              {trendValue}
            </span>
          )}
          {subtitle && (
            <p className="text-xs text-slate-400 dark:text-slate-500">{subtitle}</p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
