import unittest
from pathlib import Path

from streamlit.testing.v1 import AppTest


BASE = Path(__file__).resolve().parents[1]


class BidAppTests(unittest.TestCase):
    def test_upload_and_estimate(self):
        app = AppTest.from_file(str(BASE / "app.py")).run()
        self.assertFalse(app.exception)
        app.file_uploader[0].upload(
            "bid.txt", (BASE / "sample_bid.txt").read_bytes(), "text/plain"
        ).run()
        app.button[0].click().run()
        self.assertFalse(app.exception)
        self.assertIn("21,000", app.metric[1].value)
        self.assertIn("37,800", app.metric[1].value)
        self.assertIn("1", app.warning[0].value)
