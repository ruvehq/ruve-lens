"""Run from the repo root. No client receives credentials or a real user profile."""
import datetime
import hashlib
import http.client
import json
import secrets
import time
import os
import platform
import shutil
import subprocess
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

if not __debug__:
    raise RuntimeError("Assertions must be enabled")
ROOT = Path.cwd()
client, mode = sys.argv[1:]
copilot = client == "copilot"
assert client in ("claude", "copilot") and mode in ("install", "local", "live")
package = "@github/copilot" if copilot else "@anthropic-ai/claude-code"
versions = json.loads(Path("scripts/clients/package.json").read_text(encoding="utf-8"))["dependencies"]
system = {"linux": "linux", "darwin": "darwin", "win32": "win32"}[sys.platform]
arch = "arm64" if platform.machine().lower() in ("aarch64", "arm64") else "x64"
binary = ROOT / "scripts/clients/node_modules" / f"{package}-{system}-{arch}" / (client + (".exe" if system == "win32" else ""))
plugin = "ruve-lens@ruvehq"
slash = "/lens-report" if copilot else "/ruve-lens:lens-report"


def stream(handler, tool, args, seq):
    # Minimal Anthropic Messages SSE. Only the real client can execute a tool.
    handler.send_response(200)
    handler.send_header("Content-Type", "text/event-stream")
    handler.end_headers()

    def event(kind, **fields):
        data = json.dumps(dict(type=kind, **fields))
        handler.wfile.write(f"event: {kind}\ndata: {data}\n\n".encode())

    usage = dict(input_tokens=1, output_tokens=1)
    event("message_start", message=dict(id=f"msg_{seq}", type="message", role="assistant",
          content=[], model="claude-sonnet-4", usage=usage, stop_reason=None, stop_sequence=None))
    if tool:
        block = dict(type="tool_use", id=f"toolu_{seq}", name=tool, input={})
        delta = dict(type="input_json_delta", partial_json=json.dumps(args))
    else:
        block = dict(type="text", text="")
        delta = dict(type="text_delta", text="Done")
    event("content_block_start", index=0, content_block=block)
    event("content_block_delta", index=0, delta=delta)
    event("content_block_stop", index=0)
    event("message_delta", delta=dict(stop_reason="tool_use" if tool else "end_turn", stop_sequence=None), usage=usage)
    event("message_stop")


def live_command(instructions, directory, shell):
    # Only reviewed public instructions + synthetic paths leave this process.
    # No raw client context, session data, system prompts or tool results.
    payload = dict(model="claude-haiku-4-5-20251001", max_tokens=256,
                   messages=[dict(role="user", content=f"{slash}\nBase directory for this skill: {directory}\n{instructions}")],
                   tools=[dict(name=shell, description="Run a shell command",
                               input_schema=dict(type="object", properties={"command": {"type":"string"}},
                                                 required=["command"]))])
    data = json.dumps(payload)
    assert len(data) < 4096
    conn = http.client.HTTPSConnection("api.anthropic.com", timeout=20)
    try:
        conn.request("POST", "/v1/messages", data, {"Content-Type":"application/json",
                     "x-api-key":os.environ["LENS_ANTHROPIC_TEST_KEY"], "anthropic-version":"2023-06-01"})
        response = conn.getresponse()
        assert response.status == 200
        tools = [x for x in json.loads(response.read(65536))["content"] if x["type"] == "tool_use"]
        assert len(tools) == 1 and tools[0]["name"] == shell
        return tools[0]["input"]["command"]
    finally:
        conn.close()


