#!/usr/bin/env bash
# Usage: scripts/screenshots.sh <path/to/EarTrainer.app> <output-dir> <path/to/Screenshots.xctestrun>
set -euo pipefail

app_path=$1
output_dir=$(mkdir -p "$2" && cd "$2" && pwd)
xctestrun=$3
bundle_id=com.acastiglia.EarTrainer
scenes=(practice answered progress settings note-set-editor)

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

capture_landscape() {
    local udid=$1 prefix=$2
    TEST_RUNNER_SCREENSHOT_DIR="$output_dir" TEST_RUNNER_SCREENSHOT_PREFIX="$prefix" \
        xcodebuild test-without-building \
        -xctestrun "$xctestrun" \
        -destination "id=$udid" \
        -only-testing:EarTrainerUITests/LandscapeScreenshotTests
    for file in "$output_dir/$prefix"-*.png; do
        sips -r 270 "$file" > /dev/null
    done
}

capture_device() {
    local udid=$1 slug=$2 scene wait
    xcrun simctl bootstatus "$udid" -b
    xcrun simctl status_bar "$udid" override --time 9:41 --batteryState charged --batteryLevel 100
    xcrun simctl install "$udid" "$app_path"
    for scene in "${scenes[@]}"; do
        wait=3
        [[ $scene == answered ]] && wait=6
        xcrun simctl launch --terminate-running-process "$udid" "$bundle_id" -screenshot "$scene"
        sleep "$wait"
        xcrun simctl io "$udid" screenshot "$output_dir/$slug-$scene.png"
    done
    if [[ ${3:-} == --landscape ]]; then
        capture_landscape "$udid" "$slug-landscape"
    fi
    xcrun simctl shutdown "$udid"
}

IFS=$'\t' read -r iphone_udid iphone_name <<< "$(pick_device iPhone '^iPhone (1[0-9]|[2-9][0-9])( Pro)?$')"
IFS=$'\t' read -r ipad_udid ipad_name <<< "$(pick_device iPad 'iPad Pro')"
echo "Using $iphone_name and $ipad_name"
capture_device "$iphone_udid" iphone
capture_device "$ipad_udid" ipad --landscape
