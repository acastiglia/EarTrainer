#!/usr/bin/env bash
# Usage: scripts/publish-screenshots.sh <screenshot-dir> <pr-number> <commit-sha>
# Needs GH_TOKEN and GITHUB_REPOSITORY. Pushes the screenshots to the `screenshots` branch and
# creates or updates one comment on the pull request that shows them.
set -euo pipefail

source_dir=$(cd "$1" && pwd)
pr=$2
short_sha=${3:0:7}
branch=screenshots
folder="pr-$pr/$short_sha"
marker="<!-- screenshots -->"
image_url="https://raw.githubusercontent.com/$GITHUB_REPOSITORY/$branch/$folder"
scenes=(practice answered progress settings)
columns=("iphone:iPhone:180" "ipad:iPad:240" "ipad-landscape:iPad landscape:320")

push_images() {
    local work
    work=$(mktemp -d)
    git -C "$work" init -q
    git -C "$work" remote add origin "https://x-access-token:$GH_TOKEN@github.com/$GITHUB_REPOSITORY.git"
    if git -C "$work" fetch -q --depth 1 origin "$branch" 2> /dev/null; then
        git -C "$work" checkout -q -b "$branch" FETCH_HEAD
    else
        git -C "$work" checkout -q --orphan "$branch"
    fi
    rm -rf "${work:?}/pr-$pr"
    mkdir -p "$work/$folder"
    cp "$source_dir"/*.png "$work/$folder/"
    sips -Z 1400 "$work/$folder"/*.png > /dev/null
    git -C "$work" add -A
    git -C "$work" -c user.name="github-actions[bot]" \
        -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
        commit -q -m "Screenshots for #$pr at $short_sha"
    for attempt in 1 2 3 4; do
        git -C "$work" push -q origin "HEAD:$branch" && return
        sleep $((attempt * 2))
        git -C "$work" fetch -q origin "$branch"
        git -C "$work" rebase -q FETCH_HEAD
    done
    return 1
}

comment_body() {
    local header="| |" divider="| --- |" scene column slug title width row
    for column in "${columns[@]}"; do
        IFS=: read -r slug title width <<< "$column"
        header+=" $title |"
        divider+=" --- |"
    done
    printf '%s\n### Screenshots\n\niOS Simulator screenshots at %s.\n\n%s\n%s\n' \
        "$marker" "$short_sha" "$header" "$divider"
    for scene in "${scenes[@]}"; do
        row="| $scene |"
        for column in "${columns[@]}"; do
            IFS=: read -r slug title width <<< "$column"
            if [[ -f "$source_dir/$slug-$scene.png" ]]; then
                row+=" <img src=\"$image_url/$slug-$scene.png\" width=\"$width\"> |"
            else
                row+=" |"
            fi
        done
        printf '%s\n' "$row"
    done
}

upsert_comment() {
    local body existing
    body=$(comment_body)
    existing=$(gh api "repos/$GITHUB_REPOSITORY/issues/$pr/comments?per_page=100" \
        --jq "[.[] | select(.body | startswith(\"$marker\"))][0].id // empty")
    if [[ -n $existing ]]; then
        gh api -X PATCH "repos/$GITHUB_REPOSITORY/issues/comments/$existing" -f body="$body" > /dev/null
    else
        gh api "repos/$GITHUB_REPOSITORY/issues/$pr/comments" -f body="$body" > /dev/null
    fi
}

push_images
upsert_comment
