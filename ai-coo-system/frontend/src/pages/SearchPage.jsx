import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Search, FileText, CheckSquare, BarChart3, Loader2,
  Clock, Tag,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { searchAPI } from '../services/api';
import { StatusBadge, PriorityBadge } from '../components/ui/Badge';

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const [query, setQuery]   = useState(params.get('q') || '');
  const [types, setTypes]   = useState('documents,tasks,reports');
  const navigate            = useNavigate();

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['search', query, types],
    queryFn: () => searchAPI.global({ q: query, types }).then((r) => r.data.data),
    enabled: query.trim().length >= 2,
  });

  const handleSearch = (e) => {
    const val = e.target.value;
    setQuery(val);
    setParams(val ? { q: val } : {});
  };

  const results = data?.results || {};
  const total   = data?.total || 0;

  const docCount  = results.documents?.length || 0;
  const taskCount = results.tasks?.length || 0;
  const repCount  = results.reports?.length || 0;

  return (
    <div className="page-container max-w-4xl">
      <div className="page-header">
        <h1 className="page-title">Search</h1>
      </div>

      {/* Search Input */}
      <div className="relative mb-6">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
        <input
          value={query}
          onChange={handleSearch}
          placeholder="Search documents, tasks, reports…"
          className="w-full pl-12 pr-4 py-3 text-base rounded-2xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary-500"
          autoFocus
        />
        {(isLoading || isFetching) && (
          <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary-500 animate-spin" />
        )}
      </div>

      {/* Type filters */}
      <div className="flex gap-2 mb-6">
        {[
          { value: 'documents,tasks,reports', label: 'All' },
          { value: 'documents', label: 'Documents' },
          { value: 'tasks', label: 'Tasks' },
          { value: 'reports', label: 'Reports' },
        ].map(({ value, label }) => (
          <button
            key={value}
            onClick={() => setTypes(value)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors
              ${types === value
                ? 'bg-primary-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Results */}
      {query.length >= 2 && (
        <>
          {!isLoading && (
            <p className="text-sm text-slate-400 mb-4">
              {total === 0 ? 'No results found' : `${total} result${total !== 1 ? 's' : ''} for "${query}"`}
            </p>
          )}

          {/* Documents */}
          {results.documents?.length > 0 && (
            <div className="mb-6">
              <h3 className="section-title mb-3 flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-500" />
                Documents ({docCount})
              </h3>
              <div className="space-y-2">
                {results.documents.map((doc, i) => (
                  <motion.div
                    key={doc._id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    onClick={() => navigate('/documents')}
                    className="card p-4 cursor-pointer hover:shadow-card-md transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-slate-700 dark:text-slate-200">{doc.originalName}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="badge-gray uppercase text-[10px]">{doc.extension}</span>
                          <span className="text-xs text-slate-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDistanceToNow(new Date(doc.createdAt), { addSuffix: true })}
                          </span>
                        </div>
                      </div>
                      <StatusBadge status={doc.status} />
                    </div>
                    {doc.tags?.length > 0 && (
                      <div className="flex gap-1.5 mt-2">
                        {doc.tags.map((t) => (
                          <span key={t} className="badge-blue text-[10px]">
                            <Tag className="w-2.5 h-2.5" />{t}
                          </span>
                        ))}
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* Tasks */}
          {results.tasks?.length > 0 && (
            <div className="mb-6">
              <h3 className="section-title mb-3 flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-green-500" />
                Tasks ({taskCount})
              </h3>
              <div className="space-y-2">
                {results.tasks.map((task, i) => (
                  <motion.div
                    key={task._id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    onClick={() => navigate('/tasks')}
                    className="card p-4 cursor-pointer hover:shadow-card-md transition-all"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-slate-700 dark:text-slate-200">{task.title}</p>
                        {task.description && (
                          <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{task.description}</p>
                        )}
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        <PriorityBadge priority={task.priority} />
                        <StatusBadge status={task.status} />
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* Reports */}
          {results.reports?.length > 0 && (
            <div className="mb-6">
              <h3 className="section-title mb-3 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-orange-500" />
                Reports ({repCount})
              </h3>
              <div className="space-y-2">
                {results.reports.map((report, i) => (
                  <motion.div
                    key={report._id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    onClick={() => navigate('/reports')}
                    className="card p-4 cursor-pointer hover:shadow-card-md transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-slate-700 dark:text-slate-200">{report.title}</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {report.type?.replace('_', ' ')} · {formatDistanceToNow(new Date(report.createdAt), { addSuffix: true })}
                        </p>
                      </div>
                      <StatusBadge status={report.status} />
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {total === 0 && !isLoading && query.length >= 2 && (
            <div className="text-center py-16">
              <Search className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">No results for &quot;{query}&quot;</p>
              <p className="text-sm text-slate-400">Try different keywords or check the filters</p>
            </div>
          )}
        </>
      )}

      {query.length < 2 && (
        <div className="text-center py-20">
          <Search className="w-16 h-16 text-slate-200 dark:text-slate-700 mx-auto mb-4" />
          <p className="text-slate-400">Type at least 2 characters to search</p>
        </div>
      )}
    </div>
  );
}
