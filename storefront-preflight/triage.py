"""Draft a launch checklist using fixed evidence and an optional Bedrock ranking."""
import argparse
import json
import sys
from collections import Counter

ACTIONS = {
    "duplicate": "Resolve duplicate SKUs before inventory matching.",
    "quantity": "Confirm the tracking setting and location quantity.",
    "unmatched": "Verify missing supplier or storefront records.",
    "oversell": "Recheck the supplier count and reserve before lowering availability.",
    "underlisted": "Check whether a lower sales limit was intentional.",
    "stale": "Get a current supplier observation.",
    "missing": "Choose a published destination for each missing route.",
    "loop": "Break each cycle with one direct redirect.",
    "chain": "Point each source to its final published page.",
    "limit": "Inspect routes exceeding the redirect depth limit.",
}


def rank_groups(counts, client, model_id):
    """Accept a permutation only. The model cannot invent issues or change release status."""
    expected = sorted(counts, key=lambda code: (-counts[code], code))
    if client is None or len(expected) < 2:
        return expected, "local"
    request = {
        "task": "Rank all codes by customer impact. Reply with only a JSON array of the codes, once each.",
        "issues": [{"code": c, "count": counts[c], "action": ACTIONS[c]} for c in expected],
    }
    response = client.converse(
        modelId=model_id,
        messages=[{"role": "user", "content": [{"text": json.dumps(request)}]}],
        inferenceConfig={"maxTokens": 200},
    )
    try:
        parts = response["output"]["message"]["content"]
        if response["stopReason"] != "end_turn" or len(parts) != 1:
            raise ValueError("Incomplete ranking")
        ranking = json.loads(parts[0]["text"])
        if isinstance(ranking, list) and all(isinstance(c, str) for c in ranking):
            if Counter(ranking) == Counter(expected):
                return ranking, "bedrock"
    except (ValueError, KeyError, TypeError, IndexError):
        pass
    return expected, "local fallback"


def checklist(report, client=None, model_id=None):
    if report.get("version") != 1:
        raise ValueError("Unsupported audit format")
    findings = report["findings"]
    if not findings or any(row["status"] not in {"block", "review", "pass"} for row in findings):
        raise ValueError("Invalid audit findings")
    result = []
    for status in ("block", "review"):
        counts = Counter(row["code"] for row in findings if row["status"] == status)
        if counts.keys() - ACTIONS.keys():
            raise ValueError("Unknown issue code")
        if not counts:
            continue
        order, source = rank_groups(counts, client, model_id)
        result.append({"severity": status, "ordering": source, "tasks": [
            {"code": code, "count": counts[code], "action": ACTIONS[code]} for code in order
        ]})
    return {"blocked": any(row["status"] == "block" for row in findings), "groups": result}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", help="Opt in to Amazon Bedrock with a Converse-compatible model ID")
    args = parser.parse_args()
    runtime = None
    if args.model:
        import boto3
        runtime = boto3.client("bedrock-runtime")
    print(json.dumps(checklist(json.load(sys.stdin), runtime, args.model), indent=2))
