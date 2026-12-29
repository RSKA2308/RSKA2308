import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { audit } from '../src/audit.mjs';
import { shopifySnapshot, wordpressSnapshot } from '../src/snapshots.mjs';

const example = JSON.parse(readFileSync(new URL('../example.json', import.meta.url)));
const one = (patch, key = 'ARC-04') =>
  audit({ ...example, ...patch }).findings.find((r) => r.key === key);
const supplier = (patch) => [{ ...example.supplier[0], ...patch }];

test('sample is repeatable and never edits input', () => {
  const original = structuredClone(example);
  const report = audit(example);
  assert.deepEqual(report.counts, { block: 4, review: 2, pass: 4 });
  assert.deepEqual(audit(example), report);
  assert.deepEqual(original, example);
});

test('subtracts reserve and clamps targets at zero', () => {
  assert.equal(one({}).evidence.target, 3);
  assert.equal(one({ supplier: supplier({ stock: 1 }) }).evidence.target, 0);
});
test('a reserve of zero is a valid policy', () => assert.equal(one({ reserve: 0 }).evidence.target, 5));
test('lower listed stock requires review', () =>
  assert.equal(one({ supplier: supplier({ stock: 18 }) }).code, 'underlisted'));
test('an absent supplier is not a zero quantity', () => {
  const item = one({ supplier: [] });
  assert.equal(item.code, 'unmatched');
  assert.ok(!('target' in item.evidence));
});
test('case-sensitive match and trimmed duplicate detection', () => {
  assert.equal(one({ supplier: supplier({ sku: 'arc-04' }) }).code, 'unmatched');
  assert.equal(
    one({ supplier: [...example.supplier, ...supplier({ sku: ' ARC-04 ' })] }).code,
    'duplicate',
  );
});
test('rejects coercion of untracked, malformed and fractional quantities', () => {
  for (const stock of [null, -1, '100', 2.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(one({ supplier: supplier({ stock }) }).code, 'quantity');
  }
  assert.equal(one({ shopify: [{ sku: 'ARC-04', available: null }] }).code, 'quantity');
});
test('future, malformed, stale and rolled dates cannot produce targets', () => {
  for (const observed of [
    '2026-12-28T15:00:01Z',
    'bad',
    '2026-12-28T02:59:59Z',
    '2026-02-30T12:00:00Z',
  ]) {
    const row = one({ supplier: supplier({ observed }) });
    assert.equal(row.code, 'stale');
    assert.ok(!('target' in row.evidence));
  }
  assert.equal(one({ supplier: supplier({ observed: '2026-12-28T03:00:00Z' }) }).code, 'oversell');
});
test('rejects invalid inputs before evaluating readiness', () => {
  for (const patch of [
    { reserve: -1 },
    { wordpress: [] },
    { shopify: [] },
    { maxAgeHours: 0 },
    { asOf: 'yesterday' },
  ]) {
    assert.throws(() => audit({ ...example, ...patch }), TypeError);
  }
});
test('reports evidence for a closed cycle', () => {
  assert.deepEqual(one({}, '/shop/pendants/').evidence.path, [
    '/shop/pendants/',
    '/lighting/pendants',
    '/shop/pendants/',
  ]);
  assert.equal(one({ redirects: { '/about/': '/about/' } }, '/about/').code, 'loop');
});
test('distinguishes missing, reachable and chained paths', () => {
  assert.equal(one({}, '/shop/brass/').code, 'chain');
  assert.equal(one({}, '/guides/height/').code, 'missing');
  for (const key of ['/contact/', '/about/']) assert.equal(one({}, key).code, 'reachable');
});
test('redirect traversal is bounded', () => {
  const redirects = Object.fromEntries(Array.from({ length: 33 }, (_, i) => ['/' + i, '/' + (i + 1)]));
  assert.equal(one({ wordpress: ['/0'], redirects }, '/0').code, 'limit');
});
test('rejects external links, fragments, queries and dot segments', () => {
  for (const path of [
    'https://example.org/',
    '//example.org/',
    '/oops#frag',
    '/child/../',
    '/x?y',
    '/a b',
    '/a\\b',
  ]) {
    assert.throws(() => audit({ ...example, redirects: { '/': path } }), TypeError);
  }
});
test('gate mode emits a machine-readable report and exits 2', () => {
  const cli = fileURLToPath(new URL('../audit.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [cli, '--gate'], { encoding: 'utf8' });
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).counts.block, 4);
});

const config = {
  shop: 'fixture.myshopify.com',
  token: 'fixture',
  location: 'gid://shopify/Location/42',
};
const payload = (next, endCursor) =>
  Response.json({
    data: {
      productVariants: {
        nodes: [
          {
            sku: next ? 'A' : 'B',
            inventoryItem: {
              tracked: next,
              inventoryLevel: { quantities: [{ name: 'available', quantity: 0 }] },
            },
          },
        ],
        pageInfo: { hasNextPage: next, endCursor },
      },
    },
  });
test('Shopify pagination preserves zero and marks untracked inventory unknown', async () => {
  const cursors = [];
  const rows = await shopifySnapshot(config, async (url, init) => {
    const { query, variables } = JSON.parse(init.body);
    assert.doesNotMatch(query, /mutation/i);
    assert.equal(variables.location, config.location);
    assert.equal(init.redirect, 'error');
    cursors.push(variables.after);
    return payload(cursors.length === 1, 'next');
  });
  assert.deepEqual(cursors, [null, 'next']);
  assert.deepEqual(rows, [
    { sku: 'A', available: 0 },
    { sku: 'B', available: null },
  ]);
});
test('Shopify rejects partial pages, repeated cursors and foreign hostnames', async () => {
  await assert.rejects(
    shopifySnapshot(config, async () => Response.json({ errors: [{ message: 'Invalid' }] })),
    /Incomplete/,
  );
  await assert.rejects(
    shopifySnapshot(config, async () => payload(true, 'again')),
    /cursor/,
  );
  await assert.rejects(shopifySnapshot({ ...config, shop: 'example.org' }, assert.fail), /hostname/);
});
test('WordPress requests only public links and follows page counts', async () => {
  const paths = await wordpressSnapshot('https://old.example/', async (url) => {
    assert.equal(url.searchParams.get('_fields'), 'link');
    assert.equal(url.searchParams.get('status'), 'publish');
    return Response.json([{ link: 'https://old.example/page-' + url.searchParams.get('page') }], {
      headers: { 'X-WP-TotalPages': '2' },
    });
  });
  assert.deepEqual(paths, ['/page-1', '/page-2']);
});
test('missing pagination and throttled requests cannot look like clean snapshots', async () => {
  await assert.rejects(
    wordpressSnapshot('https://old.example/', async () => Response.json([])),
    /page count/,
  );
  await assert.rejects(
    shopifySnapshot(config, async () => new Response('', { status: 429 })),
    /429/,
  );
});
