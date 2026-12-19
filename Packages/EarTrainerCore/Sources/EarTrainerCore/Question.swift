import Foundation

public struct Question: Identifiable, Sendable {
    public let id: UUID
    public let key: Key
    public let degree: ScaleDegree
    /// Octaves above the tonic's octave; 1 asks for the upper do in Do, Mi, Sol, Do.
    public let octave: Int

    public init(key: Key, degree: ScaleDegree, octave: Int = 0, id: UUID = UUID()) {
        self.id = id
        self.key = key
        self.degree = degree
        self.octave = octave
    }

    public var target: Pitch { key.pitch(of: degree).transposed(by: 12 * octave) }

    public var resolution: [Pitch] { Resolution.pitches(from: target, in: key) }

    /// Whether `pitch` is the target degree in any octave.
    public func isCorrect(_ pitch: Pitch) -> Bool {
        key.degree(of: pitch) == degree
    }

    public func contextEvents(_ context: KeyContext, noteDuration: Double) -> [NoteEvent] {
        switch context {
        case .cadence: Cadence.events(in: key, noteDuration: noteDuration)
        case .drone: Drone.events(in: key, start: 0, duration: 4 * noteDuration)
        }
    }

    public func targetEvents(context: KeyContext, noteDuration: Double) -> [NoteEvent] {
        let target = targetNote(start: 0, noteDuration: noteDuration)
        switch context {
        case .cadence: return [target]
        case .drone: return [target] + Drone.events(in: key, start: 0, duration: target.end + Drone.hold)
        }
    }

    /// The context, a rest of one `noteDuration` (cadence) or two (drone), then the target.
    public func promptEvents(context: KeyContext, noteDuration: Double) -> [NoteEvent] {
        switch context {
        case .cadence:
            let cadence = contextEvents(.cadence, noteDuration: noteDuration)
            let targetStart = (cadence.last?.end ?? 0) + noteDuration
            return cadence + [targetNote(start: targetStart, noteDuration: noteDuration)]
        case .drone:
            let target = targetNote(start: 2 * noteDuration, noteDuration: noteDuration)
            return Drone.events(in: key, start: 0, duration: target.end + Drone.hold) + [target]
        }
    }

    /// One event per resolution pitch; the last is held for two `noteDuration`s.
    public func resolutionEvents(context: KeyContext, noteDuration: Double) -> [NoteEvent] {
        let pitches = resolution
        let notes = pitches.enumerated().map { index, pitch in
            let isLast = index == pitches.count - 1
            return NoteEvent(pitches: [pitch],
                             start: Double(index) * noteDuration,
                             duration: isLast ? 2 * noteDuration : noteDuration)
        }
        switch context {
        case .cadence: return notes
        case .drone: return notes + Drone.events(in: key, start: 0, duration: notes.last?.end ?? 0)
        }
    }

    private func targetNote(start: Double, noteDuration: Double) -> NoteEvent {
        NoteEvent(pitches: [target], start: start, duration: 1.5 * noteDuration)
    }
}
