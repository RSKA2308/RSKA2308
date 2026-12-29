-- One currency (USD), one store. Amounts are integer cents.
CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('capture', 'refund')),
    cents INTEGER NOT NULL CHECK (cents BETWEEN 1 AND 100000000)
) STRICT;
CREATE INDEX IF NOT EXISTS by_order ON events(order_id, kind);

CREATE VIEW IF NOT EXISTS balances AS
WITH totals AS (
    SELECT order_id,
           SUM(CASE WHEN kind = 'capture' THEN cents ELSE 0 END) AS paid,
           SUM(CASE WHEN kind = 'refund' THEN cents ELSE 0 END) AS refunded
    FROM events
    GROUP BY order_id
)
SELECT order_id, paid, refunded, paid - refunded AS net,
       CASE WHEN refunded > paid THEN 'review'
            WHEN refunded = paid THEN 'refunded'
            WHEN refunded > 0 THEN 'partial'
            ELSE 'paid' END AS status
FROM totals;
