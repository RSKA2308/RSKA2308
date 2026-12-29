import json
from types import SimpleNamespace
import unittest

from worker.app import parse, process


class Rejected(Exception):
    def __init__(self, item):
        self.response = {"Item": {k: {"N": str(item[k])} for k in ("version", "available")}}


class MemoryTable:
    def __init__(self):
        self.rows = {}
        errors = SimpleNamespace(ConditionalCheckFailedException=Rejected)
        self.meta = SimpleNamespace(client=SimpleNamespace(exceptions=errors))

    def put_item(self, Item, **options):
        if Item["sku"] == "BUSY":
            raise TimeoutError()
        old = self.rows.get(Item["sku"])
        if old and old["version"] >= options["ExpressionAttributeValues"][":incoming"]:
            raise Rejected(old)
        self.rows[Item["sku"]] = Item


def event(name, version, stock, sku="MUG-1"):
    payload = {"sku": sku, "available": stock, "version": version}
    return {"messageId": name, "body": json.dumps(payload)}


class InventoryTests(unittest.TestCase):
    def test_replay_and_late_delivery(self):
        table = MemoryTable()
        batch = [event("a", 4, 8), event("b", 5, 0), event("c", 3, 12)]
        self.assertEqual(process(batch + batch, table)["batchItemFailures"], [])
        self.assertEqual(table.rows["MUG-1"]["available"], 0)

    def test_partial_failure(self):
        table = MemoryTable()
        batch = [event("a", 1, 3), event("b", 1, 4), event("c", 1, 1, "BUSY"),
                 {"messageId": "d", "body": "{"}, event("e", 2, 5, "CUP-2")]
        failed = process(batch, table)["batchItemFailures"]
        self.assertEqual([x["itemIdentifier"] for x in failed], ["b", "c", "d"])
        self.assertEqual(table.rows["MUG-1"]["available"], 3)
        self.assertEqual(table.rows["CUP-2"]["available"], 5)

    def test_reject_invalid_data(self):
        for record in [event("x", 0, 3), event("x", 1, True), event("x", 1, -1),
                       event("x", 1, 3, "a/b"), event("x", 2**53, 1)]:
            with self.assertRaises(ValueError):
                parse(record["body"])
