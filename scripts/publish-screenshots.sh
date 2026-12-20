#!/usr/bin/env bash
# Usage: scripts/publish-screenshots.sh <screenshot-dir> <pr-number> <commit-sha> [ios|web]
# Needs GH_TOKEN and GITHUB_REPOSITORY. Pushes the screenshots to the `screenshots` branch and
# creates or updates one comment per set (ios, the default, or web) on the pull request.
set -euo pipefail

source_dir=$(cd "$1" && pwd)
pr=$2
short_sha=${3:0:7}
set_name=${4:-ios}
branch=screenshots
folder="pr-$pr/$set_name/$short_sha"
image_url="https://raw.githubusercontent.com/$GITHUB_REPOSITORY/$branch/$folder"
scenes=(practice answered summary progress settings note-set-editor path levels path-summary)
case $set_name in
    ios)
        marker="<!-- screenshots -->"
        heading="Screenshots"
        caption="iOS Simulator screenshots"
        columns=("iphone:iPhone:180" "ipad:iPad:240" "ipad-landscape:iPad landscape:320")
        ;;
    web)
        marker="<!-- screenshots:web -->"
        heading="Web screenshots"
        caption="Chromium screenshots of the web app"
        columns=("phone:Phone:180" "ipad-landscape:iPad landscape:320" "desktop:Desktop:320")
        ;;
    *)
        echo "Unknown screenshot set: $set_name" >&2
        exit 2
        ;;
esac

shrink_images() {
    if command -v sips > /dev/null; then
        sips -Z 1400 "$@" > /dev/null
    elif command -v mogrify > /dev/null; then
        mogrify -resize '1400x1400>' "$@"
    fi
}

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
    rm -rf "${work:?}/pr-$pr/$set_name"
    mkdir -p "$work/$folder"
    cp "$source_dir"/*.png "$work/$folder/"
    shrink_images "$work/$folder"/*.png
    git -C "$work" add -A
    git -C "$work" -c user.name="github-actions[bot]" \
        -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
        commit -q -m "$heading for #$pr at $short_sha"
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
    printf '%s\n### %s\n\n%s at %s.\n\n%s\n%s\n' \
        "$marker" "$heading" "$caption" "$short_sha" "$header" "$divider"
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
