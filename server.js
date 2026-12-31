const express = require('express');
const compression = require('compression');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');
const { EmailClient } = require('@azure/communication-email');
const contentStore = require('./content-store');
const app = express();
const PORT = process.env.PORT || 8080;

// Canonical host: 301 www.rhythmsofindia.com → rhythmsofindia.com so Google
// only sees one version of each page. GET/HEAD only so form POSTs aren't broken.
app.use((req, res, next) => {
  // Azure App Service may rewrite Host to the *.azurewebsites.net name and pass
  // the original hostname in X-Forwarded-Host / Disguised-Host instead.
  const host = [req.headers['x-forwarded-host'], req.headers['disguised-host'], req.headers['x-original-host'], req.headers.host]
    .filter(Boolean).join(',').toLowerCase();
  if ((req.method === 'GET' || req.method === 'HEAD') && /(^|,)\s*www\.rhythmsofindia\.com(:\d+)?\s*(,|$)/.test(host)) {
    return res.redirect(301, `https://rhythmsofindia.com${req.originalUrl}`);
  }
  next();
});

// Enable gzip compression for all responses
app.use(compression());

// Parse JSON bodies for the contact form
app.use(express.json());

// ── Admin authentication ──────────────────────────────────────────────
// Set ADMIN_PASSWORD env var (defaults to "changeme" for local dev ONLY)
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'changeme';
const activeSessions = new Map(); // token -> expiry timestamp

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

function requireAuth(req, res, next) {
  const token = req.headers['x-admin-token'];
  if (!token || !activeSessions.has(token)) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }
  const expiry = activeSessions.get(token);
  if (Date.now() > expiry) {
    activeSessions.delete(token);
    return res.status(401).json({ success: false, message: 'Session expired' });
  }
  // Extend session on activity (24 hours)
  activeSessions.set(token, Date.now() + 24 * 60 * 60 * 1000);
  next();
}

// Login
app.post('/api/admin/login', (req, res) => {
  const { password } = req.body;
  if (!password || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ success: false, message: 'Invalid password' });
  }
  const token = generateToken();
  activeSessions.set(token, Date.now() + 24 * 60 * 60 * 1000);
  res.json({ success: true, token });
});

// Logout
app.post('/api/admin/logout', requireAuth, (req, res) => {
  const token = req.headers['x-admin-token'];
  activeSessions.delete(token);
  res.json({ success: true });
});

// ── IndexNow: notify search engines of content changes ────────────────
const INDEXNOW_KEY = 'f8e2d1c4b7a6e3f9d0c5b8a1e4f7d2c6';
const SITE_HOST = 'rhythmsofindia.com';

async function notifyIndexNow(urlPaths) {
  const urlList = urlPaths.map(p => `https://${SITE_HOST}${p}`);
  try {
    const resp = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: SITE_HOST,
        key: INDEXNOW_KEY,
        keyLocation: `https://${SITE_HOST}/${INDEXNOW_KEY}.txt`,
        urlList
      })
    });
    console.log(`IndexNow notified (${resp.status}):`, urlList);
    return { status: resp.status, count: urlList.length };
  } catch (err) {
    console.error('IndexNow notification failed:', err.message);
    return { status: 0, count: urlList.length, error: err.message };
  }
}

// ── Legacy WordPress URLs flagged in Google Search Console ────────────
// These retired paths now 301-redirect to live pages (see redirect
// middleware below). Resubmitting them via IndexNow prompts Bing and other
// IndexNow engines to recrawl the old URLs, discover the 301, and update
// their index. Hack-probe paths (/wp-login.php, /xmlrpc.php, etc.) are
// intentionally excluded — they should stay 404.
const LEGACY_REDIRECT_URLS = [
  // Old WordPress home page → homepage
  '/home/',
  // Retired tag archives → homepage / timetable
  '/tag/performance/', '/tag/dance/', '/tag/redmond/', '/tag/washington/',
  '/tag/heritage/', '/tag/india/', '/tag/bhangra/',
  // Retired class custom-post-type → timetable
  '/class/bollywood-bhangra-dance-2/', '/class/bollywood-bhangra-dance/',
  '/class/beginner-bhangra-2/', '/class/advance-bhangra-3/',
  '/class/diwali-at-seattle-asian-art-museum/', '/class/united-festival/',
  // Retired category archives → news
  '/category/shows/', '/category/news/',
  // Retired studio room + registration paths
  '/wcs-room/redmond/', '/studio/registration/',
  // Retired instructor pages → instructors index
  '/studio/instructors/shub-c-kaur/', '/studio/instructors/avani-desai/',
  '/studio/instructors/bharat-kaira/', '/studio/',
  // Retired WordPress plugin assets → homepage
  '/wp-content/plugins/youtube-embed-plus/',
  '/wp-content/plugins/youtube-embed-plus/scripts/',
  // Old WordPress feed URLs → homepage
  '/wcs-room/redmond/feed/', '/tag/performance/feed/',
  // Old date-based blog archives → news
  '/2016/01/22/performance-and-dance-workshop-at-unity-ball-bellingham-washington/',
  '/2023/01/30/celebrating-asia-benaroya-hall/',
  '/2023/03/23/holi-2023-celebration-seattle/',
  '/2023/05/06/conference-for-agricultural-worker-health-seattle-hyatt/',
  '/2023/05/18/seattle-events-this-week-celebrate-asian-american-pacific-island-heritage-and-more/',
  // Old trailing-slash page URLs → .html equivalents
  '/contact/', '/timetable/', '/news/'
];

