import React, { useCallback, useEffect, useState } from 'react';
import { Sprout, Copy, Check, CheckCircle2, AlertCircle } from 'lucide-react';
import Navbar from './components/Navbar.jsx';
import AuthModal from './components/AuthModal.jsx';
import Modal from './components/Modal.jsx';
import HomeView from './components/HomeView.jsx';
import ResourcesView from './components/ResourcesView.jsx';
import AdvisoryView from './components/AdvisoryView.jsx';
import CommunityView from './components/CommunityView.jsx';
import ExpertView from './components/ExpertView.jsx';
import AlertsView from './components/AlertsView.jsx';
import { apiFetch, setToken } from './api.js';
import { useT } from './i18n.js';

const BOOKMARKS_KEY = 'sro_bookmarks';
const LANG_KEY = 'sro_lang';

export default function App() {
  const initialParams = new URLSearchParams(window.location.search);
  const [embedMode, setEmbedMode] = useState(initialParams.get('embed') === 'true');
  const [activeTab, setActiveTab] = useState(initialParams.get('tab') || 'home');
  const [subTab, setSubTab] = useState(null);
  const [lang, setLang] = useState(() => localStorage.getItem(LANG_KEY) || 'en');

  const [user, setUser] = useState(null);
  const [demoMode, setDemoMode] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [embedModalOpen, setEmbedModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState(null);

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [resources, setResources] = useState([]);
  const [crops, setCrops] = useState([]);
  const [market, setMarket] = useState([]);
  const [schemes, setSchemes] = useState([]);
  const [forum, setForum] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [events, setEvents] = useState([]);
  const [equipment, setEquipment] = useState([]);

  const [selectedResource, setSelectedResource] = useState(null);
  const [selectedPost, setSelectedPost] = useState(null);

  const [bookmarks, setBookmarks] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const t = useT(lang);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3200);
  }, []);

  const refreshStats = useCallback(async () => {
    try {
      const s = await apiFetch('/api/stats');
      setStats(s);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(LANG_KEY, lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
  }, [bookmarks]);

  useEffect(() => {
    apiFetch('/api/auth/me')
      .then((me) => setUser(me.user))
      .catch(() => {});
    apiFetch('/api/config')
      .then((cfg) => setDemoMode(Boolean(cfg.demoMode)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadAll() {
      setLoading(true);
      const qs = `?lang=${encodeURIComponent(lang)}`;
      try {
        const [st, res, cr, mk, sc, fo, qu, ev, eq] = await Promise.all([
          apiFetch('/api/stats'),
          apiFetch(`/api/resources${qs}`),
          apiFetch(`/api/crops${qs}`),
          apiFetch(`/api/market${qs}`),
          apiFetch(`/api/schemes${qs}`),
          apiFetch(`/api/forum${qs}`),
          apiFetch(`/api/questions${qs}`),
          apiFetch(`/api/events${qs}`),
          apiFetch(`/api/equipment${qs}`),
        ]);
        if (cancelled) return;
        setStats(st);
        setResources(res.resources);
        setCrops(cr.crops);
        setMarket(mk.market);
        setSchemes(sc.schemes);
        setForum(fo.posts);
        setQuestions(qu.questions);
        setEvents(ev.events);
        setEquipment(eq.equipment);
      } catch (err) {
        if (!cancelled) showToast(`Could not load portal data: ${err.message}`, 'error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadAll();
    return () => {
      cancelled = true;
    };
  }, [lang, showToast]);

  const toggleBookmark = (id) => {
    setBookmarks((prev) => {
      const exists = prev.includes(id);
      showToast(exists ? 'Removed from saved resources' : 'Saved resource for later');
      return exists ? prev.filter((b) => b !== id) : [...prev, id];
    });
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setToken('');
    setUser(null);
    showToast('Signed out.');
  };

  const navigate = (tab, nextSubTab = null) => {
    setActiveTab(tab);
    setSubTab(nextSubTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const embedUrl = `${window.location.origin}/?embed=true`;
  const iframeSnippet = `<iframe\n  src="${embedUrl}"\n  title="Smart Reach-Out — Farmer Support Hub"\n  width="100%"\n  height="900"\n  style="border:0; border-radius:12px; overflow:hidden;"\n  loading="lazy"\n  allowfullscreen\n></iframe>`;

  const copySnippet = async () => {
    try {
      await navigator.clipboard.writeText(iframeSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Copy the snippet directly from the box.', 'error');
    }
  };

  const urgentCount = events.filter((e) => e.severity === 'urgent' || e.severity === 'warning').length;

  return (
    <div className="min-h-screen flex flex-col bg-parchment text-ink">
      <Navbar
        activeTab={activeTab}
        setActiveTab={(tab) => navigate(tab)}
        lang={lang}
        setLang={setLang}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
        embedMode={embedMode}
        onToggleEmbed={() => setEmbedModalOpen(true)}
        urgentCount={urgentCount}
      />

      <main className={`flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${embedMode ? 'pt-5' : 'pt-7'}`}>
        {loading ? (
          <div className="py-24 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-forest text-[#E9A825] flex items-center justify-center mx-auto animate-pulse">
              <Sprout className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium text-muted">Loading Smart Reach-Out...</p>
          </div>
        ) : (
          <>
            {activeTab === 'home' && (
              <HomeView
                lang={lang}
                stats={stats}
                resources={resources}
                forum={forum}
                events={events}
                onNavigate={navigate}
                onOpenResource={(res) => {
                  setSelectedResource(res);
                  navigate('resources');
                }}
                onOpenPost={(post) => {
                  setSelectedPost(post);
                  navigate('community', 'forum');
                }}
                onOpenEmbedGuide={() => setEmbedModalOpen(true)}
              />
            )}

            {activeTab === 'resources' && (
              <ResourcesView
                lang={lang}
                resources={resources}
                setResources={setResources}
                bookmarks={bookmarks}
                toggleBookmark={toggleBookmark}
                user={user}
                selectedResource={selectedResource}
                setSelectedResource={setSelectedResource}
                onOpenAuth={() => setAuthOpen(true)}
                onToast={showToast}
                onRefreshStats={refreshStats}
              />
            )}

            {activeTab === 'advisory' && (
              <AdvisoryView
                lang={lang}
                initialSubTab={subTab || 'weather'}
                crops={crops}
                market={market}
                setMarket={setMarket}
                schemes={schemes}
                user={user}
                onOpenAuth={() => setAuthOpen(true)}
                onToast={showToast}
              />
            )}

            {activeTab === 'community' && (
              <CommunityView
                lang={lang}
                initialSubTab={subTab || 'forum'}
                forum={forum}
                setForum={setForum}
                equipment={equipment}
                setEquipment={setEquipment}
                user={user}
                selectedPost={selectedPost}
                setSelectedPost={setSelectedPost}
                onToast={showToast}
                onRefreshStats={refreshStats}
              />
            )}

            {activeTab === 'expert' && (
              <ExpertView
                lang={lang}
                questions={questions}
                setQuestions={setQuestions}
                user={user}
                onOpenAuth={() => setAuthOpen(true)}
                onToast={showToast}
                onRefreshStats={refreshStats}
              />
            )}

            {activeTab === 'alerts' && (
              <AlertsView
                lang={lang}
                events={events}
                setEvents={setEvents}
                user={user}
                onOpenAuth={() => setAuthOpen(true)}
                onToast={showToast}
              />
            )}
          </>
        )}
      </main>

      {!embedMode && (
        <footer className="border-t border-line bg-white mt-auto no-print">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-muted">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-forest flex items-center justify-center">
                <Sprout className="w-4 h-4 text-[#E9A825]" />
              </div>
              <div>
                <span className="font-display font-bold text-ink">{t.brand}</span>
                <span className="mx-2 text-line">|</span>
                <span className="text-xs">Supporting farmers through accessible resources & collaboration.</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              <button type="button" onClick={() => navigate('resources')} className="hover:text-forest cursor-pointer">Resources</button>
              <button type="button" onClick={() => navigate('advisory')} className="hover:text-forest cursor-pointer">Advisory</button>
              <button type="button" onClick={() => navigate('community')} className="hover:text-forest cursor-pointer">Community</button>
              <button type="button" onClick={() => setEmbedModalOpen(true)} className="hover:text-forest cursor-pointer">Google Sites Embed</button>
            </div>
          </div>
        </footer>
      )}

      {/* Auth Modal */}
      <AuthModal
        open={authOpen}
        demoMode={demoMode}
        onClose={() => setAuthOpen(false)}
        onAuthSuccess={(u) => {
          setUser(u);
          refreshStats();
          showToast(`Welcome, ${u.name}!`);
        }}
      />

      {/* Google Sites Embed Modal */}
      <Modal
        open={embedModalOpen}
        onClose={() => setEmbedModalOpen(false)}
        title="Embed Smart Reach-Out in Google Sites"
        subtitle="Deploy this app online (Render, Railway, or Vercel), then paste the snippet or URL into Google Sites."
      >
        <div className="space-y-4 text-sm">
          <ol className="list-decimal list-inside space-y-1.5 text-muted">
            <li>Open your site in <strong className="text-ink">Google Sites</strong>.</li>
            <li>In the right panel, click <strong className="text-ink">Insert → Embed → Embed code</strong>.</li>
            <li>Paste the HTML snippet below (replace the URL with your deployed domain if hosting publicly).</li>
            <li>Stretch the embedded frame to full width and click <strong className="text-ink">Publish</strong>.</li>
          </ol>

          <div className="relative">
            <pre className="p-4 rounded-xl bg-ink text-[#FAF8F3] text-xs overflow-x-auto leading-relaxed">
              {iframeSnippet}
            </pre>
            <button
              type="button"
              onClick={copySnippet}
              className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setEmbedMode((v) => !v);
                setEmbedModalOpen(false);
              }}
              className="btn-secondary text-xs py-2"
            >
              {embedMode ? 'Exit Embed Preview' : 'Preview Embed Mode Here'}
            </button>
            <button type="button" onClick={() => setEmbedModalOpen(false)} className="btn-primary text-xs py-2">
              Done
            </button>
          </div>
        </div>
      </Modal>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold border transition ${
            toast.type === 'error'
              ? 'bg-orange-50 text-alert border-orange-200'
              : 'bg-forest text-white border-forest-dark'
          }`}
        >
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4 text-[#E9A825]" />}
          {toast.message}
        </div>
      )}
    </div>
  );
}
