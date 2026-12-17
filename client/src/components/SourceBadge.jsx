import React from 'react';
import { ShieldCheck, Users, Database, Radio, FileText, Clock, BadgeCheck } from 'lucide-react';
import { useT } from '../i18n.js';

export default function SourceBadge({ type = 'Sample', label, lang = 'en' }) {
  const t = useT(lang);
  const s = t.sources || {};

  const map = {
    Official: {
      text: s.official || 'Official',
      cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      Icon: ShieldCheck,
    },
    'Live: Open-Meteo': {
      text: s.liveOpenMeteo || 'Live: Open-Meteo',
      cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      Icon: Radio,
    },
    'Summary: check official portal': {
      text: s.summaryPortal || 'Summary: check official portal',
      cls: 'bg-stone-100 text-stone-800 border-stone-300',
      Icon: FileText,
    },
    'Expert-verified': {
      text: s.expertVerified || 'Expert-verified',
      cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      Icon: BadgeCheck,
    },
    Coordinator: {
      text: s.coordinator || 'Coordinator',
      cls: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      Icon: ShieldCheck,
    },
    'Community-reported': {
      text: s.community || 'Community-reported',
      cls: 'bg-sky-50 text-sky-800 border-sky-200',
      Icon: Users,
    },
    'Pending review': {
      text: s.pendingReview || 'Pending review',
      cls: 'bg-amber-50 text-amber-900 border-amber-300',
      Icon: Clock,
    },
    Sample: {
      text: s.sample || 'Sample',
      cls: 'bg-amber-50 text-amber-800 border-amber-200',
      Icon: Database,
    },
  };

  const cfg = map[type] || map.Sample;
  const Icon = cfg.Icon;

  return (
    <span
      title={label || cfg.text}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${cfg.cls}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span>{cfg.text}</span>
    </span>
  );
}
