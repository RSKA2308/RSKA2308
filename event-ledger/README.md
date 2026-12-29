# Payment events that arrive twice or out of order

A fictional store receives a $12 refund before the related $50 capture. The SQL view flags the order for review until the capture arrives, then shows $38 net. Replaying the two events leaves the balance unchanged.

Run `node --test ledger.test.mjs` from this directory using Node.js 24. The tests run TypeScript directly and use an in-memory SQLite database. No package installation or credentials are needed.

| File | Responsibility |
| --- | --- |
| [ledger.ts](ledger.ts) | Validate identifiers and cents, compare duplicate payloads and roll back conflicting batches |
| [schema.sql](schema.sql) | Enforce event uniqueness and derive each balance from the event history |
| [ledger.test.mjs](ledger.test.mjs) | Exercise ordering, retries, independent orders and invalid input |

This is the processing stage after authentication. It assumes a single store, USD, globally unique event IDs and one ID per business event. Two different IDs for one refund would require a separate provider transaction key. For a multi-store deployment, scope every key and query by merchant and currency.
