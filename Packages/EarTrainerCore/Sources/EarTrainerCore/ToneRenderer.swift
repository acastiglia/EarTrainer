import Foundation

/// Renders note events to mono PCM samples with a small piano-like additive synthesizer.
///
/// Each note is a set of slightly inharmonic partials that decay faster the higher they are,
/// a short burst of hammer noise, and detuned unison strings; the mix goes through a light reverb.
///
/// The gain is fixed, so a note sounds equally loud whatever else is in the clip: a note at
/// level 1 peaks at no more than `peak`. Only a mix that would exceed `ceiling` is scaled down.
///
/// Pure Swift with no audio framework dependency, so it runs (and is tested)
/// on every platform. The app wraps the samples in an `AVAudioPCMBuffer`.
public struct ToneRenderer: Sendable {
    public var sampleRate: Double
    /// Relative strengths of the fundamental and its overtones, before `spectralCutoff` is applied.
    public var harmonics: [Double]
    public var attack: Double
    public var release: Double
    /// Exponential decay rate of the fundamental while a note is held, per second.
    public var decay: Double
    /// The most a single note at level 1 can reach.
    public var peak: Float
    /// How much faster each partial decays than the one below it, as a fraction of `decay`.
    /// A struck string loses its upper partials first, so the tone darkens as it rings.
    public var partialDecay: Double
    /// String stiffness B: partial n sounds at n·f·√((1 + B·n²) / (1 + B)), stretched sharp
    /// like a piano's, while the fundamental stays at the note's pitch.
    public var inharmonicity: Double
    /// Partials are weighted by 1 / (1 + (frequency / spectralCutoff)²), so treble notes keep
    /// fewer and softer overtones than bass notes. Infinity leaves `harmonics` unchanged.
    public var spectralCutoff: Double
    /// Each of the lowest `unisonPartials` partials is played by two strings this many cents
    /// apart, whose slow beating gives a piano's chorus.
    public var unisonDetune: Double
    public var unisonPartials: Int
    /// Level of the noise burst at the start of a struck note, relative to the tone.
    public var hammerLevel: Double
    /// Seconds the hammer noise lasts.
    public var hammerDuration: Double
    /// Level of the reverberated mix added to the dry mix; 0 turns the reverb off.
    public var reverbLevel: Double
    /// Seconds the reverb takes to fade by 60 dB; the render is this much longer to hold the tail.
    public var reverbTime: Double

    /// Mixes louder than this are scaled down to it, so they don't clip.
    public static let ceiling: Float = 1

    public init(
        sampleRate: Double = 44_100,
        harmonics: [Double] = [1, 0.7, 0.45, 0.3, 0.2, 0.14, 0.1, 0.07, 0.05, 0.035],
        attack: Double = 0.005,
        release: Double = 0.12,
        decay: Double = 1.6,
        peak: Float = 0.9,
        partialDecay: Double = 0.6,
        inharmonicity: Double = 2e-4,
        spectralCutoff: Double = 2_500,
        unisonDetune: Double = 1,
        unisonPartials: Int = 3,
        hammerLevel: Double = 0.1,
        hammerDuration: Double = 0.012,
        reverbLevel: Double = 0.2,
        reverbTime: Double = 1
    ) {
        self.sampleRate = sampleRate
        self.harmonics = harmonics
        self.attack = attack
        self.release = release
        self.decay = decay
        self.peak = peak
        self.partialDecay = partialDecay
        self.inharmonicity = inharmonicity
        self.spectralCutoff = spectralCutoff
        self.unisonDetune = unisonDetune
        self.unisonPartials = unisonPartials
        self.hammerLevel = hammerLevel
        self.hammerDuration = hammerDuration
        self.reverbLevel = reverbLevel
        self.reverbTime = reverbTime
    }

    /// Seconds of reverb tail added after the last note's release.
    public var reverbTail: Double { hasReverb ? reverbTime : 0 }

    public func render(_ events: [NoteEvent], concertA: Double = 440) -> [Float] {
        var mix = silentMix(for: events, release: release)
        guard !mix.isEmpty else { return [] }

        for event in events {
            for pitch in event.pitches {
                addNote(pitch, event: event, concertA: concertA, into: &mix)
            }
        }
        return finished(mix)
    }

