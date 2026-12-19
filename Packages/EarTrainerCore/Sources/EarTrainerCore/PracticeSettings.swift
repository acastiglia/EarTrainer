public struct PracticeSettings: Codable, Equatable, Sendable {
    public var noteSetID: String
    public var labelStyle: DegreeLabelStyle
    /// Seconds per note.
    public var noteDuration: Double
    public var context: KeyContext
    public var instrument: Instrument

    public init(noteSetID: String = NoteSet.doMiSol.id, labelStyle: DegreeLabelStyle = .solfege, noteDuration: Double = 0.6,
                context: KeyContext = .cadence, instrument: Instrument = .piano) {
        self.noteSetID = noteSetID
        self.labelStyle = labelStyle
        self.noteDuration = noteDuration
        self.context = context
        self.instrument = instrument
    }

    /// Settings saved before note sets name theirs under `preset`.
    public init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let legacy = try decoder.container(keyedBy: LegacyCodingKeys.self)
        noteSetID = try container.decodeIfPresent(String.self, forKey: .noteSetID)
            ?? legacy.decode(String.self, forKey: .preset)
        labelStyle = try container.decode(DegreeLabelStyle.self, forKey: .labelStyle)
        noteDuration = try container.decode(Double.self, forKey: .noteDuration)
        context = try container.decodeIfPresent(KeyContext.self, forKey: .context) ?? .cadence
        instrument = try container.decodeIfPresent(Instrument.self, forKey: .instrument) ?? .piano
    }

    private enum LegacyCodingKeys: String, CodingKey {
        case preset
    }

    /// The selected built-in set; Do, Mi, Sol if `noteSetID` names none. Custom sets resolve through `NoteSet.resolve(id:customSets:)`.
    public var noteSet: NoteSet {
        get { NoteSet.builtIn(id: noteSetID) ?? .doMiSol }
        set { noteSetID = newValue.id }
    }

    public static let `default` = PracticeSettings()
}
