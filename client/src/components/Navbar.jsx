import React, { useState } from 'react';
import {
  Sprout,
  Home,
  BookOpen,
  CloudSun,
  Users,
  MessageSquareHeart,
  Bell,
  Menu,
  X,
  LogOut,
  BadgeCheck,
  ExternalLink,
  Code2,
} from 'lucide-react';
import { LANGUAGES, useT } from '../i18n.js';
import { roleLabel } from '../utils.js';

const NAV_ITEMS = [
  { id: 'home', icon: Home },
  { id: 'resources', icon: BookOpen },
  { id: 'advisory', icon: CloudSun },
  { id: 'community', icon: Users },
  { id: 'expert', icon: MessageSquareHeart },
  { id: 'alerts', icon: Bell },
];

export default function Navbar({
  activeTab,
  setActiveTab,
  lang,
  setLang,
  user,
  onOpenAuth,
  onLogout,
  embedMode,
  onToggleEmbed,
  urgentCount,
}) {
  const t = useT(lang);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (id) => {
    setActiveTab(id);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (embedMode) {
    return (
      <header className="sticky top-0 z-40 bg-forest text-white shadow-sm no-print">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 h-12 flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center gap-2 shrink-0">
            <Sprout className="w-5 h-5 text-[#E9A825]" />
            <span className="font-display font-bold text-sm tracking-tight">{t.brand}</span>
          </div>
          <nav className="flex items-center gap-1" aria-label="Embedded navigation">
            {NAV_ITEMS.map(({ id }) => (
              <button
                key={id}
                type="button"
                onClick={() => handleNav(id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  activeTab === id ? 'bg-white text-forest' : 'text-white/85 hover:bg-white/10'
                }`}
              >
                {t.nav[id]}
              </button>
            ))}
          </nav>
          <a
            href={window.location.pathname}
            target="_blank"
            rel="noreferrer"
            className="hidden sm:inline-flex items-center gap-1 text-xs text-white/80 hover:text-white shrink-0"
          >
            {t.openFull}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-40 bg-parchment/95 backdrop-blur-md border-b border-line no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-16 flex items-center justify-between gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center gap-2.5 text-left group cursor-pointer shrink-0"
          >
            <div className="w-10 h-10 rounded-xl bg-forest flex items-center justify-center shadow-sm group-hover:bg-forest-dark transition">
              <Sprout className="w-5 h-5 text-[#E9A825]" />
            </div>
            <div className="leading-tight">
              <span className="font-display font-bold text-lg text-forest block">{t.brand}</span>
              <span className="text-[11px] font-medium text-muted hidden sm:block">{t.tagline}</span>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
            {NAV_ITEMS.map(({ id, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleNav(id)}
                  className={`relative inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                    active
                      ? 'bg-sage text-forest font-semibold'
                      : 'text-muted hover:text-ink hover:bg-cream/80'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.nav[id]}</span>
                  {id === 'alerts' && urgentCount > 0 && (
                    <span className="ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold rounded-full bg-alert text-white">
                      {urgentCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Language switcher */}
            <div className="hidden sm:flex items-center bg-cream rounded-lg p-0.5 border border-line" role="group" aria-label="Language">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  title={l.full}
                  onClick={() => setLang(l.code)}
                  className={`px-2 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                    lang === l.code ? 'bg-white text-forest shadow-xs' : 'text-muted hover:text-ink'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>

            {/* Google Sites Embed Preview */}
            <button
              type="button"
              onClick={onToggleEmbed}
              title="Preview Google Sites Embed Mode"
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium text-muted hover:text-forest hover:bg-sage/60 border border-transparent hover:border-line transition cursor-pointer"
            >
              <Code2 className="w-4 h-4" />
              <span>Embed</span>
            </button>

            {/* Auth */}
            {user ? (
              <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-line">
                <div className="text-right leading-tight">
                  <div className="text-xs font-semibold text-ink flex items-center justify-end gap-1">
                    {user.name}
                    {user.verified && <BadgeCheck className="w-3.5 h-3.5 text-forest-light" title="Verified" />}
                  </div>
                  <div className="text-[11px] text-muted">{roleLabel(user.role)}</div>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  title={t.signOut}
                  className="p-2 rounded-lg text-muted hover:text-alert hover:bg-orange-50 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="btn-primary text-sm py-2 px-3.5"
              >
                {t.signIn}
              </button>
            )}

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle menu"
              className="lg:hidden p-2 rounded-lg text-ink hover:bg-cream transition cursor-pointer"
            >
              {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-line bg-white px-4 py-3 space-y-1 shadow-lg">
          {NAV_ITEMS.map(({ id, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNav(id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                  active ? 'bg-sage text-forest font-semibold' : 'text-ink hover:bg-parchment'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  {t.nav[id]}
                </span>
                {id === 'alerts' && urgentCount > 0 && (
                  <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-alert text-white">
                    {urgentCount}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-3 mt-2 border-t border-line flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-cream rounded-lg p-1">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setLang(l.code)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                    lang === l.code ? 'bg-white text-forest shadow-xs' : 'text-muted'
                  }`}
                >
                  {l.full}
                </button>
              ))}
            </div>
            {user && (
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  setMobileOpen(false);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-alert px-3 py-2 rounded-lg hover:bg-orange-50 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                {t.signOut}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
