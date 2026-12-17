import React, { useMemo, useState } from 'react';
import {
  MessageSquareHeart,
  Plus,
  BadgeCheck,
  Clock,
  CheckCircle2,
  Send,
  Lock,
} from 'lucide-react';
import Modal from './Modal.jsx';
import SourceBadge from './SourceBadge.jsx';
import { apiFetch } from '../api.js';
import { timeAgo } from '../utils.js';
import { useT } from '../i18n.js';

export default function ExpertView({
  lang = 'en',
  questions,
  setQuestions,
  user,
  onOpenAuth,
  onToast,
  onRefreshStats,
}) {
  const t = useT(lang);
  const [filter, setFilter] = useState('all');
  const [showAsk, setShowAsk] = useState(false);
  const [askForm, setAskForm] = useState({
    crop: 'Paddy',
    urgency: 'Normal',
    subject: '',
    details: '',
    askedBy: '',
    village: '',
  });
  const [answeringId, setAnsweringId] = useState(null);
  const [answerText, setAnswerText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filtered = useMemo(() => {
    if (filter === 'all') return questions;
    return questions.filter((q) => q.status === filter);
  }, [questions, filter]);

  const handleAsk = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data = await apiFetch('/api/questions', { method: 'POST', body: askForm });
      setQuestions((prev) => [data.question, ...prev]);
      setShowAsk(false);
      setAskForm({ crop: 'Paddy', urgency: 'Normal', subject: '', details: '', askedBy: '', village: '' });
      onRefreshStats();
      onToast('Question sent to the agri-expert desk!');
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAnswer = async (e, qId) => {
    e.preventDefault();
    if (!answerText.trim()) return;
    setSubmitting(true);
    try {
      const data = await apiFetch(`/api/questions/${qId}/answer`, {
        method: 'POST',
        body: { body: answerText },
      });
      setQuestions((prev) => prev.map((q) => (q.id === qId ? data.question : q)));
      setAnsweringId(null);
      setAnswerText('');
      onRefreshStats();
      onToast('Answer published!');
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openCount = questions.filter((q) => q.status === 'open').length;
  const answeredCount = questions.length - openCount;

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink">{t.headings?.expert || 'Ask an Agricultural Expert'}</h1>
          <p className="text-muted mt-1">
            Describe crop symptoms, soil doubts, or fertilizer questions and get verified guidance from KVK advisors.
          </p>
        </div>
        <button type="button" onClick={() => setShowAsk(true)} className="btn-primary shrink-0">
          <Plus className="w-4 h-4" /> Ask a Question
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: `${t.filters?.allQuestions || 'All Questions'} (${questions.length})` },
          { id: 'open', label: `${t.filters?.awaitingAnswer || 'Awaiting Answer'} (${openCount})` },
          { id: 'answered', label: `${t.filters?.answered || 'Answered'} (${answeredCount})` },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
              filter === f.id ? 'bg-forest text-white' : 'bg-white border border-line text-muted hover:text-ink'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {filtered.map((q) => (
          <article key={q.id} className="card-surface p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-0.5 rounded-full bg-cream border border-line font-semibold text-ink">
                  {q.crop}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-1 ${
                    q.status === 'answered'
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {q.status === 'answered' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                  {q.status === 'answered' ? 'Answered' : 'Open'}
                </span>
                {q.urgency === 'High' && (
                  <span className="px-2 py-0.5 rounded-full bg-orange-50 text-alert font-bold">
                    High Priority
                  </span>
                )}
              </div>
              <span className="text-xs text-muted">
                Asked by <strong className="text-ink">{q.askedBy}</strong> ({q.village}) · {timeAgo(q.createdAt)}
              </span>
            </div>

            <div>
              <h3 className="font-display text-xl font-bold text-ink leading-snug">{q.subject}</h3>
              <p className="text-sm sm:text-[15px] text-muted mt-1.5 leading-relaxed">{q.details}</p>
            </div>

            {q.answer ? (
              <div className="p-4 sm:p-5 rounded-2xl bg-sage/55 border border-forest/20 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex flex-wrap items-center gap-1.5 font-bold text-forest">
                    {q.answer.verified && <BadgeCheck className="w-4 h-4 text-forest-light" />}
                    {q.answer.answeredBy}
                    <span className="font-medium text-muted">· {q.answer.specialty}</span>
                    <SourceBadge
                      type={q.answer.isSample ? 'Sample' : q.answer.verified ? 'Expert-verified' : 'Sample'}
                      label={q.answer.sourceLabel}
                      lang={lang}
                    />
                  </span>
                  <span className="text-muted">{timeAgo(q.answer.answeredAt)}</span>
                </div>
                {q.hasHiddenDoses && (
                  <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 inline-block">
                    {t.sources?.dosesHidden || 'Chemical doses hidden pending review'}
                  </p>
                )}
                <p className="text-sm sm:text-[15px] text-ink leading-relaxed">{q.answer.body}</p>
              </div>
            ) : (
              <div className="pt-2 border-t border-line">
                {answeringId === q.id ? (
                  <form onSubmit={(e) => handleAnswer(e, q.id)} className="space-y-3">
                    <textarea
                      className="input-field"
                      rows={3}
                      required
                      placeholder="Write a clear, actionable advisory response..."
                      value={answerText}
                      onChange={(e) => setAnswerText(e.target.value)}
                    />
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => { setAnsweringId(null); setAnswerText(''); }} className="btn-secondary text-xs py-2">
                        Cancel
                      </button>
                      <button type="submit" disabled={submitting} className="btn-primary text-xs py-2">
                        <Send className="w-3.5 h-3.5" /> Publish Answer
                      </button>
                    </div>
                  </form>
                ) : user?.role === 'expert' ? (
                  <button
                    type="button"
                    onClick={() => setAnsweringId(q.id)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline cursor-pointer"
                  >
                    <MessageSquareHeart className="w-4 h-4" />
                    Submit Verified Expert Answer
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Only verified agricultural experts can post official answers.</span>
                    {!user && (
                      <button
                        type="button"
                        onClick={() => onOpenAuth?.()}
                        className="font-semibold text-forest hover:underline cursor-pointer"
                      >
                        Sign in as Expert
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </article>
        ))}
      </div>

      {/* Ask Modal */}
      <Modal
        open={showAsk}
        onClose={() => setShowAsk(false)}
        title="Ask an Agricultural Expert"
        subtitle="Include crop age, symptoms, and recent irrigation or sprays for the best advice."
      >
        <form onSubmit={handleAsk} className="space-y-3.5">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Crop</label>
              <input className="input-field" value={askForm.crop} onChange={(e) => setAskForm({ ...askForm, crop: e.target.value })} placeholder="e.g. Chilli, Paddy, Cotton" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Urgency</label>
              <select className="input-field" value={askForm.urgency} onChange={(e) => setAskForm({ ...askForm, urgency: e.target.value })}>
                <option>Normal</option>
                <option>High</option>
                <option>Low</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Subject / Short Question *</label>
            <input className="input-field" required placeholder="e.g. Yellowing leaves on 30-day paddy" value={askForm.subject} onChange={(e) => setAskForm({ ...askForm, subject: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Detailed Symptoms / Context *</label>
            <textarea className="input-field" rows={4} required placeholder="Describe what you see, crop stage, recent rain, or fertilizer applied..." value={askForm.details} onChange={(e) => setAskForm({ ...askForm, details: e.target.value })} />
          </div>
          {!user && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Your Name</label>
                <input className="input-field" value={askForm.askedBy} onChange={(e) => setAskForm({ ...askForm, askedBy: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Village / District</label>
                <input className="input-field" value={askForm.village} onChange={(e) => setAskForm({ ...askForm, village: e.target.value })} />
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowAsk(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Submitting...' : 'Submit Question'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
