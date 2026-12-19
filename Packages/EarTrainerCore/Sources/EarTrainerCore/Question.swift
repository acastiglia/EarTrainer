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
    ///
    /// With `withArpeggio`, the I arpeggio takes the target's place after the context, and the
    /// target follows the arpeggio after a rest of one `noteDuration`; a drone keeps sounding under both.
    public func promptEvents(context: KeyContext, noteDuration: Double, withArpeggio: Bool = false) -> [NoteEvent] {
        let arpeggio = withArpeggio ? arpeggioPromptEvents(context: context, noteDuration: noteDuration) : []
        let arpeggioEnd = arpeggio.map(\.end).max()
        switch context {
        case .cadence:
            let cadence = contextEvents(.cadence, noteDuration: noteDuration)
            let targetStart = (arpeggioEnd ?? cadence.last?.end ?? 0) + noteDuration
            return cadence + arpeggio + [targetNote(start: targetStart, noteDuration: noteDuration)]
        case .drone:
            let targetStart = arpeggioEnd.map { $0 + noteDuration } ?? 2 * noteDuration
            let target = targetNote(start: targetStart, noteDuration: noteDuration)
            return Drone.events(in: key, start: 0, duration: target.end + Drone.hold) + arpeggio + [target]
        }
    }

    /// The I arpeggio as placed in a prompt `withArpeggio`: where the target would otherwise start.
    public func arpeggioPromptEvents(context: KeyContext, noteDuration: Double) -> [NoteEvent] {
        let start: Double
        switch context {
        case .cadence: start = (contextEvents(.cadence, noteDuration: noteDuration).last?.end ?? 0) + noteDuration
        case .drone: start = 2 * noteDuration
        }
        return Arpeggio.events(in: key, noteDuration: noteDuration).map { event in
            NoteEvent(pitches: event.pitches, start: event.start + start, duration: event.duration,
                      level: event.level, isSustained: event.isSustained)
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
