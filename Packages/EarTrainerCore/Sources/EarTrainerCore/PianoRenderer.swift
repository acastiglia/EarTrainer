import Foundation

/// Renders note events to mono PCM by playing recorded piano notes.
///
/// Each struck pitch plays the nearest recorded note, resampled to the pitch's frequency. It holds
/// while the event lasts, then fades out linearly over `release`, and stops early if the recording ends.
/// Sustained notes, such as a drone, come from `synth`, which also sets the sample rate, the fixed
/// gain, the ceiling and the reverb, so a recorded note at level 1 is as loud as a synthesized one.
public struct PianoRenderer: Sendable {
    public var samples: PianoSamples
    public var synth: ToneRenderer
    /// Seconds a struck note takes to fade out after its event ends.
    public var release: Double

    public init(samples: PianoSamples, synth: ToneRenderer = ToneRenderer(), release: Double = 0.25) {
        self.samples = samples
        self.synth = synth
        self.release = release
    }

    public var sampleRate: Double { synth.sampleRate }

    /// The recordings are tuned to A = 440 Hz; other values of `concertA` retune them.
    public func render(_ events: [NoteEvent], concertA: Double = 440) -> [Float] {
        var mix = synth.silentMix(for: events, release: max(release, synth.release))
        guard !mix.isEmpty else { return [] }

        for event in events {
            for pitch in event.pitches {
                if event.isSustained {
                    synth.addNote(pitch, event: event, concertA: concertA, into: &mix)
                } else {
                    addRecordedNote(pitch, event: event, concertA: concertA, into: &mix)
                }
            }
        }
        return synth.finished(mix)
    }

    /// The nearest recording, read with linear interpolation at the rate that turns its pitch into `pitch`.
    private func addRecordedNote(_ pitch: Pitch, event: NoteEvent, concertA: Double, into mix: inout [Double]) {
        guard let note = samples.nearest(to: pitch) else { return }
        let first = Int(event.start * sampleRate)
        let held = Int(event.duration * sampleRate)
        let releaseLength = release * sampleRate
        let count = min(held + Int(releaseLength), mix.count - first)
        let step = pitch.frequency(concertA: concertA) / note.pitch.frequency() * (note.sampleRate / sampleRate)

        for offset in 0..<max(0, count) {
            let position = Double(offset) * step
            let index = Int(position)
            guard index + 1 < note.samples.count else { return }
            let fraction = position - Double(index)
            let current = Double(note.samples[index])
            let sample = current + (Double(note.samples[index + 1]) - current) * fraction
            let fade = offset < held ? 1 : max(0, 1 - Double(offset - held) / releaseLength)
            mix[first + offset] += event.level * fade * sample
        }
    }
}
