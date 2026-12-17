import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { createStore, createId, cleanText, cleanUrl } from './store.js';
import { ensureSeeded } from './seed.js';
import {
  hashPassword,
  verifyPassword,
  publicUser,
  createSession,
  attachUser,
  requireAuth,
  requireRole,
} from './auth.js';
import {
  SUPPORTED_LANGS,
  normalizeLang,
  localizeWeatherCondition,
  localizeAdvisory,
  localizeResource,
  localizeCrop,
  localizeMarket,
  localizeScheme,
  localizeForumPost,
  localizeQuestion,
  localizeEvent,
  localizeEquipment,
} from './translations/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_EVENT_TYPES = ['Alert', 'Workshop', 'Camp', 'Event'];
const ALLOWED_SEVERITIES = ['info', 'warning', 'urgent'];

const REGIONS = {
  guntur: { name: 'Guntur, Andhra Pradesh', lat: 16.3067, lon: 80.4365, fallback: { temp: 28, humidity: 64, wind: 11, rainChance: 15, code: 2 } },
  warangal: { name: 'Warangal, Telangana', lat: 17.9689, lon: 79.5941, fallback: { temp: 27, humidity: 58, wind: 9, rainChance: 10, code: 1 } },
  indore: { name: 'Indore, Madhya Pradesh', lat: 22.7196, lon: 75.8577, fallback: { temp: 23, humidity: 48, wind: 12, rainChance: 5, code: 0 } },
  nashik: { name: 'Nashik, Maharashtra', lat: 19.9975, lon: 73.7898, fallback: { temp: 25, humidity: 52, wind: 14, rainChance: 20, code: 2 } },
  anand: { name: 'Anand, Gujarat', lat: 22.5645, lon: 72.9289, fallback: { temp: 26, humidity: 50, wind: 10, rainChance: 5, code: 1 } },
  karnal: { name: 'Karnal, Haryana', lat: 29.6857, lon: 76.9905, fallback: { temp: 18, humidity: 68, wind: 8, rainChance: 10, code: 3 } },
  davanagere: { name: 'Davanagere, Karnataka', lat: 14.4644, lon: 75.9218, fallback: { temp: 26, humidity: 60, wind: 13, rainChance: 25, code: 2 } },
};

function weatherLabel(code) {
  if (code === 0) return 'Clear Sky';
  if (code <= 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code <= 48) return 'Morning Fog / Mist';
  if (code <= 67) return 'Light to Moderate Rain';
  if (code <= 82) return 'Rain Showers';
  if (code >= 95) return 'Thunderstorm Risk';
  return 'Fair Weather';
}

