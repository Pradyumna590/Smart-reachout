import React, { useEffect, useMemo, useState } from 'react';
import {
  CloudSun,
  Droplets,
  Wind,
  CloudRain,
  Sprout,
  TrendingUp,
  TrendingDown,
  Minus,
  Landmark,
  Search,
  Plus,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import Modal from './Modal.jsx';
import SourceBadge from './SourceBadge.jsx';
import { apiFetch } from '../api.js';
import { formatDate, formatINR, formatShortDay, timeAgo } from '../utils.js';
import { useT } from '../i18n.js';

export default function AdvisoryView({
  lang = 'en',
  initialSubTab = 'weather',
  crops,
  market,
  setMarket,
  schemes,
  user,
  onOpenAuth,
  onToast,
}) {
  const t = useT(lang);
  const [subTab, setSubTab] = useState(initialSubTab);
  const [region, setRegion] = useState('guntur');
  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(true);

  const [cropQuery, setCropQuery] = useState('');
  const [cropSeason, setCropSeason] = useState('all');

  const [marketQuery, setMarketQuery] = useState('');
  const [schemeQuery, setSchemeQuery] = useState('');
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [priceForm, setPriceForm] = useState({
    commodity: '',
    mandi: '',
    minPrice: '',
    maxPrice: '',
    modalPrice: '',
    unit: 'Quintal',
    reportedBy: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const loadWeather = async (reg, activeLang = lang) => {
    setWeatherLoading(true);
    try {
      const data = await apiFetch(
        `/api/weather?region=${encodeURIComponent(reg)}&lang=${encodeURIComponent(activeLang)}`
      );
      setWeather(data);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setWeatherLoading(false);
    }
  };

  useEffect(() => {
    loadWeather(region, lang);
  }, [region, lang]);

  const filteredCrops = useMemo(() => {
    const q = cropQuery.trim().toLowerCase();
    return crops.filter((c) => {
      if (cropSeason !== 'all' && !(c.seasonKey || c.season).toLowerCase().includes(cropSeason)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.pests.toLowerCase().includes(q) ||
        c.soil.toLowerCase().includes(q)
      );
    });
  }, [crops, cropQuery, cropSeason]);

  const filteredMarket = useMemo(() => {
    const q = marketQuery.trim().toLowerCase();
    if (!q) return market;
    return market.filter(
      (m) => m.commodity.toLowerCase().includes(q) || m.mandi.toLowerCase().includes(q)
    );
  }, [market, marketQuery]);

  const filteredSchemes = useMemo(() => {
    const q = schemeQuery.trim().toLowerCase();
    if (!q) return schemes;
    return schemes.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.benefit.toLowerCase().includes(q)
    );
  }, [schemes, schemeQuery]);

  const handleReportPrice = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data = await apiFetch('/api/market', { method: 'POST', body: priceForm });
      setMarket((prev) => [data.entry, ...prev]);
      setShowPriceModal(false);
      setPriceForm({
        commodity: '',
        mandi: '',
        minPrice: '',
        maxPrice: '',
        modalPrice: '',
        unit: 'Quintal',
        reportedBy: '',
      });
      onToast('Local mandi price reported!');
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div>
        <h1 className="text-3xl font-bold text-ink">{t.headings?.advisory || 'Weather, Crop Advisory & Market Desk'}</h1>
        <p className="text-muted mt-1">
          Timely local forecasts, seasonal crop calendars, mandi prices, and verified government support schemes.
        </p>
      </div>

      {/* Sub-navigation */}
      <div className="inline-flex flex-wrap gap-1.5 p-1.5 bg-cream rounded-2xl border border-line">
        {[
          { id: 'weather', label: 'Weather & Field Advice', icon: CloudSun },
          { id: 'crops', label: 'Crop Calendar', icon: Sprout },
          { id: 'market', label: 'Mandi Prices & Schemes', icon: Landmark },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
              subTab === id
                ? 'bg-forest text-white shadow-xs'
                : 'text-muted hover:text-ink hover:bg-white/60'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Weather Tab */}
      {subTab === 'weather' && (
        <div className="space-y-6">
          <div className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-ink">Select Farming District</h2>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                {weather && (
                  <SourceBadge
                    type={weather.sourceType || (weather.source === 'live' ? 'Live: Open-Meteo' : 'Sample')}
                    label={weather.sourceLabel}
                    lang={lang}
                  />
                )}
                <p className="text-xs text-muted">
                  {weather?.sourceLabel || 'Loading weather...'}
                  {weather?.updatedAt && ` · ${t.sources?.updated || 'Updated'} ${timeAgo(weather.updatedAt)}`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                className="input-field sm:w-72"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                aria-label="Select region"
              >
                {(weather?.regions || [
                  { id: 'guntur', name: 'Guntur, Andhra Pradesh' },
                  { id: 'warangal', name: 'Warangal, Telangana' },
                  { id: 'indore', name: 'Indore, Madhya Pradesh' },
                  { id: 'nashik', name: 'Nashik, Maharashtra' },
                  { id: 'anand', name: 'Anand, Gujarat' },
                  { id: 'karnal', name: 'Karnal, Haryana' },
                  { id: 'davanagere', name: 'Davanagere, Karnataka' },
                ]).map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => loadWeather(region)}
                aria-label="Refresh weather"
                className="btn-secondary p-2.5"
              >
                <RefreshCw className={`w-4 h-4 ${weatherLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {weather?.isFallback && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 flex items-center gap-2.5 text-sm text-amber-900 font-medium">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>{t.sources?.fallbackWarning || 'Showing offline fallback sample weather — not live data.'}</span>
            </div>
          )}

          {weather && (
            <>
              <div className="grid lg:grid-cols-12 gap-5">
                {/* Current Card */}
                <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-forest to-forest-dark text-white p-6 flex flex-col justify-between shadow-md">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#FDE6B0]">
                        Current Conditions
                      </span>
                      <h3 className="text-xl font-bold mt-1">{weather.regionName}</h3>
                      <p className="text-sm text-white/80">{weather.current.condition}</p>
                    </div>
                    <CloudSun className="w-12 h-12 text-[#E9A825]" />
                  </div>
                  <div className="my-6">
                    <span className="font-display text-6xl font-bold">{weather.current.temp}°</span>
                    <span className="text-2xl text-white/75">C</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-4 border-t border-white/15 text-xs">
                    <div className="bg-white/10 rounded-xl p-2.5">
                      <div className="flex items-center gap-1 text-white/75">
                        <Droplets className="w-3.5 h-3.5" /> Humidity
                      </div>
                      <div className="font-bold text-sm mt-1">{weather.current.humidity}%</div>
                    </div>
                    <div className="bg-white/10 rounded-xl p-2.5">
                      <div className="flex items-center gap-1 text-white/75">
                        <Wind className="w-3.5 h-3.5" /> Wind
                      </div>
                      <div className="font-bold text-sm mt-1">{weather.current.wind} km/h</div>
                    </div>
                    <div className="bg-white/10 rounded-xl p-2.5">
                      <div className="flex items-center gap-1 text-white/75">
                        <CloudRain className="w-3.5 h-3.5" /> Rain
                      </div>
                      <div className="font-bold text-sm mt-1">{weather.current.rainChance}%</div>
                    </div>
                  </div>
                </div>

                {/* Advisories + 5-day */}
                <div className="lg:col-span-7 space-y-5">
                  <div className="card-surface p-5 space-y-3">
                    <h3 className="font-sans font-bold text-base text-ink">{t.headings?.weatherAdvisories || 'Actionable Field Advisories'}</h3>
                    <div className="space-y-2.5">
                      {weather.advisories.map((tip, i) => (
                        <div
                          key={i}
                          className={`p-3.5 rounded-xl border flex items-start gap-3 ${
                            tip.level === 'warning'
                              ? 'bg-orange-50 border-orange-200'
                              : 'bg-sage/60 border-forest/15'
                          }`}
                        >
                          {tip.level === 'warning' ? (
                            <AlertTriangle className="w-5 h-5 text-alert shrink-0 mt-0.5" />
                          ) : (
                            <CheckCircle2 className="w-5 h-5 text-forest-light shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div className="font-semibold text-sm text-ink">{tip.title}</div>
                            <p className="text-xs sm:text-sm text-muted mt-0.5">{tip.text}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="card-surface p-5">
                    <h3 className="font-sans font-bold text-base text-ink mb-3">{t.headings?.forecast5 || '5-Day Outlook'}</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {weather.forecast.map((day) => (
                        <div
                          key={day.date}
                          className="rounded-xl bg-parchment border border-line p-3 text-center"
                        >
                          <div className="text-xs font-semibold text-ink">{formatShortDay(day.date)}</div>
                          <div className="text-[11px] text-muted mt-1 min-h-[28px] leading-tight">
                            {day.condition}
                          </div>
                          <div className="font-bold text-sm text-forest mt-1.5">
                            {day.max}° <span className="text-muted font-normal">/ {day.min}°</span>
                          </div>
                          <div className="inline-flex items-center gap-1 text-[11px] text-muted mt-1">
                            <CloudRain className="w-3 h-3 text-sky-600" /> {day.rainChance}%
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Crop Calendar Tab */}
      {subTab === 'crops' && (
        <div className="space-y-5">
          <div className="card-surface p-4 grid sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8 relative">
              <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                className="input-field pl-10"
                placeholder="Search crops, soil types, or pests (e.g. wheat, bollworm, black soil)..."
                value={cropQuery}
                onChange={(e) => setCropQuery(e.target.value)}
              />
            </div>
            <div className="sm:col-span-4">
              <select className="input-field" value={cropSeason} onChange={(e) => setCropSeason(e.target.value)}>
                <option value="all">{t.filters?.allSeasons || 'All Seasons'}</option>
                <option value="kharif">{t.filters?.seasons?.Kharif || 'Kharif'}</option>
                <option value="rabi">{t.filters?.seasons?.Rabi || 'Rabi'}</option>
                <option value="year-round">{t.filters?.seasons?.['Year-Round'] || 'Year-Round'}</option>
              </select>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            {filteredCrops.map((crop) => (
              <div key={crop.id} className="card-surface p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xl font-bold text-ink">{crop.name}</h3>
                    <p className="text-xs text-muted mt-0.5">Duration: {crop.duration} · Temp: {crop.tempRange}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-sage text-forest shrink-0">
                    {crop.season}
                  </span>
                </div>
                {crop.hasHiddenDoses && (
                  <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                    {t.sources?.dosesHidden || 'Chemical doses hidden pending review'}
                  </p>
                )}
                <dl className="grid grid-cols-1 gap-2 text-sm pt-2 border-t border-line">
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-wider text-muted">Sowing Window</dt>
                    <dd className="text-ink font-medium">{crop.sowingWindow}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-wider text-muted">Ideal Soil & Water</dt>
                    <dd className="text-ink/90">{crop.soil}. <span className="text-muted">{crop.waterNeed}.</span></dd>
                  </div>
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-wider text-alert">Watch Out For</dt>
                    <dd className="text-ink/90">{crop.pests}</dd>
                  </div>
                  <div className="p-3 rounded-xl bg-parchment border border-line">
                    <dt className="text-xs font-bold uppercase tracking-wider text-forest">Recommended Practice</dt>
                    <dd className="text-ink/90 mt-0.5">{crop.remedy}</dd>
                  </div>
                </dl>
                <div className="text-xs font-semibold text-forest pt-1">
                  Expected Yield: <span className="text-ink">{crop.expectedYield}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Market & Schemes Tab */}
      {subTab === 'market' && (
        <div className="space-y-10">
          {/* Mandi Prices */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-ink">{t.headings?.mandi || 'Mandi / Market Prices'}</h2>
                <p className="text-sm text-muted">Compare min, max, and modal rates per quintal or submit a report from your local market.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    onToast('Please sign in to report a local mandi price.', 'error');
                    onOpenAuth?.();
                    return;
                  }
                  setShowPriceModal(true);
                }}
                className="btn-primary text-sm shrink-0"
              >
                <Plus className="w-4 h-4" /> Report Local Price
              </button>
            </div>

            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                className="input-field pl-10"
                placeholder="Filter by commodity or mandi (e.g. Guntur, Wheat)..."
                value={marketQuery}
                onChange={(e) => setMarketQuery(e.target.value)}
              />
            </div>

            <div className="card-surface overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="bg-parchment border-b border-line text-xs font-bold uppercase tracking-wider text-muted">
                    <th className="py-3.5 px-4">Commodity</th>
                    <th className="py-3.5 px-4">Mandi / Market</th>
                    <th className="py-3.5 px-4 text-right">Min</th>
                    <th className="py-3.5 px-4 text-right">Max</th>
                    <th className="py-3.5 px-4 text-right">Modal Price</th>
                    <th className="py-3.5 px-4 text-right">Trend</th>
                    <th className="py-3.5 px-4">Source</th>
                    <th className="py-3.5 px-4 text-right">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm">
                  {filteredMarket.map((m) => {
                    const diff = m.modalPrice - (m.prevModal || m.modalPrice);
                    const pct = m.prevModal ? ((diff / m.prevModal) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={m.id} className="hover:bg-parchment/60 transition">
                        <td className="py-3.5 px-4 font-semibold text-ink">{m.commodity}</td>
                        <td className="py-3.5 px-4 text-muted">{m.mandi}</td>
                        <td className="py-3.5 px-4 text-right text-muted">{formatINR(m.minPrice)}</td>
                        <td className="py-3.5 px-4 text-right text-muted">{formatINR(m.maxPrice)}</td>
                        <td className="py-3.5 px-4 text-right font-bold text-forest">
                          {formatINR(m.modalPrice)}
                          <span className="text-[11px] font-normal text-muted">/{m.unit}</span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {diff > 0 ? (
                            <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                              <TrendingUp className="w-3.5 h-3.5" /> +{pct}%
                            </span>
                          ) : diff < 0 ? (
                            <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-alert bg-orange-50 px-2 py-0.5 rounded-full">
                              <TrendingDown className="w-3.5 h-3.5" /> {pct}%
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-muted bg-cream px-2 py-0.5 rounded-full">
                              <Minus className="w-3.5 h-3.5" /> 0%
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <SourceBadge type={m.sourceType || 'Sample'} label={m.sourceLabel} lang={lang} />
                        </td>
                        <td className="py-3.5 px-4 text-right text-xs text-muted whitespace-nowrap" title={formatDate(m.updatedAt)}>
                          {formatDate(m.updatedAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Government Schemes */}
          <section className="space-y-4">
            <div>
              <h2 className="text-2xl font-bold text-ink">{t.headings?.schemes || 'Government Schemes & Subsidies'}</h2>
              <p className="text-sm text-muted">Key central programs supporting farmer income, insurance, credit, and micro-irrigation.</p>
            </div>
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                className="input-field pl-10"
                placeholder="Search schemes (e.g. PM-KISAN, solar, drip, insurance)..."
                value={schemeQuery}
                onChange={(e) => setSchemeQuery(e.target.value)}
              />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              {filteredSchemes.map((s) => (
                <div key={s.id} className="card-surface p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-harvest-light text-[#9A5212]">
                        {s.category}
                      </span>
                      <span className="text-xs font-medium text-forest">{s.status}</span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-ink">{s.name}</h3>
                    <p className="text-sm text-ink/90 leading-relaxed">
                      <strong className="text-forest">Benefit:</strong> {s.benefit}
                    </p>
                    <p className="text-xs sm:text-sm text-muted">
                      <strong className="text-ink">Eligibility:</strong> {s.eligibility}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {s.documents.map((doc) => (
                        <span key={doc} className="px-2 py-0.5 rounded-md bg-cream border border-line text-[11px] font-medium text-ink">
                          {doc}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <SourceBadge type={s.sourceType || 'Summary: check official portal'} label={s.sourceLabel} lang={lang} />
                      <span>{s.sourceLabel}</span>
                      {s.lastUpdated && (
                        <span>· {t.sources?.updated || 'Updated'} {formatDate(s.lastUpdated)}</span>
                      )}
                    </div>
                    <a
                      href={s.applyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline"
                    >
                      Visit Official Portal <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Report Price Modal */}
      <Modal
        open={showPriceModal}
        onClose={() => setShowPriceModal(false)}
        title="Report Local Mandi Price"
        subtitle="Help nearby farmers make better selling decisions with today's observed rate."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleReportPrice} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Commodity *</label>
            <input className="input-field" required placeholder="e.g. Paddy (BPT-5204)" value={priceForm.commodity} onChange={(e) => setPriceForm({ ...priceForm, commodity: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Mandi / Market *</label>
            <input className="input-field" required placeholder="e.g. Tenali, AP" value={priceForm.mandi} onChange={(e) => setPriceForm({ ...priceForm, mandi: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Min (₹)</label>
              <input className="input-field" type="number" min="1" placeholder="2200" value={priceForm.minPrice} onChange={(e) => setPriceForm({ ...priceForm, minPrice: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Modal (₹) *</label>
              <input className="input-field" type="number" min="1" required placeholder="2400" value={priceForm.modalPrice} onChange={(e) => setPriceForm({ ...priceForm, modalPrice: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Max (₹)</label>
              <input className="input-field" type="number" min="1" placeholder="2600" value={priceForm.maxPrice} onChange={(e) => setPriceForm({ ...priceForm, maxPrice: e.target.value })} />
            </div>
          </div>
          {!user && (
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Your Name</label>
              <input className="input-field" placeholder="Optional" value={priceForm.reportedBy} onChange={(e) => setPriceForm({ ...priceForm, reportedBy: e.target.value })} />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowPriceModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Saving...' : 'Submit Price'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
