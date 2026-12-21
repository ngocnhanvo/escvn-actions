#!/usr/bin/env bash
# Git may TRACK .cache/*.json with empty placeholder files. Always hold real
# Astro cache outside the Git checkout, detaching symlink before git reset.
set -euo pipefail
[ "$#" -eq 3 ] || { echo "Usage: persistent-astro-cache.sh detach|attach source cache-store" >&2; exit 2; }
PHASE="$1"
SRC="$2"
STORE="$3"
case "$PHASE" in detach|attach) ;; *) echo "Invalid cache management phase" >&2; exit 2;; esac
[ -d "$SRC/.git" ] || { echo "Source Git worktree missing" >&2; exit 2; }
[ -d "$(dirname "$STORE")" ] || { echo "Cache parent missing" >&2; exit 2; }
if [ -L "$STORE" ] || { [ -e "$STORE" ] && [ ! -d "$STORE" ]; }; then
  echo "Refusing unexpected persistent-cache store type" >&2
  exit 2
fi

if [ "$PHASE" = detach ]; then
  # The previous build's link must never remain present during git reset/checkout:
  # a tracked .cache can otherwise overwrite the external cache via the link.
  if [ -L "$SRC/.cache" ]; then
    TARGET="$(readlink -f "$SRC/.cache")"
    [ "$TARGET" = "$STORE" ] || { echo "Refusing unrelated .cache symlink" >&2; exit 2; }
    rm "$SRC/.cache"
    echo "Detached persistent Astro cache before Git reset"
  elif [ -d "$SRC/.cache" ]; then
    if [ ! -d "$STORE" ]; then
      mv "$SRC/.cache" "$STORE"
      echo "Migrated existing Astro cache outside Git checkout"
    fi
  elif [ -e "$SRC/.cache" ]; then
    echo "Refusing unexpected .cache file" >&2
    exit 2
  fi
  exit 0
fi

# Attach runs AFTER git reset and git clean. Git's tracked empty placeholder
# .cache files are safely discarded; real cache remains under STORE.
if [ ! -d "$STORE" ]; then
  if [ -d "$SRC/.cache" ] && [ ! -L "$SRC/.cache" ]; then
    mv "$SRC/.cache" "$STORE"
  else
    mkdir -p "$STORE"
  fi
fi
if [ -L "$SRC/.cache" ]; then
  TARGET="$(readlink -f "$SRC/.cache")"
  [ "$TARGET" = "$STORE" ] || { echo "Refusing unrelated .cache symlink" >&2; exit 2; }
  rm "$SRC/.cache"
elif [ -d "$SRC/.cache" ]; then
  rm -rf "$SRC/.cache"
elif [ -e "$SRC/.cache" ]; then
  echo "Refusing unexpected .cache file" >&2
  exit 2
fi
ln -s "$STORE" "$SRC/.cache"
[ "$(readlink -f "$SRC/.cache")" = "$STORE" ] || exit 2
echo "Persistent Astro cache attached outside Git checkout"