function buildAdvisories({ temp, humidity, wind, rainChance }, lang = 'en') {
  const tips = [];
  if (rainChance >= 50) {
    tips.push({
      level: 'warning',
      ...localizeAdvisory('holdSpray', {
        title: 'Hold Pesticide Spraying',
        text: 'High rain chance may wash off foliar inputs. Postpone spraying and ensure field drainage channels are open.',
      }, lang),
    });
  } else if (wind > 18) {
    tips.push({
      level: 'warning',
      ...localizeAdvisory('windySpray', {
        title: 'Windy Spray Conditions',
        text: 'Wind speeds exceed 18 km/h. Avoid spraying mid-day to prevent drift; wait for calm early-morning hours.',
      }, lang),
    });
  } else {
    tips.push({
      level: 'good',
      ...localizeAdvisory('goodSpray', {
        title: 'Good Spraying Window',
        text: 'Low wind and rain risk—ideal for early-morning (6–9 AM) or late-evening foliar nutrition or neem sprays.',
      }, lang),
    });
  }

  if (humidity >= 75) {
    tips.push({
      level: 'warning',
      ...localizeAdvisory('fungalWatch', {
        title: 'Monitor for Fungal Disease',
        text: 'Elevated humidity favors blight, mildew, and rust. Scout lower leaves and avoid overhead evening irrigation.',
      }, lang),
    });
  } else if (temp >= 34) {
    tips.push({
      level: 'warning',
      ...localizeAdvisory('heatStress', {
        title: 'Heat Stress Protection',
        text: 'High daytime heat. Irrigate during early morning/evening and maintain straw or plastic mulch over tender roots.',
      }, lang),
    });
  } else if (temp <= 10) {
    tips.push({
      level: 'warning',
      ...localizeAdvisory('frostWatch', {
        title: 'Cool Night / Frost Watch',
        text: 'Provide light evening irrigation to sensitive vegetable and mustard plots to buffer root-zone temperature.',
      }, lang),
    });
  } else {
    tips.push({
      level: 'good',
      ...localizeAdvisory('goodFieldWork', {
        title: 'Favorable Field Work',
        text: 'Comfortable temperature and humidity for weeding, inter-cultivation, harvesting, and sun-drying grain.',
      }, lang),
    });
  }
  return tips;
}

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export async function createApp({ dbPath, databaseUrl, serveStatic = true, demoMode, rateLimits = {} } = {}) {
  const isDemoMode = demoMode !== undefined ? Boolean(demoMode) : process.env.DEMO_MODE === 'true';
  const store = createStore({ dbPath, databaseUrl });
  await store.init();
  await ensureSeeded(store, false, { includeDemoUsers: isDemoMode });

  if (process.env.NODE_ENV === 'production' && store.kind !== 'postgres') {
    console.warn('Warning: Running in production without DATABASE_URL; local JSON storage may be wiped on restart.');
  }

  const app = express();
  app.store = store;
  app.set('trust proxy', 1);

  // Allow iframe embedding ONLY from self and Google Sites embed hosts
  app.use(helmet({
    frameguard: false,
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
        'img-src': ["'self'", 'data:', 'https:'],
        'connect-src': ["'self'"],
        'frame-ancestors': [
          "'self'",
          'https://sites.google.com',
          'https://*.googleusercontent.com',
          'https://*.gstatic.com',
        ],
      },
    },
  }));
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use(attachUser(store));

  const authLimiter = rateLimit({
    windowMs: rateLimits.authWindowMs || 15 * 60 * 1000,
    max: rateLimits.authMax || Number(process.env.RATE_LIMIT_AUTH_MAX) || 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again later.' },
  });

  const postLimiter = rateLimit({
    windowMs: rateLimits.postWindowMs || 15 * 60 * 1000,
    max: rateLimits.postMax || Number(process.env.RATE_LIMIT_POST_MAX) || 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many submissions. Please slow down and try again shortly.' },
  });

  const reqLang = (req) => normalizeLang(req.query.lang || req.body?.lang);

  // Health, Config & Stats
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'smart-reach-out', storage: store.kind, timestamp: new Date().toISOString() });
  });

  app.get('/api/config', (_req, res) => {
    res.json({ demoMode: isDemoMode });
  });

  app.get('/api/stats', wrap(async (_req, res) => {
    const db = await store.read();
    const answeredQuestions = db.questions.filter((q) => q.status === 'answered').length;
    const totalReplies = db.forum.reduce((sum, p) => sum + (p.replies?.length || 0), 0);
    const approvedResources = db.resources.filter((r) => (r.status || 'approved') === 'approved').length;
    res.json({
      members: db.users.length,
      experts: db.users.filter((u) => u.role === 'expert' || u.role === 'coordinator').length,
      resources: approvedResources,
      discussions: db.forum.length,
      replies: totalReplies,
      answeredQuestions,
      openQuestions: db.questions.length - answeredQuestions,
      equipmentListings: db.equipment.length,
      upcomingEvents: db.events.length,
    });
  }));

  // Auth (public registration always creates an unverified farmer; staff are created via server/create-staff.js)
  app.post('/api/auth/register', authLimiter, wrap(async (req, res) => {
    const name = cleanText(req.body?.name, 80);
    const email = cleanText(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = 'farmer';
    const village = cleanText(req.body?.village, 120) || 'India';
    const crops = cleanText(req.body?.crops, 160) || 'Mixed Crops';
    const phone = cleanText(req.body?.phone, 30);

    if (!name || !email || !email.includes('@') || password.length < 6) {
      return res.status(400).json({ error: 'Please provide a valid name, email, and password (at least 6 characters).' });
    }

    const db = await store.read();
    if (db.users.some((u) => u.email === email)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const user = {
      id: createId('usr'),
      name,
      email,
      passwordHash: hashPassword(password),
      role,
      verified: false,
      village,
      crops,
      phone,
      joinedAt: new Date().toISOString(),
    };

    await store.update((d) => {
      d.users.push(user);
    });

    const token = await createSession(store, user.id);
    res.status(201).json({ token, user: publicUser(user) });
  }));

  app.post('/api/auth/login', authLimiter, wrap(async (req, res) => {
    const email = cleanText(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const db = await store.read();
    const user = db.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const token = await createSession(store, user.id);
    res.json({ token, user: publicUser(user) });
  }));

  app.post('/api/auth/logout', wrap(async (req, res) => {
    if (req.token) {
      await store.update((d) => {
        d.sessions = d.sessions.filter((s) => s.token !== req.token);
      });
    }
    res.json({ ok: true });
  }));

  app.get('/api/auth/me', (req, res) => {
    res.json({ user: req.user });
  });

  // Resources
  app.get('/api/resources', wrap(async (req, res) => {
    const lang = reqLang(req);
    const q = cleanText(req.query.q, 100).toLowerCase();
    const category = cleanText(req.query.category, 60);
    const season = cleanText(req.query.season, 40);
    const db = await store.read();
    let list = [...db.resources].filter((r) => {
      const status = r.status || 'approved';
      if (status === 'approved') return true;
      if (req.user?.role === 'expert') return true;
      if (req.user?.id && r.authorId === req.user.id) return true;
      return false;
    });
    if (category && category !== 'All') {
      list = list.filter((r) => r.category.toLowerCase() === category.toLowerCase());
    }
    if (season && season !== 'All') {
      list = list.filter((r) => r.season.toLowerCase() === season.toLowerCase());
    }
    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    let localized = list.map((r) => localizeResource(r, lang));
    if (q) {
      localized = localized.filter((r) =>
        r.title.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.categoryKey.toLowerCase().includes(q) ||
        (r.takeaways || []).some((t) => t.toLowerCase().includes(q))
      );
    }
    res.json({ resources: localized, lang });
  }));

  app.post('/api/resources', postLimiter, requireAuth, wrap(async (req, res) => {
    const lang = reqLang(req);
    const title = cleanText(req.body?.title, 160);
    const category = cleanText(req.body?.category, 60) || 'Crop Management';
    const season = cleanText(req.body?.season, 40) || 'Year-Round';
    const format = cleanText(req.body?.format, 40) || 'Guide';
    const summary = cleanText(req.body?.summary, 400);
    const rawContent = cleanText(req.body?.content, 8000);
    const rawTakeaways = cleanText(req.body?.takeaways, 1500);
    const externalUrl = cleanUrl(req.body?.externalUrl);

    if (!title || !summary) {
      return res.status(400).json({ error: 'Title and summary are required.' });
    }

    const content = rawContent
      ? rawContent.split(/\n+/).map((p) => p.trim()).filter(Boolean)
      : [summary];
    const takeaways = rawTakeaways
      ? rawTakeaways.split(/\n+/).map((t) => t.replace(/^[-•*]\s*/, '').trim()).filter(Boolean).slice(0, 8)
      : [];

    const wordCount = content.join(' ').split(/\s+/).length;
    const readTime = `${Math.max(1, Math.ceil(wordCount / 180))} min read`;
    const isExpert = req.user.role === 'expert';

    const resource = {
      id: createId('res'),
      title,
      category,
      season,
      format,
      readTime,
      summary,
      content,
      takeaways,
      authorId: req.user.id,
      authorName: req.user.name,
      authorRole: req.user.role,
      status: isExpert ? 'approved' : 'pending',
      doseReviews: {},
      externalUrl,
      views: 1,
      upvotes: 1,
      featured: false,
      createdAt: new Date().toISOString(),
    };

    await store.update((d) => {
      d.resources.unshift(resource);
    });
    res.status(201).json({ resource: localizeResource(resource, lang) });
  }));

  app.post('/api/resources/:id/approve', postLimiter, requireRole('expert'), wrap(async (req, res) => {
    const lang = reqLang(req);
    const approveDosesLang = req.body?.approveDosesLang ? cleanText(req.body.approveDosesLang, 10).toLowerCase() : null;
    if (approveDosesLang && !SUPPORTED_LANGS.includes(approveDosesLang)) {
      return res.status(400).json({ error: `Invalid approveDosesLang. Allowed: ${SUPPORTED_LANGS.join(', ')}.` });
    }

    const updated = await store.update((d) => {
      const item = d.resources.find((r) => r.id === req.params.id);
      if (!item) return null;
      item.status = 'approved';
      item.approvedBy = req.user.name;
      item.approvedAt = new Date().toISOString();
      item.doseReviews = item.doseReviews || {};
      if (approveDosesLang) {
        item.doseReviews[approveDosesLang] = {
          approved: true,
          reviewedBy: req.user.name,
          reviewedById: req.user.id,
          reviewedAt: new Date().toISOString(),
        };
      }
      return item;
    });
    if (!updated) return res.status(404).json({ error: 'Resource not found.' });
    res.json({ resource: localizeResource(updated, lang) });
  }));

  app.post('/api/resources/:id/view', wrap(async (req, res) => {
    const lang = reqLang(req);
    const updated = await store.update((d) => {
      const item = d.resources.find((r) => r.id === req.params.id);
      if (!item) return null;
      item.views = (item.views || 0) + 1;
      return item;
    });
    if (!updated) return res.status(404).json({ error: 'Resource not found.' });
    res.json({ resource: localizeResource(updated, lang) });
  }));

  app.post('/api/resources/:id/upvote', postLimiter, wrap(async (req, res) => {
    const lang = reqLang(req);
    const updated = await store.update((d) => {
      const item = d.resources.find((r) => r.id === req.params.id);
      if (!item) return null;
      item.upvotes = (item.upvotes || 0) + 1;
      return item;
    });
    if (!updated) return res.status(404).json({ error: 'Resource not found.' });
    res.json({ resource: localizeResource(updated, lang) });
  }));

  // Crops
  app.get('/api/crops', wrap(async (req, res) => {
    const lang = reqLang(req);
    const q = cleanText(req.query.q, 80).toLowerCase();
    const season = cleanText(req.query.season, 40).toLowerCase();
    const db = await store.read();
    let list = [...db.crops];
    if (season && season !== 'all') {
      list = list.filter((c) => c.season.toLowerCase().includes(season));
    }
    let localized = list.map((c) => localizeCrop(c, lang));
    if (q) {
      localized = localized.filter((c) =>
        c.name.toLowerCase().includes(q) ||
        c.pests.toLowerCase().includes(q) ||
        c.soil.toLowerCase().includes(q)
      );
    }
    res.json({ crops: localized, lang });
  }));

  // Market prices
  app.get('/api/market', wrap(async (req, res) => {
    const lang = reqLang(req);
    const q = cleanText(req.query.q, 80).toLowerCase();
    const db = await store.read();
    const sorted = [...db.market].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    let localized = sorted.map((m) => localizeMarket(m, lang));
    if (q) {
      localized = localized.filter((m) =>
        m.commodity.toLowerCase().includes(q) ||
        m.mandi.toLowerCase().includes(q)
      );
    }
    res.json({ market: localized, lang });
  }));

  app.post('/api/market', postLimiter, requireAuth, wrap(async (req, res) => {
    const commodity = cleanText(req.body?.commodity, 80);
    const mandi = cleanText(req.body?.mandi, 80);
    const minPrice = Number(req.body?.minPrice);
    const maxPrice = Number(req.body?.maxPrice);
    const modalPrice = Number(req.body?.modalPrice);
    const unit = cleanText(req.body?.unit, 30) || 'Quintal';

    if (!commodity || !mandi || !Number.isFinite(modalPrice) || modalPrice <= 0) {
      return res.status(400).json({ error: 'Commodity, mandi, and a valid modal price are required.' });
    }

    const entry = {
      id: createId('mkt'),
      commodity,
      mandi,
      minPrice: Number.isFinite(minPrice) && minPrice > 0 ? Math.round(minPrice) : Math.round(modalPrice * 0.92),
      maxPrice: Number.isFinite(maxPrice) && maxPrice > 0 ? Math.round(maxPrice) : Math.round(modalPrice * 1.08),
      modalPrice: Math.round(modalPrice),
      prevModal: Math.round(modalPrice),
      unit,
      reportedBy: req.user.name,
      sourceType: 'Community-reported',
      sourceLabel: `Reported by ${req.user.name}`,
      updatedAt: new Date().toISOString(),
    };

    await store.update((d) => {
      d.market.unshift(entry);
    });
    res.status(201).json({ entry });
  }));

  // Schemes
  app.get('/api/schemes', wrap(async (req, res) => {
    const lang = reqLang(req);
    const q = cleanText(req.query.q, 80).toLowerCase();
    const category = cleanText(req.query.category, 60);
    const db = await store.read();
    let list = [...db.schemes];
    if (category && category !== 'All') {
      list = list.filter((s) => s.category.toLowerCase() === category.toLowerCase());
    }
    let localized = list.map((s) => localizeScheme(s, lang));
    if (q) {
      localized = localized.filter((s) =>
        s.name.toLowerCase().includes(q) ||
        s.benefit.toLowerCase().includes(q) ||
        s.eligibility.toLowerCase().includes(q)
      );
    }
    res.json({ schemes: localized, lang });
  }));

  // Forum (all responses pass through localizeForumPost for dose redaction)
  app.get('/api/forum', wrap(async (req, res) => {
    const lang = reqLang(req);
    const q = cleanText(req.query.q, 100).toLowerCase();
    const category = cleanText(req.query.category, 60);
    const sort = cleanText(req.query.sort, 20) || 'newest';
    const db = await store.read();
    let list = [...db.forum];
    if (category && category !== 'All') {
      list = list.filter((p) => p.category.toLowerCase() === category.toLowerCase());
    }
    if (sort === 'upvotes') {
      list.sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
    } else if (sort === 'discussed') {
      list.sort((a, b) => (b.replies?.length || 0) - (a.replies?.length || 0));
    } else {
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    let localized = list.map((p) => localizeForumPost(p, lang));
    if (q) {
      localized = localized.filter((p) =>
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    }
    res.json({ posts: localized, lang });
  }));

  app.post('/api/forum', postLimiter, wrap(async (req, res) => {
    const lang = reqLang(req);
    const title = cleanText(req.body?.title, 180);
    const body = cleanText(req.body?.body, 4000);
    const category = cleanText(req.body?.category, 60) || 'Crop Issues';
    const rawTags = cleanText(req.body?.tags, 160);
    const tags = rawTags
      ? rawTags.split(',').map((t) => t.trim().toLowerCase().replace(/^#/, '')).filter(Boolean).slice(0, 5)
      : [];

    if (!title || !body) {
      return res.status(400).json({ error: 'Post title and message are required.' });
    }

    const post = {
      id: createId('post'),
      title,
      category,
      body,
      tags,
      authorId: req.user?.id || null,
      authorName: req.user?.name || cleanText(req.body?.authorName, 80) || 'Guest Farmer',
      authorVillage: req.user?.village || cleanText(req.body?.authorVillage, 100) || 'Community Member',
      authorRole: req.user?.role || 'farmer',
      doseReviews: {},
      upvotes: 1,
      createdAt: new Date().toISOString(),
      replies: [],
    };

    await store.update((d) => {
      d.forum.unshift(post);
    });
    res.status(201).json({ post: localizeForumPost(post, lang) });
  }));

  app.post('/api/forum/:id/upvote', postLimiter, wrap(async (req, res) => {
    const lang = reqLang(req);
    const post = await store.update((d) => {
      const p = d.forum.find((item) => item.id === req.params.id);
      if (!p) return null;
      p.upvotes = (p.upvotes || 0) + 1;
      return p;
    });
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    res.json({ post: localizeForumPost(post, lang) });
  }));

  app.post('/api/forum/:id/reply', postLimiter, wrap(async (req, res) => {
    const lang = reqLang(req);
    const body = cleanText(req.body?.body, 2500);
    if (!body) {
      return res.status(400).json({ error: 'Reply text is required.' });
    }
    const post = await store.update((d) => {
      const p = d.forum.find((item) => item.id === req.params.id);
      if (!p) return null;
      const reply = {
        id: createId('rep'),
        authorName: req.user?.name || cleanText(req.body?.authorName, 80) || 'Guest Farmer',
        authorRole: req.user?.role || 'farmer',
        authorVillage: req.user?.village || cleanText(req.body?.authorVillage, 100) || 'Community Member',
        body,
        doseReviews: {},
        helpful: false,
        createdAt: new Date().toISOString(),
      };
      p.replies = p.replies || [];
      p.replies.push(reply);
      return p;
    });
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    res.status(201).json({ post: localizeForumPost(post, lang) });
  }));

  app.post('/api/forum/:id/replies/:replyId/helpful', postLimiter, wrap(async (req, res) => {
    const lang = reqLang(req);
    const post = await store.update((d) => {
      const p = d.forum.find((item) => item.id === req.params.id);
      if (!p) return null;
      const r = (p.replies || []).find((rep) => rep.id === req.params.replyId);
      if (!r) return null;
      r.helpful = !r.helpful;
      return p;
    });
    if (!post) return res.status(404).json({ error: 'Reply not found.' });
    res.json({ post: localizeForumPost(post, lang) });
  }));

  // Ask an Expert Q&A (all responses pass through localizeQuestion for dose redaction)
  app.get('/api/questions', wrap(async (req, res) => {
    const lang = reqLang(req);
    const status = cleanText(req.query.status, 20);
    const db = await store.read();
    let list = [...db.questions];
    if (status && status !== 'all') {
      list = list.filter((q) => q.status === status);
    }
    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ questions: list.map((q) => localizeQuestion(q, lang)), lang });
  }));

  app.post('/api/questions', postLimiter, wrap(async (req, res) => {
    const lang = reqLang(req);
    const crop = cleanText(req.body?.crop, 60) || 'General';
    const subject = cleanText(req.body?.subject, 160);
    const details = cleanText(req.body?.details, 2500);
    const urgencyRaw = cleanText(req.body?.urgency, 20);
    const urgency = ['Low', 'Normal', 'High'].includes(urgencyRaw) ? urgencyRaw : 'Normal';

    if (!subject || !details) {
      return res.status(400).json({ error: 'Subject and question details are required.' });
    }

    const question = {
      id: createId('q'),
      crop,
      subject,
      details,
      urgency,
      askedBy: req.user?.name || cleanText(req.body?.askedBy, 80) || 'Farmer',
      village: req.user?.village || cleanText(req.body?.village, 100) || 'India',
      status: 'open',
      doseReviews: {},
      createdAt: new Date().toISOString(),
      answer: null,
    };

    await store.update((d) => {
      d.questions.unshift(question);
    });
    res.status(201).json({ question: localizeQuestion(question, lang) });
  }));

  app.post('/api/questions/:id/answer', postLimiter, requireRole('expert'), wrap(async (req, res) => {
    const lang = reqLang(req);
    const body = cleanText(req.body?.body, 3000);
    if (!body) {
      return res.status(400).json({ error: 'Answer text is required.' });
    }
    const question = await store.update((d) => {
      const q = d.questions.find((item) => item.id === req.params.id);
      if (!q) return null;
      q.status = 'answered';
      q.answer = {
        body,
        answeredBy: req.user.name,
        specialty: req.user.specialty || 'Agricultural Advisor',
        verified: true,
        isSample: false,
        sourceType: 'Expert-verified',
        sourceLabel: `Verified by ${req.user.name}`,
        doseReviews: {},
        answeredAt: new Date().toISOString(),
      };
      return q;
    });
    if (!question) return res.status(404).json({ error: 'Question not found.' });
    res.json({ question: localizeQuestion(question, lang) });
  }));

  app.post('/api/questions/:id/review-doses', postLimiter, requireRole('expert'), wrap(async (req, res) => {
    const targetLang = cleanText(req.body?.lang, 10).toLowerCase();
    if (!SUPPORTED_LANGS.includes(targetLang)) {
      return res.status(400).json({ error: `Invalid lang. Allowed: ${SUPPORTED_LANGS.join(', ')}.` });
    }
    const question = await store.update((d) => {
      const q = d.questions.find((item) => item.id === req.params.id);
      if (!q || !q.answer) return null;
      q.answer.doseReviews = q.answer.doseReviews || {};
      q.answer.doseReviews[targetLang] = {
        approved: true,
        reviewedBy: req.user.name,
        reviewedById: req.user.id,
        reviewedAt: new Date().toISOString(),
      };
      return q;
    });
    if (!question) return res.status(404).json({ error: 'Answered question not found.' });
    res.json({ question: localizeQuestion(question, targetLang) });
  }));

  // Events & Alerts
  app.get('/api/events', wrap(async (req, res) => {
    const lang = reqLang(req);
    const db = await store.read();
    const list = [...db.events].sort((a, b) => new Date(a.date) - new Date(b.date));
    res.json({ events: list.map((e) => localizeEvent(e, lang)), lang });
  }));

  app.post('/api/events', postLimiter, requireAuth, wrap(async (req, res) => {
    const title = cleanText(req.body?.title, 160);
    const description = cleanText(req.body?.description, 1500);
    const rawType = cleanText(req.body?.type, 40) || 'Event';
    if (!ALLOWED_EVENT_TYPES.includes(rawType)) {
      return res.status(400).json({
        error: `Invalid event type "${rawType}". Allowed types: ${ALLOWED_EVENT_TYPES.join(', ')}.`,
      });
    }
    const type = rawType;

    const rawSeverity = cleanText(req.body?.severity, 20) || (type === 'Alert' ? 'warning' : 'info');
    if (!ALLOWED_SEVERITIES.includes(rawSeverity)) {
      return res.status(400).json({
        error: `Invalid severity "${rawSeverity}". Allowed severities: ${ALLOWED_SEVERITIES.join(', ')}.`,
      });
    }
    const severity = rawSeverity;

    if ((type === 'Alert' || severity === 'warning' || severity === 'urgent') && req.user.role !== 'coordinator') {
      return res.status(403).json({
        error: 'Forbidden. Only coordinators can post Alerts or set Warning/Urgent severity.',
      });
    }

    const location = cleanText(req.body?.location, 120) || 'Regional Hub';
    const dateInput = cleanText(req.body?.date, 40);
    const date = dateInput && !Number.isNaN(Date.parse(dateInput)) ? new Date(dateInput).toISOString() : new Date().toISOString();

    if (!title || !description) {
      return res.status(400).json({ error: 'Title and description are required.' });
    }

    const event = {
      id: createId('evt'),
      title,
      type,
      typeKey: type,
      severity,
      date,
      location,
      description,
      rsvps: [req.user.id],
      organizer: req.user.name,
      sourceType: type === 'Alert' ? 'Coordinator' : 'Community-reported',
      sourceLabel: type === 'Alert' ? `Coordinator: ${req.user.name}` : `Posted by ${req.user.name}`,
      updatedAt: new Date().toISOString(),
    };

    await store.update((d) => {
      d.events.unshift(event);
    });
    res.status(201).json({ event });
  }));

  app.post('/api/events/:id/rsvp', postLimiter, wrap(async (req, res) => {
    const participantId = req.user?.id || cleanText(req.body?.guestId, 60) || createId('guest');
    const event = await store.update((d) => {
      const e = d.events.find((item) => item.id === req.params.id);
      if (!e) return null;
      e.rsvps = e.rsvps || [];
      if (e.rsvps.includes(participantId)) {
        e.rsvps = e.rsvps.filter((id) => id !== participantId);
      } else {
        e.rsvps.push(participantId);
      }
      return e;
    });
    if (!event) return res.status(404).json({ error: 'Event not found.' });
    res.json({ event });
  }));

  // Equipment Sharing Exchange
  app.get('/api/equipment', wrap(async (req, res) => {
    const lang = reqLang(req);
    const q = cleanText(req.query.q, 80).toLowerCase();
    const db = await store.read();
    let localized = db.equipment.map((e) => localizeEquipment(e, lang));
    if (q) {
      localized = localized.filter((e) =>
        e.name.toLowerCase().includes(q) ||
        e.location.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.categoryKey.toLowerCase().includes(q)
      );
    }
    res.json({ equipment: localized, lang });
  }));

  app.post('/api/equipment', postLimiter, wrap(async (req, res) => {
    const name = cleanText(req.body?.name, 120);
    const category = cleanText(req.body?.category, 40) || 'Other';
    const location = cleanText(req.body?.location, 120) || req.user?.village || 'India';
    const rate = cleanText(req.body?.rate, 80) || 'Contact owner';
    const notes = cleanText(req.body?.notes, 600);
    const contact = cleanText(req.body?.contact, 60) || req.user?.phone || 'Via community forum';

    if (!name) {
      return res.status(400).json({ error: 'Equipment name is required.' });
    }

    const item = {
      id: createId('eq'),
      name,
      category,
      ownerName: req.user?.name || cleanText(req.body?.ownerName, 80) || 'Community Member',
      location,
      rate,
      availability: 'Available',
      notes,
      contact,
      requests: [],
      createdAt: new Date().toISOString(),
    };

    await store.update((d) => {
      d.equipment.unshift(item);
    });
    res.status(201).json({ item });
  }));

  app.post('/api/equipment/:id/request', postLimiter, wrap(async (req, res) => {
    const requesterName = req.user?.name || cleanText(req.body?.requesterName, 80) || 'Farmer';
    const message = cleanText(req.body?.message, 400) || 'Interested in borrowing/hiring this equipment.';
    const item = await store.update((d) => {
      const eq = d.equipment.find((e) => e.id === req.params.id);
      if (!eq) return null;
      eq.requests = eq.requests || [];
      eq.requests.push({
        id: createId('req'),
        requesterName,
        message,
        createdAt: new Date().toISOString(),
      });
      return eq;
    });
    if (!item) return res.status(404).json({ error: 'Equipment listing not found.' });
    res.status(201).json({ item });
  }));

  // Live Weather with graceful offline fallback
  app.get('/api/weather', async (req, res) => {
    const lang = reqLang(req);
    const key = cleanText(req.query.region, 30).toLowerCase() || 'guntur';
    const region = REGIONS[key] || REGIONS.guntur;
    const regionList = Object.entries(REGIONS).map(([id, r]) => ({ id, name: r.name }));
    const updatedAt = new Date().toISOString();

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${region.lat}&longitude=${region.lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`;
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (!response.ok) throw new Error('Weather API unavailable');
      const data = await response.json();

      const enCond = weatherLabel(data.current?.weather_code ?? region.fallback.code);
      const current = {
        temp: Math.round(data.current?.temperature_2m ?? region.fallback.temp),
        humidity: Math.round(data.current?.relative_humidity_2m ?? region.fallback.humidity),
        wind: Math.round(data.current?.wind_speed_10m ?? region.fallback.wind),
        rainChance: Math.round(data.daily?.precipitation_probability_max?.[0] ?? region.fallback.rainChance),
        condition: localizeWeatherCondition(enCond, lang),
      };

      const forecast = (data.daily?.time || []).map((date, i) => ({
        date,
        max: Math.round(data.daily.temperature_2m_max[i]),
        min: Math.round(data.daily.temperature_2m_min[i]),
        rainChance: Math.round(data.daily.precipitation_probability_max[i] ?? 0),
        condition: localizeWeatherCondition(weatherLabel(data.daily.weather_code[i] ?? 0), lang),
      }));

      return res.json({
        regionId: key in REGIONS ? key : 'guntur',
        regionName: region.name,
        regions: regionList,
        source: 'live',
        isFallback: false,
        sourceType: 'Live: Open-Meteo',
        sourceLabel: 'Open-Meteo Forecast API',
        updatedAt,
        lang,
        current,
        forecast,
        advisories: buildAdvisories(current, lang),
      });
    } catch {
      const fb = region.fallback;
      const enCond = weatherLabel(fb.code);
      const current = { ...fb, condition: localizeWeatherCondition(enCond, lang) };
      const today = new Date();
      const forecast = Array.from({ length: 5 }, (_, i) => {
        const d = new Date(today.getTime() + i * 86400000);
        const offset = (i % 3) - 1;
        return {
          date: d.toISOString().slice(0, 10),
          max: fb.temp + 3 + offset,
          min: fb.temp - 8 + offset,
          rainChance: Math.max(0, Math.min(90, fb.rainChance + offset * 10)),
          condition: localizeWeatherCondition(enCond, lang),
        };
      });
      return res.json({
        regionId: key in REGIONS ? key : 'guntur',
        regionName: region.name,
        regions: regionList,
        source: 'fallback',
        isFallback: true,
        sourceType: 'Sample',
        sourceLabel: 'Offline Fallback Baseline (Not Live)',
        updatedAt,
        lang,
        current,
        forecast,
        advisories: buildAdvisories(current, lang),
      });
    }
  });

  // Serve built React frontend if present
  const distDir = path.join(__dirname, '..', 'client', 'dist');
  if (serveStatic && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Error handler
  app.use((err, _req, res, _next) => {
    console.error('Unhandled error:', err.message);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT) || 3000;
  createApp()
    .then((app) => {
      app.listen(port, () => {
        console.log(`Smart Reach-Out server running at http://localhost:${port} (storage: ${app.store.kind})`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err.message);
      process.exit(1);
    });
}
