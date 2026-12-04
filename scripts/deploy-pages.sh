#!/usr/bin/env bash
# 一键发布文档站到 GitHub Pages（gh-pages 分支）
#
# 为什么不用 GitHub Actions：
#   当前 PAT 只有 repo scope，GitHub 拒绝推送 .github/workflows/*（需要 workflow scope）。
#   所以走「本地构建 + 推送 gh-pages 分支」，Pages 的 source 设为 gh-pages /(root)。
#   等以后拿到带 workflow scope 的 token，可以把 .github/workflows/deploy.yml 推上去改回 CI。
#
# 用法：
#   bash scripts/deploy-pages.sh
#   PERCH_TOKEN=ghp_xxx bash scripts/deploy-pages.sh     # 也可显式传 token
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_DIR"

TOKEN="${PERCH_TOKEN:-}"
if [ -z "$TOKEN" ] && [ -f "$HOME/.perch-yvwo-token" ]; then
  TOKEN="$(tr -d '\r\n' < "$HOME/.perch-yvwo-token")"
fi
if [ -z "$TOKEN" ]; then
  echo "缺少 token：设置 PERCH_TOKEN，或把 token 放在 ~/.perch-yvwo-token" >&2
  exit 1
fi

echo "==> 构建"
npm run docs:build

DIST="$REPO_DIR/docs/.vitepress/dist"
touch "$DIST/.nojekyll"

echo "==> 推送 gh-pages"
cd "$DIST"
if [ ! -d .git ]; then
  git init -q
fi
git add -A
git -c user.name="cindy-docs" -c user.email="cindy@local" commit -q -m "docs: 发布 $(date -u +%Y-%m-%dT%H:%MZ)" || echo "(无改动可提交)"

B64="$(printf 'x-access-token:%s' "$TOKEN" | base64 -w0)"
git -c http.extraheader="AUTHORIZATION: basic $B64" push --force \
  https://github.com/1-20182/yuwo-docs.git HEAD:gh-pages

echo "==> 请到 GitHub 触发一次 Pages 构建（或等它自动）："
echo "    https://github.com/1-20182/yuwo-docs/actions  → 或在 Settings → Pages 点重试"
echo "    线上地址：https://1-20182.github.io/yuwo-docs/"
