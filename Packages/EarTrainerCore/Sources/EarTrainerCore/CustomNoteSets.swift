import Foundation

extension NoteSet {
    /// Every custom set's id starts with this, so it can't collide with a built-in id.
    public static let customIDPrefix = "custom-"

    public static func isCustomID(_ id: String) -> Bool {
        id.hasPrefix(customIDPrefix)
    }

    public var isCustom: Bool { Self.isCustomID(id) }

    /// The built-in or custom set with this id; Do, Mi, Sol if there is none, for example after a deletion.
    public static func resolve(id: String, customSets: [NoteSet]) -> NoteSet {
        builtIn(id: id) ?? customSets.first { $0.id == id } ?? .doMiSol
    }

    /// The notes' solfège in ascending order, for example "Mi, Fa, Ti", as the built-in titles are written.
    public static func defaultTitle(for notes: [PresetNote]) -> String {
        notes.sorted { $0.semitonesAboveTonic < $1.semitonesAboveTonic }
            .map { $0.degree.solfege.prefix(1).uppercased() + $0.degree.solfege.dropFirst() }
            .joined(separator: ", ")
    }

    /// Whether the set has an octave-1 note other than upper do, which the one-octave keyboard can't show.
    public var needsTwoOctaves: Bool {
        notes.contains { $0.octave == 1 && $0.degree != .one }
    }

    /// Two octaves while the set needs them; otherwise the learner's setting.
    public func practiceKeyboardRange(setting: KeyboardRange) -> KeyboardRange {
        needsTwoOctaves ? .twoOctaves : setting
    }

    /// A cadence in `key`, then the notes one at a time in ascending order, after a beat's rest.
    public static func previewEvents(of notes: [PresetNote], in key: Key, noteDuration: Double) -> [NoteEvent] {
        let cadence = Cadence.events(in: key, noteDuration: noteDuration)
        let start = Double(cadence.count + 1) * noteDuration
        let melody = notes.map { key.tonicPitch.transposed(by: $0.semitonesAboveTonic) }
            .sorted()
            .enumerated()
            .map { index, pitch in
                NoteEvent(pitches: [pitch], start: start + Double(index) * noteDuration, duration: noteDuration)
            }
        return cadence + melody
    }

    /// The learner's sets saved as JSON, skipping any entry that is malformed, invalid, lacks the custom prefix
    /// or repeats an id. Anything other than a JSON array gives no sets.
    public static func decodeCustomSets(from data: Data) -> [NoteSet] {
        guard let entries = try? JSONDecoder().decode([StoredNoteSet].self, from: data) else { return [] }
        var noteSets: [NoteSet] = []
        for entry in entries {
            guard let noteSet = entry.noteSet, !noteSets.contains(where: { $0.id == noteSet.id }) else { continue }
            noteSets.append(noteSet)
        }
        return noteSets
    }

    /// The sets as a JSON array of id, title and notes, the shape `decodeCustomSets` reads.
    public static func encodeCustomSets(_ noteSets: [NoteSet]) throws -> Data {
        try JSONEncoder().encode(noteSets.map(StoredNoteSet.init))
    }
}

private struct StoredNoteSet: Codable {
    let noteSet: NoteSet?

    init(_ noteSet: NoteSet) {
        self.noteSet = noteSet
    }

    init(from decoder: Decoder) {
        noteSet = try? Self.decodeNoteSet(decoder)
    }

    private static func decodeNoteSet(_ decoder: Decoder) throws -> NoteSet? {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let id = try container.decode(String.self, forKey: .id)
        guard NoteSet.isCustomID(id) else { return nil }
        let notes = try container.decode([StoredNote].self, forKey: .notes)
        let presetNotes = notes.compactMap(\.presetNote)
        guard presetNotes.count == notes.count else { return nil }
        return NoteSet(id: id, title: try container.decode(String.self, forKey: .title), notes: presetNotes)
    }

    func encode(to encoder: Encoder) throws {
        guard let noteSet else { return }
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(noteSet.id, forKey: .id)
        try container.encode(noteSet.title, forKey: .title)
        try container.encode(noteSet.notes.map(StoredNote.init), forKey: .notes)
    }

    private enum CodingKeys: String, CodingKey {
        case id, title, notes
    }
}

private struct StoredNote: Codable {
    let degree: Int
    let octave: Int

    init(_ note: PresetNote) {
        degree = note.degree.rawValue
        octave = note.octave
    }

    var presetNote: PresetNote? {
        ScaleDegree(rawValue: degree).map { PresetNote($0, octave: octave) }
    }
}
