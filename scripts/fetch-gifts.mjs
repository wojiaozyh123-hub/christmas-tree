import fs from 'node:fs/promises';
import path from 'node:path';

const OWNER = process.env.GITHUB_REPOSITORY_OWNER || 'wojiaozyh123-hub';
const REPO = (process.env.GITHUB_REPOSITORY || `${OWNER}/christmas-tree`).split('/')[1];
const TOKEN = process.env.GITHUB_TOKEN || '';

const PAYLOAD_START = '<!-- CHRISTMAS_GIFT_JSON:';
const PAYLOAD_END = ':CHRISTMAS_GIFT_JSON -->';

async function main() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'christmas-tree-builder',
  };
  if (TOKEN) {
    headers.Authorization = `Bearer ${TOKEN}`;
  }

  const url = `https://api.github.com/repos/${OWNER}/${REPO}/issues?state=open&per_page=100`;
  const res = await fetch(url, { headers });
  if (!res.ok) {
    console.warn(`Skipping gifts snapshot: GitHub API returned ${res.status}`);
    return;
  }

  const issues = await res.json();
  const gifts = [];

  for (const issue of issues) {
    if (!issue || issue.pull_request || !issue.body) continue;
    const start = issue.body.indexOf(PAYLOAD_START);
    const end = issue.body.indexOf(PAYLOAD_END);
    if (start !== -1 && end !== -1 && end > start) {
      try {
        const parsed = JSON.parse(issue.body.slice(start + PAYLOAD_START.length, end).trim());
        gifts.push({
          ...parsed,
          source: 'github',
          issueNumber: issue.number,
          issueUrl: issue.html_url,
          createdAt: parsed.createdAt || issue.created_at,
          reactions: (issue.reactions?.total_count ?? 0) + 1,
        });
      } catch {
        // skip malformed payload
      }
    } else if ((issue.labels || []).some((l) => l.name === 'tree-gift')) {
      const cleanBody = issue.body.replace(/<!--[\s\S]*?-->/g, '').trim();
      if (!cleanBody) continue;
      gifts.push({
        id: `gh-issue-${issue.number}`,
        placement: issue.number % 2 === 0 ? 'ornament' : 'box',
        ornamentStyle: 'letter',
        giftItem: 'star-jar',
        colorKey: 'champagne',
        ribbonColorKey: 'ruby',
        sender: issue.user?.login || 'GitHub 来客',
        title: String(issue.title || '圣诞祝福').replace(/^\[.*?\]\s*/, '').slice(0, 48),
        message: cleanBody.slice(0, 500),
        wishTag: 'Merry Christmas',
        createdAt: issue.created_at,
        unlockAtChristmas: false,
        source: 'github',
        issueNumber: issue.number,
        issueUrl: issue.html_url,
        reactions: (issue.reactions?.total_count ?? 0) + 1,
      });
    }
  }

  const outPath = path.resolve(process.cwd(), 'public/gifts.json');
  await fs.writeFile(outPath, `${JSON.stringify(gifts, null, 2)}\n`, 'utf8');
  console.log(`Snapshot saved ${gifts.length} public gifts to public/gifts.json`);
}

main().catch((err) => {
  console.warn('Could not refresh gifts snapshot:', err.message);
});
