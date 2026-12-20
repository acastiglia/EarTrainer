@testable import EarTrainerCore

/// Hand-built sessions of a level's exercise for the unlock tests and fixture.
enum LevelSessions {
    /// Answers to one degree: the wrong ones first, each answered as the degree a semitone up.
    static func answers(_ degree: ScaleDegree, correct: Int, wrong: Int = 0) -> [AnswerRecord] {
        let mistaken = ScaleDegree(rawValue: (degree.rawValue + 1) % 12)!
        return (0..<(wrong + correct)).map { index in
            AnswerRecord(key: Key(tonic: index % 12), degree: degree, answered: index < wrong ? mistaken : degree)
        }
    }

    /// `count` answers going round the level's notes, the first `wrong` of them wrong.
    static func answers(for level: Level, count: Int, wrong: Int = 0) -> [AnswerRecord] {
        let notes = level.noteSet.notes
        return (0..<count).map { index in
            let note = notes[index % notes.count]
            let answered = index < wrong ? ScaleDegree(rawValue: (note.degree.rawValue + 1) % 12)! : note.degree
            return AnswerRecord(key: Key(tonic: index % 12), degree: note.degree, octave: note.octave, answered: answered)
        }
    }

    /// A session of the level's exercise started at `startedAt`, an ISO 8601 time.
    static func session(_ id: String, _ level: Level, startedAt: String, answers: [AnswerRecord],
                        context: KeyContext? = nil) -> SessionRecord {
        let context = context ?? level.context
        let exercise = level.noteSet.exerciseIdentity(context: context, cadenceFrequency: level.cadenceFrequency,
                                                      targetRange: level.targetRange)
        let settings = SessionRecord.Settings(noteSet: .init(level.noteSet), context: context, questionCount: answers.count,
                                              level: level.id)
        return SessionRecord(id: id, startedAt: startedAt, endedAt: startedAt, exercise: exercise, settings: settings,
                             answers: answers, endedEarly: false)
    }
}
