# When should a support assistant decline to answer?

A support article about downloading an invoice shares words with a question about invoice currency exchange. Retrieving it can give an assistant misleading evidence. This experiment evaluates the retrieval stage of a RAG pipeline before generating any answer.

Run `python evaluate.py` and `python -m unittest evaluate` from this directory with Python 3.11+. No keys, downloads or model calls are required.

| Minimum similarity | Recall@2 | MRR@2 | Unsupported queries with a match |
| --- | ---: | ---: | ---: |
| 0.0 | 100% | 1.00 | 1 of 3 |
| 0.4 | 80% | 0.80 | 0 of 3 |
| 0.7 | 0% | 0.00 | 0 of 3 |

The middle cutoff rejects the currency question but loses both documents for “damaged goods refund”. The highest cutoff rejects every query. Inspect the review list alongside the aggregate scores.

Recall averages the fraction of relevant articles retrieved per answerable question. Mean reciprocal rank rewards an early first hit. The other three questions measure whether the system returns any unsupported match.

## Extend the experiment

Pass a function returning ranked (document ID, similarity) pairs into `evaluate` to compare another retriever. Calibrate thresholds separately for each scoring scale. These eight fictional cases illustrate the metrics. A deployment decision needs held-out examples and a separate check of answer quality.