// Current live/canonical pages worth (re)indexing alongside the redirects.
const LIVE_CANONICAL_URLS = [
  '/', '/timetable.html', '/registration.html', '/events.html', '/news.html',
  '/testimonials.html', '/photos.html', '/roi-tv/', '/studio/instructors/',
  '/studio/rooms/', '/studio/membership/'
];

// ── Helper: rebuild HTML files from JSON data ─────────────────────────
function rebuildEvents() {
  execSync('node scripts/build-events-html.js', { cwd: __dirname, stdio: 'pipe' });
}

function rebuildTimetable() {
  execSync('node scripts/build-timetable-html.js', { cwd: __dirname, stdio: 'pipe' });
}

// ── Admin content API (events + timetable) ────────────────────────────
// Lists are saved to GitHub by content-store.js, then the page is rebuilt.
const EVENTS_FILE = 'data/events.json';
const TIMETABLE_FILE = 'data/timetable.json';

const { ContentError } = contentStore;

function handleAdmin(fn) {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      if (!(err instanceof ContentError)) console.error('Admin request failed:', err);
      res.status(err.status || 500).json({
        success: false,
        message: err instanceof ContentError ? err.message : 'Something went wrong. Please try again.'
      });
    }
  };
}

function requireFields(item, fields) {
  if (!item || fields.some(f => typeof item[f] !== 'string' || !item[f].trim())) {
    throw new ContentError(400, `All fields (${fields.join(', ')}) are required.`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date)) {
    throw new ContentError(400, 'Date must be in YYYY-MM-DD format.');
  }
  return Object.fromEntries(fields.map(f => [f, item[f]]));
}

function checkIndex(param, items) {
  const idx = Number(param);
  if (!Number.isInteger(idx) || idx < 0 || idx >= items.length) {
    throw new ContentError(400, 'Invalid index.');
  }
  return idx;
}

// Edits and deletes go by row number, so the page must say which version of
// the list it was showing.
function listVersion(req) {
  const version = req.headers['x-content-version'];
  if (!version) throw new ContentError(409, 'Refresh the page and try again.');
  return version;
}

function savedMessage(text) {
  return contentStore.isRemote()
    ? text
    : `${text} Warning: saved on this server only, and the next deploy will remove it (GITHUB_CONTENT_TOKEN is not set).`;
}

const EVENT_FIELDS = ['date', 'location', 'title', 'description'];

async function saveEvents(options) {
  await contentStore.update(EVENTS_FILE, options);
  rebuildEvents();
  notifyIndexNow(['/events.html']);
}

app.get('/api/admin/events', requireAuth, handleAdmin(async (req, res) => {
  const { items, version } = await contentStore.read(EVENTS_FILE);
  res.json({ success: true, events: items, version });
}));

app.post('/api/admin/events', requireAuth, handleAdmin(async (req, res) => {
  const event = requireFields(req.body, EVENT_FIELDS);
  await saveEvents({
    message: 'Admin: add event',
    change: events => { events.push({ ...event, source: null, sourceName: null, fbPostId: null }); }
  });
  res.json({ success: true, message: savedMessage('Event added.') });
}));

app.put('/api/admin/events/:index', requireAuth, handleAdmin(async (req, res) => {
  const event = requireFields(req.body, EVENT_FIELDS);
  await saveEvents({
    expectedVersion: listVersion(req),
    message: 'Admin: update event',
    change: events => {
      const idx = checkIndex(req.params.index, events);
      events[idx] = { ...events[idx], ...event };
    }
  });
  res.json({ success: true, message: savedMessage('Event updated.') });
}));

