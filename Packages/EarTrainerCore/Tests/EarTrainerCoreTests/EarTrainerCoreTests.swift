import XCTest
@testable import EarTrainerCore

final class PitchTests: XCTestCase {
    func testNamesAndOctaves() {
        XCTAssertEqual(Pitch.middleC.name, "C4")
        XCTAssertEqual(Pitch(midi: 66).name, "F♯4")
        XCTAssertEqual(Pitch(midi: 47).name, "B2")
        XCTAssertEqual(Pitch(midi: 0).name, "C-1")
    }

    func testFrequency() {
        XCTAssertEqual(Pitch.a4.frequency(), 440, accuracy: 1e-9)
        XCTAssertEqual(Pitch(midi: 81).frequency(), 880, accuracy: 1e-9)
        XCTAssertEqual(Pitch.middleC.frequency(), 261.6256, accuracy: 1e-4)
        XCTAssertEqual(Pitch.a4.frequency(concertA: 442), 442, accuracy: 1e-9)
    }
}

final class TheoryTests: XCTestCase {
    func testIntervalsCoverOneOctave() {
        XCTAssertEqual(Interval.allCases.map(\.semitones), Array(1...12))
    }

    func testScalesSpanAnOctaveAscending() {
        for scale in ScaleType.allCases {
            XCTAssertEqual(scale.offsets.first, 0, scale.name)
            XCTAssertEqual(scale.offsets.last, 12, scale.name)
            XCTAssertEqual(scale.offsets, scale.offsets.sorted(), scale.name)
        }
    }

    func testHeptatonicScalesHaveSevenNotes() {
        let heptatonic: [ScaleType] = [.major, .naturalMinor, .harmonicMinor, .melodicMinor,
                                       .dorian, .phrygian, .lydian, .mixolydian, .locrian]
        for scale in heptatonic {
            XCTAssertEqual(scale.offsets.count, 8, scale.name)
        }
    }

    func testChordsStartOnRoot() {
        for chord in ChordQuality.allCases {
            XCTAssertEqual(chord.offsets.first, 0, chord.name)
        }
    }

    func testAnswerIdsAreUnique() {
        let ids = Interval.allCases.map { Answer($0, kind: .intervals).id }
            + ChordQuality.allCases.map { Answer($0, kind: .chords).id }
            + ScaleType.allCases.map { Answer($0, kind: .scales).id }
        XCTAssertEqual(Set(ids).count, ids.count)
    }
}

final class QuestionGeneratorTests: XCTestCase {
    func testQuestionsRespectSettings() {
        var settings = ExerciseSettings()
        settings.intervals = [.perfectFourth, .perfectFifth]
        settings.intervalStyles = [.harmonic]
        settings.rootRange = 60...62
        var generator = QuestionGenerator(settings: settings, rng: SeededRandomNumberGenerator(seed: 1))

        for _ in 0..<100 {
            let question = generator.next(.intervals)
            XCTAssertEqual(question.choices.map(\.shortName), ["P4", "P5"])
            XCTAssertTrue(question.choices.contains(question.correctAnswer))
            XCTAssertEqual(question.style, .harmonic)
            XCTAssertEqual(question.events.count, 1)
            XCTAssertTrue((60...62).contains(question.root.midi))
        }
    }

    func testPlayedPitchesMatchCorrectAnswer() {
        var generator = QuestionGenerator(settings: .default, rng: SeededRandomNumberGenerator(seed: 7))
        for kind in ExerciseKind.allCases {
            for _ in 0..<50 {
                let question = generator.next(kind)
                let played = question.events.flatMap(\.pitches).map { $0.midi - question.root.midi }
                let expected: [Int] = switch kind {
                case .intervals: Interval.allCases.first { Answer($0, kind: kind) == question.correctAnswer }!.offsets
                case .chords: ChordQuality.allCases.first { Answer($0, kind: kind) == question.correctAnswer }!.offsets
                case .scales: ScaleType.allCases.first { Answer($0, kind: kind) == question.correctAnswer }!.offsets
                }
                XCTAssertEqual(played.sorted(), expected.sorted())
            }
        }
    }

    func testScalesNeverPlayHarmonically() {
        var settings = ExerciseSettings()
        settings.scaleStyles = [.harmonic]
        var generator = QuestionGenerator(settings: settings, rng: SeededRandomNumberGenerator(seed: 3))
        for _ in 0..<20 {
            XCTAssertNotEqual(generator.next(.scales).style, .harmonic)
        }
    }

    func testFallsBackToAllChoicesWhenTooFewEnabled() {
        var settings = ExerciseSettings()
        settings.chords = [.major]
        var generator = QuestionGenerator(settings: settings, rng: SeededRandomNumberGenerator(seed: 5))
        XCTAssertEqual(generator.next(.chords).choices.count, ChordQuality.allCases.count)
    }

