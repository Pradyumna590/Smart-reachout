import React, { useState } from 'react';
import {
  Bell,
  AlertTriangle,
  Calendar,
  MapPin,
  Users,
  Plus,
  Check,
} from 'lucide-react';
import Modal from './Modal.jsx';
import SourceBadge from './SourceBadge.jsx';
import { apiFetch } from '../api.js';
import { formatDate, getGuestId } from '../utils.js';
import { useT } from '../i18n.js';

export default function AlertsView({
  lang = 'en',
  events,
  setEvents,
  user,
  onOpenAuth,
  onToast,
}) {
  const t = useT(lang);
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '',
    type: 'Workshop',
    severity: 'info',
    date: new Date().toISOString().slice(0, 10),
    location: '',
    description: '',
    organizer: '',
  });

  const participantId = user?.id || getGuestId();

  const handleRsvp = async (id) => {
    try {
      const data = await apiFetch(`/api/events/${id}/rsvp`, {
        method: 'POST',
        body: { guestId: participantId },
      });
      setEvents((prev) => prev.map((e) => (e.id === id ? data.event : e)));
      const joined = data.event.rsvps.includes(participantId);
      onToast(joined ? 'RSVP confirmed!' : 'RSVP removed.');
    } catch (err) {
      onToast(err.message, 'error');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data = await apiFetch('/api/events', { method: 'POST', body: form });
      setEvents((prev) => [data.event, ...prev]);
      setShowCreate(false);
      setForm({
        title: '',
        type: 'Workshop',
        severity: 'info',
        date: new Date().toISOString().slice(0, 10),
        location: '',
        description: '',
        organizer: '',
      });
      onToast('Notice published to the community board!');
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
          <h1 className="text-3xl font-bold text-ink">{t.headings?.alerts || 'Alerts & Community Events'}</h1>
          <p className="text-muted mt-1">
            Stay ahead of weather/pest alerts and RSVP for soil testing camps, workshops, and Krishi Melas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!user) {
              onToast('Please sign in to post an event or alert.', 'error');
              onOpenAuth?.();
              return;
            }
            setShowCreate(true);
          }}
          className="btn-primary shrink-0"
        >
          <Plus className="w-4 h-4" /> Post Alert / Event
        </button>
      </div>

      <div className="space-y-4">
        {events.map((evt) => {
          const isJoined = (evt.rsvps || []).includes(participantId);
          const isUrgent = evt.severity === 'urgent';
          const isWarning = evt.severity === 'warning';
          return (
            <article
              key={evt.id}
              className={`rounded-2xl border p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 ${
                isUrgent
                  ? 'bg-orange-50/90 border-orange-300'
                  : isWarning
                  ? 'bg-amber-50/70 border-amber-200'
                  : 'bg-white border-line shadow-xs'
              }`}
            >
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold ${
                      isUrgent
                        ? 'bg-alert text-white'
                        : isWarning
                        ? 'bg-amber-600 text-white'
                        : 'bg-sage text-forest'
                    }`}
                  >
                    {(evt.typeKey || evt.type) === 'Alert' ? <AlertTriangle className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
                    {evt.type}
                  </span>
                  <span className="inline-flex items-center gap-1 text-muted font-medium">
                    <Calendar className="w-3.5 h-3.5" /> {formatDate(evt.date)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-muted font-medium">
                    <MapPin className="w-3.5 h-3.5" /> {evt.location}
                  </span>
                </div>
                <h3 className="font-display text-xl font-bold text-ink">{evt.title}</h3>
                <p className="text-sm text-ink/85 leading-relaxed max-w-3xl">{evt.description}</p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted pt-1">
                  <SourceBadge type={evt.sourceType || 'Sample'} label={evt.sourceLabel} lang={lang} />
                  <span>Posted by {evt.organizer}</span>
                  {evt.updatedAt && (
                    <span>· {t.sources?.updated || 'Updated'} {formatDate(evt.updatedAt)}</span>
                  )}
                </div>
              </div>

              <div className="flex md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                  <Users className="w-4 h-4 text-forest" /> {evt.rsvps?.length || 0} {(evt.typeKey || evt.type) === 'Alert' ? 'acknowledged' : 'going'}
                </span>
                <button
                  type="button"
                  onClick={() => handleRsvp(evt.id)}
                  className={isJoined ? 'btn-primary text-sm py-2 px-4' : 'btn-secondary text-sm py-2 px-4'}
                >
                  {isJoined && <Check className="w-4 h-4" />}
                  {(evt.typeKey || evt.type) === 'Alert'
                    ? isJoined ? 'Acknowledged' : 'Acknowledge'
                    : isJoined ? 'Going (RSVP’d)' : 'RSVP / Join'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Create Modal */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="Post an Alert or Event"
        subtitle="Broadcast a pest/weather notice or invite farmers to an upcoming training session."
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Title *</label>
            <input className="input-field" required placeholder="e.g. Organic Pest Control Field Demo" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Type</label>
              <select className="input-field" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option>Workshop</option>
                <option>Camp</option>
                <option>Event</option>
                <option value="Alert" disabled={user?.role !== 'coordinator'}>
                  Alert {user?.role !== 'coordinator' ? '(Coordinator only)' : ''}
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Priority</label>
              <select className="input-field" value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}>
                <option value="info">Standard</option>
                <option value="warning" disabled={user?.role !== 'coordinator'}>
                  Warning {user?.role !== 'coordinator' ? '(Coordinator only)' : ''}
                </option>
                <option value="urgent" disabled={user?.role !== 'coordinator'}>
                  Urgent {user?.role !== 'coordinator' ? '(Coordinator only)' : ''}
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Date</label>
              <input className="input-field" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Location</label>
            <input className="input-field" placeholder="e.g. Panchayat Bhavan, Guntur" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Details *</label>
            <textarea className="input-field" rows={3} required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Publishing...' : 'Publish'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
