#!/usr/bin/env bash
# Linux smoke test. Start after npm ci. No registry, credentials or real history.
set -euo pipefail
root=$PWD
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export HOME="$tmp/home" XDG_DATA_HOME="$tmp/data" npm_config_cache="$tmp/cache"
export CLAUDE_CONFIG_DIR="$HOME/.claude" COPILOT_HOME="$HOME/.copilot"
export npm_config_userconfig=/dev/null npm_config_offline=true npm_config_audit=false
export npm_config_fund=false npm_config_update_notifier=false
mkdir -p "$HOME" "$tmp/project" "$tmp/bin"
npm pack --pack-destination "$tmp" --silent
archive=$(echo "$tmp"/*.tgz)
node -p '["package.json","README.md","LICENSE",...require("./package.json").files].map(p=>"package/"+p).sort().join("\n")' >"$tmp/expected"
tar -tzf "$archive" | LC_ALL=C sort >"$tmp/actual"
diff -u "$tmp/expected" "$tmp/actual"
version=$(node -p 'require("./package.json").version')
cd "$tmp/project"
npm install -g --ignore-scripts --prefix "$tmp/prefix" "$archive"
test "$("$tmp/prefix/bin/ruve-lens" --version)" = "$version"
npx --offline --yes --package="$archive" -- ruve-lens demo --no-open --output demo.html
grep -q 'Ruve Lens' demo.html
export PATH="$tmp/bin:$tmp/prefix/bin:$PATH"
ruve-lens --no-open | grep '0 sessions'
cat >"$tmp/bin/xdg-open" <<'SH'
#!/bin/sh
printf '%s' "$1" >"$HOME/opened"
SH
chmod +x "$tmp/bin/xdg-open"
ruve-lens --quiet >"$tmp/messages" 2>&1
test ! -s "$tmp/messages"
for i in {1..50}; do test -s "$HOME/opened" && break; sleep .1; done
url=$(cat "$HOME/opened")
[[ "$url" == "file://$XDG_DATA_HOME/ruve-lens/reports/"*/index.html ]]
grep -q 'Ruve Lens' "${url#file://}"
if ruve-lens --quiet --output "$tmp/secret/missing.html" >"$tmp/messages" 2>&1; then exit 1; fi
if grep -q 'secret' "$tmp/messages"; then exit 1; fi
LENS_TEST_BIN="$tmp/prefix/lib/node_modules/@ruvehq/ruve-lens/dist/cli.js" node --test "$root/test/history.test.mjs"
