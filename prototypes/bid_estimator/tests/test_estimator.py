import json
import unittest
from decimal import Decimal
from io import BytesIO
from pathlib import Path
from unittest.mock import patch

from estimator import estimate, load_example, match_bailian, match_demo, parse_matches, read_bid


BASE = Path(__file__).resolve().parents[1]


class EstimatorTests(unittest.TestCase):
    def setUp(self):
        self.catalog, self.history = load_example()

    def test_school_bid_cost_and_unpriced_requirement(self):
        text = read_bid("bid.txt", (BASE / "sample_bid.txt").read_bytes())
        matches = match_demo(text, self.catalog)
        result = estimate(matches, self.catalog, self.history, Decimal("350"))
        self.assertEqual((result.low_hours, result.high_hours), (60, 108))
        self.assertEqual((result.low_cost, result.high_cost), (21000, 37800))
        self.assertEqual(len(result.priced), 4)
        self.assertEqual([item.evidence for item in result.unpriced], [
            "支持国产密码设备联调及专项验收。"
        ])

    def test_duplicate_function_charged_once_and_unknown_left_unpriced(self):
        text = "电子签章\n批量盖章\n专项验收"
        matches = parse_matches({"matches": [
            {"feature_id": "SIGN-01", "evidence": "电子签章"},
            {"feature_id": "SIGN-01", "evidence": "批量盖章"},
            {"feature_id": "MADE-UP", "evidence": "专项验收"},
        ]}, text, self.catalog)
        result = estimate(matches, self.catalog, self.history, Decimal("350"))
        self.assertEqual(len(result.priced), 1)
        self.assertEqual((result.low_hours, result.high_hours), (24, 40))
        self.assertEqual(len(result.unpriced), 1)
        self.assertEqual(result.priced[0].evidence, ("电子签章", "批量盖章"))

    def test_rejects_fabricated_evidence_and_invalid_shape(self):
        for payload in ({}, {"matches": [
            {"feature_id": "SIGN-01", "evidence": "原文不存在"}
        ]}):
            with self.subTest(payload=payload), self.assertRaises(ValueError):
                parse_matches(payload, "电子签章", self.catalog)

    def test_cloud_uses_the_catalog_and_returns_validated_matches(self):
        environment = {
            "DASHSCOPE_API_KEY": "synthetic-test-key",
            "DASHSCOPE_BASE_URL": "https://example.cn-beijing.maas.aliyuncs.com/compatible-mode/v1",
            "DASHSCOPE_MODEL": "qwen-plus",
        }
        content = json.dumps({"matches": [
            {"feature_id": "SIGN-01", "evidence": "电子签章"}
        ]})
        envelope = {"choices": [{"finish_reason": "stop", "message": {"content": content}}]}
        with patch.dict("os.environ", environment), patch("estimator.BAILIAN_HTTP") as http:
            http.open.return_value = BytesIO(json.dumps(envelope).encode())
            matches = match_bailian("电子签章", self.catalog)
            request = http.open.call_args.args[0]
        self.assertEqual([item.feature_id for item in matches], ["SIGN-01"])
        self.assertTrue(request.full_url.endswith("/compatible-mode/v1/chat/completions"))
        document = json.loads(json.loads(request.data)["messages"][1]["content"])
        self.assertEqual(set(document), {"catalog", "bid_text"})

    def test_missing_history_and_nonpositive_rate(self):
        matches = match_demo("电子签章", self.catalog)
        result = estimate(matches, self.catalog, {}, Decimal("350"))
        self.assertFalse(result.priced)
        self.assertEqual(len(result.unpriced), 1)
        for rate in ("0", "-1", "NaN", "Infinity"):
            with self.subTest(rate=rate), self.assertRaises(ValueError):
                estimate(matches, self.catalog, self.history, Decimal(rate))

    def test_rejects_unsupported_empty_oversized_and_invalid_uploads(self):
        for name, data in (
            ("bid.docx", b"test"), ("bid.txt", b" "),
            ("bid.txt", b"a" * 40_001), ("bid.txt", b"\xff"),
            ("broken.pdf", b"not a pdf"),
        ):
            with self.subTest(name=name, size=len(data)), self.assertRaises(ValueError):
                read_bid(name, data)
