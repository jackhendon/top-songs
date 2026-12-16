#!/usr/bin/env bash
# Opens, updates or closes the single "data refresh" alert issue.
#
#   refresh-alert.sh open  "<title>" "<body>"
#   refresh-alert.sh close "<comment>"
#
# One labelled issue at a time: a repeat failure comments on the open issue
# rather than opening another, and the next good run closes it. Opening an
# issue that mentions the repo owner reaches them by email and in the GitHub
# app, which the default failed-workflow email did not do reliably.
set -euo pipefail

LABEL="data-refresh-alert"
REPO="${GITHUB_REPOSITORY:?}"

gh label create "$LABEL" --repo "$REPO" --color B60205 \
  --description "The weekly artist data refresh needs attention" 2>/dev/null || true

existing=$(gh issue list --repo "$REPO" --label "$LABEL" --state open \
  --json number --jq '.[0].number // empty')

case "$1" in
  open)
    title="$2"
    body="$3"
    if [ -n "$existing" ]; then
      gh issue comment "$existing" --repo "$REPO" --body "$body"
      echo "Commented on #$existing"
    else
      gh issue create --repo "$REPO" --label "$LABEL" --title "$title" \
        --body "@${GITHUB_REPOSITORY_OWNER} $body"
    fi
    ;;
  close)
    if [ -n "$existing" ]; then
      gh issue close "$existing" --repo "$REPO" --comment "$2"
      echo "Closed #$existing"
    fi
    ;;
  *)
    echo "usage: $0 open <title> <body> | close <comment>" >&2
    exit 2
    ;;
esac
