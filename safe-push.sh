#!/usr/bin/env bash
set -euo pipefail

REPO_SLUG="glennajones/ProteusAppsTimeClock"
CLEAN_URL="https://github.com/${REPO_SLUG}.git"

# ---- Credentials from env (Secrets) ----
GH_USER="${GITHUB_USERNAME:-glennajones}"
GH_PAT="${GIT_TOKEN:-}"
if [ -z "$GH_PAT" ]; then
  echo "❌ Missing GIT_TOKEN secret. Add it in Replit → Tools → Secrets." >&2
  exit 1
fi
AUTH_URL="https://${GH_USER}:${GH_PAT}@github.com/${REPO_SLUG}.git"

# ---- Make sure no other helpers interfere ----
git config --unset-all credential.helper >/dev/null 2>&1 || true
rm -f ~/.git-credentials || true

# ---- Repo + remote ----
[ -d .git ] || git init
if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$CLEAN_URL"
else
  git remote add origin "$CLEAN_URL"
fi

# Identity (safe defaults if not set)
git config user.name  >/dev/null 2>&1 || git config user.name "Replit User"
git config user.email >/dev/null 2>&1 || git config user.email "replit@example.com"

# Ensure at least one local commit
if ! git rev-parse --verify HEAD >/dev/null 2>&1; then
  git add -A
  git commit -m "Initial import from Replit (TimeClockKit) $(date +"%Y-%m-%d %H:%M")"
fi

# Fetch (ok if repo empty)
git fetch origin --prune --tags || true

# Detect if remote has any branches
HAS_REMOTE_HEADS="$(git ls-remote --heads origin | wc -l | tr -d " ")"

if [ "$HAS_REMOTE_HEADS" = "0" ]; then
  echo "📦 Remote empty — pushing to main…"
  git branch -M main
  git push -u "$AUTH_URL" main   # <- token inline
  git remote set-url origin "$CLEAN_URL"
  echo "✅ Bootstrapped main: https://github.com/${REPO_SLUG}"
  exit 0
fi

# Remote has branches — create feature branch from remote default
REMOTE_HEAD=$(git ls-remote --symref origin HEAD 2>/dev/null | awk -F"/" "/^ref:/ {print \$NF}")
BASE_BRANCH="${REMOTE_HEAD:-main}"
STAMP=$(date +"%Y%m%d-%H%M")
SLUG="${1:-my-change}"
BRANCH="feature-${STAMP}-${SLUG}"

if git rev-parse --verify "origin/${BASE_BRANCH}" >/dev/null 2>&1; then
  git checkout -B "$BRANCH" "origin/${BASE_BRANCH}"
else
  git checkout -B "$BRANCH"
fi

# Stage & commit if needed
git add -A || true
if ! git diff --cached --quiet; then
  git commit -m "feat: ${SLUG}" --no-verify || true
fi

# Rebase for clean history; fallback merge
if git rev-parse --verify "origin/${BASE_BRANCH}" >/dev/null 2>&1; then
  if ! git rebase "origin/${BASE_BRANCH}"; then
    git rebase --abort || true
    git merge --no-edit "origin/${BASE_BRANCH}" || true
  fi
fi

echo "🚀 Pushing ${BRANCH}…"
git push -u "$AUTH_URL" "$BRANCH"   # <- token inline
git remote set-url origin "$CLEAN_URL"

echo "✅ Done"
echo "🔗 PR: https://github.com/${REPO_SLUG}/compare/${BASE_BRANCH}...${BRANCH}?expand=1"
