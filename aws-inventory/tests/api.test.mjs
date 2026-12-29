import test from 'node:test';
import assert from 'node:assert/strict';
import { query } from '../api/index.mjs';

const request = { pathParameters: { sku: 'MUG-1' } };

test('zero stock is a real result, with no internal fields exposed', async () => {
  const result = await query(request, async sku => ({
    sku: { S: sku }, available: { N: '0' }, version: { N: '5' }, notes: { S: 'sample' },
  }));
  assert.equal(result.statusCode, 200);
  assert.equal(result.headers['cache-control'], 'no-store');
  assert.deepEqual(JSON.parse(result.body), { sku: 'MUG-1', available: 0, version: 5 });
});

test('invalid SKU never reads the database', async () => {
  let calls = 0;
  const response = await query({ pathParameters: { sku: '../' } }, () => calls++);
  assert.equal(response.statusCode, 400);
  assert.equal(calls, 0);
});

test('unknown SKU and unavailable storage have distinct results', async () => {
  assert.equal((await query(request, async () => undefined)).statusCode, 404);
  const failure = await query(request, async () => { throw new Error('internal detail'); });
  assert.equal(failure.statusCode, 503);
  assert.ok(!failure.body.includes('internal detail'));
  assert.equal((await query(request, async () => ({}))).statusCode, 503);
});
