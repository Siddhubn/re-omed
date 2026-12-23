"""Python entry point for the re-omed local browser workflow engine."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

__version__ = "0.2.1"


def _cache_root():
    if os.environ.get("RE_OMED_CACHE"):
        return Path(os.environ["RE_OMED_CACHE"]).expanduser().resolve()
    if sys.platform == "win32":
        base = Path(os.environ.get("LOCALAPPDATA", Path.home() / "AppData/Local"))
    elif sys.platform == "darwin":
        base = Path.home() / "Library/Caches"
    else:
        base = Path(os.environ.get("XDG_CACHE_HOME", Path.home() / ".cache"))
    return base / "re-omed"


def _engine():
    node, npm = shutil.which("node"), shutil.which("npm")
    if not node or not npm:
        raise RuntimeError("Node.js 22+ and npm are required. Install them, then retry.")
    version = subprocess.check_output([node, "--version"], text=True).strip()
    if int(version.lstrip("v").split(".")[0]) < 22:
        raise RuntimeError("Node.js 22 or newer is required.")
    root = _cache_root()
    root.mkdir(parents=True, exist_ok=True)
    destination = root / ("engine-" + __version__)
    cli = destination / "node_modules/re-omed/src/cli.js"
    if cli.is_file():
        return node, cli
    archive = Path(__file__).with_name("re-omed-engine.tgz")
    with tempfile.TemporaryDirectory(prefix="install-", dir=root) as temp:
        staging = Path(temp) / "engine"
        staging.mkdir()
        print("Installing the local re-omed engine and its npm dependencies…", file=sys.stderr)
        subprocess.run([npm, "install", "--prefix", str(staging), "--no-audit", "--no-fund", str(archive)], check=True, stdout=sys.stderr)
        if not (staging / "node_modules/re-omed/src/cli.js").is_file():
            raise RuntimeError("npm did not install the re-omed engine.")
        try:
            staging.rename(destination)
        except OSError:
            # Another invocation may have finished installing the same version.
            if not cli.is_file():
                raise
    return node, cli


def main():
    if sys.argv[1:] in (["--version"], ["-v"]):
        print(__version__)
        return 0
    try:
        node, cli = _engine()
        return subprocess.call([node, str(cli), *sys.argv[1:]])
    except (OSError, RuntimeError, subprocess.CalledProcessError) as error:
        print("re-omed: " + str(error), file=sys.stderr)
        return 1
