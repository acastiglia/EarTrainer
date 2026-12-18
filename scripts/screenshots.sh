#!/usr/bin/env bash
# Usage: scripts/screenshots.sh <path/to/EarTrainer.app> <output-dir>
set -euo pipefail

app_path=$1
output_dir=$2
bundle_id=com.acastiglia.EarTrainer
scenes=(practice answered progress settings)

pick_device() {
    local family=$1 preferred=$2
    xcrun simctl list devices available --json | jq -r --arg family "$family" --arg preferred "$preferred" '
        [.devices | to_entries[]
         | select(.key | test("SimRuntime\\.iOS-"))
         | .key as $runtime
         | .value[]
         | select(.name | startswith($family))
         | {udid, name, version: ($runtime | capture("iOS-(?<v>.*)").v | split("-") | map(tonumber)),
            rank: (if .name | test($preferred) then 1 else 0 end)}]
        | sort_by([.version, .rank]) | last | "\(.udid)\t\(.name)"'
}

capture_scenes() {
    local udid=$1 slug=$2 orientation=$3 scene wait file
    for scene in "${scenes[@]}"; do
        wait=3
        [[ $scene == answered ]] && wait=6
        xcrun simctl launch --terminate-running-process "$udid" "$bundle_id" \
            -screenshot "$scene" -orientation "$orientation"
        sleep "$wait"
        file="$output_dir/$slug-$scene.png"
        xcrun simctl io "$udid" screenshot "$file"
        if [[ $orientation == landscape ]]; then
            make_landscape "$file"
        fi
    done
}

make_landscape() {
    local file=$1 width height
    width=$(sips -g pixelWidth "$file" | awk '/pixelWidth/ {print $2}')
    height=$(sips -g pixelHeight "$file" | awk '/pixelHeight/ {print $2}')
    if (( height > width )); then
        sips -r 270 "$file" > /dev/null
    fi
}

capture_device() {
    local udid=$1 slug=$2
    shift 2
    xcrun simctl bootstatus "$udid" -b
    xcrun simctl status_bar "$udid" override --time 9:41 --batteryState charged --batteryLevel 100
    xcrun simctl install "$udid" "$app_path"
    capture_scenes "$udid" "$slug" portrait
    if [[ ${1:-} == --landscape ]]; then
        capture_scenes "$udid" "$slug-landscape" landscape
    fi
    xcrun simctl shutdown "$udid"
}

mkdir -p "$output_dir"
IFS=$'\t' read -r iphone_udid iphone_name <<< "$(pick_device iPhone '^iPhone (1[0-9]|[2-9][0-9])( Pro)?$')"
IFS=$'\t' read -r ipad_udid ipad_name <<< "$(pick_device iPad 'iPad Pro')"
echo "Using $iphone_name and $ipad_name"
capture_device "$iphone_udid" iphone
capture_device "$ipad_udid" ipad --landscape
