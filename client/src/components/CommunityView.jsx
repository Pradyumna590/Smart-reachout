import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  Tractor,
  Search,
  Plus,
  ThumbsUp,
  MessageCircle,
  BadgeCheck,
  CheckCircle2,
  MapPin,
  Phone,
  Send,
} from 'lucide-react';
import Modal from './Modal.jsx';
import { apiFetch } from '../api.js';
import { timeAgo, roleLabel } from '../utils.js';
import { useT } from '../i18n.js';

const FORUM_CATEGORIES = [
  'All',
  'Crop Issues',
  'Market Tips',
  'Organic Farming',
  'Water & Irrigation',
  'Success Stories',
  'Equipment Sharing',
];

export default function CommunityView({
  lang = 'en',
  initialSubTab = 'forum',
  forum,
  setForum,
  equipment,
  setEquipment,
  user,
  selectedPost,
  setSelectedPost,
  onToast,
  onRefreshStats,
}) {
  const t = useT(lang);
  const [subTab, setSubTab] = useState(initialSubTab);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('newest');

  const [showNewPost, setShowNewPost] = useState(false);
  const [postForm, setPostForm] = useState({
    title: '',
    category: 'Crop Issues',
    body: '',
    tags: '',
    authorName: '',
    authorVillage: '',
  });
  const [replyText, setReplyText] = useState('');
  const [replyAuthor, setReplyAuthor] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Equipment
  const [eqQuery, setEqQuery] = useState('');
  const [showNewEq, setShowNewEq] = useState(false);
  const [eqForm, setEqForm] = useState({
    name: '',
    category: 'Tillage',
    location: '',
    rate: '',
    notes: '',
    contact: '',
    ownerName: '',
  });
  const [requestEq, setRequestEq] = useState(null);
  const [reqMsg, setReqMsg] = useState('');
  const [reqName, setReqName] = useState('');

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = forum.filter((p) => {
      if (category !== 'All' && (p.categoryKey || p.category) !== category) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
    if (sort === 'upvotes') list = [...list].sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
    else if (sort === 'discussed') list = [...list].sort((a, b) => (b.replies?.length || 0) - (a.replies?.length || 0));
    else list = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return list;
  }, [forum, query, category, sort]);

  const filteredEq = useMemo(() => {
    const q = eqQuery.trim().toLowerCase();
    if (!q) return equipment;
    return equipment.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.location.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
    );
  }, [equipment, eqQuery]);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data = await apiFetch('/api/forum', { method: 'POST', body: postForm });
      setForum((prev) => [data.post, ...prev]);
      setShowNewPost(false);
      setPostForm({ title: '', category: 'Crop Issues', body: '', tags: '', authorName: '', authorVillage: '' });
      onRefreshStats();
      onToast('Discussion posted!');
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpvotePost = async (e, id) => {
    e.stopPropagation();
    try {
      const data = await apiFetch(`/api/forum/${id}/upvote?lang=${encodeURIComponent(lang)}`, { method: 'POST' });
      setForum((prev) => prev.map((p) => (p.id === id ? data.post : p)));
      if (selectedPost?.id === id) setSelectedPost(data.post);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!selectedPost || !replyText.trim()) return;
    setSubmitting(true);
    try {
      const data = await apiFetch(`/api/forum/${selectedPost.id}/reply?lang=${encodeURIComponent(lang)}`, {
        method: 'POST',
        body: { body: replyText, authorName: replyAuthor },
      });
      setForum((prev) => prev.map((p) => (p.id === selectedPost.id ? data.post : p)));
      setSelectedPost(data.post);
      setReplyText('');
      onToast('Reply added!');
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleHelpful = async (postId, replyId) => {
    try {
      const data = await apiFetch(`/api/forum/${postId}/replies/${replyId}/helpful`, { method: 'POST' });
      setForum((prev) => prev.map((p) => (p.id === postId ? data.post : p)));
      if (selectedPost?.id === postId) setSelectedPost(data.post);
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const handleCreateEq = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data = await apiFetch('/api/equipment', { method: 'POST', body: eqForm });
      setEquipment((prev) => [data.item, ...prev]);
      setShowNewEq(false);
      setEqForm({ name: '', category: 'Tillage', location: '', rate: '', notes: '', contact: '', ownerName: '' });
      onToast('Equipment listed for the community!');
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendEqRequest = async (e) => {
    e.preventDefault();
    if (!requestEq) return;
    setSubmitting(true);
    try {
      const data = await apiFetch(`/api/equipment/${requestEq.id}/request`, {
        method: 'POST',
        body: { requesterName: reqName, message: reqMsg },
      });
      setEquipment((prev) => prev.map((item) => (item.id === requestEq.id ? data.item : item)));
      setRequestEq(null);
      setReqMsg('');
      setReqName('');
      onToast('Share request sent to the owner!');
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink">{t.headings?.community || 'Community & Collaboration'}</h1>
          <p className="text-muted mt-1">
            Exchange practical experiences, organize bulk buys, and share farm equipment with nearby growers.
          </p>
        </div>
        {subTab === 'forum' ? (
          <button type="button" onClick={() => setShowNewPost(true)} className="btn-primary shrink-0">
            <Plus className="w-4 h-4" /> Start Discussion
          </button>
        ) : (
          <button type="button" onClick={() => setShowNewEq(true)} className="btn-primary shrink-0">
            <Plus className="w-4 h-4" /> List Equipment
          </button>
        )}
      </div>

      {/* Sub-tabs */}
      <div className="inline-flex gap-1.5 p-1.5 bg-cream rounded-2xl border border-line">
        <button
          type="button"
          onClick={() => setSubTab('forum')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
            subTab === 'forum' ? 'bg-forest text-white shadow-xs' : 'text-muted hover:text-ink'
          }`}
        >
          <Users className="w-4 h-4" /> Discussion Forum ({forum.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('equipment')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
            subTab === 'equipment' ? 'bg-forest text-white shadow-xs' : 'text-muted hover:text-ink'
          }`}
        >
          <Tractor className="w-4 h-4" /> Equipment Sharing ({equipment.length})
        </button>
      </div>

      {/* FORUM */}
      {subTab === 'forum' && (
        <div className="space-y-5">
          <div className="card-surface p-4 space-y-3">
            <div className="grid sm:grid-cols-12 gap-3">
              <div className="sm:col-span-8 relative">
                <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  className="input-field pl-10"
                  placeholder="Search discussions, tags, or topics..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="sm:col-span-4">
                <select className="input-field" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort posts">
                  <option value="newest">Sort: Newest First</option>
                  <option value="upvotes">Sort: Most Upvoted</option>
                  <option value="discussed">Sort: Most Discussed</option>
                </select>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FORUM_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    category === cat ? 'bg-forest text-white' : 'bg-cream text-muted hover:text-ink'
                  }`}
                >
                  {t.filters?.categories?.[cat] || cat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3.5">
            {filteredPosts.map((post) => (
              <article
                key={post.id}
                onClick={() => setSelectedPost(post)}
                className="card-surface card-surface-hover p-5 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <span className="px-2.5 py-0.5 rounded-full bg-sage text-forest font-semibold">
                        {post.category}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-ink">
                        {post.authorName}
                        {post.authorRole !== 'farmer' && (
                          <BadgeCheck className="w-3.5 h-3.5 text-forest-light" title={roleLabel(post.authorRole)} />
                        )}
                      </span>
                      <span>· {post.authorVillage}</span>
                      <span>· {timeAgo(post.createdAt)}</span>
                    </div>
                    <h3 className="font-display text-lg sm:text-xl font-bold text-ink mt-2 leading-snug">
                      {post.title}
                    </h3>
                    <p className="text-sm text-muted mt-1.5 line-clamp-2 leading-relaxed">{post.body}</p>
                    {post.tags?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {post.tags.map((tag) => (
                          <span key={tag} className="text-[11px] font-medium px-2 py-0.5 rounded bg-parchment border border-line text-muted">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => handleUpvotePost(e, post.id)}
                      className="inline-flex flex-col items-center justify-center min-w-[52px] py-2 px-2.5 rounded-xl bg-parchment border border-line hover:border-forest-light hover:bg-sage/60 text-forest transition cursor-pointer"
                    >
                      <ThumbsUp className="w-4 h-4" />
                      <span className="text-xs font-bold mt-0.5">{post.upvotes}</span>
                    </button>
                    <span className="inline-flex items-center gap-1 text-xs text-muted font-medium">
                      <MessageCircle className="w-3.5 h-3.5" /> {post.replies?.length || 0}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* EQUIPMENT SHARING */}
      {subTab === 'equipment' && (
        <div className="space-y-5">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              className="input-field pl-10"
              placeholder="Search tractors, sprayers, weeders, or district..."
              value={eqQuery}
              onChange={(e) => setEqQuery(e.target.value)}
            />
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {filteredEq.map((item) => (
              <div key={item.id} className="card-surface p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-cream border border-line text-ink">
                      {item.category}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        (item.availabilityKey || item.availability) === 'Available'
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {item.availability}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-ink mt-2">{item.name}</h3>
                  <p className="text-sm font-bold text-forest mt-1">{item.rate}</p>
                  {item.notes && <p className="text-sm text-muted mt-2 leading-relaxed">{item.notes}</p>}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted mt-3">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {item.location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" /> {item.contact}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-line">
                  <span className="text-xs text-muted">
                    Listed by <strong className="text-ink">{item.ownerName}</strong>
                    {item.requests?.length > 0 && ` · ${item.requests.length} request(s)`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRequestEq(item)}
                    className="btn-secondary text-xs py-1.5 px-3"
                  >
                    Request to Share
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Post Thread Modal */}
      <Modal
        open={Boolean(selectedPost)}
        onClose={() => setSelectedPost(null)}
        title={selectedPost?.title || ''}
        subtitle={
          selectedPost
            ? `${selectedPost.category} · ${selectedPost.authorName} (${selectedPost.authorVillage}) · ${timeAgo(selectedPost.createdAt)}`
            : ''
        }
        maxWidth="max-w-3xl"
      >
        {selectedPost && (
          <div className="space-y-6">
            <p className="text-[15px] text-ink/90 leading-relaxed whitespace-pre-line">{selectedPost.body}</p>

            <div className="flex items-center gap-3 pb-4 border-b border-line">
              <button
                type="button"
                onClick={(e) => handleUpvotePost(e, selectedPost.id)}
                className="btn-secondary text-sm py-1.5 px-3"
              >
                <ThumbsUp className="w-4 h-4" /> Upvote ({selectedPost.upvotes})
              </button>
              <span className="text-xs text-muted">{selectedPost.replies?.length || 0} replies</span>
            </div>

            <div className="space-y-3">
              <h4 className="font-sans text-sm font-bold text-ink">Replies</h4>
              {(selectedPost.replies || []).length === 0 ? (
                <p className="text-sm text-muted italic">No replies yet. Be the first to share advice!</p>
              ) : (
                selectedPost.replies.map((rep) => (
                  <div
                    key={rep.id}
                    className={`p-4 rounded-xl border ${
                      rep.helpful ? 'bg-sage/45 border-forest/25' : 'bg-parchment border-line'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-muted">
                      <span className="inline-flex items-center gap-1 font-semibold text-ink">
                        {rep.authorName}
                        {rep.authorRole !== 'farmer' && <BadgeCheck className="w-3.5 h-3.5 text-forest-light" />}
                        <span className="font-normal text-muted">· {rep.authorVillage} · {timeAgo(rep.createdAt)}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleHelpful(selectedPost.id, rep.id)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold transition cursor-pointer ${
                          rep.helpful ? 'bg-forest text-white' : 'text-muted hover:bg-white'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" /> {rep.helpful ? 'Helpful' : 'Mark helpful'}
                      </button>
                    </div>
                    <p className="text-sm text-ink/90 mt-2 leading-relaxed">{rep.body}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleReply} className="space-y-3 pt-3 border-t border-line">
              {!user && (
                <input
                  className="input-field"
                  placeholder="Your name (optional)"
                  value={replyAuthor}
                  onChange={(e) => setReplyAuthor(e.target.value)}
                />
              )}
              <textarea
                className="input-field"
                rows={3}
                required
                placeholder="Write a helpful reply..."
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
              />
              <div className="flex justify-end">
                <button type="submit" disabled={submitting} className="btn-primary text-sm">
                  <Send className="w-4 h-4" /> {submitting ? 'Posting...' : 'Post Reply'}
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* New Post Modal */}
      <Modal
        open={showNewPost}
        onClose={() => setShowNewPost(false)}
        title="Start a Community Discussion"
        subtitle="Ask neighbors for advice, share a local update, or coordinate a group buy."
      >
        <form onSubmit={handleCreatePost} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Topic Title *</label>
            <input className="input-field" required placeholder="e.g. Best organic mulch for summer watermelon?" value={postForm.title} onChange={(e) => setPostForm({ ...postForm, title: e.target.value })} />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Category</label>
              <select className="input-field" value={postForm.category} onChange={(e) => setPostForm({ ...postForm, category: e.target.value })}>
                {FORUM_CATEGORIES.filter((c) => c !== 'All').map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Tags (comma separated)</label>
              <input className="input-field" placeholder="mulch, summer, irrigation" value={postForm.tags} onChange={(e) => setPostForm({ ...postForm, tags: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Message *</label>
            <textarea className="input-field" rows={4} required placeholder="Share full context so others can give useful replies..." value={postForm.body} onChange={(e) => setPostForm({ ...postForm, body: e.target.value })} />
          </div>
          {!user && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Your Name</label>
                <input className="input-field" placeholder="e.g. Mahesh" value={postForm.authorName} onChange={(e) => setPostForm({ ...postForm, authorName: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Village / District</label>
                <input className="input-field" placeholder="e.g. Guntur, AP" value={postForm.authorVillage} onChange={(e) => setPostForm({ ...postForm, authorVillage: e.target.value })} />
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowNewPost(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Posting...' : 'Publish Discussion'}
            </button>
          </div>
        </form>
      </Modal>

      {/* New Equipment Modal */}
      <Modal
        open={showNewEq}
        onClose={() => setShowNewEq(false)}
        title="List Equipment for Sharing"
        subtitle="Make idle tools or machinery available to fellow farmers in your area."
      >
        <form onSubmit={handleCreateEq} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Equipment Name *</label>
            <input className="input-field" required placeholder="e.g. Power Weeder (5 HP)" value={eqForm.name} onChange={(e) => setEqForm({ ...eqForm, name: e.target.value })} />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Category</label>
              <select className="input-field" value={eqForm.category} onChange={(e) => setEqForm({ ...eqForm, category: e.target.value })}>
                <option>Tillage</option>
                <option>Sowing</option>
                <option>Spraying</option>
                <option>Weeding</option>
                <option>Harvesting</option>
                <option>Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Rate / Terms</label>
              <input className="input-field" placeholder="e.g. ₹400 / day or tool swap" value={eqForm.rate} onChange={(e) => setEqForm({ ...eqForm, rate: e.target.value })} />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Location</label>
              <input className="input-field" placeholder="Village, District" value={eqForm.location} onChange={(e) => setEqForm({ ...eqForm, location: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Contact Phone / Note</label>
              <input className="input-field" placeholder="+91 ..." value={eqForm.contact} onChange={(e) => setEqForm({ ...eqForm, contact: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Notes</label>
            <textarea className="input-field" rows={2} placeholder="Condition, fuel/operator details, booking notice..." value={eqForm.notes} onChange={(e) => setEqForm({ ...eqForm, notes: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowNewEq(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Listing...' : 'List Equipment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Request Equipment Modal */}
      <Modal
        open={Boolean(requestEq)}
        onClose={() => setRequestEq(null)}
        title={`Request: ${requestEq?.name || ''}`}
        subtitle={requestEq ? `Owner: ${requestEq.ownerName} · ${requestEq.rate}` : ''}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSendEqRequest} className="space-y-3.5">
          {!user && (
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Your Name *</label>
              <input className="input-field" required value={reqName} onChange={(e) => setReqName(e.target.value)} />
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Preferred Dates & Message *</label>
            <textarea className="input-field" rows={3} required placeholder="e.g. Need for 2 acres this Saturday morning..." value={reqMsg} onChange={(e) => setReqMsg(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRequestEq(null)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary">Send Request</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
