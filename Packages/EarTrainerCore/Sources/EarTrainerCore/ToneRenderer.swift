import Foundation

/// Renders note events to mono PCM samples with a small additive synthesizer.
///
/// The gain is fixed, so a note sounds equally loud whatever else is in the clip: a note at
/// level 1 peaks at no more than `peak`. Only a mix that would exceed `ceiling` is scaled down.
///
/// Pure Swift with no audio framework dependency, so it runs (and is tested)
/// on every platform. The app wraps the samples in an `AVAudioPCMBuffer`.
public struct ToneRenderer: Sendable {
    public var sampleRate: Double
    /// Relative strengths of the fundamental and its overtones; a soft, piano-like tone.
    public var harmonics: [Double]
    public var attack: Double
    public var release: Double
    /// Exponential decay rate while a note is held, per second.
    public var decay: Double
    /// The most a single note at level 1 can reach.
    public var peak: Float

    /// Mixes louder than this are scaled down to it, so they don't clip.
    public static let ceiling: Float = 1

    public init(
        sampleRate: Double = 44_100,
        harmonics: [Double] = [1, 0.45, 0.25, 0.12, 0.06],
        attack: Double = 0.008,
        release: Double = 0.12,
        decay: Double = 1.6,
        peak: Float = 0.9
    ) {
        self.sampleRate = sampleRate
        self.harmonics = harmonics
        self.attack = attack
        self.release = release
        self.decay = decay
        self.peak = peak
    }

    public func render(_ events: [NoteEvent], concertA: Double = 440) -> [Float] {
        let totalSeconds = (events.map(\.end).max() ?? 0) + release
        var samples = [Float](repeating: 0, count: Int((totalSeconds * sampleRate).rounded(.up)))
        guard !samples.isEmpty else { return samples }

        for event in events {
            for pitch in event.pitches {
                addNote(frequency: pitch.frequency(concertA: concertA), start: event.start,
                        duration: event.duration, level: event.level,
                        isSustained: event.isSustained, into: &samples)
            }
        }

        let noteGain = Double(peak) / harmonics.reduce(0, +)
        let maxAmplitude = Double(samples.reduce(Float(0)) { max($0, abs($1)) }) * noteGain
        let ceiling = Double(Self.ceiling)
        let gain = Float(maxAmplitude > ceiling ? noteGain * (ceiling / maxAmplitude) : noteGain)
        for index in samples.indices { samples[index] *= gain }
        return samples
    }

    private func addNote(frequency: Double, start: Double, duration: Double, level: Double, isSustained: Bool,
                         into samples: inout [Float]) {
        let first = Int(start * sampleRate)
        let held = Int(duration * sampleRate)
        let count = held + Int(release * sampleRate)
        let nyquist = sampleRate / 2

        for offset in 0..<count {
            let index = first + offset
            guard index < samples.count else { break }
            let t = Double(offset) / sampleRate

            var envelope = min(1, t / attack) * (isSustained ? 1 : exp(-decay * t))
            if offset >= held {
                let releaseProgress = Double(offset - held) / (release * sampleRate)
                envelope *= max(0, 1 - releaseProgress)
            }

            var value = 0.0
            for (n, strength) in harmonics.enumerated() {
                let partial = frequency * Double(n + 1)
                guard partial < nyquist else { break }
                value += strength * sin(2 * .pi * partial * t)
            }
            samples[index] += Float(value * envelope * level)
        }
    }
}
