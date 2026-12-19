/// The notes an exercise asks for, sorted by pitch above the tonic and without duplicates.
public struct NoteSet: Hashable, Sendable, Identifiable {
    public let id: String
    public let title: String
    public let notes: [PresetNote]
    /// The distinct scale degrees of `notes`, in ascending order.
    public let degrees: [ScaleDegree]

    /// Fails unless the notes cover at least two distinct degrees, all in octave 0 or 1.
    public init?(id: String, title: String, notes: [PresetNote]) {
        guard notes.allSatisfy({ Self.octaves.contains($0.octave) }) else { return nil }
        let degrees = Set(notes.map(\.degree)).sorted { $0.semitones < $1.semitones }
        guard degrees.count >= 2 else { return nil }
        self.id = id
        self.title = title
        self.notes = Set(notes).sorted { $0.semitonesAboveTonic < $1.semitonesAboveTonic }
        self.degrees = degrees
    }

    private static let octaves = 0...1

    public static let doMiSol = builtIn("doMiSol", "Do, Mi, Sol", [.one, .three, .five])
    public static let doMiSolDo = NoteSet(id: "doMiSolDo", title: "Do, Mi, Sol, Do",
                                          notes: [PresetNote(.one), PresetNote(.three), PresetNote(.five), PresetNote(.one, octave: 1)])!
    public static let doMiSolFaTi = builtIn("doMiSolFaTi", "Do, Mi, Sol + Fa, Ti", [.one, .three, .four, .five, .seven])
    public static let doReMiFa = builtIn("doReMiFa", "Do, Re, Mi, Fa", [.one, .two, .three, .four])
    public static let solLaTiDo = builtIn("solLaTiDo", "Sol, La, Ti, Do", [.one, .five, .six, .seven])
    public static let diatonic = builtIn("diatonic", "Diatonic", ScaleDegree.diatonic)
    public static let chromatic = builtIn("chromatic", "Chromatic", ScaleDegree.allCases)

    /// The note sets that come with the app, in the order pickers list them.
    public static let builtIns: [NoteSet] = [doMiSol, doMiSolDo, doMiSolFaTi, doReMiFa, solLaTiDo, diatonic, chromatic]

    public static func builtIn(id: String) -> NoteSet? {
        builtIns.first { $0.id == id }
    }

    private static func builtIn(_ id: String, _ title: String, _ degrees: [ScaleDegree]) -> NoteSet {
        NoteSet(id: id, title: title, notes: degrees.map { PresetNote($0) })!
    }
}

extension PresetNote {
    var semitonesAboveTonic: Int { octave * 12 + degree.semitones }
}
