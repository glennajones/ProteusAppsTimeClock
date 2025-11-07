#!/usr/bin/env bash
set -euo pipefail

REPO_URL="https://github.com/glennajones/ProteusAppsTimeClock.git"

echo "🔧 Ensuring git repo..."
[ -d .git ] || git init

# Safer defaults (won't overwrite if set already)
git config user.name  >/dev/null 2>&1 || git config user.name "Replit User"
git config user.email >/dev/null 2>&1 || git config user.email "replit@example.com"

# Cache HTTPS credentials so prompts don’t nuke the shell
git config credential.helper store

echo "🔗 Checking 'origin' remote..."
if git remote get-url origin >/dev/null 2>&1; then
  CUR="$(git remote get-url origin)"
  if [ "$CUR" != "$REPO_URL" ]; then
    git remote set-url origin "$REPO_URL"
  fi
else
  git remote add origin "$REPO_URL"
fi

echo "📥 Fetching remote refs..."
git fetch origin --prune --tags || true

REMOTE_HEAD=$(git ls-remote --symref origin HEAD 2>/dev/null | awk -F'/' '/^ref:/ {print $NF}')
BASE_BRANCH="${REMOTE_HEAD:-main}"
echo "🧭 Base branch: ${BASE_BRANCH}"

STAMP=$(date +"%Y%m%d-%H%M")
SHORTHEAD=$(git rev-parse --short HEAD 2>/dev/null || echo "new")
WHO="${USER:-replit}"
NEW_BRANCH="feature-${STAMP}-${WHO}-${SHORTHEAD}"

if ! git rev-parse --verify HEAD >/dev/null 2>&1; then
  echo "🆕 Initial commit..."
  git add -A
  git commit -m "Initial import from Replit (TimeClockKit) ${STAMP}"
fi

if git rev-parse --verify "origin/${BASE_BRANCH}" >/dev/null 2>&1; then
  echo "🌿 Creating ${NEW_BRANCH} from origin/${BASE_BRANCH}"
  git checkout -B "${NEW_BRANCH}" "origin/${BASE_BRANCH}"
else
  echo "🌿 Creating ${NEW_BRANCH} from current HEAD"
  git checkout -B "${NEW_BRANCH}"
fi

echo "📝 Staging all changes..."
git add -A
if ! git diff --cached --quiet; then
  git commit -m "Sync TimeClockKit from Replit on ${STAMP} [auto]"
else
  echo "  - No changes to commit."
fi

if git rev-parse --verify "origin/${BASE_BRANCH}" >/dev/null 2>&1; then
  echo "♻️ Rebasing onto origin/${BASE_BRANCH}…"
  if ! git rebase "origin/${BASE_BRANCH}"; then
    echo "⚠️ Rebase conflict; merging instead."
    git rebase --abort || true
    git merge --no-edit "origin/${BASE_BRANCH}"
  fi
fi

echo "🚀 Pushing ${NEW_BRANCH} to GitHub…"
git push -u origin "${NEW_BRANCH}"

ENC_BRANCH=$(printf %s "${NEW_BRANCH}" | sed 's#/#%2F#g')
echo ""
echo "✅ Done"
echo "Branch: ${NEW_BRANCH}"
echo "Open PR: https://github.com/glennajones/ProteusAppsTimeClock/compare/${BASE_BRANCH}...${ENC_BRANCH}"
