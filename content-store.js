// Saves admin edits (events, timetable) to GitHub so they survive deploys.
//
// GitHub holds the master copy of data/*.json. The files on this server are a
// working copy: they are refreshed from GitHub at startup and on every save.
//
// Needs GITHUB_CONTENT_TOKEN: a fine-grained token limited to this repository
// with "Contents: read and write". Without it, edits are saved on this server
// only and the next deploy replaces them.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const REPO = process.env.GITHUB_CONTENT_REPO || 'gunjandesai/rhythmsofindia-redesign';
const BRANCH = process.env.GITHUB_CONTENT_BRANCH || 'master';

class ContentError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const isRemote = () => Boolean(process.env.GITHUB_CONTENT_TOKEN);
const localPath = file => path.join(__dirname, file);
const serialize = items => JSON.stringify(items, null, 2) + '\n';

async function github(method, file, body) {
  const query = method === 'GET' ? `?ref=${encodeURIComponent(BRANCH)}` : '';
  let resp;
  try {
    resp = await fetch(`https://api.github.com/repos/${REPO}/contents/${file}${query}`, {
      method,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${process.env.GITHUB_CONTENT_TOKEN}`,
        'Content-Type': 'application/json',
        'User-Agent': 'website-admin',
        'X-GitHub-Api-Version': '2022-11-28'
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(15000)
    });
  } catch (err) {
    console.error(`GitHub ${method} ${file} failed:`, err.message);
    throw new ContentError(502, 'Could not reach GitHub. Refresh the page to check whether your change was saved.');
  }
  if (resp.status === 409) {
    throw new ContentError(409, 'Someone else just changed this list. Refresh the page and try again.');
  }
  if (!resp.ok) {
    console.error(`GitHub ${method} ${file} returned HTTP ${resp.status}`);
    const hint = [401, 403, 404].includes(resp.status) ? ' The GitHub token may be expired or missing access.' : '';
    throw new ContentError(502, `GitHub returned an error (HTTP ${resp.status}).${hint}`);
  }
  return resp.json();
}

// Returns { items, version }. The version identifies the exact list contents.
async function read(file) {
  if (isRemote()) {
    const data = await github('GET', file);
    return { items: JSON.parse(Buffer.from(data.content, 'base64').toString('utf-8')), version: data.sha };
  }
  const text = fs.readFileSync(localPath(file), 'utf-8');
  return { items: JSON.parse(text), version: crypto.createHash('sha1').update(text).digest('hex') };
}

// One save at a time, so two quick edits cannot overwrite each other.
let queue = Promise.resolve();

// change(items) edits the list in place. expectedVersion is the version the
// admin was looking at; edits and deletes go by position, so a stale list
// must be refused rather than changing the wrong row.
function update(file, { expectedVersion, message, change }) {
  const run = queue.then(async () => {
    const { items, version } = await read(file);
    if (expectedVersion !== undefined && expectedVersion !== version) {
      throw new ContentError(409, 'This list has changed since you opened it. Refresh the page and try again.');
    }
    change(items);
    items.sort((a, b) => b.date.localeCompare(a.date));
    const text = serialize(items);
    if (isRemote()) {
      // [skip ci]: this server updates its own pages straight away, so a
      // redeploy (and restart) for each edit is unnecessary.
      await github('PUT', file, {
        message: `${message} [skip ci]`,
        content: Buffer.from(text, 'utf-8').toString('base64'),
        sha: version,
        branch: BRANCH
      });
    }
    fs.writeFileSync(localPath(file), text, 'utf-8');
  });
  queue = run.catch(() => {});
  return run;
}

// Refresh the local copy from GitHub. Covers edits made while a deploy was
// already under way with older files.
function pull(file) {
  const run = queue.then(async () => {
    if (!isRemote()) return;
    const { items } = await read(file);
    fs.writeFileSync(localPath(file), serialize(items), 'utf-8');
  });
  queue = run.catch(() => {});
  return run;
}

module.exports = { ContentError, isRemote, read, update, pull };
