import XCTest
@testable import EarTrainerCore

final class QuestionGeneratorTests: XCTestCase {
    private func makeGenerator(
        preset: DegreePreset = .diatonic, questionsPerKey: Int = 5, seed: UInt64 = 1
    ) -> QuestionGenerator<SeededRandomNumberGenerator> {
        QuestionGenerator(preset: preset, questionsPerKey: questionsPerKey, rng: SeededRandomNumberGenerator(seed: seed))
    }

    func testKeyChangesEveryQuestionsPerKey() {
        var generator = makeGenerator(questionsPerKey: 5)
        let questions = (0..<50).map { _ in generator.next() }
        for block in stride(from: 0, to: 50, by: 5) {
            let keys = Set(questions[block..<block + 5].map(\.key))
            XCTAssertEqual(keys.count, 1, "block at \(block)")
        }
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

    func testNoteNeverRepeatsInARow() {
        for preset in DegreePreset.allCases {
            var generator = makeGenerator(preset: preset, seed: 3)
            var previous = note(of: generator.next())
            for _ in 0..<200 {
                let current = note(of: generator.next())
                XCTAssertNotEqual(current, previous)
                previous = current
            }
        }
    }

    func testNotesComeFromPreset() {
        for preset in DegreePreset.allCases {
            var generator = makeGenerator(preset: preset, seed: 5)
            for _ in 0..<100 {
                XCTAssertTrue(preset.notes.contains(note(of: generator.next())))
            }
        }
    }

    func testDoMiSolDoAsksForTheUpperDo() {
        var generator = makeGenerator(preset: .doMiSolDo, seed: 9)
        let questions = (0..<100).map { _ in generator.next() }
        let upper = questions.filter { $0.octave == 1 }
        XCTAssertFalse(upper.isEmpty)
        for question in upper {
            XCTAssertEqual(question.degree, .one)
            XCTAssertEqual(question.target, question.key.pitch(of: .one).transposed(by: 12))
        }
    }

    private func note(of question: Question) -> PresetNote {
        PresetNote(question.degree, octave: question.octave)
    }

    func testChangingPresetAppliesToNextQuestion() {
        var generator = makeGenerator(preset: .chromatic)
        _ = generator.next()
        generator.preset = .doMiSol
        for _ in 0..<50 {
            XCTAssertTrue(DegreePreset.doMiSol.degrees.contains(generator.next().degree))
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
        var generator = RandomQuestionGenerator(preset: .doMiSol)
        XCTAssertTrue(DegreePreset.doMiSol.degrees.contains(generator.next().degree))
    }
}
