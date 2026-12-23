"""Language-neutral JSON bridge launcher and Python client."""
import json
from pathlib import Path
import subprocess
import sys

from . import _engine


def _command():
    node, cli = _engine()
    return [node, str(Path(__file__).with_name("bridge.mjs")), str(cli)]


def call(operation, workflow=None, options=None):
    """Call the local engine. Returns the result or raises RuntimeError."""
    request = {"protocol": 1, "operation": operation}
    if workflow is not None:
        request["workflow"] = workflow
    if options is not None:
        request["options"] = options
    process = subprocess.run(_command(), input=json.dumps(request), text=True, capture_output=True)
    try:
        response = json.loads(process.stdout)
    except ValueError as error:
        raise RuntimeError(process.stderr or "Invalid engine response") from error
    if not response.get("ok") or process.returncode:
        raise RuntimeError(response.get("error", {}).get("message", "Engine failed"))
    return response["result"]


def validate(workflow):
    return call("validate", workflow)


def render(workflow, output, **options):
    return call("render", workflow, {"output": str(output), **options})


def main():
    try:
        return subprocess.call(_command())
    except (OSError, RuntimeError, subprocess.CalledProcessError) as error:
        print(json.dumps({"protocol": 1, "ok": False, "error": {"message": str(error)}}))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
