"""Offline retrieval benchmark for a fictional support knowledge base."""
import math
import re
import unittest
from collections import Counter
from statistics import mean

DOCS = {
    "returns": "Return unused goods within thirty days for a refund.",
    "delivery": "Track delivery with the parcel number in your email.",
    "damage": "Report damaged goods with a photo of the box.",
    "receipt": "Download your invoice from the billing page.",
}
# Empty relevance sets represent questions that should be escalated.
CASES = [
    ("track parcel", {"delivery"}),
    ("refund unused goods", {"returns"}),
    ("photo damaged box", {"damage"}),
    ("invoice download", {"receipt"}),
    ("damaged goods refund", {"damage", "returns"}),
    ("international customs tariff", set()),
    ("weekend pickup", set()),
    ("invoice currency exchange", set()),
]


def tokens(text):
    return Counter(re.findall(r"[a-z0-9]+", text.lower()))


def rank(query, documents):
    """Cosine similarity over term counts, with stable tie breaking."""
    q = tokens(query)
    scores = []
    for key, text in documents.items():
        d = tokens(text)
        dot = sum(q[t] * d[t] for t in q)
        if dot:
            scores.append((key, dot / (math.hypot(*q.values()) * math.hypot(*d.values()))))
    return sorted(scores, key=lambda pair: (-pair[1], pair[0]))


def evaluate(retrieve, cases, k=2, threshold=0.0):
    if k < 1 or not 0 <= threshold <= 1:
        raise ValueError("Invalid cutoff")
    recalls, reciprocal, unsupported, misses = [], [], [], []
    for query, expected in cases:
        # Preserve rank and discard duplicate IDs before truncating.
        ids = list(dict.fromkeys(key for key, score in retrieve(query)
                                 if score >= threshold))[:k]
        if not expected:
            unsupported.append(bool(ids))
            if ids:
                misses.append(query)
            continue
        hits = [pos for pos, key in enumerate(ids, 1) if key in expected]
        recalls.append(len(hits) / len(expected))
        reciprocal.append(1 / hits[0] if hits else 0)
        if len(hits) < len(expected):
            misses.append(query)
    return {"recall": mean(recalls) if recalls else None,
            "mrr": mean(reciprocal) if reciprocal else None,
            "false_accept": mean(unsupported) if unsupported else None,
            "review": misses}


class EvaluationTests(unittest.TestCase):
    def test_partial_recall_and_rank(self):
        rows = [("b", .9), ("b", .8), ("a", .7)]
        report = evaluate(lambda _: rows, [("q", {"a", "c"})])
        self.assertEqual(report["recall"], .5)
        self.assertEqual(report["mrr"], .5)

    def test_unsupported(self):
        report = evaluate(lambda _: [("a", .2)], [("q", set())])
        self.assertEqual(report["false_accept"], 1)
        self.assertIsNone(report["recall"])

    def test_cutoff(self):
        result = evaluate(lambda _: [("a", .2)], [("q", {"a"})], threshold=.3)
        self.assertEqual(result["review"], ["q"])

    def test_empty_and_tie(self):
        self.assertEqual(rank("", DOCS), [])
        self.assertEqual(rank("x", {"z": "x", "a": "x"})[0][0], "a")

    def test_invalid_k(self):
        with self.assertRaises(ValueError):
            evaluate(None, [], k=0)


if __name__ == "__main__":
    for cutoff in (0, .4, .7):
        print(cutoff, evaluate(lambda q: rank(q, DOCS), CASES, threshold=cutoff))
