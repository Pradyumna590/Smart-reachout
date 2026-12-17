import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Bookmark,
  ThumbsUp,
  Eye,
  Clock,
  ExternalLink,
  Printer,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import Modal from './Modal.jsx';
import SourceBadge from './SourceBadge.jsx';
import { apiFetch } from '../api.js';
import { formatDate } from '../utils.js';
import { useT } from '../i18n.js';

const CATEGORIES = [
  'All',
  'Soil Health',
  'Irrigation',
  'Pest Control',
  'Crop Management',
  'Organic Farming',
  'Post-Harvest',
  'Equipment',
];
const SEASONS = ['All', 'Kharif', 'Rabi', 'Zaid', 'Year-Round'];

export default function ResourcesView({
  lang = 'en',
  resources,
  setResources,
  bookmarks,
  toggleBookmark,
  user,
  selectedResource,
  setSelectedResource,
  onOpenAuth,
  onToast,
  onRefreshStats,
}) {
  const t = useT(lang);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [season, setSeason] = useState('All');
  const [savedOnly, setSavedOnly] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'Crop Management',
    season: 'Year-Round',
    format: 'Guide',
    summary: '',
    content: '',
    takeaways: '',
    externalUrl: '',
    authorName: '',
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resources.filter((r) => {
      if (savedOnly && !bookmarks.includes(r.id)) return false;
      if (category !== 'All' && (r.categoryKey || r.category) !== category) return false;
      if (season !== 'All' && (r.seasonKey || r.season) !== season) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [resources, query, category, season, savedOnly, bookmarks]);

  const openDetail = async (res) => {
    setSelectedResource(res);
    try {
      const data = await apiFetch(`/api/resources/${res.id}/view?lang=${encodeURIComponent(lang)}`, { method: 'POST' });
      setResources((prev) => prev.map((r) => (r.id === res.id ? data.resource : r)));
      setSelectedResource(data.resource);
    } catch {
      // ignore view count failure
    }
  };

  const handleUpvote = async (e, id) => {
    e.stopPropagation();
    try {
      const data = await apiFetch(`/api/resources/${id}/upvote?lang=${encodeURIComponent(lang)}`, { method: 'POST' });
      setResources((prev) => prev.map((r) => (r.id === id ? data.resource : r)));
      if (selectedResource?.id === id) setSelectedResource(data.resource);
      onToast('Marked resource as helpful!');
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data = await apiFetch('/api/resources', { method: 'POST', body: form });
      setResources((prev) => [data.resource, ...prev]);
      setShowCreate(false);
      setForm({
        title: '',
        category: 'Crop Management',
        season: 'Year-Round',
        format: 'Guide',
        summary: '',
        content: '',
        takeaways: '',
        externalUrl: '',
        authorName: '',
      });
      onRefreshStats();
      onToast(
        data.resource.status === 'pending'
          ? 'Guide submitted — pending expert review before public listing.'
          : 'Resource published to the library!'
      );
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (e, id) => {
    e.stopPropagation();
    try {
      const data = await apiFetch(`/api/resources/${id}/approve?lang=${encodeURIComponent(lang)}`, { method: 'POST', body: {} });
      setResources((prev) => prev.map((r) => (r.id === id ? data.resource : r)));
      if (selectedResource?.id === id) setSelectedResource(data.resource);
      onRefreshStats();
      onToast('Guide approved and published!');
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink">{t.headings?.resources || 'Resource & Knowledge Hub'}</h1>
          <p className="text-muted mt-1">
            Practical, field-tested farming guides, checklists, and manuals curated by experts and growers.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!user) {
              onToast('Please sign in to contribute a farming guide.', 'error');
              onOpenAuth?.();
              return;
            }
            setShowCreate(true);
          }}
          className="btn-primary shrink-0"
        >
          <Plus className="w-4 h-4" /> Contribute Resource
        </button>
      </div>

      {/* Filters */}
      <div className="card-surface p-4 space-y-3">
        <div className="grid md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              className="input-field pl-10"
              placeholder="Search guides (e.g. soil testing, drip, bollworm, paddy)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="md:col-span-3">
            <select className="input-field" value={season} onChange={(e) => setSeason(e.target.value)} aria-label="Filter by season">
              {SEASONS.map((s) => (
                <option key={s} value={s}>
                  {t.filters?.seasons?.[s] || (s === 'All' ? 'All Seasons' : `${s} Season`)}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <button
              type="button"
              onClick={() => setSavedOnly((v) => !v)}
              className={`w-full h-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition cursor-pointer ${
                savedOnly
                  ? 'bg-forest text-white border-forest'
                  : 'bg-white text-ink border-[#D5CFC2] hover:bg-cream'
              }`}
            >
              <Bookmark className="w-4 h-4" fill={savedOnly ? 'currentColor' : 'none'} />
              Saved ({bookmarks.length})
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                category === cat
                  ? 'bg-forest text-white'
                  : 'bg-cream text-muted hover:text-ink hover:bg-line/70'
              }`}
            >
              {t.filters?.categories?.[cat] || cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="card-surface p-12 text-center">
          <BookOpen className="w-10 h-10 text-muted/50 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-ink">No matching resources</h3>
          <p className="text-sm text-muted mt-1">Try clearing a filter or contribute a new guide for fellow farmers.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((res) => {
            const isSaved = bookmarks.includes(res.id);
            return (
              <article
                key={res.id}
                onClick={() => openDetail(res)}
                className="card-surface card-surface-hover p-5 flex flex-col justify-between cursor-pointer"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sage text-forest">
                        {res.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-cream text-muted border border-line">
                        {res.season}
                      </span>
                      {res.status === 'pending' && (
                        <SourceBadge type="Pending review" lang={lang} />
                      )}
                      {res.hasHiddenDoses && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          {t.sources?.dosesHidden || 'Doses hidden pending review'}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleBookmark(res.id);
                      }}
                      aria-label={isSaved ? 'Remove bookmark' : 'Save resource'}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        isSaved ? 'text-harvest bg-harvest-light' : 'text-muted hover:bg-cream'
                      }`}
                    >
                      <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  <h3 className="font-display text-lg font-bold text-ink leading-snug">{res.title}</h3>
                  <p className="text-sm text-muted mt-2 line-clamp-3 leading-relaxed">{res.summary}</p>
                </div>

                <div className="pt-4 mt-4 border-t border-line flex items-center justify-between text-xs text-muted">
                  <div className="truncate pr-2">
                    <span className="font-semibold text-ink">{res.authorName}</span>
                    <span className="mx-1.5">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {res.readTime}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {res.status === 'pending' && user?.role === 'expert' && (
                      <button
                        type="button"
                        onClick={(e) => handleApprove(e, res.id)}
                        className="px-2.5 py-1 rounded-md bg-forest text-white text-xs font-semibold hover:bg-forest-dark transition cursor-pointer"
                      >
                        Approve
                      </button>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" /> {res.views}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleUpvote(e, res.id)}
                      className="inline-flex items-center gap-1 font-semibold text-forest hover:bg-sage px-2 py-1 rounded-md transition cursor-pointer"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" /> {res.upvotes}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Reader Modal */}
      <Modal
        open={Boolean(selectedResource)}
        onClose={() => setSelectedResource(null)}
        title={selectedResource?.title || ''}
        subtitle={
          selectedResource
            ? `${selectedResource.category} · ${selectedResource.season} · By ${selectedResource.authorName} · ${formatDate(selectedResource.createdAt)}`
            : ''
        }
        maxWidth="max-w-3xl"
      >
        {selectedResource && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-sage/50 border border-forest/10 text-sm text-ink font-medium leading-relaxed">
              {selectedResource.summary}
            </div>

            <div className="space-y-3.5 text-[15px] text-ink/90 leading-relaxed">
              {(selectedResource.content || []).map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>

            {selectedResource.takeaways?.length > 0 && (
              <div className="p-5 rounded-2xl bg-parchment border border-line">
                <h4 className="font-sans text-sm font-bold uppercase tracking-wider text-forest mb-3">
                  Key Field Takeaways
                </h4>
                <ul className="space-y-2">
                  {selectedResource.takeaways.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-ink">
                      <CheckCircle2 className="w-4 h-4 text-forest-light shrink-0 mt-0.5" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => handleUpvote(e, selectedResource.id)}
                  className="btn-secondary text-sm py-2"
                >
                  <ThumbsUp className="w-4 h-4" /> Helpful ({selectedResource.upvotes})
                </button>
                <button
                  type="button"
                  onClick={() => toggleBookmark(selectedResource.id)}
                  className="btn-secondary text-sm py-2"
                >
                  <Bookmark
                    className="w-4 h-4"
                    fill={bookmarks.includes(selectedResource.id) ? 'currentColor' : 'none'}
                  />
                  {bookmarks.includes(selectedResource.id) ? 'Saved' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-secondary text-sm py-2"
                >
                  <Printer className="w-4 h-4" /> Print
                </button>
              </div>
              {selectedResource.externalUrl && (
                <a
                  href={selectedResource.externalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary text-sm py-2"
                >
                  Official Portal <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Create Resource Modal */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="Contribute a Farming Resource"
        subtitle="Share a practical guide, checklist, or trusted reference link with the community."
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Title *</label>
            <input
              className="input-field"
              required
              placeholder="e.g. Organic Seed Treatment for Groundnut"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Category</label>
              <select className="input-field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.filter((c) => c !== 'All').map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Season</label>
              <select className="input-field" value={form.season} onChange={(e) => setForm({ ...form, season: e.target.value })}>
                {SEASONS.filter((s) => s !== 'All').map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Format</label>
              <select className="input-field" value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value })}>
                <option>Guide</option>
                <option>Checklist</option>
                <option>How-To</option>
                <option>Field Manual</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Short Summary *</label>
            <textarea
              className="input-field"
              rows={2}
              required
              placeholder="1–2 sentences summarizing what farmers will learn."
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Full Guide Content</label>
            <textarea
              className="input-field"
              rows={5}
              placeholder="Write detailed steps separated by blank lines..."
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Key Takeaways (one per line)</label>
            <textarea
              className="input-field"
              rows={3}
              placeholder="- Use Trichoderma viride at 4 g/kg seed&#10;- Dry treated seeds in shade before sowing"
              value={form.takeaways}
              onChange={(e) => setForm({ ...form, takeaways: e.target.value })}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Reference URL (optional)</label>
              <input
                className="input-field"
                type="url"
                placeholder="https://..."
                value={form.externalUrl}
                onChange={(e) => setForm({ ...form, externalUrl: e.target.value })}
              />
            </div>
            {!user && (
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Your Name</label>
                <input
                  className="input-field"
                  placeholder="e.g. Kiran Rao"
                  value={form.authorName}
                  onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Publishing...' : 'Publish Resource'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
