import React from 'react';
import {
  ArrowRight,
  BookOpen,
  CloudSun,
  Users,
  MessageSquareHeart,
  Tractor,
  Landmark,
  AlertTriangle,
  ThumbsUp,
  MessageCircle,
  BadgeCheck,
  Code2,
  Clock,
} from 'lucide-react';
import { useT } from '../i18n.js';
import { timeAgo, formatDate } from '../utils.js';

export default function HomeView({
  lang,
  stats,
  resources,
  forum,
  events,
  onNavigate,
  onOpenResource,
  onOpenPost,
  onOpenEmbedGuide,
}) {
  const t = useT(lang);
  const urgentAlerts = events.filter((e) => e.severity === 'urgent' || e.severity === 'warning').slice(0, 2);
  const featured = resources.filter((r) => r.featured).slice(0, 3);
  const recentPosts = forum.slice(0, 3);

  const qc = t.quickCards || {};
  const hx = t.homeExtra || {};

  const quickCards = [
    {
      title: qc.resources?.title || 'Resource Library',
      desc: qc.resources?.desc || 'Soil health, drip irrigation, IPM pest control & organic guides.',
      icon: BookOpen,
      tone: 'bg-sage text-forest',
      action: () => onNavigate('resources'),
    },
    {
      title: qc.advisory?.title || 'Weather & Crop Advice',
      desc: qc.advisory?.desc || 'Live district forecasts, spraying windows & crop calendars.',
      icon: CloudSun,
      tone: 'bg-harvest-light text-[#9A5212]',
      action: () => onNavigate('advisory'),
    },
    {
      title: qc.market?.title || 'Mandi Prices & Schemes',
      desc: qc.market?.desc || 'Latest commodity rates and PM-KISAN, PMFBY, PMKSY subsidies.',
      icon: Landmark,
      tone: 'bg-emerald-50 text-emerald-800',
      action: () => onNavigate('advisory', 'market'),
    },
    {
      title: qc.community?.title || 'Community Forum',
      desc: qc.community?.desc || 'Discuss crop issues, bulk-buy inputs & share real field results.',
      icon: Users,
      tone: 'bg-amber-50 text-amber-900',
      action: () => onNavigate('community'),
    },
    {
      title: qc.equipment?.title || 'Equipment Sharing',
      desc: qc.equipment?.desc || 'Borrow or hire tractors, sprayers & weeders from neighbors.',
      icon: Tractor,
      tone: 'bg-stone-100 text-stone-800',
      action: () => onNavigate('community', 'equipment'),
    },
    {
      title: qc.expert?.title || 'Ask an Agri-Expert',
      desc: qc.expert?.desc || 'Submit crop symptoms and receive verified guidance.',
      icon: MessageSquareHeart,
      tone: 'bg-teal-50 text-teal-900',
      action: () => onNavigate('expert'),
    },
  ];

  return (
    <div className="space-y-12 pb-12">
      {/* Urgent Alerts Banner */}
      {urgentAlerts.length > 0 && (
        <section className="bg-orange-50/90 border border-orange-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-alert text-white shrink-0 mt-0.5">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-alert">
                  {urgentAlerts[0].severity === 'urgent'
                    ? (hx.urgentAdvisory || 'Urgent Advisory')
                    : (hx.weatherNotice || 'Weather Notice')}
                </span>
                <span className="text-xs text-muted">· {urgentAlerts[0].location}</span>
              </div>
              <p className="text-sm font-semibold text-ink mt-0.5">{urgentAlerts[0].title}</p>
              <p className="text-xs sm:text-sm text-muted line-clamp-1">{urgentAlerts[0].description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('alerts')}
            className="btn-secondary text-xs py-2 px-3.5 shrink-0 border-orange-300 text-alert hover:bg-orange-100"
          >
            {hx.allAlerts || 'All Alerts'} ({events.length}) <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      )}

      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-forest text-white shadow-xl">
        <div className="absolute inset-0">
          <img
            src="/images/hero-farm.jpg"
            alt="Sunlit green farmland"
            className="w-full h-full object-cover object-center opacity-35"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-forest-dark/95 via-forest/85 to-forest/45" />
        </div>

        <div className="relative z-10 px-6 py-12 sm:px-10 sm:py-16 lg:px-14 lg:py-20 grid lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8 space-y-5">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-xs font-semibold text-[#FDE6B0] border border-white/15">
              <span className="w-2 h-2 rounded-full bg-[#E9A825]" />
              {t.heroEyebrow}
            </span>
            <h1 className="text-3xl sm:text-5xl font-bold leading-[1.12] tracking-tight text-white">
              {t.heroTitle}
            </h1>
            <p className="text-base sm:text-lg text-white/85 max-w-2xl leading-relaxed">
              {t.heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('resources')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#E9A825] hover:bg-[#D99616] text-forest-dark font-bold text-sm sm:text-base shadow-sm transition cursor-pointer"
              >
                {t.ctaResources} <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('community')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/25 font-semibold text-sm sm:text-base backdrop-blur-xs transition cursor-pointer"
              >
                {t.ctaCommunity}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('expert')}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-white/90 hover:text-white font-semibold text-sm underline underline-offset-4 cursor-pointer"
              >
                {t.ctaExpert}
              </button>
            </div>
          </div>

          {/* Live Community Stats */}
          <div className="lg:col-span-4 grid grid-cols-2 gap-3">
            {[
              { label: t.stats.members, value: stats?.members ?? '—' },
              { label: t.stats.resources, value: stats?.resources ?? '—' },
              { label: t.stats.discussions, value: stats?.discussions ?? '—' },
              { label: t.stats.answered, value: stats?.answeredQuestions ?? '—' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-4"
              >
                <div className="font-display text-2xl sm:text-3xl font-bold text-[#FDE6B0]">
                  {item.value}
                </div>
                <div className="text-xs text-white/80 mt-0.5 leading-snug">{item.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quick Access Grid */}
      <section>
        <div className="flex items-end justify-between mb-5">
          <div>
            <h2 className="text-2xl font-bold text-ink">{t.quickAccess}</h2>
            <p className="text-sm text-muted mt-0.5">{t.quickAccessSub || 'Jump straight to the tools farmers use every day.'}</p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                type="button"
                onClick={card.action}
                className="card-surface card-surface-hover p-5 text-left flex items-start gap-4 cursor-pointer group"
              >
                <div className={`p-3 rounded-xl shrink-0 ${card.tone}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-sans font-bold text-base text-ink group-hover:text-forest transition flex items-center gap-1">
                    {card.title}
                    <ArrowRight className="w-4 h-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition" />
                  </h3>
                  <p className="text-sm text-muted mt-1 leading-relaxed">{card.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Resources */}
      <section>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-2xl font-bold text-ink">{t.featuredResources}</h2>
          <button
            type="button"
            onClick={() => onNavigate('resources')}
            className="text-sm font-semibold text-forest hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            {t.viewAll} <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          {featured.map((res) => (
            <article
              key={res.id}
              onClick={() => onOpenResource(res)}
              className="card-surface card-surface-hover p-5 flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-sage text-forest">
                    {res.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-muted">
                    <Clock className="w-3.5 h-3.5" /> {res.readTime}
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-ink leading-snug">{res.title}</h3>
                <p className="text-sm text-muted mt-2 line-clamp-3 leading-relaxed">{res.summary}</p>
              </div>
              <div className="flex items-center justify-between pt-4 mt-4 border-t border-line text-xs text-muted">
                <span className="font-medium text-ink">{res.authorName}</span>
                <span className="inline-flex items-center gap-1 font-semibold text-forest">
                  <ThumbsUp className="w-3.5 h-3.5" /> {res.upvotes}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Community Highlight Split */}
      <section className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden min-h-[280px] bg-forest-dark shadow-md">
          <img
            src="/images/community-farmers.jpg"
            alt="Farmers sharing knowledge with an agricultural advisor"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/25 to-transparent flex flex-col justify-end p-6 text-white">
            <span className="text-xs font-bold uppercase tracking-wider text-[#FDE6B0]">
              {hx.peerCollab || 'Peer Collaboration'}
            </span>
            <h3 className="text-2xl font-bold mt-1 leading-snug">
              {hx.peerTitle || 'Stronger harvests when villages share what works.'}
            </h3>
            <p className="text-sm text-white/85 mt-2">
              {hx.peerDesc || 'Coordinate bulk input orders, share canal schedules, and swap farm tools right inside Smart Reach-Out.'}
            </p>
            <div className="mt-4">
              <button
                type="button"
                onClick={() => onNavigate('community')}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#FDE6B0] hover:underline cursor-pointer"
              >
                {hx.openForum || 'Open Community Forum'} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold text-ink">{t.latestDiscussions}</h2>
            <button
              type="button"
              onClick={() => onNavigate('community')}
              className="text-sm font-semibold text-forest hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              {t.viewAll} <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-3">
            {recentPosts.map((post) => (
              <div
                key={post.id}
                onClick={() => onOpenPost(post)}
                className="card-surface card-surface-hover p-4 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted">
                  <span className="px-2 py-0.5 rounded-md bg-cream font-semibold text-ink border border-line">
                    {post.category}
                  </span>
                  <span>{timeAgo(post.createdAt)}</span>
                </div>
                <h3 className="font-sans font-bold text-base text-ink mt-1.5 leading-snug">
                  {post.title}
                </h3>
                <div className="flex items-center justify-between mt-3 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <span className="font-medium text-ink">{post.authorName}</span>
                    {post.authorRole !== 'farmer' && <BadgeCheck className="w-3.5 h-3.5 text-forest-light" />}
                    · {post.authorVillage}
                  </span>
                  <span className="inline-flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <ThumbsUp className="w-3.5 h-3.5" /> {post.upvotes}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="w-3.5 h-3.5" /> {post.replies?.length || 0}
                    </span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Google Sites Integration Callout */}
      <section className="card-surface bg-cream/70 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-forest text-white shrink-0">
            <Code2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-sans font-bold text-base text-ink">
              {hx.embedTitle || 'Ready to embed inside Google Sites'}
            </h3>
            <p className="text-sm text-muted mt-0.5 max-w-2xl">
              {hx.embedDesc || 'Smart Reach-Out includes a clean iframe embed mode (?embed=true) and a ready-to-paste snippet so you can publish it directly inside any Google Sites page.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenEmbedGuide}
          className="btn-secondary text-sm shrink-0"
        >
          {hx.getSnippet || 'Get Embed Snippet'}
        </button>
      </section>
    </div>
  );
}
