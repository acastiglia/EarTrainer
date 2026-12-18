import XCTest
@testable import EarTrainerCore

final class QuestionTests: XCTestCase {
    private let question = Question(key: Key(tonic: 0), degree: .five)

    func testTargetAndResolution() {
        XCTAssertEqual(question.target.midi, 67)
        XCTAssertEqual(question.resolution.map(\.midi), [67, 69, 71, 72])
    }

    func testIsCorrectAcceptsAnyOctave() {
        for midi in [55, 67, 79] {
            XCTAssertTrue(question.isCorrect(Pitch(midi: midi)))
        }
        XCTAssertFalse(question.isCorrect(Pitch(midi: 68)))
        XCTAssertFalse(question.isCorrect(Pitch(midi: 60)))
    }

    func testTargetEvents() {
        XCTAssertEqual(question.targetEvents(noteDuration: 0.4),
                       [NoteEvent(pitches: [Pitch(midi: 67)], start: 0, duration: 1.5 * 0.4)])
    }

    func testPromptIsCadenceRestThenTarget() {
        let events = question.promptEvents(noteDuration: 0.5)
        XCTAssertEqual(events.count, 5)
        XCTAssertEqual(Array(events.prefix(4)), question.cadenceEvents(noteDuration: 0.5))
        XCTAssertEqual(events[4], NoteEvent(pitches: [Pitch(midi: 67)], start: 2.5, duration: 0.75))
    }

    func testResolutionEventsAreSpacedAndLastIsHeld() {
        let events = question.resolutionEvents(noteDuration: 0.5)
        XCTAssertEqual(events.map(\.start), [0, 0.5, 1, 1.5])
        XCTAssertEqual(events.map(\.duration), [0.5, 0.5, 0.5, 1])
        XCTAssertEqual(events.flatMap(\.pitches), question.resolution)
    }

    func testTonicResolutionIsSingleHeldNote() {
        let events = Question(key: Key(tonic: 3), degree: .one).resolutionEvents(noteDuration: 0.6)
        XCTAssertEqual(events, [NoteEvent(pitches: [Pitch(midi: 63)], start: 0, duration: 1.2)])
    }
}
