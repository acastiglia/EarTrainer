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
    /// With `withArpeggio`, the I arpeggio comes first, after the context and a rest of one
    /// `noteDuration`, and the whole prompt follows it after another rest, so the arpeggio's last
    /// note doesn't lead straight into the target. With a drone, which keeps sounding throughout,
    /// the prompt after the arpeggio is the drone alone for two `noteDuration`s, then the target.
    public func promptEvents(context: KeyContext, noteDuration: Double, withArpeggio: Bool = false) -> [NoteEvent] {
        let arpeggio = withArpeggio ? arpeggioPromptEvents(context: context, noteDuration: noteDuration) : []
        let promptStart = arpeggio.map(\.end).max().map { $0 + noteDuration } ?? 0
        switch context {
        case .cadence:
            let cadence = contextEvents(.cadence, noteDuration: noteDuration)
            let targetStart = promptStart + (cadence.last?.end ?? 0) + noteDuration
            let introduction = withArpeggio ? cadence + arpeggio : []
            return introduction + cadence.map { $0.shifted(by: promptStart) }
                + [targetNote(start: targetStart, noteDuration: noteDuration)]
        case .drone:
            let target = targetNote(start: promptStart + 2 * noteDuration, noteDuration: noteDuration)
            return Drone.events(in: key, start: 0, duration: target.end + Drone.hold) + arpeggio + [target]
        }
    }

    /// The I arpeggio as placed in a prompt `withArpeggio`: where the target would start without it.
    public func arpeggioPromptEvents(context: KeyContext, noteDuration: Double) -> [NoteEvent] {
        let start: Double
        switch context {
        case .cadence: start = (contextEvents(.cadence, noteDuration: noteDuration).last?.end ?? 0) + noteDuration
        case .drone: start = 2 * noteDuration
        }
        return Arpeggio.events(in: key, noteDuration: noteDuration).map { $0.shifted(by: start) }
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
