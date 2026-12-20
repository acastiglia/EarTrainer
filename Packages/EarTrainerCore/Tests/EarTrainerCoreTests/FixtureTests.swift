import Foundation
import XCTest
@testable import EarTrainerCore

final class FixtureTests: XCTestCase {
    func testKeysFixture() throws {
        let keys = Key.all.map { key in
            KeyFixture(tonic: key.tonic,
                       name: key.name,
                       noteNames: ScaleDegree.allCases.map(key.noteName(of:)))
        }
        try checkFixture(named: "keys", expected: keys)
    }

    func testQuestionsFixture() throws {
        let notes = ScaleDegree.allCases.map { PresetNote($0) } + [PresetNote(.one, octave: 1)]
        let questions = Key.all.flatMap { key in
            notes.map { note in
                let question = Question(key: key, degree: note.degree, octave: note.octave)
                return QuestionFixture(tonic: key.tonic,
                                       degree: note.degree.rawValue,
                                       octave: note.octave,
                                       target: question.target.midi,
                                       resolution: question.resolution.map(\.midi))
            }
        }
        try checkFixture(named: "questions", expected: questions)
    }

    func testEventsFixture() throws {
        let noteDuration = 0.6
        let events = (0..<12).map { index in
            let question = Question(key: Key(tonic: index), degree: ScaleDegree(rawValue: index)!)
            return EventsFixture(tonic: index,
                                 degree: index,
                                 noteDuration: noteDuration,
                                 cadence: eventLists(for: question, context: .cadence, noteDuration: noteDuration),
                                 drone: eventLists(for: question, context: .drone, noteDuration: noteDuration))
        }
        try checkFixture(named: "events", expected: events)
    }

    func testArpeggiosFixture() throws {
        let noteDuration = 0.6
        let arpeggios = Key.all.map { key in
            ArpeggioFixture(tonic: key.tonic,
                            noteDuration: noteDuration,
                            events: Arpeggio.events(in: key, noteDuration: noteDuration).map(EventFixture.init))
        }
        try checkFixture(named: "arpeggios", expected: arpeggios)
    }

    func testRandomFixture() throws {
        let seeds: [UInt64] = [0, 1, 42, .max]
        let sequences = seeds.map { seed in
            var generator = SeededRandomNumberGenerator(seed: seed)
            return RandomFixture(seed: String(seed),
                                 outputs: (0..<5).map { _ in String(generator.next()) })
        }
        try checkFixture(named: "random", expected: sequences)
    }

    func testRenderFixture() throws {
        let events = [
            NoteEvent(pitches: [Pitch(midi: 48)], start: 0, duration: 0.8, level: 0.35, isSustained: true),
            NoteEvent(pitches: [Pitch(midi: 60), Pitch(midi: 64), Pitch(midi: 67)], start: 0, duration: 0.4, level: 0.35),
            NoteEvent(pitches: [Pitch(midi: 72)], start: 0.4, duration: 0.4),
        ]
        try checkFixture(named: "render", expected: RenderFixture(events: events, samples: ToneRenderer().render(events)))
    }

    func testPianoRenderFixture() throws {
        let notes = [
            SineNoteFixture(pitch: 57, sampleRate: 22_050, seconds: 1.5, silence: 0.01, decay: 2),
            SineNoteFixture(pitch: 72, sampleRate: 32_000, seconds: 1, silence: 0, decay: 3),
        ]
        let events = [
            NoteEvent(pitches: [Pitch(midi: 48)], start: 0, duration: 0.8, level: 0.35, isSustained: true),
            NoteEvent(pitches: [Pitch(midi: 60), Pitch(midi: 64), Pitch(midi: 67)], start: 0, duration: 0.4, level: 0.35),
            NoteEvent(pitches: [Pitch(midi: 50), Pitch(midi: 76)], start: 0.4, duration: 0.4),
        ]
        let samples = PianoRenderer(samples: PianoSamples(notes.map(\.recordedNote))).render(events)
        try checkFixture(named: "piano-render",
                         expected: PianoRenderFixture(notes: notes, render: RenderFixture(events: events, samples: samples)))
    }

