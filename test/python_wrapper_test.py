import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from re_omed import __version__, _cache_root, _engine


class WrapperTests(unittest.TestCase):
    def test_cache_override_and_reuse(self):
        with tempfile.TemporaryDirectory() as temp, patch.dict(os.environ, {"RE_OMED_CACHE": temp}):
            self.assertEqual(_cache_root(), Path(temp).resolve())
            cli = Path(temp).resolve() / ("engine-" + __version__) / "node_modules/re-omed/src/cli.js"
            cli.parent.mkdir(parents=True)
            cli.touch()
            with patch("re_omed.shutil.which", side_effect=lambda name: "/bin/" + name), \
                 patch("re_omed.subprocess.check_output", return_value="v22.0.0\n"), \
                 patch("re_omed.subprocess.run") as install:
                self.assertEqual(_engine(), ("/bin/node", cli))
                install.assert_not_called()

    def test_missing_node_reports_actionable_error(self):
        with patch("re_omed.shutil.which", return_value=None):
            with self.assertRaisesRegex(RuntimeError, "Node.js 22"):
                _engine()


if __name__ == "__main__":
    unittest.main()
