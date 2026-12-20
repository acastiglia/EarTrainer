import XCTest
@testable import EarTrainerCore

final class QuestionGeneratorTests: XCTestCase {
    private func makeGenerator(
        noteSet: NoteSet = .diatonic, questionsPerKey: Int = 5, repeatedNotes: RepeatedNotes = .default, seed: UInt64 = 1
    ) -> QuestionGenerator<SeededRandomNumberGenerator> {
        QuestionGenerator(noteSet: noteSet, questionsPerKey: questionsPerKey, repeatedNotes: repeatedNotes, rng: SeededRandomNumberGenerator(seed: seed))
    }

    func testKeyChangesEveryQuestionsPerKey() {
        var generator = makeGenerator(questionsPerKey: 5)
        let questions = (0..<50).map { _ in generator.next() }
        for block in stride(from: 0, to: 50, by: 5) {
            let keys = Set(questions[block..<block + 5].map(\.key))
            XCTAssertEqual(keys.count, 1, "block at \(block)")
        }
    }

    func testRestartBeginsAFullRunInANewKey() {
        var generator = makeGenerator(questionsPerKey: 5)
        for _ in 0..<3 { _ = generator.next() }
        generator.restart()
        let questions = (0..<10).map { _ in generator.next() }
        XCTAssertEqual(Set(questions[0..<5].map(\.key)).count, 1)
        XCTAssertEqual(Set(questions[5..<10].map(\.key)).count, 1)
        XCTAssertNotEqual(questions[4].key, questions[5].key)
    }

    func testNewKeyNeverRepeatsPreviousTonic() {
        var generator = makeGenerator(questionsPerKey: 1)
        var previous = generator.next().key
        for _ in 0..<200 {
            let key = generator.next().key
            XCTAssertNotEqual(key, previous)
            previous = key
        }
    }

    func testDegreeRepeatsAtTheWeightOfTheRepeatedNotesSetting() {
        let cases: [(RepeatedNotes, Int, Int)] = [(.never, 0, 1), (.rarely, 1, 4), (.sometimes, 1, 2), (.anyTime, 1, 1)]
        for (repeatedNotes, repeatWeight, otherWeight) in cases {
            for (noteSet, count) in [(NoteSet.doMiSol, 3), (.diatonic, 7), (.chromatic, 12)] {
                var generator = makeGenerator(noteSet: noteSet, repeatedNotes: repeatedNotes, seed: 3)
                let degrees = (0..<20_000).map { _ in generator.next().degree }
                let repeats = zip(degrees, degrees.dropFirst()).filter { $0 == $1 }.count
                let expected = Double(repeatWeight) / Double(repeatWeight + otherWeight * (count - 1))
                XCTAssertEqual(Double(repeats) / Double(degrees.count - 1), expected, accuracy: 0.01, "\(repeatedNotes) \(noteSet.id)")
            }
        }
    }

    func testRepeatedNotesDefaultsToSometimes() {
        XCTAssertEqual(makeGenerator().repeatedNotes, .sometimes)
        XCTAssertEqual(RepeatedNotes.allCases.map(\.title), ["Never", "Rarely", "Sometimes", "Any time"])
    }

    func testEveryDegreeIsAskedEquallyOftenWhateverTheRepeatedNotesSetting() {
        for repeatedNotes in RepeatedNotes.allCases {
            var generator = makeGenerator(noteSet: .diatonic, repeatedNotes: repeatedNotes, seed: 21)
            let degrees = (0..<14_000).map { _ in generator.next().degree }
            for degree in NoteSet.diatonic.degrees {
                let share = Double(degrees.filter { $0 == degree }.count) / Double(degrees.count)
                XCTAssertEqual(share, 1.0 / 7, accuracy: 0.015, "\(repeatedNotes) \(degree)")
            }
        }
    }

