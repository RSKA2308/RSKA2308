import { readFile } from 'node:fs/promises';
import { audit } from './src/audit.mjs';

try {
  const input =
    process.argv.slice(2).find((arg) => arg !== '--gate') ?? new URL('./example.json', import.meta.url);
  const report = audit(JSON.parse(await readFile(input, 'utf8')));
  console.log(JSON.stringify(report, null, 2));
  if (report.counts.block && process.argv.includes('--gate')) process.exitCode = 2;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
