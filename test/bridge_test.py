"""Exercise the JSON protocol against the local engine without installing it."""
import json
from pathlib import Path
import shutil
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]


@unittest.skipUnless(shutil.which("node"), "Node.js required")
class BridgeTests(unittest.TestCase):
    def request(self, request):
        process = subprocess.run(
            [shutil.which("node"), str(ROOT / "python/re_omed/bridge.mjs"), str(ROOT / "src/cli.js")],
            input=json.dumps(request), text=True, capture_output=True,
        )
        return process.returncode, json.loads(process.stdout)

    def test_validate(self):
        code, response = self.request({
            "protocol": 1, "operation": "validate",
            "workflow": {"title": "Example", "url": "https://example.com",
                         "steps": [{"action": "screenshot", "narration": "Open the page."}]},
        })
        self.assertEqual(code, 0)
        self.assertTrue(response["ok"])
        self.assertEqual(response["result"]["voice"], "en-us")

    def test_errors_are_json(self):
        for request in ({"protocol": 2}, {"protocol": 1, "operation": "unknown"},
                        {"protocol": 1, "operation": "render", "options": {}}):
            code, response = self.request(request)
            self.assertEqual(code, 1)
            self.assertFalse(response["ok"])
            self.assertTrue(response["error"]["message"])

    def test_version(self):
        code, response = self.request({"protocol": 1, "operation": "version"})
        self.assertEqual(code, 0)
        self.assertEqual(response["result"]["engine"], "0.1.2")


if __name__ == "__main__":
    unittest.main()