    /// A silent mix long enough for `events`, a release of `release` seconds after the last, and the reverb tail.
    func silentMix(for events: [NoteEvent], release: Double) -> [Double] {
        let totalSeconds = (events.map(\.end).max() ?? 0) + release + reverbTail
        return [Double](repeating: 0, count: Int((totalSeconds * sampleRate).rounded(.up)))
    }

    /// Adds the reverb and applies the fixed gain to a mix in which each note at level 1 peaks at no more than 1.
    func finished(_ mix: [Double]) -> [Float] {
        var mix = mix
        if hasReverb { addReverb(to: &mix) }
        return scaledToPeak(mix)
    }

    private var hasReverb: Bool { reverbLevel > 0 && reverbTime > 0 }

    /// Each note's partials sum to at most 1 and the reverb passes about unit gain, so a note with its
    /// reverb stays within 1 + `reverbLevel`. Dividing `peak` by that is the fixed gain, unless the
    /// mix would pass `ceiling`.
    private func scaledToPeak(_ mix: [Double]) -> [Float] {
        let loudest = mix.reduce(0) { max($0, abs($1)) }
        let noteGain = Double(peak) / (1 + (hasReverb ? reverbLevel : 0))
        let ceiling = Double(Self.ceiling)
        let gain = loudest * noteGain > ceiling ? ceiling / loudest : noteGain
        return mix.map { Float($0 * gain) }
    }

    // MARK: - Notes

    private struct Partial {
        var frequency: Double
        var amplitude: Double
        var decayRate: Double
    }

    func addNote(_ pitch: Pitch, event: NoteEvent, concertA: Double, into mix: inout [Double]) {
        let first = Int(event.start * sampleRate)
        let held = Int(event.duration * sampleRate)
        let count = min(held + Int(release * sampleRate), mix.count - first)
        guard count > 0 else { return }

        let envelope = envelope(count: count, held: held)
        let frequency = pitch.frequency(concertA: concertA)
        for partial in partials(of: frequency, isSustained: event.isSustained) {
            addPartial(partial, level: event.level, envelope: envelope, at: first, into: &mix)
        }
        if !event.isSustained {
            addHammer(seed: UInt64(pitch.midi) << 32 | UInt64(first), level: event.level, count: count,
                      at: first, into: &mix)
        }
    }

    /// The shared attack and release ramps of a note held for `held` samples.
    private func envelope(count: Int, held: Int) -> [Double] {
        var envelope = [Double](repeating: 1, count: count)
        let attackLength = min(count, Int((attack * sampleRate).rounded(.up)))
        for offset in 0..<attackLength {
            envelope[offset] = min(1, Double(offset) / sampleRate / attack)
        }
        for offset in stride(from: held, to: count, by: 1) {
            let releaseProgress = Double(offset - held) / (release * sampleRate)
            envelope[offset] *= max(0, 1 - releaseProgress)
        }
        return envelope
    }

    /// The partials below Nyquist, scaled so the strengths of all partials sum to 1.
    /// A sustained note is a steady tone: no decay and no beating unison.
    private func partials(of frequency: Double, isSustained: Bool) -> [Partial] {
        let nyquist = sampleRate / 2
        var partials: [Partial] = []
        var totalStrength = 0.0
        for (index, harmonic) in harmonics.enumerated() {
            let n = Double(index + 1)
            let partialFrequency = frequency * n * sqrt((1 + inharmonicity * n * n) / (1 + inharmonicity))
            let strength = harmonic / (1 + pow(partialFrequency / spectralCutoff, 2))
            totalStrength += strength
            let decayRate = isSustained ? 0 : decay * (1 + partialDecay * (n - 1))
            let strings = !isSustained && index < unisonPartials && unisonDetune != 0
                ? [-unisonDetune / 2, unisonDetune / 2] : [0]
            for cents in strings {
                let stringFrequency = partialFrequency * pow(2, cents / 1_200)
                guard stringFrequency < nyquist else { continue }
                partials.append(Partial(frequency: stringFrequency, amplitude: strength / Double(strings.count),
                                        decayRate: decayRate))
            }
        }
        guard totalStrength > 0 else { return [] }
        return partials.map { Partial(frequency: $0.frequency, amplitude: $0.amplitude / totalStrength,
                                      decayRate: $0.decayRate) }
    }

