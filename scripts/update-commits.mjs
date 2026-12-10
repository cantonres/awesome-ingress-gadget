// Update `updated` dates for projects backed by a GitHub repository.
// Uses the GitHub REST API. A token is optional (anonymous: 60 req/h) but set
// automatically in GitHub Actions via GITHUB_TOKEN.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dataPath = path.join(root, 'data', 'projects.json');
const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

const token = process.env.GITHUB_TOKEN || '';
const headers = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'awesome-ingress-gadget-commit-updater'
};
if (token) headers.Authorization = `Bearer ${token}`;

function repoFromUrls(item) {
  const urls = [item.url, ...(item.links || []).map((l) => l.url)].filter(Boolean);
  for (const url of urls) {
    const m = /^https:\/\/github\.com\/([^/]+)\/([^/#?]+)/i.exec(url);
    if (m) return `${m[1]}/${m[2].replace(/\.git$/i, '')}`;
  }
  return null;
}

async function latestCommitDate(repo) {
  const res = await fetch(`https://api.github.com/repos/${repo}/commits?per_page=1`, { headers });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status} ${body.slice(0, 120)}`);
  }
  const commits = await res.json();
  if (!Array.isArray(commits) || !commits.length || !commits[0]?.commit?.committer?.date) {
    throw new Error('no commit data');
  }
  return commits[0].commit.committer.date.slice(0, 10);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const changes = [];
const failures = [];
let checked = 0;

for (const category of data.categories) {
  for (const item of category.items) {
    const repo = repoFromUrls(item);
    if (!repo) continue;
    checked++;
    try {
      const date = await latestCommitDate(repo);
      if (item.updated !== date) {
        const before = item.updated ?? null;
        item.updated = date;
        changes.push(`${item.name}: ${before} -> ${date} (${repo})`);
      }
    } catch (err) {
      failures.push(`${item.name} (${repo}): ${err.message}`);
    }
    // Be polite to the API; small delay between requests.
    await sleep(300);
  }
}

if (changes.length) {
  fs.writeFileSync(dataPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log(`Updated ${changes.length} project date(s):`);
  changes.forEach((c) => console.log('  ' + c));
} else {
  console.log('No project dates changed.');
}
console.log(`Checked ${checked} GitHub-backed project(s).`);
if (failures.length) {
  console.warn(`${failures.length} failure(s):`);
  failures.forEach((f) => console.warn('  ' + f));
  // Do not fail the whole job on individual repo errors; surface via output.
}
