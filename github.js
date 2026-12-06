// Shared GitHub helpers for the home page and the open work page.

const GH_USER = "thorsten-klein";

// An item counts as stale after this many days without an update.
const STALE_DAYS = 30;

// Escape text before putting it into HTML.
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function daysSince(date) {
  return Math.floor((Date.now() - new Date(date)) / 86400000);
}

// "today", "3 days ago", "2 months ago", ...
function timeAgo(date) {
  const d = daysSince(date);
  if (d < 1) return "today";
  if (d === 1) return "yesterday";
  if (d < 30) return `${d} days ago`;
  const m = Math.floor(d / 30);
  if (m < 12) return m === 1 ? "1 month ago" : `${m} months ago`;
  const y = Math.floor(d / 365);
  return y <= 1 ? "1 year ago" : `${y} years ago`;
}

const isPR = item => !!item.pull_request;
const isStale = item => daysSince(item.updated_at) >= STALE_DAYS;
const repoOf = item => item.repository_url.split("/").pop();

// Fetch all open issues and PRs in repos owned by GH_USER, newest update first.
async function fetchOpenItems() {
  const q = encodeURIComponent(`is:open archived:false user:${GH_USER}`);
  const items = [];
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(`https://api.github.com/search/issues?q=${q}&sort=updated&order=desc&per_page=100&page=${page}`);
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    const data = await res.json();
    items.push(...data.items);
    if (items.length >= data.total_count || data.items.length < 100) break;
  }
  return items;
}

// Numbers for the summary tiles.
function summarize(items) {
  return {
    issues: items.filter(i => !isPR(i)).length,
    prs: items.filter(isPR).length,
    repos: new Set(items.map(repoOf)).size,
    stale: items.filter(isStale).length,
  };
}

function statsHTML(s) {
  const tile = (n, label, cls = "") => `<div class="stat ${cls}"><span class="stat-n">${n}</span><span class="stat-l">${label}</span></div>`;
  return tile(s.issues, "Open issues") +
    tile(s.prs, "Open pull requests") +
    tile(s.repos, "Repositories") +
    tile(s.stale, `No update in ${STALE_DAYS}+ days`, s.stale ? "warn" : "");
}

// One row in a list of issues and PRs.
function itemHTML(i, showRepo = true) {
  const pr = isPR(i);
  return `<li class="item">
    <span class="tag ${pr ? "pr" : "issue"}">${pr ? "PR" : "Issue"}</span>
    <div class="item-body">
      <a class="item-title" href="${esc(i.html_url)}">${esc(i.title)}</a>
      <div class="item-meta">
        ${showRepo ? `<span class="item-repo">${esc(repoOf(i))}</span> · ` : ""}#${i.number}
        · by ${esc(i.user.login)} · updated ${timeAgo(i.updated_at)}
        ${isStale(i) ? '<span class="stale">stale</span>' : ""}
      </div>
    </div>
  </li>`;
}

function errorHTML(err) {
  return `<p class="muted">Could not load data from GitHub (${esc(err.message)}).
    <a href="https://github.com/issues?q=is%3Aopen+user%3A${GH_USER}">Open the list on GitHub</a>.</p>`;
}
