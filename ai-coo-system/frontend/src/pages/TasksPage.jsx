import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, CheckSquare, List, Columns, Search, Filter,
  Calendar, User, Tag, Trash2, Edit3, MessageSquare,
  Clock, AlertTriangle, Check,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';
import { tasksAPI } from '../services/api';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Input, { Textarea, Select } from '../components/ui/Input';
import { StatusBadge, PriorityBadge } from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';

const STATUS_COLUMNS = [
  { key: 'todo',        label: 'To Do',      color: 'border-slate-300 dark:border-slate-600' },
  { key: 'in_progress', label: 'In Progress', color: 'border-blue-400' },
  { key: 'review',      label: 'Review',      color: 'border-yellow-400' },
  { key: 'done',        label: 'Done',        color: 'border-green-400' },
];

function TaskCard({ task, onEdit, onDelete }) {
  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'done';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="card p-3 group hover:shadow-card-md transition-all"
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200 leading-snug flex-1">{task.title}</p>
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
          <button onClick={() => onEdit(task)} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600">
            <Edit3 className="w-3 h-3" />
          </button>
          <button onClick={() => onDelete(task._id)} className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-950/20 text-slate-400 hover:text-red-500">
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {task.description && (
        <p className="text-xs text-slate-400 mb-2 line-clamp-2">{task.description}</p>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <PriorityBadge priority={task.priority} />
        {task.labels?.slice(0, 2).map((label) => (
          <span key={label.name} className="badge-gray text-[10px]"
            style={{ backgroundColor: label.color + '20', color: label.color }}>
            {label.name}
          </span>
        ))}
      </div>

      <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-700">
        {task.dueDate && (
          <span className={`flex items-center gap-1 text-[10px] ${isOverdue ? 'text-red-500' : 'text-slate-400'}`}>
            {isOverdue ? <AlertTriangle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
            {formatDistanceToNow(new Date(task.dueDate), { addSuffix: true })}
          </span>
        )}
        {task.assignedTo?.length > 0 && (
          <div className="flex -space-x-1 ml-auto">
            {task.assignedTo.slice(0, 3).map((user, i) => (
              <div key={i} className="w-5 h-5 rounded-full bg-gradient-to-br from-primary-400 to-purple-500 border border-white dark:border-slate-800 flex items-center justify-center text-[8px] text-white font-bold">
                {(user.name || 'U').charAt(0).toUpperCase()}
              </div>
            ))}
          </div>
        )}
        {task.comments?.length > 0 && (
          <span className="flex items-center gap-0.5 text-[10px] text-slate-400">
            <MessageSquare className="w-3 h-3" />
            {task.comments.length}
          </span>
        )}
      </div>
    </motion.div>
  );
}

const EMPTY_TASK = {
  title: '', description: '', priority: 'medium', status: 'todo',
  dueDate: '', labels: [],
};

export default function TasksPage() {
  const [view, setView]           = useState('kanban');
  const [search, setSearch]       = useState('');
  const [filterStatus, setFilter] = useState('');
  const [taskModal, setTaskModal] = useState(false);
  const [editTask, setEditTask]   = useState(null);
  const [form, setForm]           = useState(EMPTY_TASK);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['tasks', { view, search, status: filterStatus }],
    queryFn: () => tasksAPI.getAll({
      view, search: search || undefined,
      status: filterStatus || undefined,
    }).then((r) => r.data.data),
  });

  const createTask = useMutation({
    mutationFn: (d) => tasksAPI.create(d),
    onSuccess: () => {
      toast.success('Task created');
      qc.invalidateQueries({ queryKey: ['tasks'] });
      setTaskModal(false);
      setForm(EMPTY_TASK);
    },
  });

  const updateTask = useMutation({
    mutationFn: ({ id, ...d }) => tasksAPI.update(id, d),
    onSuccess: () => {
      toast.success('Task updated');
      qc.invalidateQueries({ queryKey: ['tasks'] });
      setTaskModal(false);
      setEditTask(null);
    },
  });

  const deleteTask = useMutation({
    mutationFn: (id) => tasksAPI.delete(id),
    onSuccess: () => {
      toast.success('Task deleted');
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const openCreate = () => { setEditTask(null); setForm(EMPTY_TASK); setTaskModal(true); };
  const openEdit   = (task) => {
    setEditTask(task);
    setForm({
      title: task.title, description: task.description || '',
      priority: task.priority, status: task.status,
      dueDate: task.dueDate ? task.dueDate.split('T')[0] : '',
    });
    setTaskModal(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error('Task title required');
    if (editTask) {
      updateTask.mutate({ id: editTask._id, ...form });
    } else {
      createTask.mutate(form);
    }
  };

  const handleStatusChange = (taskId, newStatus) => {
    updateTask.mutate({ id: taskId, status: newStatus });
  };

  const kanbanData = view === 'kanban' ? (data || {}) : {};
  const listTasks  = view === 'list' ? (data?.tasks || []) : [];

  return (
    <div className="page-container">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Tasks</h1>
          <p className="text-sm text-slate-500 mt-0.5">Manage and track your work</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5 border border-slate-200 dark:border-slate-700 rounded-lg p-1">
            <button onClick={() => setView('kanban')} className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${view === 'kanban' ? 'bg-primary-600 text-white' : 'text-slate-500 hover:text-slate-700'}`}>
              <Columns className="w-3.5 h-3.5 inline mr-1" />Kanban
            </button>
            <button onClick={() => setView('list')} className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${view === 'list' ? 'bg-primary-600 text-white' : 'text-slate-500 hover:text-slate-700'}`}>
              <List className="w-3.5 h-3.5 inline mr-1" />List
            </button>
          </div>
          <Button size="sm" icon={Plus} onClick={openCreate}>New Task</Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks…" className="input pl-9 w-64" />
        </div>
        <select value={filterStatus} onChange={(e) => setFilter(e.target.value)} className="input w-40">
          <option value="">All statuses</option>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="review">Review</option>
          <option value="done">Done</option>
        </select>
      </div>

      {/* Kanban Board */}
      {view === 'kanban' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {STATUS_COLUMNS.map((col) => {
            const tasks = kanbanData[col.key] || [];
            return (
              <div key={col.key} className={`kanban-column border-t-2 ${col.color}`}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{col.label}</h3>
                  <span className="badge-gray">{tasks.length}</span>
                </div>
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="card p-3 mb-2 animate-pulse">
                      <div className="h-4 skeleton rounded mb-2 w-3/4" />
                      <div className="h-3 skeleton rounded w-1/2" />
                    </div>
                  ))
                ) : (
                  <AnimatePresence>
                    {tasks.length === 0 ? (
                      <div className="text-center py-8 text-xs text-slate-400">No tasks</div>
                    ) : (
                      tasks.map((task) => (
                        <div key={task._id} className="mb-2">
                          <TaskCard
                            task={task}
                            onEdit={openEdit}
                            onDelete={(id) => deleteTask.mutate(id)}
                          />
                        </div>
                      ))
                    )}
                  </AnimatePresence>
                )}
                <button
                  onClick={openCreate}
                  className="w-full mt-2 flex items-center gap-2 p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-sm"
                >
                  <Plus className="w-4 h-4" />
                  Add task
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* List View */}
      {view === 'list' && (
        <div className="card overflow-hidden">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-12 skeleton rounded" />
              ))}
            </div>
          ) : listTasks.length === 0 ? (
            <EmptyState icon={CheckSquare} title="No tasks" description="Create your first task to get started" action={openCreate} actionLabel="Create Task" />
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                  {['Task', 'Priority', 'Status', 'Assigned To', 'Due Date', ''].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                {listTasks.map((task) => (
                  <tr key={task._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-200 max-w-[300px]">
                      <p className="truncate">{task.title}</p>
                      {task.description && <p className="text-xs text-slate-400 truncate">{task.description}</p>}
                    </td>
                    <td className="px-4 py-3"><PriorityBadge priority={task.priority} /></td>
                    <td className="px-4 py-3"><StatusBadge status={task.status} /></td>
                    <td className="px-4 py-3 text-slate-500 text-xs">
                      {task.assignedTo?.map((u) => u.name).join(', ') || '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-400 text-xs">
                      {task.dueDate ? formatDistanceToNow(new Date(task.dueDate), { addSuffix: true }) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => openEdit(task)} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => deleteTask.mutate(task._id)} className="p-1.5 rounded hover:bg-red-50 text-slate-400 hover:text-red-500">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Task Modal */}
      <Modal
        open={taskModal}
        onClose={() => { setTaskModal(false); setEditTask(null); }}
        title={editTask ? 'Edit Task' : 'Create Task'}
        size="md"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => { setTaskModal(false); setEditTask(null); }}>Cancel</Button>
            <Button size="sm" loading={createTask.isPending || updateTask.isPending} onClick={handleSubmit}>
              {editTask ? 'Save Changes' : 'Create Task'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Title *"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Task title"
            required
          />
          <Textarea
            label="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Optional description"
            rows={3}
          />
          <div className="grid grid-cols-2 gap-4">
            <Select label="Priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </Select>
            <Select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="review">Review</option>
              <option value="done">Done</option>
            </Select>
          </div>
          <Input
            label="Due Date"
            type="date"
            value={form.dueDate}
            onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
          />
        </form>
      </Modal>
    </div>
  );
}
