/// A group of pitches that start together and last for `duration` seconds.
public struct NoteEvent: Hashable, Sendable {
    public var pitches: [Pitch]
    public var start: Double
    public var duration: Double
    /// Amplitude multiplier relative to other events.
    public var level: Double
    /// Whether the note holds at full amplitude instead of decaying.
    public var isSustained: Bool

    public init(pitches: [Pitch], start: Double, duration: Double, level: Double = 1, isSustained: Bool = false) {
        self.pitches = pitches
        self.start = start
        self.duration = duration
        self.level = level
        self.isSustained = isSustained
    }

    public var end: Double { start + duration }

    /// The same event, starting `seconds` later.
    public func shifted(by seconds: Double) -> NoteEvent {
        var event = self
        event.start += seconds
        return event
    }
}