def terminal(binary, args, cwd, env, calls):
    """Read continuously so terminal output cannot block tool execution."""
    import queue
    import re
    chunks = queue.Queue()
    options = dict(cwd=str(cwd), env=env, dimensions=(45, 140))
    if system == "win32":
        from winpty import PtyProcess
        from winpty.enums import Backend
        child = PtyProcess.spawn([str(binary), *args], backend=str(Backend.ConPTY), **options)
        send = child.write
    else:
        import pexpect
        child = pexpect.spawn(str(binary), args, encoding="utf-8", codec_errors="replace", **options)
        send = child.send

    def drain():
        try:
            while True:
                chunk = child.read(4096) if system == "win32" else child.read_nonblocking(4096, timeout=None)
                if not chunk:
                    break
                chunks.put(chunk)
        except Exception:
            pass
        finally:
            chunks.put(None)

    def expect(label):
        deadline = time.monotonic() + 25
        text = ""
        while time.monotonic() < deadline:
            try:
                part = chunks.get(timeout=.5)
            except queue.Empty:
                continue
            if part is None:
                break
            text = (text + part)[-32000:]
            if label in re.sub(r"\x1b\[[0-9;?]*[A-Za-z]", "", text):
                return
        raise RuntimeError("Terminal did not show " + label)

    threading.Thread(target=drain, daemon=True).start()
    try:
        expect("Do you trust")
        time.sleep(.5)
        send("\r")
        print("Trusted synthetic project only", flush=True)
        expect("MCP Servers reloaded")
        time.sleep(1)
        send(slash)
        time.sleep(.6)
        send("\r")
        print("Submitted", slash, "via", "ConPTY" if system == "win32" else "PTY", flush=True)
        for _ in range(180):
            if "result" in calls or "failed" in calls:
                break
            time.sleep(.25)
    finally:
        child.close(force=True)