    func testNoteSetsFixture() throws {
        let cases: [[PresetNote]] = [
            [PresetNote(.two, octave: 1), PresetNote(.seven), PresetNote(.one, octave: 1), PresetNote(.three)],
            [PresetNote(.five), PresetNote(.one), PresetNote(.five)],
            [PresetNote(.one), PresetNote(.one, octave: 1)],
            [PresetNote(.one), PresetNote(.three, octave: 2)],
            [PresetNote(.one), PresetNote(.three, octave: -1)],
            [],
        ]
        let exercises = NoteSet.builtIns.flatMap { noteSet in
            KeyContext.allCases.flatMap { context in
                KeyboardRange.allCases.map { range in
                    ExerciseFixture(noteSet: noteSet.id, context: context.rawValue, cadenceFrequency: CadenceFrequency.every.rawValue,
                                    targetRange: range.rawValue,
                                    identity: noteSet.exerciseIdentity(context: context, cadenceFrequency: .every, targetRange: range))
                }
            }
        }
        let fixture = NoteSetsFixture(
            builtIns: NoteSet.builtIns.map(NoteSetFixture.init),
            normalization: cases.map { notes in
                NormalizationFixture(notes: notes.map(NoteFixture.init),
                                     normalized: NoteSet(id: "case", title: "Case", notes: notes)?.notes.map(NoteFixture.init))
            },
            exercises: exercises)
        try checkFixture(named: "note-sets", expected: fixture)
    }

