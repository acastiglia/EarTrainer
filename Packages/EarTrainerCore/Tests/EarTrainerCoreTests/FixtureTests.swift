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
