#!/usr/bin/env bash
# Starter arbeidsflyten «Google Play» og skriver ut loggen. Bruk: scripts/kjor_asc.sh <kommando> "<argumenter>" [skriv]
set -e
K="${1:-status}"; A="${2:-}"; S="${3:-false}"
[ "$S" = "skriv" ] && S=true
gh api -X POST repos/Sandvold/Skiglede/actions/workflows/play.yml/dispatches -f ref=main -f "inputs[kommando]=$K" -f "inputs[argumenter]=$A" -f "inputs[skriv]=$S"
sleep 12
for i in $(seq 1 40); do
  R=$(gh api "repos/Sandvold/Skiglede/actions/workflows/play.yml/runs?per_page=1" --jq '.workflow_runs[0]|[.id,.status,.conclusion]|@tsv')
  case "$R" in *completed*) break;; esac; sleep 5
done
ID=$(echo "$R" | cut -f1)
gh run view "$ID" --log 2>&1 | grep -E "scripts/play.mjs|play\s+Run node" | sed -E 's/^play\s+Run node scripts\/play.mjs[^\t]*\t[0-9TZ:.-]+ //' | grep -v "^play" ; echo "[$R]"
