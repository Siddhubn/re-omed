"""Refresh the npm archive bundled in the Python distribution."""
from pathlib import Path
import shutil
import subprocess
import tempfile

root = Path(__file__).resolve().parent.parent
with tempfile.TemporaryDirectory() as directory:
    result = subprocess.run(
        ["npm", "pack", "--json", "--pack-destination", directory],
        cwd=root, check=True, capture_output=True, text=True,
    )
    import json
    archive = Path(directory) / json.loads(result.stdout)[0]["filename"]
    shutil.copyfile(archive, root / "python/re_omed/re-omed-engine.tgz")
print("Python engine bundle refreshed.")
