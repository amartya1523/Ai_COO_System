import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bot, Loader2, Send, Copy, Check, Download,
  ChevronRight, Sparkles, ArrowLeft, FileText,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { agentsAPI } from '../services/api';
import Button from '../components/ui/Button';
import { Textarea, Select } from '../components/ui/Input';

const AGENTS = [
  {
    type: 'finance', icon: '💰', name: 'Finance Agent',
    description: 'Analyze expenses, detect anomalies, generate financial summaries',
    color: 'from-green-500 to-emerald-600',
    tasks: ['Expense Analysis', 'Anomaly Detection', 'Financial Summary', 'Invoice Processing'],
    placeholder: 'e.g., Analyze the expenses in Q3 report and identify unusual patterns',
  },
  {
    type: 'sales', icon: '📈', name: 'Sales Agent',
    description: 'Analyze trends, suggest improvements, forecast growth',
    color: 'from-blue-500 to-indigo-600',
    tasks: ['Sales Analysis', 'Growth Forecast', 'Pipeline Review', 'Performance Report'],
    placeholder: 'e.g., Analyze our sales data and predict next quarter revenue',
  },
  {
    type: 'hr', icon: '👥', name: 'HR Agent',
    description: 'Summarize resumes, draft offer letters, generate HR emails',
    color: 'from-purple-500 to-violet-600',
    tasks: ['Resume Review', 'Offer Letter', 'HR Email', 'Performance Review'],
    placeholder: 'e.g., Summarize the candidate resume and assess their fit for a senior developer role',
  },
  {
    type: 'legal', icon: '⚖️', name: 'Legal Agent',
    description: 'Explain contracts, highlight risky clauses, summarize agreements',
    color: 'from-red-500 to-rose-600',
    tasks: ['Contract Review', 'Risk Assessment', 'Agreement Summary', 'Clause Extraction'],
    placeholder: 'e.g., Review this NDA and highlight any unusual or risky clauses',
  },
  {
    type: 'marketing', icon: '📣', name: 'Marketing Agent',
    description: 'Generate blogs, write ad copy, create social media posts',
    color: 'from-pink-500 to-fuchsia-600',
    tasks: ['Blog Post', 'Ad Copy', 'Social Media', 'Email Campaign'],
    placeholder: 'e.g., Write a LinkedIn post about our new AI product launch',
  },
  {
    type: 'operations', icon: '⚙️', name: 'Operations Agent',
    description: 'Suggest workflow optimizations, recommend automations',
    color: 'from-orange-500 to-amber-600',
    tasks: ['Process Review', 'Automation Ideas', 'Workflow Optimization', 'Resource Planning'],
    placeholder: 'e.g., Review our onboarding process and suggest improvements',
  },
];

export default function AgentsPage() {
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [task, setTask]   = useState('');
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  const execute = useMutation({
    mutationFn: ({ type, task }) => agentsAPI.execute(type, { task }),
    onSuccess: ({ data }) => setResult(data.data),
    onError: () => toast.error('Agent execution failed'),
  });

  const handleExecute = () => {
    if (!task.trim()) return toast.error('Please describe what you want the agent to do');
    execute.mutate({ type: selectedAgent.type, task });
  };

  const copyResult = () => {
    navigator.clipboard.writeText(result?.result || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success('Copied to clipboard');
  };

  if (selectedAgent) {
    return (
      <div className="page-container max-w-4xl">
        <button onClick={() => { setSelectedAgent(null); setResult(null); setTask(''); }}
          className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 mb-6">
          <ArrowLeft className="w-4 h-4" />
          Back to Agents
        </button>

        {/* Agent Header */}
        <div className={`card p-6 mb-6 bg-gradient-to-r ${selectedAgent.color} border-0 text-white`}>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center text-3xl">
              {selectedAgent.icon}
            </div>
            <div>
              <h1 className="text-xl font-bold">{selectedAgent.name}</h1>
              <p className="text-white/80 text-sm">{selectedAgent.description}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-4">
            {selectedAgent.tasks.map((t) => (
              <span key={t} className="px-3 py-1 rounded-full bg-white/20 text-white text-xs font-medium">{t}</span>
            ))}
          </div>
        </div>

        {/* Quick task buttons */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          {selectedAgent.tasks.map((t) => (
            <button
              key={t}
              onClick={() => setTask(`Please perform a ${t.toLowerCase()} and provide detailed insights.`)}
              className="text-left p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-primary-300 hover:bg-primary-50 dark:hover:bg-primary-950/20 text-sm text-slate-600 dark:text-slate-300 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5 text-primary-500 mb-1" />
              {t}
            </button>
          ))}
        </div>

        {/* Task input */}
        <div className="card p-5 mb-4">
          <Textarea
            label="Describe your task"
            value={task}
            onChange={(e) => setTask(e.target.value)}
            placeholder={selectedAgent.placeholder}
            rows={4}
          />
          <div className="mt-3 flex justify-end">
            <Button loading={execute.isPending} icon={Send} onClick={handleExecute}>
              Execute Agent
            </Button>
          </div>
        </div>

        {/* Result */}
        <AnimatePresence>
          {result && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="card p-5"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{selectedAgent.icon}</span>
                  <h3 className="font-semibold text-slate-900 dark:text-white">Agent Response</h3>
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" icon={copied ? Check : Copy} onClick={copyResult}>
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                </div>
              </div>
              <div
                className="ai-response bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4"
                dangerouslySetInnerHTML={{
                  __html: (result.result || '')
                    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                    .replace(/^#{1,3} (.+)$/gm, '<p class="font-semibold text-slate-900 dark:text-white text-base mt-3 mb-1">$1</p>')
                    .replace(/^- (.+)$/gm, '<li class="ml-4 list-disc">$1</li>')
                    .replace(/\n/g, '<br/>'),
                }}
              />
              {result.citations?.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700">
                  <p className="text-xs font-medium text-slate-500 mb-2">Sources</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.citations.map((c, i) => (
                      <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary-50 dark:bg-primary-950/30 text-primary-600 text-[10px] font-medium">
                        <FileText className="w-2.5 h-2.5" />
                        {c.documentName}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <p className="text-[10px] text-slate-400 mt-2">
                {result.tokensUsed?.toLocaleString()} tokens · {result.model}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">AI Agents</h1>
          <p className="text-sm text-slate-500 mt-0.5">Specialized AI agents for every business function</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
        {AGENTS.map((agent, i) => (
          <motion.div
            key={agent.type}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07 }}
            whileHover={{ y: -3 }}
            onClick={() => setSelectedAgent(agent)}
            className="card p-5 cursor-pointer hover:shadow-card-lg transition-all group"
          >
            <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${agent.color} flex items-center justify-center text-2xl mb-4 shadow-sm`}>
              {agent.icon}
            </div>
            <h3 className="font-semibold text-slate-900 dark:text-white mb-1">{agent.name}</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">{agent.description}</p>
            <div className="flex flex-wrap gap-1.5">
              {agent.tasks.map((t) => (
                <span key={t} className="badge-gray text-[10px]">{t}</span>
              ))}
            </div>
            <div className="flex items-center gap-1 mt-4 text-primary-600 dark:text-primary-400 text-sm font-medium">
              Use Agent <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
