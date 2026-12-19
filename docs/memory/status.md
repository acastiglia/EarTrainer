# Status

## Recorded piano (branch `claude/piano-samples`)

Built:
- Both cores: `PianoSamples` (trims, normalizes, picks the nearest note, lists the files) and `PianoRenderer`, with tests and a cross-core fixture. `ToneRenderer` shares its mix, drone notes, reverb and gain with it; its output is unchanged.
- Web: background loading with an `OfflineAudioContext`, synth fallback, Sound setting (piano by default) and the sample credit in Settings.
- Native: the same, loading with `AVAudioFile` off the main thread; `project.yml` bundles the samples folder.

Not yet verified: the native app hasn't been built (no Xcode here); CI's `xcodegen generate` and builds will check it, and the bundled folder's playback needs a listen on a device.

Known: drone prompts, with the synth as well as with the piano, can exceed the gain ceiling, which then scales the whole clip down, so the target is quieter than alone there.
