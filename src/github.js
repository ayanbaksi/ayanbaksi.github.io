// Pulls Ayan's public GitHub profile and most recently pushed repos.
// Shows a small saved snapshot first, so the section is never empty.
const USER = 'ayanbaksi';
const KEY = 'gh-cache-v1';
const SNAPSHOT = {
  user: { public_repos: null, followers: null, created_at: null },
  repos: [
    { name: 'healthsync', pushed_at: '2025-04-01', language: null, stargazers_count: 0, description: '' },
    { name: 'WatchOsAPP', pushed_at: '2025-02-01', language: null, stargazers_count: 0, description: '' },
    { name: 'CinePulse', pushed_at: '2024-06-01', language: null, stargazers_count: 0, description: '' },
    { name: 'node-google-oauth', pushed_at: '2024-06-01', language: null, stargazers_count: 0, description: '' },
    { name: 'google-meet-clone', pushed_at: '2024-02-01', language: null, stargazers_count: 0, description: '' },
    { name: 'Task_assigned', pushed_at: '2024-02-01', language: null, stargazers_count: 0, description: '' },
  ],
};

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const month = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
const morphWord = (name) => name.replace(/[^a-z0-9]/gi, '').slice(0, 9).toUpperCase() || 'CODE';

function pick(repos) {
  return repos
    .filter((r) => !r.fork && !r.archived && r.name.toLowerCase() !== USER && r.name.toLowerCase() !== `${USER}.github.io`)
    .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at))
    .slice(0, 6);
}

function render(data, live, bind) {
  const list = document.querySelector('[data-repos]');
  if (!list) return;
  const set = (k, v) => { const el = document.querySelector(`[data-gh="${k}"]`); if (el && v != null) el.textContent = v; };
  set('repos', data.user.public_repos);
  set('followers', data.user.followers);
  set('since', data.user.created_at ? new Date(data.user.created_at).getFullYear() : null);
  const note = document.querySelector('[data-gh-note]');
  if (note && !live) note.textContent = 'A saved snapshot of my repos. Open GitHub for the latest.';
  list.innerHTML = pick(data.repos).map((r, i) => `
    <li style="--i:${i}">
      <a href="https://github.com/${USER}/${encodeURIComponent(r.name)}" target="_blank" rel="noopener" data-morph="word:${esc(morphWord(r.name))}">
        <span class="repo-name">${esc(r.name)}</span>
        ${r.description ? `<span class="repo-desc">${esc(r.description)}</span>` : ''}
        <span class="repo-meta">
          ${r.language ? `<span class="repo-lang">${esc(r.language)}</span>` : ''}
          ${r.stargazers_count ? `<span>★ ${r.stargazers_count}</span>` : ''}
          <span>Updated ${month(r.pushed_at)}</span>
        </span>
      </a>
    </li>`).join('');
  if (bind) list.querySelectorAll('[data-morph]').forEach(bind);
}

export async function loadGitHub({ bind, onLayout } = {}) {
  let cached = null;
  try { cached = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { /* ignore */ }
  if (cached && Date.now() - cached.t < 30 * 60 * 1000) {
    render(cached.data, true, bind);
    onLayout && onLayout();
    return;
  }
  render(SNAPSHOT, false, bind);
  onLayout && onLayout();
  try {
    const opts = { headers: { Accept: 'application/vnd.github+json' } };
    const [u, r] = await Promise.all([
      fetch(`https://api.github.com/users/${USER}`, opts),
      fetch(`https://api.github.com/users/${USER}/repos?per_page=100&sort=pushed`, opts),
    ]);
    if (!u.ok || !r.ok) throw new Error('github');
    const data = { user: await u.json(), repos: await r.json() };
    if (!Array.isArray(data.repos) || !data.repos.length) throw new Error('empty');
    try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), data })); } catch (e) { /* ignore */ }
    render(data, true, bind);
    const note = document.querySelector('[data-gh-note]');
    if (note) note.textContent = 'Recently pushed public repos, pulled straight from GitHub.';
    onLayout && onLayout();
  } catch (e) { /* keep the snapshot */ }
}
