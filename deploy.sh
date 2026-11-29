#!/bin/sh
# ساخت با مسیر پایه‌ی مخزن و انتشار پوشه‌ی dist روی شاخه‌ی gh-pages
set -e
REPO=$(git remote get-url origin)
NAME=$(basename "$REPO" .git)
rm -rf dist
BASE="/$NAME" npx astro build
touch dist/.nojekyll
cd dist
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C .. config user.name)" -c user.email="$(git -C .. config user.email)" commit -qm "Deploy"
git push -fq "$REPO" gh-pages
rm -rf .git
echo "Deployed."