    func testDescendingPlaysHighestNoteFirst() {
        let pitches = [Pitch(midi: 60), Pitch(midi: 67)]
        let events = QuestionGenerator<SeededRandomNumberGenerator>.events(for: pitches, style: .descending, noteDuration: 0.5)
        XCTAssertEqual(events.map(\.pitches), [[Pitch(midi: 67)], [Pitch(midi: 60)]])
        XCTAssertEqual(events.map(\.start), [0, 0.5])
    }

    func testSeededGeneratorIsDeterministic() {
        var a = QuestionGenerator(settings: .default, rng: SeededRandomNumberGenerator(seed: 42))
        var b = QuestionGenerator(settings: .default, rng: SeededRandomNumberGenerator(seed: 42))
        for _ in 0..<20 {
            let qa = a.next(.chords), qb = b.next(.chords)
            XCTAssertEqual(qa.correctAnswer, qb.correctAnswer)
            XCTAssertEqual(qa.events, qb.events)
        }
    }
}

final class StatisticsTests: XCTestCase {
    func testSessionScoreTracksStreaks() {
        var score = SessionScore()
        XCTAssertNil(score.accuracy)
        [true, true, false, true, true, true].forEach { score.record(correct: $0) }
        XCTAssertEqual(score.answered, 6)
        XCTAssertEqual(score.correct, 5)
        XCTAssertEqual(score.streak, 3)
        XCTAssertEqual(score.bestStreak, 3)
        XCTAssertEqual(score.accuracy!, 5.0 / 6.0, accuracy: 1e-9)
    }

    func testStatisticsRecordsConfusionsAndRoundTrips() throws {
        var settings = ExerciseSettings()
        settings.intervals = [.perfectFourth, .perfectFifth]
        var generator = QuestionGenerator(settings: settings, rng: SeededRandomNumberGenerator(seed: 9))
        var stats = Statistics()

        for _ in 0..<10 {
            let question = generator.next(.intervals)
            let wrong = question.choices.first { $0 != question.correctAnswer }!
            stats.record(question: question, given: wrong)
        }
        let fourth = Answer(Interval.perfectFourth, kind: .intervals)
        let fifth = Answer(Interval.perfectFifth, kind: .intervals)
        XCTAssertEqual(stats.record(for: fourth).attempts + stats.record(for: fifth).attempts, 10)
        XCTAssertEqual(stats.record(for: fourth).correct, 0)
        XCTAssertEqual(stats.record(for: fourth).confusions[fifth.id], stats.record(for: fourth).attempts)

        let decoded = try JSONDecoder().decode(Statistics.self, from: JSONEncoder().encode(stats))
        XCTAssertEqual(decoded, stats)
    }

    func testWeakestOrdersByAccuracy() {
        var stats = Statistics()
        let settings = ExerciseSettings(intervals: [.minorThird, .majorThird])
        var generator = QuestionGenerator(settings: settings, rng: SeededRandomNumberGenerator(seed: 11))
        for _ in 0..<40 {
            let q = generator.next(.intervals)
            // Always get minor thirds right, major thirds wrong.
            let given = q.correctAnswer.id.hasSuffix("minorThird") ? q.correctAnswer : q.choices.first { $0 != q.correctAnswer }!
            stats.record(question: q, given: given)
        }
        let answers = settings.enabledAnswers(for: .intervals)
        XCTAssertEqual(stats.weakest(among: answers).map(\.shortName), ["M3", "m3"])
    }

    func testSettingsRoundTrip() throws {
        let settings = ExerciseSettings(chords: [.major, .dominantSeventh], rootRange: 40...50)
        let decoded = try JSONDecoder().decode(ExerciseSettings.self, from: JSONEncoder().encode(settings))
        XCTAssertEqual(decoded, settings)
    }
}

final class ToneRendererTests: XCTestCase {
    func testLengthCoversEventsPlusRelease() {
        let renderer = ToneRenderer(sampleRate: 8_000)
        let events = [NoteEvent(pitches: [.a4], start: 0, duration: 0.5),
                      NoteEvent(pitches: [.middleC], start: 0.5, duration: 0.5)]
        let samples = renderer.render(events)
        XCTAssertEqual(samples.count, Int(((1.0 + renderer.release) * 8_000).rounded(.up)))
    }

    func testOutputIsNormalisedToPeak() {
        let renderer = ToneRenderer(sampleRate: 8_000)
        let chord = [NoteEvent(pitches: [60, 64, 67, 71].map(Pitch.init(midi:)), start: 0, duration: 1)]
        let samples = renderer.render(chord)
        let maxAmplitude = samples.map(abs).max()!
        XCTAssertEqual(maxAmplitude, renderer.peak, accuracy: 1e-5)
        XCTAssertEqual(samples.last!, 0, accuracy: 1e-3, "note should be released by the end")
    }

    func testEmptyInputRendersSilence() {
        let samples = ToneRenderer(sampleRate: 8_000).render([])
        XCTAssertTrue(samples.allSatisfy { $0 == 0 })
    }
}
