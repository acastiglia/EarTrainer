import Foundation

public enum ExerciseKind: String, CaseIterable, Codable, Sendable, Identifiable {
    case intervals, chords, scales

    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .intervals: "Intervals"
        case .chords: "Chords"
        case .scales: "Scales"
        }
    }

    public var prompt: String {
        switch self {
        case .intervals: "Which interval did you hear?"
        case .chords: "What is the chord quality?"
        case .scales: "Which scale was played?"
        }
    }

    /// Playback styles that make sense for this kind of exercise.
    public var availableStyles: [PlaybackStyle] {
        switch self {
        case .intervals, .chords: PlaybackStyle.allCases
        case .scales: [.ascending, .descending]
        }
    }
}

public enum PlaybackStyle: String, CaseIterable, Codable, Sendable, Identifiable {
    /// Notes one after another, low to high.
    case ascending
    /// Notes one after another, high to low.
    case descending
    /// All notes together.
    case harmonic

    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .ascending: "Ascending"
        case .descending: "Descending"
        case .harmonic: "Harmonic"
        }
    }
}

/// One answer choice. Built from an `Interval`, `ChordQuality` or `ScaleType`.
public struct Answer: Hashable, Identifiable, Codable, Sendable {
    /// Stable key such as "intervals.perfectFifth", used for statistics.
    public let id: String
    public let name: String
    public let shortName: String

    public init<T: Recognizable>(_ item: T, kind: ExerciseKind) where T: RawRepresentable, T.RawValue == String {
        id = "\(kind.rawValue).\(item.rawValue)"
        name = item.name
        shortName = item.shortName
    }
}

/// A group of pitches that start together and last for `duration` seconds.
public struct NoteEvent: Hashable, Sendable {
    public var pitches: [Pitch]
    public var start: Double
    public var duration: Double

    public init(pitches: [Pitch], start: Double, duration: Double) {
        self.pitches = pitches
        self.start = start
        self.duration = duration
    }

    public var end: Double { start + duration }
}

public struct Question: Identifiable, Sendable {
    public let id = UUID()
    public let kind: ExerciseKind
    public let root: Pitch
    public let style: PlaybackStyle
    public let events: [NoteEvent]
    public let choices: [Answer]
    public let correctAnswer: Answer

    public var duration: Double { events.map(\.end).max() ?? 0 }

    public func isCorrect(_ answer: Answer) -> Bool { answer == correctAnswer }
}

/// Which items are quizzed and how they are played. Persisted by the app.
public struct ExerciseSettings: Codable, Equatable, Sendable {
    public var intervals: Set<Interval>
    public var chords: Set<ChordQuality>
    public var scales: Set<ScaleType>
    public var intervalStyles: Set<PlaybackStyle>
    public var chordStyles: Set<PlaybackStyle>
    public var scaleStyles: Set<PlaybackStyle>
    /// Lowest and highest MIDI note a root may fall on.
    public var rootRange: ClosedRange<Int>
    /// Length of one note in a melodic (ascending/descending) passage, in seconds.
    public var noteDuration: Double

    public init(
        intervals: Set<Interval> = Set(Interval.allCases),
        chords: Set<ChordQuality> = [.major, .minor, .diminished, .augmented],
        scales: Set<ScaleType> = [.major, .naturalMinor, .harmonicMinor, .melodicMinor],
        intervalStyles: Set<PlaybackStyle> = [.ascending],
        chordStyles: Set<PlaybackStyle> = [.harmonic],
        scaleStyles: Set<PlaybackStyle> = [.ascending],
        rootRange: ClosedRange<Int> = 48...67,
        noteDuration: Double = 0.6
    ) {
        self.intervals = intervals
        self.chords = chords
        self.scales = scales
        self.intervalStyles = intervalStyles
        self.chordStyles = chordStyles
        self.scaleStyles = scaleStyles
        self.rootRange = rootRange
        self.noteDuration = noteDuration
    }

    public static let `default` = ExerciseSettings()

    public func styles(for kind: ExerciseKind) -> Set<PlaybackStyle> {
        switch kind {
        case .intervals: intervalStyles
        case .chords: chordStyles
        case .scales: scaleStyles
        }
    }

    public func enabledAnswers(for kind: ExerciseKind) -> [Answer] {
        switch kind {
        case .intervals: Interval.allCases.filter(intervals.contains).map { Answer($0, kind: kind) }
        case .chords: ChordQuality.allCases.filter(chords.contains).map { Answer($0, kind: kind) }
        case .scales: ScaleType.allCases.filter(scales.contains).map { Answer($0, kind: kind) }
        }
    }
}