app.delete('/api/admin/events/:index', requireAuth, handleAdmin(async (req, res) => {
  await saveEvents({
    expectedVersion: listVersion(req),
    message: 'Admin: delete event',
    change: events => { events.splice(checkIndex(req.params.index, events), 1); }
  });
  res.json({ success: true, message: savedMessage('Event deleted.') });
}));

const CLASS_FIELDS = ['date', 'class', 'location', 'instructors'];

async function saveTimetable(options) {
  await contentStore.update(TIMETABLE_FILE, options);
  rebuildTimetable();
  notifyIndexNow(['/timetable.html']);
}

app.get('/api/admin/timetable', requireAuth, handleAdmin(async (req, res) => {
  const { items, version } = await contentStore.read(TIMETABLE_FILE);
  res.json({ success: true, classes: items, version });
}));

app.post('/api/admin/timetable', requireAuth, handleAdmin(async (req, res) => {
  // Support both single object and array of objects
  const added = (Array.isArray(req.body) ? req.body : [req.body]).map(c => requireFields(c, CLASS_FIELDS));
  if (!added.length) throw new ContentError(400, 'No classes to add.');
  await saveTimetable({
    message: `Admin: add ${added.length} class(es)`,
    change: classes => { classes.push(...added); }
  });
  res.json({ success: true, message: savedMessage(`${added.length} class(es) added.`) });
}));

app.put('/api/admin/timetable/:index', requireAuth, handleAdmin(async (req, res) => {
  const updated = requireFields(req.body, CLASS_FIELDS);
  await saveTimetable({
    expectedVersion: listVersion(req),
    message: 'Admin: update class',
    change: classes => { classes[checkIndex(req.params.index, classes)] = updated; }
  });
  res.json({ success: true, message: savedMessage('Class updated.') });
}));

app.delete('/api/admin/timetable/:index', requireAuth, handleAdmin(async (req, res) => {
  await saveTimetable({
    expectedVersion: listVersion(req),
    message: 'Admin: delete class',
    change: classes => { classes.splice(checkIndex(req.params.index, classes), 1); }
  });
  res.json({ success: true, message: savedMessage('Class deleted.') });
}));

// At startup, pick up any admin edits newer than the deployed files.
async function refreshContent() {
  if (!contentStore.isRemote()) {
    console.warn('GITHUB_CONTENT_TOKEN is not set: admin edits will be lost on the next deploy.');
    return;
  }
  for (const [file, rebuild] of [[EVENTS_FILE, rebuildEvents], [TIMETABLE_FILE, rebuildTimetable]]) {
    try {
      await contentStore.pull(file);
      rebuild();
    } catch (err) {
      console.error(`Could not refresh ${file} from GitHub; using the deployed copy:`, err.message);
    }
  }
}

// ── SEO: resubmit legacy redirect + live URLs to IndexNow ─────────────
// Nudges Bing and other IndexNow search engines to recrawl retired
// WordPress URLs (which now 301) and refresh the live pages, helping clear
// Search Console "Not found (404)" and "Page with redirect" reports faster.
app.post('/api/admin/reindex-legacy', requireAuth, async (req, res) => {
  const urls = [...LEGACY_REDIRECT_URLS, ...LIVE_CANONICAL_URLS];
  const result = await notifyIndexNow(urls);
  if (result.status >= 200 && result.status < 300) {
    return res.json({
      success: true,
      message: `Resubmitted ${result.count} URLs to IndexNow (HTTP ${result.status}).`,
      count: result.count
    });
  }
  res.status(502).json({
    success: false,
    message: result.error
      ? `IndexNow request failed: ${result.error}`
      : `IndexNow returned HTTP ${result.status}.`,
    count: result.count
  });
});

