import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createApp } from '../index.js';
import { JsonStore } from '../store.js';
import { ensureSeeded } from '../seed.js';
import { createStaffUser } from '../auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let app;
let server;
let baseUrl;
let tmpDir;
let farmerToken;
let expertToken;
let coordinatorToken;

function randomPass() {
  return crypto.randomBytes(12).toString('base64url');
}

async function req(urlPath, { method = 'GET', body, token, base = baseUrl } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${base}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, headers: res.headers, data };
}

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sro-test-'));
  const dbPath = path.join(tmpDir, 'test-db.json');
  app = await createApp({
    dbPath,
    serveStatic: false,
    demoMode: true,
    rateLimits: { authMax: 100, postMax: 200 },
  });
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  // Provision staff dynamically with random passwords (never hardcoded)
  const expertPass = randomPass();
  const coordPass = randomPass();
  await createStaffUser(app.store, {
    name: 'Dr. Test Expert',
    email: 'expert@test.local',
    password: expertPass,
    role: 'expert',
    specialty: 'Agronomy',
  });
  await createStaffUser(app.store, {
    name: 'Test Coordinator',
    email: 'coord@test.local',
    password: coordPass,
    role: 'coordinator',
    village: 'Guntur Hub',
  });

  const [f, e, c] = await Promise.all([
    req('/api/auth/login', { method: 'POST', body: { email: 'ravi@smartreachout.org', password: 'farmer123' } }),
    req('/api/auth/login', { method: 'POST', body: { email: 'expert@test.local', password: expertPass } }),
    req('/api/auth/login', { method: 'POST', body: { email: 'coord@test.local', password: coordPass } }),
  ]);
  farmerToken = f.data.token;
  expertToken = e.data.token;
  coordinatorToken = c.data.token;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (app?.store) await app.store.close();
  if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('Demo mode, CLI & production safety', () => {
  it('does not seed any users when DEMO_MODE is off', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sro-nodemo-'));
    const prev = process.env.DEMO_MODE;
    delete process.env.DEMO_MODE;
    const localApp = await createApp({ dbPath: path.join(dir, 'db.json'), serveStatic: false });
    const srv = http.createServer(localApp);
    await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${srv.address().port}`;
    try {
      const cfg = await req('/api/config', { base });
      assert.equal(cfg.data.demoMode, false);
      const stats = await req('/api/stats', { base });
      assert.equal(stats.data.members, 0);
      const login = await req('/api/auth/login', {
        base,
        method: 'POST',
        body: { email: 'ravi@smartreachout.org', password: 'farmer123' },
      });
      assert.equal(login.status, 401);
    } finally {
      await new Promise((resolve) => srv.close(resolve));
      await localApp.store.close();
      fs.rmSync(dir, { recursive: true, force: true });
      if (prev !== undefined) process.env.DEMO_MODE = prev;
    }
  });

  it('seeds ONLY the farmer account when DEMO_MODE is on (no staff accounts)', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sro-demofarmer-'));
    const store = new JsonStore(path.join(dir, 'db.json'));
    try {
      await ensureSeeded(store, true, { includeDemoUsers: true });
      const db = await store.read();
      assert.equal(db.users.length, 1);
      assert.equal(db.users[0].role, 'farmer');
      assert.equal(db.users[0].verified, false);
      assert.equal(db.users.some((u) => u.role === 'expert' || u.role === 'coordinator'), false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses seed --force when NODE_ENV=production', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sro-prod-'));
    const dbPath = path.join(dir, 'db.json');
    const store = new JsonStore(dbPath);
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      await assert.rejects(() => ensureSeeded(store, true), /production/i);
      const seedScript = path.join(__dirname, '..', 'seed.js');
      const proc = spawnSync(process.execPath, [seedScript, '--force'], {
        env: { ...process.env, NODE_ENV: 'production', DB_PATH: dbPath },
        encoding: 'utf8',
      });
      assert.notEqual(proc.status, 0);
      assert.match(proc.stderr, /production/i);
    } finally {
      if (prev === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prev;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('create-staff.js creates verified staff via stdin and never logs password or accepts --password flag', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sro-cli-'));
    const dbPath = path.join(dir, 'db.json');
    const cli = path.join(__dirname, '..', 'create-staff.js');
    const secret = `Secret_${randomPass()}`;
    try {
      // Reject --password CLI flag
      const bad = spawnSync(process.execPath, [cli, '--password', secret], {
        env: { ...process.env, DB_PATH: dbPath },
        encoding: 'utf8',
      });
      assert.notEqual(bad.status, 0);
      assert.match(bad.stderr, /cannot be passed/i);

      // Accept piped stdin and never print password
      const ok = spawnSync(
        process.execPath,
        [cli, '--role', 'expert', '--name', 'CLI Expert', '--email', 'cli@test.local', '--specialty', 'Soil', '--village', 'Guntur'],
        {
          input: `${secret}\n`,
          env: { ...process.env, DB_PATH: dbPath, DATABASE_URL: '' },
          encoding: 'utf8',
        }
      );
      assert.equal(ok.status, 0, ok.stderr);
      assert.match(ok.stdout, /Created expert account: CLI Expert/);
      assert.equal(ok.stdout.includes(secret), false);
      assert.equal(ok.stderr.includes(secret), false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('Security headers & rate limiting', () => {
  it('sets CSP frame-ancestors restricted to self and Google Sites hosts', async () => {
    const res = await req('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-frame-options'), null);
    const csp = res.headers.get('content-security-policy') || '';
    assert.match(csp, /frame-ancestors 'self' https:\/\/sites\.google\.com https:\/\/\*\.googleusercontent\.com https:\/\/\*\.gstatic\.com/);
    assert.equal(/frame-ancestors[^;]*\s\*/.test(csp), false);
  });

  it('rate-limits login attempts and returns 429 when exceeded', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sro-rl-'));
    const localApp = await createApp({
      dbPath: path.join(dir, 'db.json'),
      serveStatic: false,
      rateLimits: { authMax: 2, authWindowMs: 60000 },
    });
    const srv = http.createServer(localApp);
    await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${srv.address().port}`;
    try {
      const r1 = await req('/api/auth/login', { base, method: 'POST', body: { email: 'a@b.c', password: 'wrong' } });
      const r2 = await req('/api/auth/login', { base, method: 'POST', body: { email: 'a@b.c', password: 'wrong' } });
      const r3 = await req('/api/auth/login', { base, method: 'POST', body: { email: 'a@b.c', password: 'wrong' } });
      assert.equal(r1.status, 401);
      assert.equal(r2.status, 401);
      assert.equal(r3.status, 429);
    } finally {
      await new Promise((resolve) => srv.close(resolve));
      await localApp.store.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('Auth & role enforcement', () => {
  it('blocks role self-escalation during public registration', async () => {
    const reg = await req('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Test Farmer',
        email: 'signup@test.local',
        password: randomPass(),
        role: 'coordinator',
      },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.role, 'farmer');
    assert.equal(reg.data.user.verified, false);
    assert.equal(reg.data.user.passwordHash, undefined);
  });

  it('rejects guest (401) and farmer/coordinator (403) on POST /api/questions/:id/answer', async () => {
    const q = await req('/api/questions', {
      method: 'POST',
      body: { crop: 'Paddy', subject: 'Yellow tips', details: 'Lower leaves turning yellow.' },
    });
    const qId = q.data.question.id;
    assert.equal((await req(`/api/questions/${qId}/answer`, { method: 'POST', body: { body: 'Guest' } })).status, 401);
    assert.equal((await req(`/api/questions/${qId}/answer`, { method: 'POST', token: farmerToken, body: { body: 'Farmer' } })).status, 403);
    assert.equal((await req(`/api/questions/${qId}/answer`, { method: 'POST', token: coordinatorToken, body: { body: 'Coord' } })).status, 403);
  });

  it('rejects guest posting an Event with Urgent severity (401) and info Event (401)', async () => {
    assert.equal((await req('/api/events', {
      method: 'POST',
      body: { title: 'Fake Urgent', type: 'Event', severity: 'urgent', description: 'Test' },
    })).status, 401);
    assert.equal((await req('/api/events', {
      method: 'POST',
      body: { title: 'Guest Event', type: 'Event', severity: 'info', description: 'Test' },
    })).status, 401);
  });

  it('rejects unknown event type and unknown severity with 400', async () => {
    assert.equal((await req('/api/events', {
      method: 'POST',
      token: farmerToken,
      body: { title: 'Bad Type', type: 'Rumor', severity: 'info', description: 'Test' },
    })).status, 400);
    assert.equal((await req('/api/events', {
      method: 'POST',
      token: farmerToken,
      body: { title: 'Bad Severity', type: 'Event', severity: 'critical', description: 'Test' },
    })).status, 400);
  });

  it('restricts Alert, warning, and urgent severity to coordinator only', async () => {
    assert.equal((await req('/api/events', { method: 'POST', token: farmerToken, body: { title: 'U', type: 'Event', severity: 'urgent', description: 'x' } })).status, 403);
    assert.equal((await req('/api/events', { method: 'POST', token: farmerToken, body: { title: 'W', type: 'Workshop', severity: 'warning', description: 'x' } })).status, 403);
    assert.equal((await req('/api/events', { method: 'POST', token: expertToken, body: { title: 'EU', type: 'Event', severity: 'urgent', description: 'x' } })).status, 403);
    assert.equal((await req('/api/events', { method: 'POST', token: farmerToken, body: { title: 'A', type: 'Alert', description: 'x' } })).status, 403);

    const okFarmer = await req('/api/events', { method: 'POST', token: farmerToken, body: { title: 'Meetup', type: 'Workshop', severity: 'info', description: 'x' } });
    assert.equal(okFarmer.status, 201);
    assert.equal(okFarmer.data.event.sourceType, 'Community-reported');

    const okCoord = await req('/api/events', { method: 'POST', token: coordinatorToken, body: { title: 'Storm', type: 'Alert', severity: 'urgent', description: 'x' } });
    assert.equal(okCoord.status, 201);
    assert.equal(okCoord.data.event.sourceType, 'Coordinator');
  });

  it('requires login to report mandi prices (401 guest, 201 authenticated)', async () => {
    const payload = { commodity: 'Paddy (MTU-1010)', mandi: 'Tenali, AP', modalPrice: 2350 };
    assert.equal((await req('/api/market', { method: 'POST', body: payload })).status, 401);
    const ok = await req('/api/market', { method: 'POST', token: farmerToken, body: payload });
    assert.equal(ok.status, 201);
    assert.equal(ok.data.entry.sourceType, 'Community-reported');
  });

  it('requires login for POST /api/resources and holds farmer guides as pending until expert approves', async () => {
    const payload = { title: 'Filter Cleaning', category: 'Irrigation', season: 'Year-Round', summary: 'Rinse weekly.' };
    assert.equal((await req('/api/resources', { method: 'POST', body: payload })).status, 401);

    const created = await req('/api/resources', { method: 'POST', token: farmerToken, body: payload });
    assert.equal(created.status, 201);
    assert.equal(created.data.resource.status, 'pending');
    const id = created.data.resource.id;

    assert.equal((await req('/api/resources')).data.resources.some((r) => r.id === id), false);
    assert.equal((await req('/api/resources', { token: farmerToken })).data.resources.some((r) => r.id === id), true);
    assert.equal((await req('/api/resources', { token: expertToken })).data.resources.some((r) => r.id === id), true);

    assert.equal((await req(`/api/resources/${id}/approve`, { method: 'POST' })).status, 401);
    assert.equal((await req(`/api/resources/${id}/approve`, { method: 'POST', token: farmerToken })).status, 403);
    assert.equal((await req(`/api/resources/${id}/approve`, { method: 'POST', token: coordinatorToken })).status, 403);

    const approved = await req(`/api/resources/${id}/approve`, { method: 'POST', token: expertToken });
    assert.equal(approved.status, 200);
    assert.equal(approved.data.resource.status, 'approved');
    assert.equal((await req('/api/resources')).data.resources.some((r) => r.id === id), true);
  });
});

describe('Universal dose redaction & per-language approval', () => {
  it('redacts chemical doses in POST/view/upvote responses for resources', async () => {
    const created = await req('/api/resources', {
      method: 'POST',
      token: expertToken,
      body: {
        title: 'Spray Test Guide',
        summary: 'Use Azadirachtin 1500 ppm at 3 ml/litre.',
        content: 'Do not mix Tricyclazole with imidacloprid.',
      },
    });
    assert.equal(created.status, 201);
    const id = created.data.resource.id;
    const rawCreate = JSON.stringify(created.data.resource);
    assert.equal(rawCreate.includes('1500 ppm'), false);
    assert.equal(rawCreate.includes('Tricyclazole'), false);
    assert.equal(rawCreate.includes('imidacloprid'), false);

    const viewed = await req(`/api/resources/${id}/view`, { method: 'POST' });
    assert.equal(JSON.stringify(viewed.data.resource).includes('Tricyclazole'), false);

    const upvoted = await req(`/api/resources/${id}/upvote`, { method: 'POST' });
    assert.equal(JSON.stringify(upvoted.data.resource).includes('1500 ppm'), false);
  });

  it('redacts chemical doses in forum POST, reply POST, helpful POST, and upvote POST responses', async () => {
    const post = await req('/api/forum', {
      method: 'POST',
      body: { title: 'Should I spray chlorpyrifos?', body: 'Dealer said 5 ml/L of mancozeb.' },
    });
    assert.equal(post.status, 201);
    const postId = post.data.post.id;
    assert.equal(JSON.stringify(post.data.post).includes('chlorpyrifos'), false);
    assert.equal(JSON.stringify(post.data.post).includes('mancozeb'), false);

    const reply = await req(`/api/forum/${postId}/reply`, {
      method: 'POST',
      body: { body: 'Try carbendazim 2 g/L instead.' },
    });
    assert.equal(reply.status, 201);
    const replyId = reply.data.post.replies[0].id;
    assert.equal(JSON.stringify(reply.data.post).includes('carbendazim'), false);

    const helpful = await req(`/api/forum/${postId}/replies/${replyId}/helpful`, { method: 'POST' });
    assert.equal(JSON.stringify(helpful.data.post).includes('carbendazim'), false);

    const upvoted = await req(`/api/forum/${postId}/upvote`, { method: 'POST' });
    assert.equal(JSON.stringify(upvoted.data.post).includes('chlorpyrifos'), false);
  });

  it('redacts chemical doses in question POST and new expert answer POST responses', async () => {
    const q = await req('/api/questions', {
      method: 'POST',
      body: { crop: 'Chilli', subject: 'Is 1500 ppm safe?', details: 'Applied 30 ml yesterday.' },
    });
    assert.equal(q.status, 201);
    assert.equal(JSON.stringify(q.data.question).includes('1500 ppm'), false);
    assert.equal(JSON.stringify(q.data.question).includes('30 ml'), false);

    const ans = await req(`/api/questions/${q.data.question.id}/answer`, {
      method: 'POST',
      token: expertToken,
      body: { body: 'Avoid spinosad and consult KVK before spraying 5 g/litre Calcium Nitrate.' },
    });
    assert.equal(ans.status, 200);
    assert.equal(JSON.stringify(ans.data.question).includes('spinosad'), false);
    assert.equal(JSON.stringify(ans.data.question).includes('5 g/litre'), false);
    assert.equal(ans.data.question.answer.verified, true);
  });

  it('tracks dose approval per language (approving EN does not approve HI or TE) and records reviewer & date', async () => {
    const approved = await req('/api/resources/res_ipm_cotton/approve', {
      method: 'POST',
      token: expertToken,
      body: { approveDosesLang: 'en' },
    });
    assert.equal(approved.status, 200);
    const review = approved.data.resource.doseReviews.en;
    assert.equal(review.approved, true);
    assert.equal(review.reviewedBy, 'Dr. Test Expert');
    assert.ok(review.reviewedAt);

    // EN is now unredacted
    const enList = await req('/api/resources?lang=en');
    const enIpm = enList.data.resources.find((r) => r.id === 'res_ipm_cotton');
    assert.equal(enIpm.doseApproved, true);
    assert.equal(JSON.stringify(enIpm).includes('1500 ppm'), true);

    // HI and TE remain redacted
    const hiList = await req('/api/resources?lang=hi');
    const hiIpm = hiList.data.resources.find((r) => r.id === 'res_ipm_cotton');
    assert.equal(hiIpm.doseApproved, false);
    assert.equal(JSON.stringify(hiIpm).includes('एजाडिरेक्टिन'), false);

    const teList = await req('/api/resources?lang=te');
    const teIpm = teList.data.resources.find((r) => r.id === 'res_ipm_cotton');
    assert.equal(teIpm.doseApproved, false);
    assert.equal(JSON.stringify(teIpm).includes('అజాడిరాక్టిన్'), false);
  });
});

describe('Provenance labels & translations', () => {
  it('uses accurate provenance labels on weather, schemes, market prices, and seeded answers', async () => {
    const [market, schemes, questions, weather] = await Promise.all([
      req('/api/market'),
      req('/api/schemes'),
      req('/api/questions'),
      req('/api/weather?region=guntur'),
    ]);

    for (const m of market.data.market) {
      assert.ok(['Sample', 'Community-reported'].includes(m.sourceType));
      assert.ok(m.updatedAt);
    }
    for (const s of schemes.data.schemes) {
      assert.equal(s.sourceType, 'Summary: check official portal');
      assert.ok(s.lastUpdated);
    }
    for (const q of questions.data.questions.filter((x) => ['q_1', 'q_2', 'q_3'].includes(x.id))) {
      assert.equal(q.answer.isSample, true);
      assert.equal(q.answer.verified, false);
      assert.equal(q.answer.sourceType, 'Sample');
    }
    assert.notEqual(weather.data.sourceType, 'Official');
    assert.ok(['Live: Open-Meteo', 'Sample'].includes(weather.data.sourceType));
    assert.ok(weather.data.updatedAt);
  });

  it('translates seeded resources, crops, schemes, forum, questions, and events into Hindi and Telugu', async () => {
    const endpoints = [
      ['/api/resources', 'resources', 'res_soil_testing', 'title'],
      ['/api/crops', 'crops', 'crop_paddy', 'name'],
      ['/api/schemes', 'schemes', 'sch_pmkisan', 'name'],
      ['/api/forum', 'posts', 'post_1', 'title'],
      ['/api/questions', 'questions', 'q_1', 'subject'],
      ['/api/events', 'events', 'evt_1', 'title'],
    ];
    for (const [ep, key, id, field] of endpoints) {
      const [en, hi, te] = await Promise.all([
        req(`${ep}?lang=en`),
        req(`${ep}?lang=hi`),
        req(`${ep}?lang=te`),
      ]);
      const enVal = en.data[key].find((x) => x.id === id)[field];
      const hiVal = hi.data[key].find((x) => x.id === id)[field];
      const teVal = te.data[key].find((x) => x.id === id)[field];
      assert.notEqual(hiVal, enVal);
      assert.notEqual(teVal, enVal);
      assert.notEqual(hiVal, teVal);
    }
  });
});
