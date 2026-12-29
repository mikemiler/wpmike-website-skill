#!/bin/sh
# The one command of this plugin: sh website.sh <command>. Finds Node, or loads it after the user agreed ("setup"), then runs cli.mjs.
# Everything it loads goes into ~/.wpmike-websites. No admin password, nothing else on the computer changes.
NODE_VERSION=v24.24.0
SUM_arm64=a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14
SUM_x64=584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272
KEEP="${WPMIKE_HOME:-$HOME/.wpmike-websites}"
APP="$(cd "$(dirname "$0")" && pwd)"

good() { [ -x "$1" ] && "$1" -e 'const [a, b] = process.versions.node.split("."); process.exit(a > 20 || (a == 20 && b >= 12) ? 0 : 1)' >/dev/null 2>&1; }
NODE=
if [ -z "$WPMIKE_NO_SYSTEM_NODE" ]; then # the variable is for tests
  for n in "$(command -v node 2>/dev/null)" /opt/homebrew/bin/node /usr/local/bin/node "$HOME"/.nvm/versions/node/*/bin/node; do
    if good "$n"; then NODE="$n"; break; fi
  done
fi
if [ -z "$NODE" ] && good "$KEEP/node/bin/node"; then NODE="$KEEP/node/bin/node"; fi

if [ -z "$NODE" ]; then
  if [ "$(uname -s)" != Darwin ]; then
    echo "HELPER MISSING: this computer has no Node.js 20 or newer. Ask the user to install it from https://nodejs.org (button LTS), then start this app again."
    exit 3
  fi
  if [ "$1" != setup ]; then
    echo "HELPER MISSING: the free program Node.js is needed and not on this computer. Ask the user: \"I need a small free helper program (Node.js, about 50 MB, from nodejs.org). It only goes into its own folder. May I load it?\" After a yes run the command: setup"
    exit 3
  fi
  case "$(uname -m)" in arm64) ARCH=arm64; SUM=$SUM_arm64 ;; *) ARCH=x64; SUM=$SUM_x64 ;; esac
  mkdir -p "$KEEP" && TMP="$(mktemp -d "$KEEP/load.XXXXXX")" || exit 1
  trap 'rm -rf "$TMP"' EXIT
  echo "Loading Node.js ..."
  curl -fsSL --retry 2 -o "$TMP/node.tar.gz" "${WPMIKE_NODE_URL:-https://nodejs.org/dist}/$NODE_VERSION/node-$NODE_VERSION-darwin-$ARCH.tar.gz" || { echo "Node.js could not be loaded. Is there an internet connection?"; exit 1; }
  echo "${WPMIKE_NODE_SUM:-$SUM}  $TMP/node.tar.gz" | shasum -a 256 -c - >/dev/null 2>&1 || { echo "The loaded file is not the expected one, so it was deleted. Try again later."; exit 1; }
  mkdir "$TMP/node" && tar -xzf "$TMP/node.tar.gz" -C "$TMP/node" --strip-components 1 && rm -rf "$KEEP/node" && mv "$TMP/node" "$KEEP/node" || exit 1
  NODE="$KEEP/node/bin/node"
  good "$NODE" || { echo "Node.js was loaded, but does not start on this computer."; exit 1; }
  rm -rf "$TMP"
  echo "Node.js is ready."
fi
exec "$NODE" "$APP/cli.mjs" "$@"