// Contact form email endpoint
app.post('/api/contact', async (req, res) => {
    const { name, email, subject, message, recaptchaToken } = req.body;

    // Verify Google reCAPTCHA
    if (!recaptchaToken) {
        return res.status(400).json({ success: false, message: 'reCAPTCHA verification is required.' });
    }
    try {
        const recaptchaResp = await fetch('https://www.google.com/recaptcha/api/siteverify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `secret=${encodeURIComponent(process.env.RECAPTCHA_SECRET_KEY)}&response=${encodeURIComponent(recaptchaToken)}`
        });
        const recaptchaData = await recaptchaResp.json();
        if (!recaptchaData.success || recaptchaData.score < 0.5) {
            return res.status(400).json({ success: false, message: 'reCAPTCHA verification failed. Please try again.' });
        }
    } catch (err) {
        console.error('reCAPTCHA verification error:', err.message);
        return res.status(500).json({ success: false, message: 'Could not verify reCAPTCHA. Please try again.' });
    }

    // Validate required fields
    if (!name || !email || !message) {
        return res.status(400).json({ success: false, message: 'Name, email, and message are required.' });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.status(400).json({ success: false, message: 'Invalid email address.' });
    }

    // Check ACS is configured
    if (!process.env.ACS_CONNECTION_STRING || !process.env.ACS_SENDER_EMAIL) {
        console.error('Azure Communication Services not configured');
        return res.status(500).json({ success: false, message: 'Email service not configured.' });
    }

    // Sanitize inputs
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    try {
        const client = new EmailClient(process.env.ACS_CONNECTION_STRING);
        const toEmail = process.env.CONTACT_TO_EMAIL || 'skg@rhythmsofindia.net';

        const emailMessage = {
            senderAddress: process.env.ACS_SENDER_EMAIL,
            content: {
                subject: subject ? `Rhythms Of India Web Site Contact: ${esc(subject)}` : `Rhythms Of India Web Site Contact from ${esc(name)}`,
                html: `
                    <h2>New Contact Form Message</h2>
                    <table style="border-collapse:collapse;width:100%;max-width:600px;">
                        <tr><td style="padding:8px;border:1px solid #ddd;font-weight:bold;">Name</td><td style="padding:8px;border:1px solid #ddd;">${esc(name)}</td></tr>
                        <tr><td style="padding:8px;border:1px solid #ddd;font-weight:bold;">Email</td><td style="padding:8px;border:1px solid #ddd;"><a href="mailto:${esc(email)}">${esc(email)}</a></td></tr>
                        <tr><td style="padding:8px;border:1px solid #ddd;font-weight:bold;">Subject</td><td style="padding:8px;border:1px solid #ddd;">${esc(subject || 'N/A')}</td></tr>
                        <tr><td style="padding:8px;border:1px solid #ddd;font-weight:bold;">Message</td><td style="padding:8px;border:1px solid #ddd;">${esc(message).replace(/\n/g, '<br>')}</td></tr>
                    </table>
                    <p style="color:#999;font-size:12px;margin-top:20px;">Sent from rhythmsofindia.com contact form</p>
                `
            },
            recipients: {
                to: [
                    { address: toEmail, displayName: 'Rhythms of India' },
                    { address: 'avu000@yahoo.com', displayName: 'Rhythms of India' }
                ]
            },
            replyTo: [{ address: email, displayName: name }]
        };

        const poller = await client.beginSend(emailMessage);
        // Poll with a 30-second timeout
        const timeout = 30000;
        const start = Date.now();
        let result;
        while (!poller.isDone()) {
            if (Date.now() - start > timeout) {
                // Email was accepted by ACS, just hasn't finished polling
                console.log('Email accepted, polling timed out but send was initiated');
                return res.json({ success: true, message: 'Message sent successfully!' });
            }
            await poller.poll();
            await new Promise(r => setTimeout(r, 1000));
        }
        result = poller.getResult();
        console.log('Email sent, status:', result.status);

        res.json({ success: true, message: 'Message sent successfully!' });
    } catch (err) {
        console.error('Email send error:', err.message);
        res.status(500).json({ success: false, message: 'Failed to send message. Please try again later.' });
    }
});

// ── Legacy WordPress URL handling ──────────────────────────────────────
// 301 redirect old WordPress search URLs to homepage
app.get('/', (req, res, next) => {
  if (req.query.s !== undefined) {
    return res.redirect(301, 'https://rhythmsofindia.com/');
  }
  next();
});

