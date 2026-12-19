/// Produces questions, changing to a new random key every `questionsPerKey` questions.
public struct QuestionGenerator<RNG: RandomNumberGenerator> {
    public var preset: DegreePreset
    private let questionsPerKey: Int
    private var rng: RNG
    private var key: Key?
    private var questionsInKey = 0
    private var previousNote: PresetNote?

    public init(preset: DegreePreset, questionsPerKey: Int = 5, rng: RNG) {
        self.preset = preset
        self.questionsPerKey = questionsPerKey
        self.rng = rng
    }

    public mutating func next() -> Question {
        let key = currentKey()
        let note = preset.notes.filter { $0 != previousNote }.randomElement(using: &rng)!
        previousNote = note
        questionsInKey += 1
        return Question(key: key, degree: note.degree, octave: note.octave)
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
