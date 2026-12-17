#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:/Applications/ChatGPT.app/Contents/Resources"
if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) < 22 ? 1 : 0)'; then
  print '本机服务需要 Node.js 22 或更新版本。也可以直接打开离线 HTML。'
  exit 1
fi
if [[ -z "$OPENAI_API_KEY" ]]; then
  read -rs 'OPENAI_API_KEY?输入 OpenAI API 密钥（不会回显或写入磁盘，回车跳过） '
  print
  export OPENAI_API_KEY
fi
node server.cjs
