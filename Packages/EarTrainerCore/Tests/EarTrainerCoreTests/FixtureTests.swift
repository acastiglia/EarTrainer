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
        let samples = ToneRenderer().render(events)
        let stride = 64
        let rms = sqrt(samples.reduce(0.0) { $0 + Double($1) * Double($1) } / Double(samples.count))
        let render = RenderFixture(events: events.map(EventFixture.init),
                                   sampleCount: samples.count,
                                   stride: stride,
                                   samples: Swift.stride(from: 0, to: samples.count, by: stride).map { rounded(Double(samples[$0])) },
                                   rms: rounded(rms))
        try checkFixture(named: "render", expected: render)
    }

    private func rounded(_ value: Double) -> Double {
        (value * 10_000).rounded() / 10_000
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
}
