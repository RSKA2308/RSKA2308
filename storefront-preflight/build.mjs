// Build a self-contained artifact that opens from disk without a web server.
import { readFileSync, writeFileSync } from 'node:fs';
const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const example = JSON.stringify(JSON.parse(read('example.json'))).replaceAll('<', '\\u003c');
const script = [read('src/audit.mjs'), 'const sample = ' + example + ';', read('src/ui.js')].join('\n');
writeFileSync(
  'demo.html',
  read('src/interface.html').replace('/* INJECT */', () => script),
);
