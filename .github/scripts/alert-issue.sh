#!/usr/bin/env bash
# Opens, updates or closes an alert issue.
#
#   alert-issue.sh open  "<title>" "<body>"
#   alert-issue.sh close "<comment>"
#
# ALERT_LABEL says which alert it is. Only one issue per label is open at a
# time, and the next good run closes it. Another failure adds a comment to it,
# unless ALERT_ONCE is "true", for checks that run many times a day. The issue mentions the repo owner, so
# they get an email and a GitHub notification.
set -euo pipefail

LABEL="${ALERT_LABEL:-data-refresh-alert}"
REPO="${GITHUB_REPOSITORY:?}"

gh label create "$LABEL" --repo "$REPO" --color B60205 \
  --description "Automatic alert: something needs attention" 2>/dev/null || true

existing=$(gh issue list --repo "$REPO" --label "$LABEL" --state open \
  --json number --jq '.[0].number // empty')

case "$1" in
  open)
    title="$2"
    body="$3"
    if [ -n "$existing" ] && [ "${ALERT_ONCE:-}" = "true" ]; then
      echo "#$existing is already open"
    elif [ -n "$existing" ]; then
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
