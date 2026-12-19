/// One answered question of a recorded session.
public struct AnswerRecord: Codable, Equatable, Sendable {
    public let key: Key
    public let degree: ScaleDegree
    public let octave: Int
    public let answered: ScaleDegree
    /// How often the note, the context or the arpeggio was replayed before answering.
    public let replays: Int
    /// From the end of the prompt to the answer, rounded to 0.1 s.
    public let seconds: Double

    public init(key: Key, degree: ScaleDegree, octave: Int = 0, answered: ScaleDegree, replays: Int = 0, seconds: Double = 0) {
        self.key = key
        self.degree = degree
        self.octave = octave
        self.answered = answered
        self.replays = replays
        self.seconds = seconds
    }

    public var isCorrect: Bool { degree == answered }

    private enum CodingKeys: String, CodingKey {
        case key, degree, octave, answered, replays, seconds
    }

    public init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let tonic = try container.decode(Int.self, forKey: .key)
        guard (0..<12).contains(tonic) else {
            throw DecodingError.dataCorruptedError(forKey: .key, in: container, debugDescription: "Invalid key \(tonic)")
        }
        key = Key(tonic: tonic)
        degree = try container.decode(ScaleDegree.self, forKey: .degree)
        octave = try container.decode(Int.self, forKey: .octave)
        answered = try container.decode(ScaleDegree.self, forKey: .answered)
        replays = try container.decode(Int.self, forKey: .replays)
        seconds = try container.decode(Double.self, forKey: .seconds)
    }

    public func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(key.tonic, forKey: .key)
        try container.encode(degree, forKey: .degree)
        try container.encode(octave, forKey: .octave)
        try container.encode(answered, forKey: .answered)
        try container.encode(replays, forKey: .replays)
        try container.encode(seconds, forKey: .seconds)
    }
}

/// A finished practice session: its exercise, the settings it was practised with and every answer, in order.
public struct SessionRecord: Codable, Equatable, Sendable {
    /// The note set as it was during the session, so a later edit or deletion doesn't lose it.
    public struct NoteSetSnapshot: Codable, Equatable, Sendable {
        public let id: String
        public let title: String
        public let notes: [PresetNote]

        public init(id: String, title: String, notes: [PresetNote]) {
            self.id = id
            self.title = title
            self.notes = notes
        }

        public init(_ noteSet: NoteSet) {
            self.init(id: noteSet.id, title: noteSet.title, notes: noteSet.notes)
        }

        private enum CodingKeys: String, CodingKey {
            case id, title, notes
        }

        private struct Note: Codable {
            let degree: ScaleDegree
            let octave: Int
        }

        public init(from decoder: Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            id = try container.decode(String.self, forKey: .id)
            title = try container.decode(String.self, forKey: .title)
            notes = try container.decode([Note].self, forKey: .notes).map { PresetNote($0.degree, octave: $0.octave) }
        }

        public func encode(to encoder: Encoder) throws {
            var container = encoder.container(keyedBy: CodingKeys.self)
            try container.encode(id, forKey: .id)
            try container.encode(title, forKey: .title)
            try container.encode(notes.map { Note(degree: $0.degree, octave: $0.octave) }, forKey: .notes)
        }
    }

    public struct Settings: Codable, Equatable, Sendable {
        public let noteSet: NoteSetSnapshot
        public let context: KeyContext
        public let cadenceFrequency: CadenceFrequency
        /// The keyboard shown during the session.
        public let keyboardRange: KeyboardRange
        /// The tonic of the practice key; nil for a random key.
        public let practiceKey: Int?
        /// Nil for an unlimited session.
        public let questionCount: Int?
        public let playKeyArpeggio: Bool
        /// The path level practised, if any.
        public let level: String?

        public init(noteSet: NoteSetSnapshot, context: KeyContext, cadenceFrequency: CadenceFrequency = .every,
                    keyboardRange: KeyboardRange = .oneOctave, practiceKey: Int? = nil, questionCount: Int? = nil,
                    playKeyArpeggio: Bool = false, level: String? = nil) {
            self.noteSet = noteSet
            self.context = context
            self.cadenceFrequency = cadenceFrequency
            self.keyboardRange = keyboardRange
            self.practiceKey = practiceKey
            self.questionCount = questionCount
            self.playKeyArpeggio = playKeyArpeggio
            self.level = level
        }
    }

    public let id: String
    /// ISO 8601.
    public let startedAt: String
    /// ISO 8601.
    public let endedAt: String
    /// The exercise identity, see `NoteSet.exerciseIdentity`.
    public let exercise: String
    public let settings: Settings
    public let answers: [AnswerRecord]
    public let endedEarly: Bool

    public init(id: String, startedAt: String, endedAt: String, exercise: String, settings: Settings,
                answers: [AnswerRecord], endedEarly: Bool) {
        self.id = id
        self.startedAt = startedAt
        self.endedAt = endedAt
        self.exercise = exercise
        self.settings = settings
        self.answers = answers
        self.endedEarly = endedEarly
    }

    public var correctCount: Int { answers.filter(\.isCorrect).count }

    /// Nil when nothing was answered.
    public var accuracy: Double? {
        answers.isEmpty ? nil : Double(correctCount) / Double(answers.count)
    }
}
