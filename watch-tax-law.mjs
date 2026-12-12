#!/usr/bin/env node
// Weekly reminder, NOT an automatic update: looks at a few public pages about Ethiopian income tax and tells you
// (a GitHub issue, which GitHub also emails to you) when they mention an income tax proclamation you have not checked yet.
// Why not update the rates automatically? Wrong tax numbers shown as fact would harm visitors. You check the law once, then change
// the rates in Admin > Settings (takes a minute, no code).
// After you have checked a new proclamation, add its number to KNOWN below (or tell Claude to).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const KNOWN = ['1395/2025'];   // proclamations you already checked (the tools page uses 1395/2025)
export const SOURCES = [
  'https://www.taxdev.org/news-events/ethiopias-revised-income-tax-explained',
  'https://www.countrytaxcalc.com/tax-guides/africa/ethiopia-paye-guide-2026/',
  'https://www.globalexpansion.com/countrypedia/ethiopia',
  'https://www.econstor.eu/bitstream/10419/344342/1/1985632594.pdf',
];

// Finds "Proclamation No. 1234/2026" written near the words "income tax" (within 250 characters).
export function newProclamations(text, known = KNOWN) {
  const plain = String(text).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ').replace(/&nbsp;|\s+/g, ' ');
  const found = new Set();
  for (const m of plain.matchAll(/Proclamation\s*(?:No\.?|Number)?\s*(\d{3,4}\s*\/\s*\d{4})/gi)) {
    const near = plain.slice(Math.max(0, m.index - 250), m.index + 250);
    if (/income\s+tax/i.test(near)) found.add(m[1].replace(/\s+/g, ''));
  }
  return [...found].filter((x) => !known.includes(x));
}

async function main() {
  const hits = [], failed = [];
  for (const url of SOURCES) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'portfolio-tax-watch/1.0' }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) { failed.push(`${url} (HTTP ${r.status})`); continue; }
      const nw = newProclamations(await r.text()); if (nw.length) hits.push({ url, nw });
    } catch (e) { failed.push(`${url} (${e.message})`); }
  }
  console.log('Checked', SOURCES.length, 'pages. New proclamations:', JSON.stringify(hits), 'Failed:', failed.length);
  if (hits.length) {
    writeFileSync('tax-watch-report.md', `A page about Ethiopian income tax mentions a proclamation that is not in your checked list:\n\n${hits.map((h) => `- ${[...h.nw].map((n) => '**' + n + '**').join(', ')} on ${h.url}`).join('\n')}\n\n**What to do**\n1. Check on the Ministry of Revenues site (or Federal Negarit Gazette) whether it changes the monthly income tax brackets or pension rates.\n2. If yes: Admin > Settings > "Tools page" fields: enter the new brackets, pension % and "valid from" text. The tools page updates by itself.\n3. Either way, add the number to KNOWN in scripts/watch-tax-law.mjs so this reminder stops.\n`);
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