    /// A decaying sine, generated by the recurrence sin((k+1)w) = 2cos(w)·sin(kw) − sin((k−1)w)
    /// rather than calling `sin` per sample.
    private func addPartial(_ partial: Partial, level: Double, envelope: [Double], at first: Int,
                            into mix: inout [Double]) {
        let step = 2 * Double.pi * partial.frequency / sampleRate
        let twiceCosine = 2 * cos(step)
        let decayPerSample = exp(-partial.decayRate / sampleRate)
        var amplitude = partial.amplitude * level
        var previous = -sin(step)
        var current = 0.0
        for offset in envelope.indices {
            mix[first + offset] += amplitude * envelope[offset] * current
            let next = twiceCosine * current - previous
            previous = current
            current = next
            amplitude *= decayPerSample
        }
    }

    /// Noise, low-passed twice and shaped by a smooth rise and fall over `hammerDuration`: the soft thump of the hammer on the string.
    /// Seeded from the note, so a render is reproducible and matches the web port.
    private func addHammer(seed: UInt64, level: Double, count: Int, at first: Int, into mix: inout [Double]) {
        let length = min(Int(hammerDuration * sampleRate), count)
        guard hammerLevel > 0, length > 0 else { return }
        var generator = SeededRandomNumberGenerator(seed: seed)
        let smoothing = 1 - exp(-2 * Double.pi * Self.hammerCutoff / sampleRate)
        var low = 0.0
        var lower = 0.0
        for offset in 0..<length {
            let white = Double(generator.next() >> 11) / 0x1p53 * 2 - 1
            low += smoothing * (white - low)
            lower += smoothing * (low - lower)
            let window = sin(Double.pi * Double(offset) / Double(length))
            mix[first + offset] += hammerLevel * level * lower * window * window
        }
    }


    // MARK: - Reverb

    /// Freeverb's first four comb and two allpass delays, in samples at 44.1 kHz.
    /// Cutoff of the two low-pass stages that soften the hammer noise into a thump.
    private static let hammerCutoff = 1200.0
    private static let combDelays = [1116, 1188, 1277, 1356]
    private static let allpassDelays = [556, 441]
    private static let combDamping = 0.2
    private static let allpassFeedback = 0.5

    /// A small Schroeder reverb: parallel damped combs, then allpasses in series to diffuse them.
    private func addReverb(to mix: inout [Double]) {
        var wet = [Double](repeating: 0, count: mix.count)
        for delay in Self.combDelays {
            addComb(delay: scaledDelay(delay), input: mix, into: &wet)
        }
        for delay in Self.allpassDelays {
            applyAllpass(delay: scaledDelay(delay), to: &wet)
        }
        for index in mix.indices { mix[index] += reverbLevel * wet[index] }
    }

    private func scaledDelay(_ delay: Int) -> Int {
        max(1, Int(Double(delay) * sampleRate / 44_100))
    }

    /// A feedback comb that fades by 60 dB in `reverbTime`, with a low-pass in the loop so highs die
    /// first. The input is scaled so that together the combs pass about unit power.
    private func addComb(delay: Int, input: [Double], into wet: inout [Double]) {
        let feedback = pow(10, -3 * Double(delay) / (reverbTime * sampleRate))
        let inputGain = sqrt(1 - feedback * feedback) / sqrt(Double(Self.combDelays.count))
        var buffer = [Double](repeating: 0, count: delay)
        var position = 0
        var damped = 0.0
        for index in input.indices {
            let delayed = buffer[position]
            damped = delayed * (1 - Self.combDamping) + damped * Self.combDamping
            buffer[position] = input[index] * inputGain + damped * feedback
            wet[index] += delayed
            position = position + 1 == delay ? 0 : position + 1
        }
    }

    private func applyAllpass(delay: Int, to signal: inout [Double]) {
        var buffer = [Double](repeating: 0, count: delay)
        var position = 0
        for index in signal.indices {
            let delayed = buffer[position]
            let input = signal[index]
            buffer[position] = input + delayed * Self.allpassFeedback
            signal[index] = delayed - input
            position = position + 1 == delay ? 0 : position + 1
        }
    }
}
