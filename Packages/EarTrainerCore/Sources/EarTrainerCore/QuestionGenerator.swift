/// Produces questions, changing to a new random key every `questionsPerKey` questions.
public struct QuestionGenerator<RNG: RandomNumberGenerator> {
    public var preset: DegreePreset
    private let questionsPerKey: Int
    private var rng: RNG
    private var key: Key?
    private var questionsInKey = 0
    private var previousDegree: ScaleDegree?

    public init(preset: DegreePreset, questionsPerKey: Int = 5, rng: RNG) {
        self.preset = preset
        self.questionsPerKey = questionsPerKey
        self.rng = rng
    }

    public mutating func next() -> Question {
        let key = currentKey()
        // Pick the degree first so a degree in two octaves (do in Do, Mi, Sol, Do) is asked
        // no more often than the others, then pick one of its octaves.
        let degree = preset.degrees.filter { $0 != previousDegree }.randomElement(using: &rng)!
        let note = preset.notes.filter { $0.degree == degree }.randomElement(using: &rng)!
        previousDegree = degree
        questionsInKey += 1
        return Question(key: key, degree: note.degree, octave: note.octave)
    }

    /// Starts afresh, as for a new session: the next question opens a full run of
    /// `questionsPerKey` questions in a new random key, and may use any degree.
    public mutating func restart() {
        key = nil
        questionsInKey = 0
        previousDegree = nil
    }

    private mutating func currentKey() -> Key {
        if let key, questionsInKey < questionsPerKey { return key }
        let newKey = Key.all.filter { $0 != key }.randomElement(using: &rng)!
        key = newKey
        questionsInKey = 0
        return newKey
    }
}

public typealias RandomQuestionGenerator = QuestionGenerator<SystemRandomNumberGenerator>

extension QuestionGenerator where RNG == SystemRandomNumberGenerator {
    public init(preset: DegreePreset, questionsPerKey: Int = 5) {
        self.init(preset: preset, questionsPerKey: questionsPerKey, rng: SystemRandomNumberGenerator())
    }
}
