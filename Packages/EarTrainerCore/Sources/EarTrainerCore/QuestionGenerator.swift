/// Produces questions, changing to a new random key every `questionsPerKey` questions.
public struct QuestionGenerator<RNG: RandomNumberGenerator> {
    public var noteSet: NoteSet
    public var repeatedNotes: RepeatedNotes
    private let questionsPerKey: Int
    private var rng: RNG
    private var key: Key?
    private var questionsInKey = 0
    private var previousDegree: ScaleDegree?

    public init(noteSet: NoteSet, questionsPerKey: Int = 5, repeatedNotes: RepeatedNotes = .default, rng: RNG) {
        self.noteSet = noteSet
        self.repeatedNotes = repeatedNotes
        self.questionsPerKey = questionsPerKey
        self.rng = rng
    }

    public mutating func next() -> Question {
        let key = currentKey()
        // Pick the degree first so a degree in two octaves (do in Do, Mi, Sol, Do) is asked
        // no more often than the others, then pick one of its octaves.
        let degree = nextDegree()
        let note = noteSet.notes.filter { $0.degree == degree }.randomElement(using: &rng)!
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

    /// The degree just asked is weighted by `repeatedNotes` against each other degree. By default it
    /// is half as likely: less likely, so a repeat doesn't feel stuck, but possible, so the next
    /// degree can't be predicted from the last (with two degrees, never repeating makes the
    /// questions strictly alternate).
    private mutating func nextDegree() -> ScaleDegree {
        let degrees = noteSet.degrees
        let weights = degrees.map { $0 == previousDegree ? repeatedNotes.repeatWeight : repeatedNotes.otherWeight }
        var pick = Int.random(in: 0..<weights.reduce(0, +), using: &rng)
        for (degree, weight) in zip(degrees, weights) {
            if pick < weight { return degree }
            pick -= weight
        }
        return degrees[degrees.count - 1]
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
    public init(noteSet: NoteSet, questionsPerKey: Int = 5, repeatedNotes: RepeatedNotes = .default) {
        self.init(noteSet: noteSet, questionsPerKey: questionsPerKey, repeatedNotes: repeatedNotes, rng: SystemRandomNumberGenerator())
    }
}