// ── URL redirect & cleanup middleware ─────────────────────────────────
// Uses plain string operations instead of Express route patterns for reliability
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const p = req.path;

  // ── Legacy WordPress URL redirects ──────────────────────────────────
  // All retired WordPress URLs now 301-redirect to the most relevant live
  // page (instead of returning 410 Gone). This resolves Search Console
  // "Not found (404)" issues by sending old paths to a valid destination.

  // Specific legacy paths with a best-match live equivalent (checked first).
  const legacyRedirects = {
    '/home/': '/',
    '/home': '/',
    '/class/performance-at-benaroya-hall/': '/events.html',
    '/class/performance-at-benaroya-hall': '/events.html',
    '/tag/bhangra/': '/timetable.html',
    '/tag/bhangra': '/timetable.html'
  };
  if (legacyRedirects[p]) {
    return res.redirect(301, legacyRedirects[p]);
  }

  // Old WordPress feed URLs → homepage
  if (p.endsWith('/feed/') || p === '/comments/feed') {
    return res.redirect(301, '/');
  }

  // Old WordPress date-based blog archives → news page
  if (/^\/\d{4}\/\d{2}\/\d{2}\//.test(p) || /^\/\d{4}\/\d{2}\/?$/.test(p) || /^\/\d{4}\/?$/.test(p)) {
    return res.redirect(301, '/news.html');
  }

  // Retired WordPress class custom-post-type → class timetable
  if (p.startsWith('/class/')) {
    return res.redirect(301, '/timetable.html');
  }

  // Retired WordPress studio room custom-post-type → studio rooms page
  if (p.startsWith('/wcs-room/')) {
    return res.redirect(301, '/studio/rooms/');
  }

  // Retired WordPress category archives → news page
  if (p.startsWith('/category/')) {
    return res.redirect(301, '/news.html');
  }

  // Retired WordPress tag archives → homepage
  if (p.startsWith('/tag/')) {
    return res.redirect(301, '/');
  }

  // Old WordPress plugin asset paths → homepage
  if (p.startsWith('/wp-content/plugins/')) {
    return res.redirect(301, '/');
  }

  // Legacy /studio/registration[/] → registration page
  if (p === '/studio/registration/' || p === '/studio/registration') {
    return res.redirect(301, '/registration.html');
  }

  // 301 redirect /studio/instructors/<name>/ to /studio/instructors/
  if (p.startsWith('/studio/instructors/') && p !== '/studio/instructors/') {
    return res.redirect(301, '/studio/instructors/');
  }

  // 301 redirect /studio/ to /studio/instructors/ if no studio index
  if (p === '/studio/') {
    if (!fs.existsSync(path.join(__dirname, 'studio', 'index.html'))) {
      return res.redirect(301, '/studio/instructors/');
    }
  }

  // 301 redirect trailing-slash page URLs to .html equivalents
  // e.g. /contact/ -> /contact.html, /news/ -> /news.html
  const match = /^\/([a-z0-9_-]+)\/$/i.exec(p);
  if (match) {
    const htmlFile = path.join(__dirname, `${match[1]}.html`);
    if (fs.existsSync(htmlFile)) {
      return res.redirect(301, `/${match[1]}.html`);
    }
  }

  // 301 redirect extensionless URLs to .html equivalents
  // e.g. /contact -> /contact.html (prevents duplicate content from express.static extensions)
  const extlessMatch = /^\/([a-z0-9_-]+)$/i.exec(p);
  if (extlessMatch) {
    const htmlFile = path.join(__dirname, `${extlessMatch[1]}.html`);
    if (fs.existsSync(htmlFile)) {
      return res.redirect(301, `/${extlessMatch[1]}.html`);
    }
  }

  next();
});

// Strip stale WordPress query params (wcs_timestamp, gf_confirmation) via 301.
// Runs AFTER the legacy path redirects above, so legacy paths that carry these
// params (e.g. /class/x/?wcs_timestamp=…) are 301'd straight to their live
// destination in a single hop rather than first stripping the query and then
// redirecting the path — avoiding a redirect chain.
app.use((req, res, next) => {
  if (req.query.wcs_timestamp || req.query.gf_confirmation) {
    return res.redirect(301, `https://rhythmsofindia.com${req.path}`);
  }
  next();
});

// Serve static files from root
app.use(express.static(path.join(__dirname), {
    extensions: ['html', 'htm'],
    maxAge: '7d',
    setHeaders: (res, filePath) => {
        // SEO & security headers
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'SAMEORIGIN');
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        // Longer cache for assets
        if (filePath.endsWith('.css') || filePath.endsWith('.js')) {
            res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
        } else if (/\.(jpg|jpeg|png|gif|svg|webp|ico)$/.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
        } else if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'public, max-age=3600');
        }
    }
}));

// SPA fallback for clean URLs - serve index.html for directory requests
app.get('*', (req, res) => {
    const tryPath = path.join(__dirname, req.path, 'index.html');
    if (fs.existsSync(tryPath)) {
        return res.sendFile(tryPath);
    }
    // Serve 404 page for unknown routes
    res.status(404).sendFile(path.join(__dirname, '404.html'));
});

app.listen(PORT, () => {
    console.log(`Rhythms of India running on port ${PORT}`);
    refreshContent();
});
