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
