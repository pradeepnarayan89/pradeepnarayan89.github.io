// Post-build step: GitHub Pages cannot send response headers, so add a
// Content-Security-Policy <meta> tag to every exported page. Inline scripts
// (the theme bootstrap and Next's hydration payload) are allowed by SHA-256
// hash, so 'unsafe-inline' is never needed for scripts.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'out';

const pages = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (name.endsWith('.html')) pages.push(full);
  }
})(OUT);

for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
    (m) => `'sha256-${createHash('sha256').update(m[1], 'utf8').digest('base64')}'`,
  );
  const csp = [
    "default-src 'self'",
    `script-src 'self' ${[...new Set(hashes)].join(' ')}`.trim(),
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  const meta = `<meta http-equiv="Content-Security-Policy" content="${csp}"/>`;
  if (!html.includes('<head>')) throw new Error(`add-csp: no <head> in ${page}`);
  writeFileSync(page, html.replace('<head>', `<head>${meta}`));
}
console.log(`add-csp: policy added to ${pages.length} page(s)`);
