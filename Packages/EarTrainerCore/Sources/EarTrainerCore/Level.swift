/// One step of a path: its notes, how they are played and when the level counts as passed.
public struct Level: Hashable, Sendable, Identifiable {
    public let id: String
    public let title: String
    /// The level's own notes, with the level's id and title.
    public let noteSet: NoteSet
    /// The notes first asked at this level, in pitch order.
    public let newNotes: [PresetNote]
    public let context: KeyContext
    public let cadenceFrequency: CadenceFrequency
    public let targetRange: KeyboardRange
    public let unlock: UnlockRule

    /// Fails unless the notes make a valid note set that contains every new note.
    public init?(id: String, title: String, notes: [PresetNote], newNotes: [PresetNote], context: KeyContext = .cadence,
                 cadenceFrequency: CadenceFrequency = .every, targetRange: KeyboardRange = .oneOctave,
                 unlock: UnlockRule = .standard) {
        guard let noteSet = NoteSet(id: id, title: title, notes: notes),
              Set(newNotes).isSubset(of: noteSet.notes) else { return nil }
        self.id = id
        self.title = title
        self.noteSet = noteSet
        self.newNotes = Set(newNotes).sorted { $0.semitonesAboveTonic < $1.semitonesAboveTonic }
        self.context = context
        self.cadenceFrequency = cadenceFrequency
        self.targetRange = targetRange
        self.unlock = unlock
    }

    /// The same identity as free practice of these notes and settings, so those sessions count too.
    public var exercise: String {
        noteSet.exerciseIdentity(context: context, cadenceFrequency: cadenceFrequency, targetRange: targetRange)
    }
}

/// An ordered list of levels.
public struct LevelPath: Hashable, Sendable, Identifiable {
    public let id: String
    public let title: String
    public let levels: [Level]
    /// Whether a level stays locked until the one before is passed.
    public let locksLevels: Bool

    public init(id: String, title: String, levels: [Level], locksLevels: Bool) {
        self.id = id
        self.title = title
        self.levels = levels
        self.locksLevels = locksLevels
    }

    public func level(id: String) -> Level? {
        levels.first { $0.id == id }
    }

    /// From the progressive exercises proposal: the tonic triad, the pentatonic degrees, the tendency tones,
    /// the chromatic degrees, then all twelve with a drone. Upper do stays in play from level 3 to level 11.
    public static let majorKeys: LevelPath = {
        let steps: [(name: String, newNotes: [PresetNote])] = [
            ("Do, Sol", [PresetNote(.one), PresetNote(.five)]), ("Mi", [PresetNote(.three)]),
            ("Upper do", [PresetNote(.one, octave: 1)]), ("Re", [PresetNote(.two)]), ("La", [PresetNote(.six)]),
            ("Fa", [PresetNote(.four)]), ("Ti", [PresetNote(.seven)]), ("Te", [PresetNote(.flatSeven)]),
            ("Me, Le", [PresetNote(.flatThree), PresetNote(.flatSix)]), ("Fi", [PresetNote(.sharpFour)]),
            ("Ra", [PresetNote(.flatTwo)]),
        ]
        var notes: [PresetNote] = []
        var levels: [Level] = []
        for (index, step) in steps.enumerated() {
            notes += step.newNotes
            levels.append(majorKeysLevel(index + 1, step.name, notes: notes, newNotes: step.newNotes))
        }
        levels.append(majorKeysLevel(12, "All twelve", notes: NoteSet.chromatic.notes, newNotes: []))
        levels.append(majorKeysLevel(13, "Drone", notes: NoteSet.chromatic.notes, newNotes: [], context: .drone))
        return LevelPath(id: "majorKeys", title: "Major keys", levels: levels, locksLevels: false)
    }()

    public static let builtIns: [LevelPath] = [majorKeys]

    private static func majorKeysLevel(_ number: Int, _ name: String, notes: [PresetNote], newNotes: [PresetNote],
                                       context: KeyContext = .cadence) -> Level {
        Level(id: "majorKeys.\(number)", title: "Level \(number) · \(name)", notes: notes, newNotes: newNotes, context: context)!
    }
}
