/// Produces random questions from the current settings.
///
/// Generic over the random number generator so tests can use a seeded one.
public struct QuestionGenerator<RNG: RandomNumberGenerator> {
    public var settings: ExerciseSettings
    private var rng: RNG

    public init(settings: ExerciseSettings, rng: RNG) {
        self.settings = settings
        self.rng = rng
    }

    public mutating func next(_ kind: ExerciseKind) -> Question {
        switch kind {
        case .intervals: makeQuestion(kind: kind, enabled: settings.intervals)
        case .chords: makeQuestion(kind: kind, enabled: settings.chords)
        case .scales: makeQuestion(kind: kind, enabled: settings.scales)
        }
    }

    private mutating func makeQuestion<T: Recognizable>(kind: ExerciseKind, enabled: Set<T>) -> Question
    where T: RawRepresentable, T.RawValue == String {
        // Keep the answer buttons in a stable, musical order; fall back to
        // everything if the settings would leave fewer than two choices.
        var pool = T.allCases.filter(enabled.contains)
        if pool.count < 2 { pool = T.allCases }

        let item = pool.randomElement(using: &rng)!
        let styles = kind.availableStyles.filter(settings.styles(for: kind).contains)
        let style = styles.randomElement(using: &rng) ?? kind.availableStyles[0]

        let root = Pitch(midi: Int.random(in: settings.rootRange, using: &rng))

        let pitches = item.offsets.map(root.transposed(by:))
        return Question(
            kind: kind,
            root: root,
            style: style,
            events: Self.events(for: pitches, style: style, noteDuration: settings.noteDuration),
            choices: pool.map { Answer($0, kind: kind) },
            correctAnswer: Answer(item, kind: kind)
        )
    }

    static func events(for pitches: [Pitch], style: PlaybackStyle, noteDuration: Double) -> [NoteEvent] {
        switch style {
        case .harmonic:
            return [NoteEvent(pitches: pitches, start: 0, duration: noteDuration * 2.5)]
        case .ascending, .descending:
            let ordered = style == .ascending ? pitches : pitches.reversed()
            return ordered.enumerated().map { index, pitch in
                let isLast = index == ordered.count - 1
                return NoteEvent(
                    pitches: [pitch],
                    start: Double(index) * noteDuration,
                    duration: isLast ? noteDuration * 1.5 : noteDuration
                )
            }
        }
    }
}

extension QuestionGenerator where RNG == SystemRandomNumberGenerator {
    public init(settings: ExerciseSettings = .default) {
        self.init(settings: settings, rng: SystemRandomNumberGenerator())
    }
}

/// Small deterministic generator (SplitMix64) for tests and previews.
public struct SeededRandomNumberGenerator: RandomNumberGenerator, Sendable {
    private var state: UInt64

    public init(seed: UInt64) { state = seed }

    public mutating func next() -> UInt64 {
        state &+= 0x9E37_79B9_7F4A_7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        return z ^ (z >> 31)
    }
}

/// The generator the app uses, backed by the system's random source.
public typealias RandomQuestionGenerator = QuestionGenerator<SystemRandomNumberGenerator>
