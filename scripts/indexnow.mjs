#!/usr/bin/env node
/**
 * IndexNow: tell Bing (which also feeds ChatGPT search and Copilot), Yandex,
 * Seznam and other IndexNow engines that pages changed, instead of waiting
 * for them to crawl. Google does not use IndexNow; use Search Console there.
 *
 * Run AFTER a deploy is live (the key file must be reachable on the site):
 *   npm run seo:indexnow -- /industries/distributors /distributor-management-software
 *   npm run seo:indexnow -- https://www.soxira.com/about
 *   npm run seo:indexnow -- --all          # every URL in the sitemap
 *   add --dry-run to print the URLs without sending
 *
 * The sitemap stamps every page with the build time, so it cannot tell which
 * pages really changed: name them, or use --all after a big content change.
 *
 * The key is public by design: it is the file public/<key>.txt, which proves
 * to the engines that whoever submits owns the site.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const SITE = process.env.INDEXNOW_SITE || 'https://www.soxira.com';
const HOST = new URL(SITE).host;
const args = process.argv.slice(2);
const dry = args.includes('--dry-run');
const all = args.includes('--all');
const given = args
  .filter((a) => !a.startsWith('--'))
  .map((a) => (/^https?:\/\//.test(a) ? a : `${SITE}${a.startsWith('/') ? '' : '/'}${a}`))
  // soxira.com redirects to www, so submit the www address.
  .map((u) => u.replace(/^https?:\/\/soxira\.com/, SITE));

// Set exitCode rather than calling process.exit while fetch sockets are open:
// on Windows that aborts Node with a libuv assertion.
async function main() {
  if (!all && !given.length) {
    console.error('Name the pages to submit (e.g. /industries/distributors), or pass --all.');
    return 1;
  }

  const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
  const keyFile = readdirSync(publicDir).find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
  if (!keyFile) { console.error('No IndexNow key file (public/<32 hex>.txt) found.'); return 1; }
  const key = readFileSync(path.join(publicDir, keyFile), 'utf8').trim();
  const keyLocation = `${SITE}/${keyFile}`;

  const live = await fetch(keyLocation).then((r) => (r.ok ? r.text() : '')).catch(() => '');
  if (live.trim() !== key) {
    console.error(`Key file is not live at ${keyLocation}. Deploy first, then run this again.`);
    if (!dry) return 1;
  }

  let urls = given;
  if (all) {
    const xml = await fetch(`${SITE}/sitemap.xml`).then((r) => r.text());
    urls = [...urls, ...[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc)];
  }
  urls = [...new Set(urls)].filter((u) => new URL(u).host === HOST);
  if (!urls.length) { console.log('Nothing to submit.'); return 0; }
  console.log(`${urls.length} URL(s):\n  ${urls.join('\n  ')}`);
  if (dry) { console.log('\n--dry-run: not sent.'); return 0; }

  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key, keyLocation, urlList: urls.slice(0, 10000) }),
  });
  // 200 = accepted, 202 = accepted (key check pending). 403 = key not valid, 422 = URLs not for this host.
  console.log(`IndexNow: HTTP ${res.status} ${res.status === 200 || res.status === 202 ? '(accepted)' : await res.text()}`);
  return res.status === 200 || res.status === 202 ? 0 : 1;
}

process.exitCode = await main();
