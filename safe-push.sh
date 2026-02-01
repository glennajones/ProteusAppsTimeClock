#!/usr/bin/env bash
set -euo pipefail

REPO_URL="https://github.com/glennajones/ProteusAppsTimeClock.git"

# ========== 1) AUTH SETUP (non-interactive, uses Replit Secrets) ==========
unset GIT_ASKPASS SSH_ASKPASS
git config --global --unset core.askPass 2>/dev/null || true
git config --global credential.helper store
git config --global credential.useHttpPath true

# Install credentials from Secrets if present (requires GITHUB_USERNAME + GITHUB_TOKEN)
if [ -n "${GITHUB_USERNAME:-}" ] && [ -n "${GITHUB_TOKEN:-}" ]; then
  REPO_PATH="$(echo "$REPO_URL" | sed -E 's#^https?://github.com/##')"
  printf "https://%s:%s@github.com/%s\n" "$GITHUB_USERNAME" "$GITHUB_TOKEN" "$REPO_PATH" > "$HOME/.git-credentials"
  chmod 600 "$HOME/.git-credentials"
fi

# ========== 2) GIT REPO PREP ==========
[ -d .git ] || git init
git config user.name  >/dev/null 2>&1 || git config user.name "Replit User"
git config user.email >/dev/null 2>&1 || git config user.email "replit@example.com"

if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$REPO_URL"
else
  git remote add origin "$REPO_URL"
fi

git fetch origin --prune --tags || true
REMOTE_HEAD=$(git ls-remote --symref origin HEAD 2>/dev/null | awk -F'/' '/^ref:/ {print $NF}')
BASE_BRANCH="${REMOTE_HEAD:-main}"

# ========== 3) CREATE UNIQUE BRANCH FROM REMOTE BASE (if exists) ==========
STAMP=$(date +"%Y%m%d-%H%M")
SHORTHEAD=$(git rev-parse --short HEAD 2>/dev/null || echo "new")
BRANCH="feature-${STAMP}-${USER:-runner}-${SHORTHEAD}"

if ! git rev-parse --verify HEAD >/dev/null 2>&1; then
  git add -A
  git commit -m "Initial import from Replit on ${STAMP}"
fi

if git rev-parse --verify "origin/${BASE_BRANCH}" >/dev/null 2>&1; then
  git checkout -B "$BRANCH" "origin/${BASE_BRANCH}"
else
  git checkout -B "$BRANCH"
fi

git add -A
if ! git diff --cached --quiet; then
  git commit -m "Sync from Replit on ${STAMP}"
fi

# ========== 4) PUSH (with credential fallback) ==========
if ! git push -u origin "$BRANCH"; then
  if [ -n "${GITHUB_USERNAME:-}" ] && [ -n "${GITHUB_TOKEN:-}" ]; then
    AUTH_URL="https://${GITHUB_USERNAME}:${GITHUB_TOKEN}@github.com/glennajones/ProteusAppsTimeClock.git"
    echo "⚠️  Origin push failed; retrying with AUTH_URL…"
    git push -u "$AUTH_URL" "$BRANCH"
  else
    echo "❌ No GitHub credentials available (GITHUB_USERNAME/TOKEN)."
    exit 1
  fi
fi

echo
echo "✅ Pushed branch: $BRANCH"
echo "🔗 PR: https://github.com/glennajones/ProteusAppsTimeClock/compare/${BASE_BRANCH}...${BRANCH}"
