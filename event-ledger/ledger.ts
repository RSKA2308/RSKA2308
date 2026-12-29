import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

export type Payment = {
  id: string;
  order: string;
  kind: 'capture' | 'refund';
  cents: number;
};

function validate(event: Payment) {
  for (const key of [event.id, event.order]) {
    if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(key))
      throw new Error('Invalid identifier');
  }
  if (!['capture', 'refund'].includes(event.kind) ||
      !Number.isSafeInteger(event.cents) || event.cents < 1 || event.cents > 100_000_000)
    throw new Error('Invalid payment');
}

export function openLedger(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const insert = db.prepare(
    'INSERT INTO events VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING'
  );
  const lookup = db.prepare('SELECT * FROM events WHERE id = ?');
  const balance = db.prepare('SELECT * FROM balances WHERE order_id = ?');

  // Accept already authenticated input. Keep a batch atomic across retries.
  function ingest(batch: readonly Payment[]) {
    db.exec('BEGIN IMMEDIATE');
    let added = 0;
    try {
      for (const event of batch) {
        validate(event);
        const { id, order, kind, cents } = event;
        if (insert.run(id, order, kind, cents).changes) {
          added++;
          continue;
        }
        const prior = lookup.get(id);
        if (!prior || prior.order_id !== order || prior.kind !== kind || prior.cents !== cents)
          throw new Error('Conflicting event ID');
      }
      db.exec('COMMIT');
      return { added, duplicates: batch.length - added };
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return { ingest, summary: (order: string) => balance.get(order), close: () => db.close() };
}
