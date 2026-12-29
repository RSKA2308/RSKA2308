import test from 'node:test';
import assert from 'node:assert/strict';
import { openLedger } from './ledger.ts';

const paid = { id: 'evt1', order: 'orderA', kind: 'capture', cents: 5000 };
const refund = { ...paid, id: 'evt2', kind: 'refund', cents: 1200 };

function fixture(t) {
  const ledger = openLedger();
  t.after(ledger.close);
  return ledger;
}

test('a replay never doubles net receipts', t => {
  const db = fixture(t);
  db.ingest([paid, refund]);
  assert.deepEqual(db.ingest([paid, refund]), { added: 0, duplicates: 2 });
  assert.equal(db.summary('orderA').net, 3800);
});

test('a late capture resolves a refund that arrived first', t => {
  const db = fixture(t);
  db.ingest([refund]);
  assert.equal(db.summary('orderA').status, 'review');
  db.ingest([paid]);
  assert.equal(db.summary('orderA').status, 'partial');
});

test('reusing an ID with changed data rolls back the whole batch', t => {
  const db = fixture(t);
  db.ingest([paid]);
  assert.throws(() => db.ingest([refund, { ...paid, cents: 1 }]), /Conflicting/);
  assert.equal(db.summary('orderA').net, 5000);
  assert.equal(db.ingest([refund]).added, 1);
});

test('full refunds and separate orders', t => {
  const db = fixture(t);
  db.ingest([paid, { ...refund, cents: 5000 }, { ...paid, id: 'evt3', order: 'B' }]);
  assert.equal(db.summary('orderA').status, 'refunded');
  assert.equal(db.summary('B').net, 5000);
});

test('bad amounts or IDs leave no partial writes', t => {
  const db = fixture(t);
  for (const cents of [-1, 0, 2.5, NaN, 100000001])
    assert.throws(() => db.ingest([paid, { ...refund, cents }]), /Invalid/);
  assert.throws(() => db.ingest([{ ...paid, order: '' }]), /identifier/);
  assert.equal(db.summary('orderA'), undefined);
});
