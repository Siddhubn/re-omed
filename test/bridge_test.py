"""Exercise the JSON protocol against the installed engine."""
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

from re_omed import _engine
from re_omed.api import render

ROOT = Path(__file__).resolve().parents[1]


@unittest.skipUnless(shutil.which("node"), "Node.js required")
class BridgeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.node, cls.cli = _engine()

    def request(self, request):
        process = subprocess.run(
            [self.node, str(ROOT / "python/re_omed/bridge.mjs"), str(self.cli)],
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
        self.assertEqual(response["result"]["voice"], "af_heart")

    def test_errors_are_json(self):
        for request in ({"protocol": 2}, {"protocol": 1, "operation": "unknown"},
                        {"protocol": 1, "operation": "render", "options": {}}):
            code, response = self.request(request)
            self.assertEqual(code, 1)
            self.assertFalse(response["ok"])
            self.assertTrue(response["error"]["message"])

    def test_compose(self):
        code, response = self.request({"protocol": 1, "operation": "compose", "brief": {
            "title": "Desktop", "source": "images",
            "steps": [{"action": "image", "file": "screen.png", "instruction": "Open settings"}],
        }})
        self.assertEqual(code, 0)
        self.assertEqual(response["result"]["source"], "images")

    def test_version(self):
        code, response = self.request({"protocol": 1, "operation": "version"})
        self.assertEqual(code, 0)
        self.assertEqual(response["result"]["engine"], "0.2.1")

    def test_python_render_accepts_work_directory(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            image = root / "screen.ppm"
            image.write_bytes(b"P6\n320 320\n255\n" + bytes([80, 100, 120]) * (320 * 320))
            work = root / "work"
            output = root / "video.mp4"
            result = render({
                "title": "Desktop", "source": "images", "speechEngine": "espeak", "voice": "en-us",
                "viewport": {"width": 320, "height": 320},
                "steps": [{"action": "image", "file": str(image), "narration": "Open settings."}],
            }, output, workDir=str(work))
            self.assertEqual(result["steps"], 1)
            self.assertTrue(output.is_file())
            self.assertFalse(work.exists())


if __name__ == "__main__":
    unittest.main()