def exercise(home):
    cwd = home / "synthetic project"
    cwd.mkdir()
    (cwd / ".git").mkdir()
    catalog = home / "local marketplace"
    for name in [".claude-plugin", "plugins"]:
        shutil.copytree(ROOT / name, catalog / name)
    env = {k: os.environ[k] for k in ("SystemRoot", "COMSPEC", "PATHEXT", "WINDIR", "SYSTEMROOT", "ComSpec") if k in os.environ}
    env.update(HOME=str(home), USERPROFILE=str(home), PATH=os.environ["PATH"],
               APPDATA=str(home / "roaming"), LOCALAPPDATA=str(home / "local"),
               TEMP=str(home), TMP=str(home), DISABLE_AUTOUPDATER="1", DO_NOT_TRACK="1",
               CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC="1", COPILOT_AUTO_UPDATE="false")
    if system == "win32":
        env["SystemRoot"] = os.environ["SystemRoot"]
        env["ComSpec"] = os.environ["ComSpec"]
    assert not shutil.which("ruve-lens", path=env["PATH"])

    def run(*args):
        result = subprocess.run([binary, *args], cwd=cwd, env=env, stdin=subprocess.DEVNULL,
                                capture_output=True, timeout=75)
        assert result.returncode == 0, f"{client} {args[0]} failed ({result.returncode})"
        return (result.stdout + result.stderr).decode(errors="replace")

    assert versions[package] in run("--version")
    run("plugin", "marketplace", "add", str(catalog))
    run("plugin", "install", plugin)
    run("plugin", "update", plugin)
    inventory = run("skill", "list") if copilot else run("plugin", "details", plugin)
    assert "lens-report" in inventory
    print(client, versions[package], "installed, update checked, skill discovered", flush=True)
    if mode == "install":
        return

    assert mode == "local" or system == "linux"
    fixture = home / ".claude/projects/fixture"
    fixture.mkdir(parents=True, exist_ok=True)
    base = dict(sessionId="fixture", cwd=str(cwd), timestamp=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="milliseconds").replace("+00:00","Z"))
    rows = [dict(base, type="user", message=dict(content="PRIVATE_SENTINEL")),
            dict(base, type="assistant", message=dict(content=[], usage=dict(output_tokens=873)))]
    (fixture / "fixture.jsonl").write_text("".join(json.dumps(row)+"\n" for row in rows))
    env["LENS_TEST_HOME"] = str(home)
    env["NODE_OPTIONS"] = f'--require="{(ROOT / "scripts/clients/browser.cjs").as_posix()}"'
    entry = catalog / "plugins/ruve-lens/skills/lens-report/scripts/report.mjs"
    instructions = (entry.parent.parent / "SKILL.md").read_text(encoding="utf-8").split("---\n", 2)[2].strip()
    # Changes to the manually invoked skill need an explicit test review.
    assert hashlib.sha256(instructions.encode()).hexdigest() == "50a191db1ce2e903bc0eb17fcf2b0434ceb866a40db0c40b1180d68cb121d6a7", "Review changed skill directions"
    template = instructions.split("```sh\n", 1)[1].split("\n```", 1)[0]
    command = template.replace("<absolute-path-to-scripts/report.mjs>", str(entry))
    assert command == f"node '{entry}'" and "'" not in str(entry)
    token = secrets.token_hex(24)
    calls = []
    shell = ("powershell" if system == "win32" else "bash") if copilot else "Bash"

    class Provider(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_POST(self):
            try:
                assert self.path.split("?")[0] == "/v1/messages"
                assert token in (self.headers.get("x-api-key"), self.headers.get("Authorization","").removeprefix("Bearer "))
                size = int(self.headers["Content-Length"])
                assert 0 < size < 2_000_000
                body = json.loads(self.rfile.read(size))
                assert len(calls) < 2
                if not calls:
                    calls.append("pending")  # Consume the single request even on failure.
                    messages = json.dumps(body["messages"], ensure_ascii=False).replace(r"\r\n", r"\n")
                    assert json.dumps(instructions, ensure_ascii=False)[1:-1] in messages
                    assert any(json.dumps(path)[1:-1] in messages for path in (str(entry.parent.parent), entry.parent.parent.as_posix()))
                    print("Verified expanded skill and installed directory", flush=True)
                    assert any(t["name"] == shell for t in body["tools"])
                    proposed = live_command(instructions, entry.parent.parent, shell) if mode == "live" else command
                    assert proposed == command
                    print("Requested exact launcher via", shell, flush=True)
                    calls[0] = shell
                    stream(self, shell, dict(command=proposed, description="Run Lens"), 1)
                else:
                    assert calls == [shell]
                    assert any(t.get("type") == "tool_result" and not t.get("is_error")
                               for t in body["messages"][-1]["content"] if isinstance(t, dict))
                    calls.append("result")
                    stream(self, None, {}, 2)
            except Exception as error:
                print("Provider check failed at line", error.__traceback__.tb_lineno, flush=True)
                calls.append("failed")
                self.send_error(400)

    with HTTPServer(("127.0.0.1", 0), Provider) as server:
        url = f"http://127.0.0.1:{server.server_port}"
        threading.Thread(target=server.serve_forever, daemon=True).start()
        if copilot:
            env.update(COPILOT_PROVIDER_TYPE="anthropic", COPILOT_PROVIDER_BASE_URL=url,
                       COPILOT_PROVIDER_API_KEY=token, COPILOT_MODEL="claude-sonnet-4")
            env.update(TERM="xterm-256color")
            terminal(binary, ["--allow-tool=shell(node:*)", "--add-dir", str(catalog)], cwd, env, calls)
        else:
            env.update(ANTHROPIC_BASE_URL=url, ANTHROPIC_API_KEY=token)
            run("-p", slash, "--tools", "Bash", "--allowedTools", "Bash(node:*)", "--add-dir", str(catalog))
        server.shutdown()
    assert calls == [shell, "result"], "Expected skill expansion, exact launcher and tool result"
    data = {"win32":"local", "darwin":"Library/Application Support", "linux":".local/share"}[system]
    reports = list((home / data / "ruve-lens/reports").glob("report-*/index.html"))
    assert len(reports) == 1
    report = reports[0]
    assert (home / "opened").read_text(encoding="utf-8") == report.as_uri()
    html = report.read_text(encoding="utf-8")
    assert "synthetic project" in html and "<td>873</td>" in html and "PRIVATE_SENTINEL" not in html
    if system != "win32":
        assert report.stat().st_mode & 0o077 == 0
    print(client, mode, slash, "verified private HTML and browser request")


if mode == "live" and not os.getenv("LENS_ANTHROPIC_TEST_KEY"):
    sys.exit("Missing protected test key")
with tempfile.TemporaryDirectory(prefix="Lens test ") as tmp:
    exercise(Path(tmp).resolve())
