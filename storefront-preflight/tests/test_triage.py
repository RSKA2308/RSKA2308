import json
import unittest
from unittest.mock import Mock
from triage import checklist


def fake_runtime(text, reason="end_turn"):
    client = Mock()
    client.converse.return_value = {
        "stopReason": reason, "output": {"message": {"content": [{"text": text}]}}
    }
    return client


class TriageTests(unittest.TestCase):
    def setUp(self):
        self.report = {"version": 1, "findings": [
            {"status": "block", "code": "loop", "key": "/private-path/"},
            {"status": "review", "code": "stale", "key": "secret-item"},
            {"status": "block", "code": "oversell", "key": "secret-item"},
            {"status": "block", "code": "oversell", "key": "another-sku"},
        ]}

    def test_local_order_uses_counts(self):
        result = checklist(self.report)
        self.assertTrue(result["blocked"])
        self.assertEqual(result["groups"][0]["tasks"][0]["count"], 2)

    def test_valid_order_cannot_mix_severity_or_send_identifiers(self):
        client = fake_runtime('["loop","oversell"]')
        result = checklist(self.report, client, "example")
        self.assertEqual(result["groups"][0]["tasks"][0]["code"], "loop")
        self.assertEqual(result["groups"][0]["ordering"], "bedrock")
        self.assertEqual(result["groups"][1]["severity"], "review")
        client.converse.assert_called_once()
        message = json.dumps(client.converse.call_args.kwargs)
        self.assertNotIn("secret-item", message)
        self.assertNotIn("private-path", message)

    def test_corrupt_output_never_hides_a_blocker(self):
        for bad in ('["loop"]', '["loop","loop"]', '["loop","other"]', '{}', 'ok', '[null]'):
            result = checklist(self.report, fake_runtime(bad), "example")
            self.assertEqual(result["groups"][0]["ordering"], "local fallback")
            self.assertTrue(result["blocked"])
            self.assertEqual(len(result["groups"][0]["tasks"]), 2)

    def test_truncated_response_uses_local_fallback(self):
        client = fake_runtime('["loop","oversell"]', "max_tokens")
        self.assertEqual(checklist(self.report, client, "example")["groups"][0]["ordering"], "local fallback")

    def test_reject_unknown_instructions_before_calling_model(self):
        client = Mock()
        self.report["findings"][0]["code"] = "untrusted text"
        with self.assertRaises(ValueError):
            checklist(self.report, client)
        client.converse.assert_not_called()

    def test_no_calls_when_clean(self):
        client = Mock()
        self.report["findings"] = [{"status": "pass", "code": "aligned"}]
        self.assertEqual(checklist(self.report, client), {"blocked": False, "groups": []})
        client.converse.assert_not_called()
