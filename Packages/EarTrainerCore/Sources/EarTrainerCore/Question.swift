import Foundation

public struct Question: Identifiable, Sendable {
    public let id: UUID
    public let key: Key
    public let degree: ScaleDegree

    public init(key: Key, degree: ScaleDegree, id: UUID = UUID()) {
        self.id = id
        self.key = key
        self.degree = degree
    }

    public var target: Pitch { key.pitch(of: degree) }

    public var resolution: [Pitch] { Resolution.pitches(from: target, in: key) }

    /// Whether `pitch` is the target degree in any octave.
    public func isCorrect(_ pitch: Pitch) -> Bool {
        key.degree(of: pitch) == degree
    }

    public func cadenceEvents(noteDuration: Double) -> [NoteEvent] {
        Cadence.events(in: key, noteDuration: noteDuration)
    }

    public func targetEvents(noteDuration: Double) -> [NoteEvent] {
        [NoteEvent(pitches: [target], start: 0, duration: 1.5 * noteDuration)]
    }

    /// The cadence, a rest of one `noteDuration`, then the target.
    public func promptEvents(noteDuration: Double) -> [NoteEvent] {
        let cadence = cadenceEvents(noteDuration: noteDuration)
        let targetStart = (cadence.last?.end ?? 0) + noteDuration
        let target = targetEvents(noteDuration: noteDuration).map {
            NoteEvent(pitches: $0.pitches, start: targetStart, duration: $0.duration)
        }
        return cadence + target
    }

    /// One event per resolution pitch; the last is held for two `noteDuration`s.
    public func resolutionEvents(noteDuration: Double) -> [NoteEvent] {
        let pitches = resolution
        return pitches.enumerated().map { index, pitch in
            let isLast = index == pitches.count - 1
            return NoteEvent(pitches: [pitch],
                             start: Double(index) * noteDuration,
                             duration: isLast ? 2 * noteDuration : noteDuration)
        }
    }
}
