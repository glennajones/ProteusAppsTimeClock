#!/usr/bin/env bash
set -euo pipefail

# --- repo constants ---
REPO_SLUG="glennajones/ProteusAppsTimeClock"
REPO_URL="https://github.com/${REPO_SLUG}.git"

# --- credentials from Replit Secrets (required) ---
GH_USER="${GITHUB_USERNAME:?Missing GITHUB_USERNAME secret}"
GH_PAT="${GITHUB_TOKEN:?Missing GITHUB_TOKEN secret}"

# Inline auth URL (used only for fallback pushes)
AUTH_URL="https://${GH_USER}:${GH_PAT}@github.com/${REPO_SLUG}.git"


# ---- Make sure no other helpers interfere ----
git config --unset-all credential.helper >/dev/null 2>&1 || true
rm -f ~/.git-credentials || true

# ---- Repo + remote ----
[ -d .git ] || git init

# identity (safe defaults; won’t overwrite if already set)
git config user.name  >/dev/null 2>&1 || git config user.name "Replit User"
git config user.email >/dev/null 2>&1 || git config user.email "replit@example.com"

# remote: always point to clean https URL
if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$REPO_URL"
else
  git remote add origin "$REPO_URL"
fi

# ensure at least one local commit (so we have something to push)
if ! git rev-parse --verify HEAD >/dev/null 2>&1; then
  git add -A
  git commit -m "Initial import from Replit (TimeClockKit) $(date +"%Y-%m-%d %H:%M")"
fi

# fetch (ok if repo is empty)
git fetch origin --prune --tags || true

# detect if remote has any branches
HAS_REMOTE_HEADS="$(git ls-remote --heads origin | wc -l | tr -d ' ')"

if [ "$HAS_REMOTE_HEADS" = "0" ]; then
  echo "📦 Remote empty — bootstrapping main…"
  git branch -M main
  # push using inline auth to avoid any prompt; then restore clean origin URL
  git push -u "$AUTH_URL" main
  git remote set-url origin "$REPO_URL"
  echo "✅ Bootstrapped main: https://github.com/${REPO_SLUG}"
  exit 0
fi

# remote has branches — create feature branch from remote default
REMOTE_HEAD=$(git ls-remote --symref origin HEAD 2>/dev/null | awk -F'/' '/^ref:/ {print $NF}')
BASE_BRANCH="${REMOTE_HEAD:-main}"
STAMP=$(date +"%Y%m%d-%H%M")
SLUG="${1:-my-change}"
BRANCH="feature-${STAMP}-${SLUG}"

if git rev-parse --verify "origin/${BASE_BRANCH}" >/dev/null 2>&1; then
  git checkout -B "$BRANCH" "origin/${BASE_BRANCH}"
else
  git checkout -B "$BRANCH"
fi

# stage & commit if needed
git add -A || true
if ! git diff --cached --quiet; then
  git commit -m "feat: ${SLUG}" --no-verify || true
fi

# rebase for clean history; fallback to merge if conflicts
if git rev-parse --verify "origin/${BASE_BRANCH}" >/dev/null 2>&1; then
  if ! git rebase "origin/${BASE_BRANCH}"; then
    git rebase --abort || true
    git merge --no-edit "origin/${BASE_BRANCH}" || true
  fi
fi

# push (try origin first, then explicit AUTH_URL as fallback)
if ! git push -u origin "$BRANCH"; then
  echo "⚠️  Origin push failed; retrying with AUTH_URL…"
  git push -u "$AUTH_URL" "$BRANCH"
fi

echo ""

if git rev-parse --verify "origin/${BASE_BRANCH}" >/dev/null 2>&1; then
  echo "♻️ Rebasing onto origin/${BASE_BRANCH}…"
  if ! git rebase "origin/${BASE_BRANCH}"; then
    echo "⚠️ Rebase conflict; merging instead."
    git rebase --abort || true
    git merge --no-edit "origin/${BASE_BRANCH}"
  fi
fi

echo "🚀 Pushing ${BRANCH}…"
if ! git push -u origin "${BRANCH}"; then
  echo "⚠️  Origin push failed; retrying with AUTH_URL…"
  git push -u "${AUTH_URL}" "${BRANCH}"
fi

ENC_BRANCH=$(printf %s "${BRANCH}" | sed 's#/#%2F#g')
echo ""
echo "✅ Done"
echo "🔗 PR: https://github.com/${REPO_SLUG}/compare/${BASE_BRANCH}...${ENC_BRANCH}"

