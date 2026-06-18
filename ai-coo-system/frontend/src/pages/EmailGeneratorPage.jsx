import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail, Send, Copy, Check, Loader2, Sparkles,
  RefreshCw, ChevronDown,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { agentsAPI } from '../services/api';
import Button from '../components/ui/Button';
import Input, { Textarea, Select } from '../components/ui/Input';

const EMAIL_TYPES = [
  { value: 'client',    label: 'Client Email',    icon: '🤝' },
  { value: 'reminder',  label: 'Reminder Email',  icon: '⏰' },
  { value: 'hr',        label: 'HR Email',        icon: '👥' },
  { value: 'vendor',    label: 'Vendor Email',    icon: '📦' },
  { value: 'proposal',  label: 'Proposal Email',  icon: '💼' },
  { value: 'followup',  label: 'Follow-up Email', icon: '🔄' },
];

const TONES = [
  { value: 'formal',     label: 'Formal',     desc: 'Professional business language' },
  { value: 'friendly',   label: 'Friendly',   desc: 'Warm yet professional' },
  { value: 'executive',  label: 'Executive',  desc: 'Concise, high-level' },
  { value: 'persuasive', label: 'Persuasive', desc: 'Compelling, outcome-focused' },
];

export default function EmailGeneratorPage() {
  const [form, setForm] = useState({
    type: 'client', tone: 'formal',
    recipient: '', subject: '', keyPoints: '', context: '',
  });
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  const generate = useMutation({
    mutationFn: (data) => agentsAPI.generateEmail(data),
    onSuccess: ({ data }) => setResult(data.data),
    onError: () => toast.error('Email generation failed'),
  });

  const copyEmail = () => {
    navigator.clipboard.writeText(result?.email || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success('Email copied!');
  };

  const [subjectLine, body] = result?.email?.split('---\n') || ['', ''];

  return (
    <div className="page-container max-w-5xl">
      <div className="page-header">
        <div>
          <h1 className="page-title">Email Generator</h1>
          <p className="text-sm text-slate-500 mt-0.5">AI-powered professional email drafting</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Panel */}
        <div className="space-y-4">
          {/* Email type */}
          <div className="card p-4">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3">Email Type</p>
            <div className="grid grid-cols-3 gap-2">
              {EMAIL_TYPES.map(({ value, label, icon }) => (
                <button
                  key={value}
                  onClick={() => setForm({ ...form, type: value })}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-xs font-medium
                    ${form.type === value
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/30 text-primary-700 dark:text-primary-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-slate-300'
                    }`}
                >
                  <span className="text-lg">{icon}</span>
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Tone */}
          <div className="card p-4">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3">Tone</p>
            <div className="grid grid-cols-2 gap-2">
              {TONES.map(({ value, label, desc }) => (
                <button
                  key={value}
                  onClick={() => setForm({ ...form, tone: value })}
                  className={`text-left p-3 rounded-xl border-2 transition-all
                    ${form.tone === value
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/30'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                >
                  <p className={`text-sm font-medium ${form.tone === value ? 'text-primary-700 dark:text-primary-300' : 'text-slate-700 dark:text-slate-200'}`}>{label}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Details */}
          <div className="card p-4 space-y-3">
            <Input
              label="Recipient Name / Role"
              value={form.recipient}
              onChange={(e) => setForm({ ...form, recipient: e.target.value })}
              placeholder="e.g., Mr. Johnson, Procurement Manager"
            />
            <Input
              label="Subject (optional)"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="AI will generate if blank"
            />
            <Textarea
              label="Key Points to Include"
              value={form.keyPoints}
              onChange={(e) => setForm({ ...form, keyPoints: e.target.value })}
              placeholder="• Invoice #INV-001 overdue by 30 days&#10;• Request payment by Friday&#10;• Offer payment plan option"
              rows={4}
            />
            <Textarea
              label="Additional Context"
              value={form.context}
              onChange={(e) => setForm({ ...form, context: e.target.value })}
              placeholder="Any background info, company name, relationship history, etc."
              rows={2}
            />
          </div>

          <Button
            className="w-full"
            icon={Sparkles}
            loading={generate.isPending}
            onClick={() => generate.mutate(form)}
          >
            Generate Email
          </Button>
        </div>

        {/* Output Panel */}
        <div>
          <AnimatePresence>
            {result ? (
              <motion.div
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                className="card p-5"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-primary-500" />
                    <h3 className="font-semibold text-slate-900 dark:text-white">Generated Email</h3>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" icon={RefreshCw}
                      onClick={() => generate.mutate(form)} loading={generate.isPending}>
                      Regenerate
                    </Button>
                    <Button variant="secondary" size="sm" icon={copied ? Check : Copy} onClick={copyEmail}>
                      {copied ? 'Copied!' : 'Copy'}
                    </Button>
                  </div>
                </div>

                {/* Subject */}
                {subjectLine && (
                  <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-3 mb-4">
                    <p className="text-xs text-slate-400 uppercase tracking-wider mb-0.5">Subject</p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {subjectLine.replace(/^Subject:\s*/i, '').trim()}
                    </p>
                  </div>
                )}

                {/* Body */}
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-700 p-4">
                  <pre className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap font-sans leading-relaxed">
                    {body?.trim() || result.email}
                  </pre>
                </div>

                <p className="text-[10px] text-slate-400 mt-3">
                  {result.tokensUsed?.toLocaleString()} tokens used
                </p>
              </motion.div>
            ) : (
              <div className="card p-8 flex flex-col items-center justify-center min-h-[400px] text-center">
                <div className="w-16 h-16 rounded-2xl bg-primary-50 dark:bg-primary-950/30 flex items-center justify-center mb-4">
                  <Mail className="w-8 h-8 text-primary-500" />
                </div>
                <h3 className="font-semibold text-slate-900 dark:text-white mb-1">Your email will appear here</h3>
                <p className="text-sm text-slate-400 max-w-xs">
                  Fill in the details on the left and click Generate Email
                </p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
