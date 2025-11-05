#!/usr/bin/env bash
set -euo pipefail

REPO_SLUG="glennajones/ProteusAppsTimeClock"
CLEAN_URL="https://github.com/${REPO_SLUG}.git"

# --- read creds from env (Replit Secrets) ---
GH_USER="${GITHUB_USERNAME:-}"
GH_PAT="${GITHUB_PAT:-${GITHUB_TOKEN:-}}"

if [ -z "${GH_USER}" ] || [ -z "${GH_PAT}" ]; then
  echo "❌ Missing secrets. Please set GITHUB_USERNAME and GITHUB_PAT in Replit Secrets." >&2
  exit 1
fi

AUTH_URL="https://${GH_USER}:${GH_PAT}@github.com/${REPO_SLUG}.git"

echo "🔧 Ensuring git repo..."
[ -d .git ] || git init

# Don’t persist token in .git/config
if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$CLEAN_URL"
else
  git remote add origin "$CLEAN_URL"
fi

# Safer defaults (no-op if already set)
git config user.name  >/dev/null 2>&1 || git config user.name "Replit User"
git config user.email >/dev/null 2>&1 || git config user.email "replit@example.com"

echo "📥 Fetching remote refs..."
git fetch origin --prune --tags || true

# Ensure we have at least one local commit
if ! git rev-parse --verify HEAD >/dev/null 2>&1; then
  echo "🆕 Creating initial commit..."
  git add -A
  git commit -m "Initial import from Replit (TimeClockKit) $(date +"%Y-%m-%d %H:%M")"
fi

# Determine if remote is empty
HAS_REMOTE_HEADS="$(git ls-remote --heads origin | wc -l | tr -d ' ')"

if [ "$HAS_REMOTE_HEADS" = "0" ]; then
  echo "📦 Remote empty — bootstrapping main…"
  git branch -M main
  # Push using AUTH_URL (token) but keep origin clean
  git push -u "$AUTH_URL" main
  git remote set-url origin "$CLEAN_URL"
  echo "✅ Bootstrapped main."
  echo "🔗 https://github.com/${REPO_SLUG}"
  exit 0
fi

# Remote has branches — find default and create a unique feature branch
REMOTE_HEAD=$(git ls-remote --symref origin HEAD 2>/dev/null | awk -F'/' '/^ref:/ {print $NF}')
BASE_BRANCH="${REMOTE_HEAD:-main}"
STAMP=$(date +"%Y%m%d-%H%M")
SHORTHEAD=$(git rev-parse --short HEAD 2>/dev/null || echo new)
NEW_BRANCH="feature-${STAMP}-${USER:-replit}-${SHORTHEAD}"

echo "🧭 Remote default branch: ${BASE_BRANCH}"
if git rev-parse --verify "origin/${BASE_BRANCH}" >/dev/null 2>&1; then
  git checkout -B "${NEW_BRANCH}" "origin/${BASE_BRANCH}"
else
  git checkout -B "${NEW_BRANCH}"
fi

echo "📝 Staging & committing changes (if any)…"
git add -A || true
if ! git diff --cached --quiet; then
  git commit -m "Sync TimeClockKit from Replit on ${STAMP} [auto]" || true
fi

# Rebase onto remote base; fallback to merge if conflicts
if git rev-parse --verify "origin/${BASE_BRANCH}" >/dev/null 2>&1; then
  if ! git rebase "origin/${BASE_BRANCH}"; then
    git rebase --abort || true
    git merge --no-edit "origin/${BASE_BRANCH}" || true
  fi
fi

echo "🚀 Pushing ${NEW_BRANCH}…"
git push -u "$AUTH_URL" "${NEW_BRANCH}"
git remote set-url origin "$CLEAN_URL"

ENC_BRANCH=$(printf %s "${NEW_BRANCH}" | sed 's#/#%2F#g')
echo "✅ Done."
echo "🔗 Branch: https://github.com/${REPO_SLUG}/tree/${ENC_BRANCH}"
echo "🔗 PR:     https://github.com/${REPO_SLUG}/compare/${BASE_BRANCH}...${ENC_BRANCH}"
