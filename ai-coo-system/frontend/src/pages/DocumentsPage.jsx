import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload, Search, FolderOpen, FileText, Image, Table, File,
  Download, Trash2, Edit3, Tag, Clock, Eye, MoreHorizontal,
  Grid, List, RefreshCw, X, CheckCircle, AlertCircle, Loader2,
  MessageSquare,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';
import { documentsAPI } from '../services/api';
import Button from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
}

const FILE_ICONS = {
  pdf: { icon: FileText, color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-950/20' },
  docx: { icon: FileText, color: 'text-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/20' },
  doc: { icon: FileText, color: 'text-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/20' },
  xlsx: { icon: Table, color: 'text-green-500', bg: 'bg-green-50 dark:bg-green-950/20' },
  csv: { icon: Table, color: 'text-green-500', bg: 'bg-green-50 dark:bg-green-950/20' },
  txt: { icon: File, color: 'text-slate-500', bg: 'bg-slate-50 dark:bg-slate-800' },
  jpg: { icon: Image, color: 'text-purple-500', bg: 'bg-purple-50 dark:bg-purple-950/20' },
  jpeg: { icon: Image, color: 'text-purple-500', bg: 'bg-purple-50 dark:bg-purple-950/20' },
  png: { icon: Image, color: 'text-purple-500', bg: 'bg-purple-50 dark:bg-purple-950/20' },
};

function FileIcon({ extension, size = 10 }) {
  const config = FILE_ICONS[extension?.toLowerCase()] || FILE_ICONS.txt;
  const Icon = config.icon;
  return (
    <div className={`w-${size} h-${size} rounded-xl ${config.bg} flex items-center justify-center flex-shrink-0`}>
      <Icon className={`w-5 h-5 ${config.color}`} />
    </div>
  );
}

function UploadProgress({ files, onClose }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="fixed bottom-6 right-6 z-50 w-80 card p-4 shadow-card-lg"
    >
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-semibold text-slate-900 dark:text-white">Uploading Files</p>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="space-y-2">
        {files.map((f, i) => (
          <div key={i} className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">{f.name}</p>
              <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full mt-1 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${f.progress || 0}%` }}
                  className="h-1.5 bg-primary-500 rounded-full"
                />
              </div>
            </div>
            {f.progress === 100 ? (
              <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
            ) : f.error ? (
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
            ) : (
              <Loader2 className="w-4 h-4 text-primary-500 animate-spin flex-shrink-0" />
            )}
          </div>
        ))}
      </div>
    </motion.div>
  );
}

export default function DocumentsPage() {
  const [view, setView]         = useState('grid');
  const [search, setSearch]     = useState('');
  const [folder, setFolder]     = useState('/');
  const [uploadFiles, setUploadFiles] = useState([]);
  const [selected, setSelected] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const qc = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['documents', { search, folder }],
    queryFn: () => documentsAPI.getAll({ search, folder, limit: 50 }).then((r) => r.data.data),
    keepPreviousData: true,
  });

  const { data: foldersData } = useQuery({
    queryKey: ['document-folders'],
    queryFn: () => documentsAPI.getFolders().then((r) => r.data.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => documentsAPI.delete(id),
    onSuccess: () => {
      toast.success('Document deleted');
      qc.invalidateQueries({ queryKey: ['documents'] });
      setDeleteTarget(null);
    },
  });

  const onDrop = useCallback(async (acceptedFiles) => {
    if (!acceptedFiles.length) return;

    const progressFiles = acceptedFiles.map((f) => ({ name: f.name, progress: 0 }));
    setUploadFiles(progressFiles);

    const formData = new FormData();
    acceptedFiles.forEach((f) => formData.append('files', f));

    try {
      await documentsAPI.upload(formData, (progress) => {
        setUploadFiles((prev) => prev.map((f) => ({ ...f, progress })));
      });
      toast.success(`${acceptedFiles.length} file(s) uploaded`);
      qc.invalidateQueries({ queryKey: ['documents'] });
      setTimeout(() => setUploadFiles([]), 2000);
    } catch {
      setUploadFiles((prev) => prev.map((f) => ({ ...f, error: true })));
    }
  }, [qc]);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop, noClick: true, noKeyboard: true,
    accept: {
      'application/pdf': [], 'application/msword': [],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [],
      'application/vnd.ms-excel': [],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': [],
      'text/csv': [], 'text/plain': [],
      'image/*': [],
    },
  });

  const handleDownload = async (doc) => {
    try {
      const { data } = await documentsAPI.download(doc._id);
      window.open(data.data.downloadUrl, '_blank');
    } catch {
      toast.error('Download failed');
    }
  };

  const documents = data?.documents || [];
  const folders   = foldersData?.folders || [];

  return (
    <div className="page-container" {...getRootProps()}>
      <input {...getInputProps()} />

      {/* Drag overlay */}
      <AnimatePresence>
        {isDragActive && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-primary-500/10 border-4 border-dashed border-primary-500 flex items-center justify-center backdrop-blur-sm"
          >
            <div className="text-center">
              <Upload className="w-16 h-16 text-primary-500 mx-auto mb-4" />
              <p className="text-xl font-bold text-primary-600 dark:text-primary-400">Drop files to upload</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Documents</h1>
          <p className="text-sm text-slate-500 mt-0.5">{documents.length} files</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={refetch}>Refresh</Button>
          <Button size="sm" icon={Upload} onClick={open}>Upload Files</Button>
        </div>
      </div>

      <div className="flex gap-6">
        {/* Sidebar folders */}
        <div className="hidden lg:block w-48 flex-shrink-0">
          <div className="card p-3">
            <p className="text-xs font-semibold uppercase text-slate-400 tracking-wider mb-2 px-2">Folders</p>
            {[{ label: 'All Files', path: '/' }, ...folders.map((f) => ({ label: f === '/' ? 'Root' : f, path: f }))].map(({ label, path }) => (
              <button
                key={path}
                onClick={() => setFolder(path)}
                className={`flex items-center gap-2 w-full px-2 py-1.5 rounded-lg text-sm transition-colors ${
                  folder === path
                    ? 'bg-primary-50 dark:bg-primary-950/30 text-primary-700 dark:text-primary-300 font-medium'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <FolderOpen className="w-4 h-4 flex-shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Main area */}
        <div className="flex-1 min-w-0">
          {/* Toolbar */}
          <div className="flex items-center gap-3 mb-4">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search documents…"
                className="input pl-9"
              />
            </div>
            <div className="ml-auto flex gap-1.5">
              <button onClick={() => setView('grid')} className={`p-2 rounded-lg transition-colors ${view === 'grid' ? 'bg-primary-100 dark:bg-primary-950/30 text-primary-600' : 'text-slate-400 hover:text-slate-600'}`}>
                <Grid className="w-4 h-4" />
              </button>
              <button onClick={() => setView('list')} className={`p-2 rounded-lg transition-colors ${view === 'list' ? 'bg-primary-100 dark:bg-primary-950/30 text-primary-600' : 'text-slate-400 hover:text-slate-600'}`}>
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Content */}
          {isLoading ? (
            <div className={view === 'grid' ? 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4' : 'space-y-2'}>
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="card p-4 animate-pulse">
                  <div className="w-10 h-10 skeleton rounded-xl mb-3" />
                  <div className="h-4 skeleton rounded w-3/4 mb-1" />
                  <div className="h-3 skeleton rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : documents.length === 0 ? (
            <EmptyState
              icon={FolderOpen}
              title="No documents yet"
              description="Upload documents to get started. Drag & drop files anywhere on the page."
              action={open}
              actionLabel="Upload your first file"
            />
          ) : view === 'grid' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
              {documents.map((doc) => (
                <motion.div
                  key={doc._id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="card p-4 group hover:shadow-card-md transition-all cursor-pointer"
                >
                  <div className="flex items-start justify-between mb-3">
                    <FileIcon extension={doc.extension} />
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                      <button onClick={() => handleDownload(doc)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600">
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => setDeleteTarget(doc)} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 text-slate-400 hover:text-red-500">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate mb-1">
                    {doc.originalName}
                  </p>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-400">{formatBytes(doc.size)}</p>
                    <StatusBadge status={doc.status} />
                  </div>
                  {doc.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {doc.tags.slice(0, 2).map((tag) => (
                        <span key={tag} className="badge-gray text-[10px]">{tag}</span>
                      ))}
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="card overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                    {['Name', 'Type', 'Size', 'Uploaded', 'Status', 'Actions'].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                  {documents.map((doc) => (
                    <tr key={doc._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <FileIcon extension={doc.extension} size={8} />
                          <span className="font-medium text-slate-700 dark:text-slate-200 truncate max-w-[200px]">
                            {doc.originalName}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="badge-gray uppercase text-[10px]">{doc.extension}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{formatBytes(doc.size)}</td>
                      <td className="px-4 py-3 text-slate-400 text-xs">
                        {formatDistanceToNow(new Date(doc.createdAt), { addSuffix: true })}
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={doc.status} /></td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button onClick={() => handleDownload(doc)} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600">
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => setDeleteTarget(doc)} className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/20 text-slate-400 hover:text-red-500">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Delete confirmation modal */}
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete Document"
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="danger" size="sm" loading={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate(deleteTarget._id)}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Are you sure you want to delete <strong>"{deleteTarget?.originalName}"</strong>? This action cannot be undone.
        </p>
      </Modal>

      {/* Upload progress */}
      {uploadFiles.length > 0 && (
        <UploadProgress files={uploadFiles} onClose={() => setUploadFiles([])} />
      )}
    </div>
  );
}
