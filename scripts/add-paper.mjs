// npm run add-paper -- 10.3389/fpsyg.2026.1768533
// Fetches the citation for a DOI and adds it to content/publications.bib.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { clean, parseBibtex } from '../src/lib/bibtex.js';

const resolver = process.env.DOI_RESOLVER || 'https://doi.org';
const file = process.env.BIB_FILE || fileURLToPath(new URL('../content/publications.bib', import.meta.url));
const fail = (message) => { console.error(message); process.exit(1); };

const doi = (process.argv[2] ?? '').trim().replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, '');
if (!/^10\.\d{4,}\/\S+$/.test(doi)) fail('Give a DOI, for example: npm run add-paper -- 10.3389/fpsyg.2026.1768533');

const existing = fs.readFileSync(file, 'utf8');
const entries = parseBibtex(existing);
if (entries.some((e) => (e.fields.doi ?? '').toLowerCase().endsWith(doi.toLowerCase()))) fail(`${doi} is already in publications.bib.`);

const reply = await fetch(`${resolver}/${encodeURI(doi)}`, { headers: { Accept: 'application/x-bibtex' } }).catch((e) => fail(`Could not reach ${resolver}: ${e.message}`));
if (!reply.ok) fail(`${resolver} answered ${reply.status} for ${doi}. Check the DOI, or paste the BibTeX from the journal's page.`);
const [entry] = parseBibtex(await reply.text());
if (!entry) fail('That DOI did not return BibTeX. Paste the entry from the journal\'s page instead.');

const { author = '', year = '', title = '' } = entry.fields;
const surname = clean(author.split(' and ')[0].split(',')[0]).split(' ').pop() || 'paper';
const word = clean(title).split(/\s+/).find((w) => w.length > 3) ?? '';
let key = `${surname}${year}${word}`.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
while (entries.some((e) => e.key === key)) key += 'b';

const lines = Object.entries(entry.fields).map(([k, v]) => `  ${k.padEnd(9)} = {${v.replace(/\s+/g, ' ')}},`);
const text = `@${entry.type}{${key},\n${lines.join('\n')}\n}\n`;
fs.writeFileSync(file, `${existing.trimEnd()}\n\n${text}`);
console.log(`Added "${clean(title)}" as ${key}. Check it, then commit.`);