    func testChangingRepeatedNotesAppliesToNextQuestion() {
        var generator = makeGenerator(noteSet: .doMiSol)
        generator.repeatedNotes = .never
        var previous = generator.next().degree
        for _ in 0..<100 {
            let degree = generator.next().degree
            XCTAssertNotEqual(degree, previous)
            previous = degree
        }
    }

    func testDoMiSolDoAsksEachDegreeEquallyOften() {
        var generator = makeGenerator(noteSet: .doMiSolDo, seed: 11)
        let questions = (0..<6_000).map { _ in generator.next() }
        for degree in NoteSet.doMiSolDo.degrees {
            let share = Double(questions.filter { $0.degree == degree }.count) / Double(questions.count)
            XCTAssertEqual(share, 1.0 / 3, accuracy: 0.03, "\(degree)")
        }
        let tonics = questions.filter { $0.degree == .one }
        let upperShare = Double(tonics.filter { $0.octave == 1 }.count) / Double(tonics.count)
        XCTAssertEqual(upperShare, 0.5, accuracy: 0.05)
    }

    func testNotesComeFromNoteSet() {
        for noteSet in NoteSet.builtIns {
            var generator = makeGenerator(noteSet: noteSet, seed: 5)
            for _ in 0..<100 {
                XCTAssertTrue(noteSet.notes.contains(note(of: generator.next())))
            }
        }
    }

    func testDoMiSolDoAsksForTheUpperDo() {
        var generator = makeGenerator(noteSet: .doMiSolDo, seed: 9)
        let questions = (0..<100).map { _ in generator.next() }
        let upper = questions.filter { $0.octave == 1 }
        XCTAssertFalse(upper.isEmpty)
        for question in upper {
            XCTAssertEqual(question.degree, .one)
            XCTAssertEqual(question.target, question.key.pitch(of: .one).transposed(by: 12))
        }
    }

    func testTendencyToneSetAsksOnlyItsFiveDegrees() {
        var generator = makeGenerator(noteSet: .doMiSolFaTi, seed: 13)
        let questions = (0..<200).map { _ in generator.next() }
        XCTAssertEqual(Set(questions.map(\.degree)), [.one, .three, .four, .five, .seven])
        XCTAssertTrue(questions.allSatisfy { $0.octave == 0 })
    }

    func testTwoDegreeSetDoesNotSimplyAlternate() {
        let noteSet = NoteSet(id: "custom", title: "Ti, Re", notes: [PresetNote(.seven), PresetNote(.two, octave: 1)])!
        var generator = makeGenerator(noteSet: noteSet, seed: 7)
        let degrees = (0..<6_000).map { _ in generator.next().degree }
        XCTAssertEqual(Set(degrees), [.seven, .two])
        let repeats = zip(degrees, degrees.dropFirst()).filter { $0 == $1 }.count
        XCTAssertEqual(Double(repeats) / Double(degrees.count - 1), 1.0 / 3, accuracy: 0.02)
    }

    private func note(of question: Question) -> PresetNote {
        PresetNote(question.degree, octave: question.octave)
    }

    func testChangingNoteSetAppliesToNextQuestion() {
        var generator = makeGenerator(noteSet: .chromatic)
        _ = generator.next()
        generator.noteSet = .doMiSol
        for _ in 0..<50 {
            XCTAssertTrue(NoteSet.doMiSol.degrees.contains(generator.next().degree))
        }
    }

    func testSeededGeneratorIsDeterministic() {
        var a = makeGenerator(seed: 42)
        var b = makeGenerator(seed: 42)
        for _ in 0..<20 {
            let qa = a.next(), qb = b.next()
            XCTAssertEqual(qa.key, qb.key)
            XCTAssertEqual(qa.degree, qb.degree)
        }
    }

    func testSystemGeneratorProducesQuestions() {
        var generator = RandomQuestionGenerator(noteSet: .doMiSol)
        XCTAssertTrue(NoteSet.doMiSol.degrees.contains(generator.next().degree))
    }
}
