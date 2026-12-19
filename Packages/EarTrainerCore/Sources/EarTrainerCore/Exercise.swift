/// How often the key context plays before a question.
public enum CadenceFrequency: String, CaseIterable, Codable, Sendable {
    case every
}

extension NoteSet {
    /// What the session history compares by: the notes and everything that changes how hard they are to hear,
    /// for example `0.0,4.0,7.0|cadence|every|oneOctave`. Sets with the same notes give the same identity.
    public func exerciseIdentity(context: KeyContext, cadenceFrequency: CadenceFrequency,
                                 targetRange: KeyboardRange) -> String {
        let notes = notes.map { "\($0.degree.semitones).\($0.octave)" }.joined(separator: ",")
        return [notes, context.rawValue, cadenceFrequency.rawValue, targetRange.rawValue].joined(separator: "|")
    }
}
