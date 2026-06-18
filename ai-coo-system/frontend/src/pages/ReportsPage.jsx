import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  BarChart3, Plus, Loader2, Trash2, Clock, FileText,
  TrendingUp, Calendar, CheckCircle, AlertCircle, RefreshCw,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';
import { reportsAPI } from '../services/api';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { Select } from '../components/ui/Input';
import EmptyState from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/Badge';

const REPORT_TYPES = [
  { value: 'weekly',       label: 'Weekly Report',         icon: '📋' },
  { value: 'monthly',      label: 'Monthly Report',        icon: '📊' },
  { value: 'executive',    label: 'Executive Summary',     icon: '💼' },
  { value: 'ai_insights',  label: 'AI Business Insights',  icon: '🤖' },
  { value: 'financial',    label: 'Financial Report',      icon: '💰' },
  { value: 'sales',        label: 'Sales Report',          icon: '📈' },
  { value: 'hr',           label: 'HR Report',             icon: '👥' },
];

export default function ReportsPage() {
  const [generateModal, setGenerateModal] = useState(false);
  const [viewReport, setViewReport]       = useState(null);
  const [form, setForm]                   = useState({ type: 'monthly', title: '' });
  const qc = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['reports'],
    queryFn: () => reportsAPI.getAll().then((r) => r.data.data),
    refetchInterval: 30000,
  });

  const generate = useMutation({
    mutationFn: (d) => reportsAPI.generate(d),
    onSuccess: () => {
      toast.success('Report generation started. You\'ll be notified when ready.');
      qc.invalidateQueries({ queryKey: ['reports'] });
      setGenerateModal(false);
      setForm({ type: 'monthly', title: '' });
    },
  });

  const deleteReport = useMutation({
    mutationFn: (id) => reportsAPI.delete(id),
    onSuccess: () => {
      toast.success('Report archived');
      qc.invalidateQueries({ queryKey: ['reports'] });
    },
  });

  const reports = data?.reports || [];

  const statusIcon = (status) => {
    if (status === 'ready')      return <CheckCircle className="w-4 h-4 text-green-500" />;
    if (status === 'failed')     return <AlertCircle className="w-4 h-4 text-red-500" />;
    return <Loader2 className="w-4 h-4 text-primary-500 animate-spin" />;
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="text-sm text-slate-500 mt-0.5">AI-generated business intelligence</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={refetch}>Refresh</Button>
          <Button size="sm" icon={Plus} onClick={() => setGenerateModal(true)}>Generate Report</Button>
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {REPORT_TYPES.slice(0, 4).map(({ value, label, icon }) => (
          <button
            key={value}
            onClick={() => { setForm({ type: value, title: label }); setGenerateModal(true); }}
            className="card p-4 flex flex-col items-center gap-2 hover:shadow-card-md transition-all cursor-pointer group"
          >
            <span className="text-2xl">{icon}</span>
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 text-center">{label}</span>
          </button>
        ))}
      </div>

      {/* Reports list */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="card p-5 animate-pulse flex items-center gap-4">
              <div className="w-10 h-10 skeleton rounded-xl" />
              <div className="flex-1 space-y-2">
                <div className="h-4 skeleton rounded w-1/3" />
                <div className="h-3 skeleton rounded w-1/4" />
              </div>
            </div>
          ))}
        </div>
      ) : reports.length === 0 ? (
        <EmptyState icon={BarChart3} title="No reports yet" description="Generate your first AI-powered business report"
          action={() => setGenerateModal(true)} actionLabel="Generate Report" />
      ) : (
        <div className="space-y-3">
          {reports.map((report, i) => (
            <motion.div
              key={report._id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              className="card p-4 hover:shadow-card-md transition-all group"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/30 flex items-center justify-center text-xl flex-shrink-0">
                    {REPORT_TYPES.find((t) => t.value === report.type)?.icon || '📄'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {statusIcon(report.status)}
                      <h3 className="font-semibold text-slate-900 dark:text-white truncate">{report.title}</h3>
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="badge-gray capitalize text-[10px]">{report.type?.replace('_', ' ')}</span>
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDistanceToNow(new Date(report.createdAt), { addSuffix: true })}
                      </span>
                      {report.tokensUsed && (
                        <span className="text-xs text-slate-400">{report.tokensUsed.toLocaleString()} tokens</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                  {report.status === 'ready' && (
                    <Button variant="ghost" size="sm" onClick={() => setViewReport(report)}>
                      View
                    </Button>
                  )}
                  <button
                    onClick={() => deleteReport.mutate(report._id)}
                    className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Report preview */}
              {report.status === 'ready' && report.content?.summary && (
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400 line-clamp-2 pl-13">
                  {report.content.summary.substring(0, 200)}…
                </p>
              )}
              {report.status === 'generating' && (
                <div className="mt-3 flex items-center gap-2 text-sm text-slate-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  AI is generating your report…
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* Generate Modal */}
      <Modal
        open={generateModal}
        onClose={() => setGenerateModal(false)}
        title="Generate Report"
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setGenerateModal(false)}>Cancel</Button>
            <Button size="sm" loading={generate.isPending} icon={BarChart3}
              onClick={() => generate.mutate(form)}>
              Generate
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select label="Report Type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {REPORT_TYPES.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
          <div>
            <label className="label">Custom Title (optional)</label>
            <input
              className="input"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={REPORT_TYPES.find((t) => t.value === form.type)?.label}
            />
          </div>
        </div>
      </Modal>

      {/* View Report Modal */}
      <Modal
        open={!!viewReport}
        onClose={() => setViewReport(null)}
        title={viewReport?.title || 'Report'}
        size="xl"
      >
        {viewReport?.content?.summary && (
          <div
            className="ai-response"
            dangerouslySetInnerHTML={{
              __html: viewReport.content.summary
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(/^#{1,3} (.+)$/gm, '<p class="font-semibold text-slate-900 dark:text-white text-base mt-4 mb-1">$1</p>')
                .replace(/^- (.+)$/gm, '<li class="ml-4 list-disc">$1</li>')
                .replace(/\n/g, '<br/>'),
            }}
          />
        )}
      </Modal>
    </div>
  );
}
