#!/bin/zsh
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo "需要安装 Node.js 才能运行游戏。https://nodejs.org/"
  read -k 1
  exit 1
fi
node server.mjs