    func testCustomNoteSetsFixture() throws {
        let triad = #"[{"degree": 0, "octave": 0}, {"degree": 4, "octave": 0}, {"degree": 7, "octave": 0}]"#
        let stored = [
            "",
            "{not json",
            "null",
            #"{"id": "custom-1", "title": "Triad", "notes": \#(triad)}"#,
            "[]",
            #"[{"id": "custom-1", "title": "Triad", "notes": \#(triad)}, {"id": "custom-2", "title": "", "notes": [{"degree": 2, "octave": 1}, {"degree": 0, "octave": 0}, {"degree": 2, "octave": 1}], "extra": true}]"#,
            #"""
            [null, 1, "custom-1",
             {"id": 1, "title": "Numeric id", "notes": \#(triad)},
             {"id": "doMiSol", "title": "Built-in id", "notes": \#(triad)},
             {"id": "mine", "title": "No prefix", "notes": \#(triad)},
             {"id": "custom-1", "notes": \#(triad)},
             {"id": "custom-1", "title": 3, "notes": \#(triad)},
             {"id": "custom-1", "title": "No notes"},
             {"id": "custom-1", "title": "Notes not a list", "notes": {}},
             {"id": "custom-1", "title": "One degree", "notes": [{"degree": 0, "octave": 0}, {"degree": 0, "octave": 1}]},
             {"id": "custom-1", "title": "Octave two", "notes": [{"degree": 0, "octave": 0}, {"degree": 4, "octave": 2}]},
             {"id": "custom-1", "title": "Degree 12", "notes": [{"degree": 0, "octave": 0}, {"degree": 12, "octave": 0}]},
             {"id": "custom-1", "title": "Negative degree", "notes": [{"degree": 0, "octave": 0}, {"degree": -1, "octave": 0}]},
             {"id": "custom-1", "title": "Fractional degree", "notes": [{"degree": 0, "octave": 0}, {"degree": 4.5, "octave": 0}]},
             {"id": "custom-1", "title": "Text degree", "notes": [{"degree": 0, "octave": 0}, {"degree": "4", "octave": 0}]},
             {"id": "custom-1", "title": "Missing octave", "notes": [{"degree": 0, "octave": 0}, {"degree": 4}]},
             {"id": "custom-3", "title": "Valid", "notes": [{"degree": 11, "octave": 0}, {"degree": 5, "octave": 0}]},
             {"id": "custom-3", "title": "Repeated id", "notes": \#(triad)}]
            """#,
        ]
        let customSets = NoteSet.decodeCustomSets(from: Data(stored[5].utf8))
        let noteCases: [[PresetNote]] = [
            [PresetNote(.seven), PresetNote(.three), PresetNote(.four)],
            [PresetNote(.one, octave: 1), PresetNote(.five), PresetNote(.one)],
            [PresetNote(.one), PresetNote(.two, octave: 1)],
            [PresetNote(.one), PresetNote(.one, octave: 1), PresetNote(.seven, octave: 1)],
            [PresetNote(.sharpFour), PresetNote(.flatTwo, octave: 1), PresetNote(.flatSix)],
            [PresetNote(.five)],
            [],
        ]
        let fixture = CustomNoteSetsFixture(
            decoding: stored.map { json in
                DecodingFixture(stored: json, decoded: NoteSet.decodeCustomSets(from: Data(json.utf8)).map(NoteSetFixture.init))
            },
            resolution: ResolutionFixture(
                customSets: customSets.map(NoteSetFixture.init),
                cases: ["doMiSol", "chromatic", "custom-1", "custom-2", "custom-3", "nope", ""].map { id in
                    ResolutionCaseFixture(id: id, resolved: NoteSet.resolve(id: id, customSets: customSets).id)
                }),
            notes: noteCases.map { notes in
                let noteSet = NoteSet(id: "custom-case", title: "", notes: notes)
                return NotesFixture(notes: notes.map(NoteFixture.init),
                                    defaultTitle: NoteSet.defaultTitle(for: notes),
                                    practiceKeyboardRanges: noteSet.map { noteSet in
                                        KeyboardRange.allCases.map { noteSet.practiceKeyboardRange(setting: $0).rawValue }
                                    })
            },
            keyboards: Key.all.flatMap { key in
                KeyboardRange.allCases.map { range in
                    let pitches = Keyboard.pitches(range, in: key)
                    return KeyboardFixture(tonic: key.tonic, range: range.rawValue, lowest: pitches.lowerBound, highest: pitches.upperBound)
                }
            },
            previews: [0, 3, 11].map { tonic in
                let notes = noteCases[2] + noteCases[0]
                return PreviewFixture(tonic: tonic, noteDuration: 0.5, notes: notes.map(NoteFixture.init),
                                      events: NoteSet.previewEvents(of: notes, in: Key(tonic: tonic), noteDuration: 0.5)
                                          .map(EventFixture.init))
            })
        try checkFixture(named: "custom-note-sets", expected: fixture)
    }

    func testSessionHistoryFixture() throws {
        let history = SessionHistory(records: SessionHistoryFixture.sampleRecords())
        let exercises = SessionHistoryFixture.exercises
        let fixture = SessionHistoryFixture(
            records: history.records,
            sessions: exercises.map { ExerciseSessionsFixture(exercise: $0, ids: history.sessions(for: $0).map(\.id)) },
            comparisons: history.records.map { ComparisonFixture(sessionID: $0.id, comparison: history.comparison(for: $0)) },
            movedDegrees: exercises.map { MovedDegreesFixture(exercise: $0, moved: history.movedDegrees(for: $0)) },
            trends: exercises.map { TrendFixture(exercise: $0, points: history.trend(for: $0)) })
        try checkFixture(named: "session-history", expected: fixture)
    }

    func testLevelsFixture() throws {
        let path = LevelPath.majorKeys
        let fixture = LevelsFixture(
            path: PathFixture(path),
            windowLimits: WindowLimitsFixture(minimumSessionAnswers: UnlockRule.minimumSessionAnswers,
                                              windowAnswers: UnlockRule.windowAnswers,
                                              maximumWindowSessions: UnlockRule.maximumWindowSessions),
            histories: LevelsFixture.histories.map { HistoryFixture(name: $0.key, records: $0.value) }.sorted { $0.name < $1.name },
            evaluations: LevelsFixture.evaluationCases.map { $0.evaluated() },
            progressions: LevelsFixture.progressionCases.map { $0.replayed(on: path) })
        try checkFixture(named: "levels", expected: fixture)
    }

    private func eventLists(for question: Question, context: KeyContext, noteDuration: Double) -> EventListsFixture {
        EventListsFixture(
            context: question.contextEvents(context, noteDuration: noteDuration).map(EventFixture.init),
            target: question.targetEvents(context: context, noteDuration: noteDuration).map(EventFixture.init),
            prompt: question.promptEvents(context: context, noteDuration: noteDuration).map(EventFixture.init),
            promptWithArpeggio: question.promptEvents(context: context, noteDuration: noteDuration, withArpeggio: true)
                .map(EventFixture.init),
            resolution: question.resolutionEvents(context: context, noteDuration: noteDuration).map(EventFixture.init))
    }

    private func checkFixture(named name: String, expected: some Encodable, file: StaticString = #filePath, line: UInt = #line) throws {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]
        let data = try encoder.encode(expected) + Data("\n".utf8)
        let url = Self.fixturesDirectory.appendingPathComponent("\(name).json")

        if ProcessInfo.processInfo.environment["UPDATE_FIXTURES"] == "1" {
            try FileManager.default.createDirectory(at: Self.fixturesDirectory, withIntermediateDirectories: true)
            try data.write(to: url)
            return
        }
        XCTAssertEqual(try? Data(contentsOf: url), data,
                       "fixtures/\(name).json is missing or out of date. Run: UPDATE_FIXTURES=1 swift test --package-path Packages/EarTrainerCore",
                       file: file, line: line)
    }

    private static let fixturesDirectory = URL(fileURLWithPath: #filePath)
        .deletingLastPathComponent()
        .deletingLastPathComponent()
        .deletingLastPathComponent()
        .deletingLastPathComponent()
        .deletingLastPathComponent()
        .appendingPathComponent("fixtures")
}

private struct KeyFixture: Codable {
    let tonic: Int
    let name: String
    let noteNames: [String]
}

private struct QuestionFixture: Codable {
    let tonic: Int
    let degree: Int
    let octave: Int
    let target: Int
    let resolution: [Int]
}

private struct NoteFixture: Codable {
    let degree: Int
    let octave: Int

    init(_ note: PresetNote) {
        degree = note.degree.rawValue
        octave = note.octave
    }
}

private struct NoteSetFixture: Codable {
    let id: String
    let title: String
    let notes: [NoteFixture]
    let degrees: [Int]

    init(_ noteSet: NoteSet) {
        id = noteSet.id
        title = noteSet.title
        notes = noteSet.notes.map(NoteFixture.init)
        degrees = noteSet.degrees.map(\.rawValue)
    }
}

/// `normalized` is absent when the notes don't make a valid note set.
private struct NormalizationFixture: Codable {
    let notes: [NoteFixture]
    let normalized: [NoteFixture]?
}

private struct ExerciseFixture: Codable {
    let noteSet: String
    let context: String
    let cadenceFrequency: String
    let targetRange: String
    let identity: String
}

private struct NoteSetsFixture: Codable {
    let builtIns: [NoteSetFixture]
    let normalization: [NormalizationFixture]
    let exercises: [ExerciseFixture]
}

private struct DecodingFixture: Codable {
    let stored: String
    let decoded: [NoteSetFixture]
}

private struct ResolutionCaseFixture: Codable {
    let id: String
    let resolved: String
}

private struct ResolutionFixture: Codable {
    let customSets: [NoteSetFixture]
    let cases: [ResolutionCaseFixture]
}

/// `practiceKeyboardRanges` holds the range for each setting, one octave then two, and is absent for an invalid set.
private struct NotesFixture: Codable {
    let notes: [NoteFixture]
    let defaultTitle: String
    let practiceKeyboardRanges: [String]?
}

private struct KeyboardFixture: Codable {
    let tonic: Int
    let range: String
    let lowest: Int
    let highest: Int
}

private struct PreviewFixture: Codable {
    let tonic: Int
    let noteDuration: Double
    let notes: [NoteFixture]
    let events: [EventFixture]
}

private struct CustomNoteSetsFixture: Codable {
    let decoding: [DecodingFixture]
    let resolution: ResolutionFixture
    let notes: [NotesFixture]
    let keyboards: [KeyboardFixture]
    let previews: [PreviewFixture]
}

private struct EventFixture: Codable {
    let pitches: [Int]
    let start: Double
    let duration: Double
    let level: Double
    let isSustained: Bool

    init(_ event: NoteEvent) {
        pitches = event.pitches.map(\.midi)
        start = event.start
        duration = event.duration
        level = event.level
        isSustained = event.isSustained
    }
}

private struct EventListsFixture: Codable {
    let context: [EventFixture]
    let target: [EventFixture]
    let prompt: [EventFixture]
    let promptWithArpeggio: [EventFixture]
    let resolution: [EventFixture]
}

private struct ArpeggioFixture: Codable {
    let tonic: Int
    let noteDuration: Double
    let events: [EventFixture]
}

private struct EventsFixture: Codable {
    let tonic: Int
    let degree: Int
    let noteDuration: Double
    let cadence: EventListsFixture
    let drone: EventListsFixture
}

private struct RandomFixture: Codable {
    let seed: String
    let outputs: [String]
}

private struct RenderFixture: Codable {
    let events: [EventFixture]
    let sampleCount: Int
    let stride: Int
    let samples: [Double]
    let rms: Double

    /// Every 64th sample and the RMS, to four decimal places.
    init(events: [NoteEvent], samples: [Float]) {
        let stride = 64
        let rms = sqrt(samples.reduce(0.0) { $0 + Double($1) * Double($1) } / Double(samples.count))
        self.events = events.map(EventFixture.init)
        sampleCount = samples.count
        self.stride = stride
        self.samples = Swift.stride(from: 0, to: samples.count, by: stride).map { Self.rounded(Double(samples[$0])) }
        self.rms = Self.rounded(rms)
    }

    private static func rounded(_ value: Double) -> Double {
        (value * 10_000).rounded() / 10_000
    }
}

/// A decaying sine after `silence` seconds of zeros, standing in for a recorded note.
private struct SineNoteFixture: Codable {
    let pitch: Int
    let sampleRate: Double
    let seconds: Double
    let silence: Double
    let decay: Double

    var recordedNote: RecordedNote {
        let frequency = Pitch(midi: pitch).frequency()
        let silentCount = Int(silence * sampleRate)
        let samples = (0..<Int(seconds * sampleRate)).map { index -> Float in
            guard index >= silentCount else { return 0 }
            let time = Double(index - silentCount) / sampleRate
            return Float(sin(2 * Double.pi * frequency * time) * exp(-decay * time))
        }
        return RecordedNote(pitch: Pitch(midi: pitch), sampleRate: sampleRate, samples: samples)
    }
}

private struct PianoRenderFixture: Codable {
    let notes: [SineNoteFixture]
    let render: RenderFixture
}

private struct ExerciseSessionsFixture: Codable {
    let exercise: String
    let ids: [String]
}

/// `comparison` is absent when the session is too short to compare.
private struct ComparisonFixture: Codable {
    let sessionID: String
    let comparison: SessionComparison?
}

private struct MovedDegreesFixture: Codable {
    let exercise: String
    let moved: [MovedDegree]
}

private struct TrendFixture: Codable {
    let exercise: String
    let points: [TrendPoint]
}

private struct SessionHistoryFixture: Codable {
    let records: [SessionRecord]
    let sessions: [ExerciseSessionsFixture]
    let comparisons: [ComparisonFixture]
    let movedDegrees: [MovedDegreesFixture]
    let trends: [TrendFixture]

    static let exercises = [
        NoteSet.doReMiFa.exerciseIdentity(context: .cadence, cadenceFrequency: .every, targetRange: .oneOctave),
        NoteSet.doMiSolDo.exerciseIdentity(context: .drone, cadenceFrequency: .every, targetRange: .oneOctave),
        NoteSet.chromatic.exerciseIdentity(context: .cadence, cadenceFrequency: .every, targetRange: .oneOctave),
    ]

    /// Interleaved sessions of Do, Re, Mi, Fa with a cadence, where re improves and fa slips, and of
    /// Do, Mi, Sol, Do with a drone, including short and early-ended sessions. Uses `next()` directly,
    /// not `random(in:using:)`, so the samples don't depend on the standard library's algorithms.
    static func sampleRecords() -> [SessionRecord] {
        var generator = SeededRandomNumberGenerator(seed: 2026)
        func roll(_ bound: Int) -> Int { Int(generator.next() % UInt64(bound)) }
        let lengths = [20, 20, 3, 20, 10, 20, 20, 5, 20, 20, 20, 4, 20, 20, 20, 20, 20, 20, 20, 20]
        var records: [SessionRecord] = []
        for (index, length) in lengths.enumerated() {
            let progress = Double(index) / Double(lengths.count - 1)
            let isDrone = index % 4 == 3
            let noteSet = isDrone ? NoteSet.doMiSolDo : NoteSet.doReMiFa
            let context: KeyContext = isDrone ? .drone : .cadence
            let answers = (0..<length).map { _ -> AnswerRecord in
                let note = noteSet.notes[roll(noteSet.notes.count)]
                let chance = switch note.degree {
                case .two: 20 + Int(80 * progress)
                case .four: 100 - Int(80 * progress)
                default: 85
                }
                let isCorrect = roll(100) < chance
                let others = noteSet.degrees.filter { $0 != note.degree }
                return AnswerRecord(key: Key(tonic: roll(12)), degree: note.degree, octave: note.octave,
                                    answered: isCorrect ? note.degree : others[roll(others.count)],
                                    replays: roll(4) == 0 ? 1 + roll(2) : 0, seconds: Double(roll(60)) / 10)
            }
            let day = String(format: "%02d", index + 1)
            let questionCount = index == 4 ? nil : 20
            let settings = SessionRecord.Settings(
                noteSet: .init(noteSet), context: context, keyboardRange: isDrone ? .twoOctaves : .oneOctave,
                practiceKey: index % 5 == 0 ? 7 : nil, questionCount: questionCount, playKeyArpeggio: index % 2 == 0,
                level: index == 6 ? "majorKeys.4" : nil)
            records.append(SessionRecord(
                id: "session-\(day)", startedAt: "2026-12-\(day)T09:00:00.000Z", endedAt: "2026-12-\(day)T09:10:00.000Z",
                exercise: noteSet.exerciseIdentity(context: context, cadenceFrequency: .every, targetRange: .oneOctave),
                settings: settings, answers: answers, endedEarly: questionCount != nil && length < 20))
        }
        return records
    }
}

private struct LevelFixture: Codable {
    let id: String
    let title: String
    let notes: [NoteFixture]
    let degrees: [Int]
    let newNotes: [NoteFixture]
    let context: String
    let cadenceFrequency: String
    let targetRange: String
    let exercise: String
    let unlock: UnlockRule

    init(_ level: Level) {
        id = level.id
        title = level.title
        notes = level.noteSet.notes.map(NoteFixture.init)
        degrees = level.noteSet.degrees.map(\.rawValue)
        newNotes = level.newNotes.map(NoteFixture.init)
        context = level.context.rawValue
        cadenceFrequency = level.cadenceFrequency.rawValue
        targetRange = level.targetRange.rawValue
        exercise = level.exercise
        unlock = level.unlock
    }
}

private struct PathFixture: Codable {
    let id: String
    let title: String
    let locksLevels: Bool
    let levels: [LevelFixture]

    init(_ path: LevelPath) {
        id = path.id
        title = path.title
        locksLevels = path.locksLevels
        levels = path.levels.map(LevelFixture.init)
    }
}

private struct WindowLimitsFixture: Codable {
    let minimumSessionAnswers: Int
    let windowAnswers: Int
    let maximumWindowSessions: Int
}

private struct HistoryFixture: Codable {
    let name: String
    let records: [SessionRecord]
}

/// A built-in level, judged by `rule` instead of its own, over a named history with days in a fixed UTC offset.
private struct EvaluationFixture: Codable {
    let name: String
    let level: String
    let rule: UnlockRule
    let utcOffsetMinutes: Int
    let history: String
    let window: [String]
    let progress: UnlockProgress
}

private struct ProgressionStepFixture: Codable {
    let session: String
    let newlyPassed: [String]
    let passed: [String]
    /// Absent once every level is passed.
    let suggested: String?
}

/// A named history's records added one at a time to an empty history, each followed by passing the levels it newly passes.
private struct ProgressionFixture: Codable {
    let name: String
    let utcOffsetMinutes: Int
    let initialPassed: [String]
    let history: String
    let steps: [ProgressionStepFixture]
}

private struct LevelsFixture: Codable {
    let path: PathFixture
    let windowLimits: WindowLimitsFixture
    let histories: [HistoryFixture]
    let evaluations: [EvaluationFixture]
    let progressions: [ProgressionFixture]

    struct EvaluationCase {
        let name: String
        let level: Level
        var rule = UnlockRule.standard
        var utcOffsetMinutes = 0
        let history: String

        func evaluated() -> EvaluationFixture {
            let judged = Level(id: level.id, title: level.title, notes: level.noteSet.notes, newNotes: level.newNotes,
                               context: level.context, cadenceFrequency: level.cadenceFrequency,
                               targetRange: level.targetRange, unlock: rule)!
            let records = SessionHistory(records: LevelsFixture.histories[history]!)
            return EvaluationFixture(
                name: name, level: level.id, rule: rule, utcOffsetMinutes: utcOffsetMinutes, history: history,
                window: records.unlockWindow(for: judged.exercise, rule: rule).map(\.id),
                progress: records.unlockProgress(for: judged, timeZone: TimeZone(secondsFromGMT: utcOffsetMinutes * 60)!))
        }
    }

    struct ProgressionCase {
        let name: String
        var utcOffsetMinutes = 0
        var initialPassed: [String] = []
        let history: String

        func replayed(on path: LevelPath) -> ProgressionFixture {
            let timeZone = TimeZone(secondsFromGMT: utcOffsetMinutes * 60)!
            var records = SessionHistory()
            var progress = PathProgress(passedLevelIDs: initialPassed)
            let steps = LevelsFixture.histories[history]!.map { record in
                records.add(record)
                let newlyPassed = progress.newlyPassedLevels(after: record, on: path, history: records, timeZone: timeZone)
                progress.pass(newlyPassed)
                return ProgressionStepFixture(session: record.id, newlyPassed: newlyPassed.map(\.id),
                                              passed: progress.passedLevelIDs, suggested: progress.suggestedLevel(in: path)?.id)
            }
            return ProgressionFixture(name: name, utcOffsetMinutes: utcOffsetMinutes, initialPassed: initialPassed,
                                      history: history, steps: steps)
        }
    }

    private static let levels = LevelPath.majorKeys.levels
    private static let doSol = levels[0]
    private static let doMiSol = levels[1]
    private static let allTwelve = levels[11]
    private static let drone = levels[12]

    private static func time(day: Int, hour: Int = 9, minute: Int = 0) -> String {
        String(format: "2026-12-%02dT%02d:%02d:00.000Z", day, hour, minute)
    }

    private static func session(_ id: String, _ level: Level, day: Int, hour: Int = 9, count: Int, wrong: Int = 0) -> SessionRecord {
        LevelSessions.session(id, level, startedAt: time(day: day, hour: hour),
                              answers: LevelSessions.answers(for: level, count: count, wrong: wrong))
    }

    private static func session(_ id: String, _ level: Level, day: Int, answers: [AnswerRecord]) -> SessionRecord {
        LevelSessions.session(id, level, startedAt: time(day: day), answers: answers)
    }

    private static func freePractice(_ noteSet: NoteSet, day: Int, answers: [AnswerRecord]) -> SessionRecord {
        let exercise = noteSet.exerciseIdentity(context: .cadence, cadenceFrequency: .every, targetRange: .oneOctave)
        return SessionRecord(id: "free-\(day)", startedAt: time(day: day), endedAt: time(day: day, minute: 5), exercise: exercise,
                             settings: .init(noteSet: .init(noteSet), context: .cadence, questionCount: answers.count),
                             answers: answers, endedEarly: false)
    }

    static let histories: [String: [SessionRecord]] = {
        let weakThenGood = [session("weak", doMiSol, day: 1, count: 12, wrong: 6), session("a", doMiSol, day: 1, count: 12),
                            session("b", doMiSol, day: 2, count: 12)]
        let solOnlyInTheLast = ["a", "b", "c"].map { id in
            session(id, doSol, day: id == "c" ? 3 : 2, answers: LevelSessions.answers(.one, correct: 10)
                + (id == "c" ? LevelSessions.answers(.five, correct: 3) : []))
        }
        return [
            "empty": [],
            "do, mi, sol with a short session": [
                session("a", doMiSol, day: 1, count: 12), session("short", doMiSol, day: 2, count: 9, wrong: 9),
                session("b", doMiSol, day: 2, count: 12), session("c", doMiSol, day: 3, count: 12),
            ],
            "do, mi, sol in two sessions": [session("a", doMiSol, day: 1, count: 15), session("b", doMiSol, day: 2, count: 15)],
            "do, mi, sol in sessions of ten, one weak": [
                session("a", doMiSol, day: 1, count: 10), session("b", doMiSol, day: 1, count: 10, wrong: 3),
                session("c", doMiSol, day: 1, count: 10), session("d", doMiSol, day: 1, count: 10),
            ],
            "do, mi, sol with a weak last session": [
                session("a", doMiSol, day: 1, count: 20), session("b", doMiSol, day: 1, count: 20),
                session("c", doMiSol, day: 2, count: 10, wrong: 3),
            ],
            "do, mi, sol, a weak session then two good": weakThenGood,
            "do, mi, sol, a weak session then three good": weakThenGood + [session("c", doMiSol, day: 2, count: 12)],
            "do, mi, sol on one day": ["a", "b", "c"].map { session($0, doMiSol, day: 1, count: 12) },
            "do, mi, sol late at night": [
                session("a", doMiSol, day: 1, hour: 22, count: 12), session("b", doMiSol, day: 1, hour: 23, count: 12),
                session("c", doMiSol, day: 2, hour: 0, count: 12),
            ],
            "do, sol with sol in an earlier session": [
                session("earlier", doSol, day: 1, answers: LevelSessions.answers(.five, correct: 1, wrong: 1)
                    + LevelSessions.answers(.one, correct: 10)),
            ] + solOnlyInTheLast,
            "do, sol with sol only in the last session": solOnlyInTheLast,
            "do, sol with do the weaker": (1...3).map { day in
                session("s\(day)", doSol, day: day, answers: LevelSessions.answers(.one, correct: 9, wrong: 1)
                    + LevelSessions.answers(.five, correct: 10))
            },
            "chromatic with a cadence, then a drone": (1...3).map { session("cadence-\($0)", allTwelve, day: $0, count: 24) }
                + (4...6).map { session("drone-\($0)", drone, day: $0, count: 24) },
            "level 1, then level 2": [
                session("1a", doSol, day: 1, count: 10), session("1b", doSol, day: 1, count: 10),
                session("1c", doSol, day: 2, count: 10), session("2a", doMiSol, day: 2, count: 12),
                session("2b", doMiSol, day: 3, count: 12), session("2c", doMiSol, day: 3, count: 12),
            ],
            "level 1 passed, then weak": [
                session("a", doSol, day: 1, count: 10), session("b", doSol, day: 1, count: 10),
                session("c", doSol, day: 2, count: 10), session("weak-a", doSol, day: 3, count: 10, wrong: 10),
                session("weak-b", doSol, day: 3, count: 10, wrong: 10), session("weak-c", doSol, day: 4, count: 10, wrong: 10),
            ],
            "level 1, one weak session": [session("weak", doSol, day: 1, count: 10, wrong: 10)],
            "free practice of do, mi, sol, do": (1...3).map { day in
                freePractice(.doMiSolDo, day: day, answers: LevelSessions.answers(for: levels[2], count: 12))
            },
        ]
    }()

    static let evaluationCases: [EvaluationCase] = {
        let relaxed = UnlockRule(sessions: 2, overallPercent: 85, sessionPercent: 75, degreePercent: 70, degreeAnswers: 5, days: 1)
        return [
            EvaluationCase(name: "no sessions", level: doSol, history: "empty"),
            EvaluationCase(name: "short sessions are skipped", level: doMiSol, history: "do, mi, sol with a short session"),
            EvaluationCase(name: "two sessions are not enough", level: doMiSol, history: "do, mi, sol in two sessions"),
            EvaluationCase(name: "the window extends to 30 answers and takes in a weak session", level: doMiSol, rule: relaxed,
                           history: "do, mi, sol in sessions of ten, one weak"),
            EvaluationCase(name: "one weak session fails with a high overall", level: doMiSol,
                           history: "do, mi, sol with a weak last session"),
            EvaluationCase(name: "a weak session in the window", level: doMiSol, history: "do, mi, sol, a weak session then two good"),
            EvaluationCase(name: "the weak session has left the window", level: doMiSol,
                           history: "do, mi, sol, a weak session then three good"),
            EvaluationCase(name: "all sessions on one day", level: doMiSol, history: "do, mi, sol on one day"),
            EvaluationCase(name: "late sessions in UTC are on two days", level: doMiSol, history: "do, mi, sol late at night"),
            EvaluationCase(name: "late sessions two hours east of UTC are on one day", level: doMiSol, utcOffsetMinutes: 120,
                           history: "do, mi, sol late at night"),
            EvaluationCase(name: "late sessions five hours west of UTC are on one day", level: doMiSol, utcOffsetMinutes: -300,
                           history: "do, mi, sol late at night"),
            EvaluationCase(name: "a degree with few answers in the window is judged on its last five", level: doSol,
                           history: "do, sol with sol in an earlier session"),
            EvaluationCase(name: "a degree with fewer than five answers in all", level: doSol,
                           history: "do, sol with sol only in the last session"),
            EvaluationCase(name: "the weakest degree is the lowest when all are met", level: doSol, history: "do, sol with do the weaker"),
            EvaluationCase(name: "all twelve counts only cadence sessions", level: allTwelve,
                           history: "chromatic with a cadence, then a drone"),
            EvaluationCase(name: "the drone level counts only drone sessions", level: drone,
                           history: "chromatic with a cadence, then a drone"),
        ]
    }()

    static let progressionCases: [ProgressionCase] = [
        ProgressionCase(name: "levels pass in turn and the suggestion follows", history: "level 1, then level 2"),
        ProgressionCase(name: "a passed level stays passed after weak sessions", history: "level 1 passed, then weak"),
        ProgressionCase(name: "passed levels stay passed when the history is trimmed", initialPassed: ["majorKeys.3", "majorKeys.1"],
                        history: "level 1, one weak session"),
        ProgressionCase(name: "free practice of a level's notes passes it", history: "free practice of do, mi, sol, do"),
        ProgressionCase(name: "cadence sessions pass all twelve, drone sessions the drone level, and then nothing is suggested",
                        initialPassed: levels.prefix(11).map(\.id), history: "chromatic with a cadence, then a drone"),
    ]
}
