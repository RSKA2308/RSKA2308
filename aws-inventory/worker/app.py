"""Apply versioned absolute stock counts, not deltas, from an SQS batch."""
import json
import os
import re
from functools import cache


@cache
def inventory_table():
    import boto3
    return boto3.resource("dynamodb").Table(os.environ["TABLE_NAME"])


def parse(body):
    item = json.loads(body)
    if not isinstance(item, dict) or set(item) != {"sku", "version", "available"}:
        raise ValueError("Unexpected inventory fields")
    if not isinstance(item["sku"], str) or not re.fullmatch(r"[A-Z0-9-]{1,40}", item["sku"]):
        raise ValueError("Invalid SKU")
    for name, minimum, maximum in (("version", 1, 2**53 - 1), ("available", 0, 10**7)):
        if type(item[name]) is not int or not minimum <= item[name] <= maximum:
            raise ValueError("Invalid " + name)
    return item


def apply(table, item):
    # Keep the comparison and write atomic across concurrent workers.
    try:
        table.put_item(
            Item=item,
            ConditionExpression="attribute_not_exists(#sku) OR #v < :incoming",
            ExpressionAttributeNames={"#sku": "sku", "#v": "version"},
            ExpressionAttributeValues={":incoming": item["version"]},
            ReturnValuesOnConditionCheckFailure="ALL_OLD",
        )
        return "written"
    except table.meta.client.exceptions.ConditionalCheckFailedException as exc:
        # Error responses expose DynamoDB wire types even with the Table API.
        old = exc.response["Item"]
        previous = int(old["version"]["N"])
        if previous > item["version"]:
            return "stale"
        if previous == item["version"] and int(old["available"]["N"]) == item["available"]:
            return "duplicate"
        raise ValueError("Conflicting counts for one version") from exc


def process(records, table):
    failed = []
    for record in records:
        try:
            outcome = apply(table, parse(record["body"]))
        except Exception as exc:
            # SQS retries just these messages. Never log supplier payloads.
            failed.append({"itemIdentifier": record["messageId"]})
            outcome = type(exc).__name__
        print(json.dumps({"messageId": record["messageId"], "outcome": outcome}))
    return {"batchItemFailures": failed}


def handler(event, context):
    return process(event["Records"], inventory_table())
