"""Offline verification for Ruve token releases. Python 3.9+."""
import hashlib
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parent
source = (root / "tokens.json").read_bytes()
data = json.loads(source)
version = data["version"]
colors, roles = data["colors"], data["roles"]


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def luminance(role):
    rgb = bytes.fromhex(colors[roles[role]][1:])
    channels = (value / 255 for value in rgb)
    linear = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in channels]
    return sum(weight * value for weight, value in zip((.2126, .7152, .0722), linear))


def contrast(a, b, minimum):
    low, high = sorted([luminance(a), luminance(b)])
    require((high + .05) / (low + .05) >= minimum, f"Low contrast: {a}/{b}")


def render():
    require(re.fullmatch(r"\d+\.\d+\.\d+", version), "Invalid version")
    for value in colors.values():
        require(re.fullmatch("#[A-F0-9]{6}", value), "Invalid color")
    statuses = ["success", "error", "info", "warning"]
    require(len({colors[roles[k]] for k in statuses + ["primary", "text", "background"]}) == 7,
            "Status and brand colors must be distinct")
    for bg in ("surface", "background"):
        contrast("focus", bg, 3)
        for fg in ["text", *statuses]:
            contrast(fg, bg, 4.5)
    contrast("on-primary", "primary", 4.5)
    lines = [f"/* Ruve {version} | generated from tokens.json */", ":root {"]
    for key, value in colors.items():
        lines.append(f"  --ruve-{key}: {value};")
    # Neutral steps are percentages of Dark Umber over Parchment.
    dark, light = (bytes.fromhex(colors[k][1:]) for k in ("umber", "parchment"))
    for step in (5, 10, 20, 30, 45, 60, 70, 80, 90, 95):
        rgb = bytes(round((a * step + b * (100 - step)) / 100) for a, b in zip(dark, light))
        lines.append(f"  --ruve-neutral-{step}: #{rgb.hex().upper()};")
    for key, value in data["fonts"].items():
        lines.append(f"  --ruve-font-{key}: {value};")
    for key, value in roles.items():
        require(value in colors and key not in colors, f"Invalid role: {key}")
        lines.append(f"  --ruve-{key}: var(--ruve-{value});")
    return ("\n".join(lines) + "\n}\n").encode()


def digest(content):
    return hashlib.sha256(content).hexdigest()


def pin(css):
    require(digest((root / "mark.svg").read_bytes()) ==
            "d8fa16bf12007109e5cab31d69e3331719ac0af65d88009b9aa92813ec8f2fcb",
            "Expected the approved isometric block r")
    return f"ruvehq/ruve-assets {version} {digest(source)} {digest(css)} {digest((root / 'mark.svg').read_bytes())}\n".encode()


if __name__ == "__main__":
    css = render()
    require(css == (root / "ruve.css").read_bytes(), "Generated CSS drift")
    require(pin(css) == (root / "release.lock").read_bytes(), "Token release drift")
    print(f"Verified Ruve {version}")
