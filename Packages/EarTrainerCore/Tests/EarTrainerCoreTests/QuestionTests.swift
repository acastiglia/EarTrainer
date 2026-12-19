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

    func testUpperOctaveTargetResolvesToItself() {
        let upperDo = Question(key: Key(tonic: 3), degree: .one, octave: 1)
        XCTAssertEqual(upperDo.target.midi, 75)
        XCTAssertEqual(upperDo.resolution.map(\.midi), [75])
        XCTAssertTrue(upperDo.isCorrect(Pitch(midi: 63)))
    }

    func testCadencePromptWithArpeggioPlaysCadenceArpeggioCadenceTarget() {
        let question = Question(key: Key(tonic: 0), degree: .five)
        let events = question.promptEvents(context: .cadence, noteDuration: 0.5, withArpeggio: true)
        let cadence = question.contextEvents(.cadence, noteDuration: 0.5)
        XCTAssertEqual(events.count, 13)
        XCTAssertEqual(Array(events[0..<4]), cadence)
        XCTAssertEqual(events[4..<8].map { $0.pitches.map(\.midi) }, [[60], [64], [67], [72]])
        XCTAssertEqual(events[4].start, 2.5, accuracy: 1e-9)
        XCTAssertEqual(Array(events[8..<12]), cadence.map { $0.shifted(by: 5.5) })
        XCTAssertEqual(events[12].pitches.map(\.midi), [67])
        XCTAssertEqual(events[12].start, 8, accuracy: 1e-9)
        XCTAssertEqual(question.promptEvents(context: .cadence, noteDuration: 0.5).count, 5)
    }

    func testDronePromptWithArpeggioKeepsTheDroneUnderTheArpeggio() {
        let question = Question(key: Key(tonic: 0), degree: .five)
        let events = question.promptEvents(context: .drone, noteDuration: 0.5, withArpeggio: true)
        let drone = events[0]
        let target = events.last!
        XCTAssertEqual(events.count, 6)
        XCTAssertTrue(drone.isSustained)
        XCTAssertEqual(events[1].start, 1, accuracy: 1e-9)
        XCTAssertEqual(target.start, 3.5 + 0.5 + 1, accuracy: 1e-9)
        XCTAssertEqual(drone.end, target.end + Drone.hold, accuracy: 1e-9)
    }

    func testCadenceTargetEvents() {
        XCTAssertEqual(question.targetEvents(context: .cadence, noteDuration: 0.4),
                       [NoteEvent(pitches: [Pitch(midi: 67)], start: 0, duration: 1.5 * 0.4)])
    }

    func testCadenceContextEvents() {
        XCTAssertEqual(question.contextEvents(.cadence, noteDuration: 0.5),
                       Cadence.events(in: question.key, noteDuration: 0.5))
    }

    func testCadencePromptIsCadenceRestThenTarget() {
        let events = question.promptEvents(context: .cadence, noteDuration: 0.5)
        XCTAssertEqual(events.count, 5)
        XCTAssertEqual(Array(events.prefix(4)), question.contextEvents(.cadence, noteDuration: 0.5))
        XCTAssertEqual(events[4], NoteEvent(pitches: [Pitch(midi: 67)], start: 2.5, duration: 0.75))
    }

    func testDroneContextEventsLastAsLongAsCadence() {
        XCTAssertEqual(question.contextEvents(.drone, noteDuration: 0.5),
                       Drone.events(in: question.key, start: 0, duration: 2))
    }

    func testDroneTargetEventsHoldDroneAfterTarget() {
        let events = question.targetEvents(context: .drone, noteDuration: 0.5)
        XCTAssertEqual(events, [NoteEvent(pitches: [Pitch(midi: 67)], start: 0, duration: 0.75)]
                       + Drone.events(in: question.key, start: 0, duration: 0.75 + Drone.hold))
    }

    func testDronePromptStartsTargetAfterTwoNoteDurations() {
        let events = question.promptEvents(context: .drone, noteDuration: 0.5)
        XCTAssertEqual(events, Drone.events(in: question.key, start: 0, duration: 1.75 + Drone.hold)
                       + [NoteEvent(pitches: [Pitch(midi: 67)], start: 1, duration: 0.75)])
    }

    func testCadenceResolutionEventsAreSpacedAndLastIsHeld() {
        let events = question.resolutionEvents(context: .cadence, noteDuration: 0.5)
        XCTAssertEqual(events.map(\.start), [0, 0.5, 1, 1.5])
        XCTAssertEqual(events.map(\.duration), [0.5, 0.5, 0.5, 1])
        XCTAssertEqual(events.flatMap(\.pitches), question.resolution)
    }

    func testDroneResolutionAddsDroneUntilLastNoteEnds() {
        let events = question.resolutionEvents(context: .drone, noteDuration: 0.5)
        XCTAssertEqual(Array(events.prefix(4)), question.resolutionEvents(context: .cadence, noteDuration: 0.5))
        XCTAssertEqual(Array(events.dropFirst(4)), Drone.events(in: question.key, start: 0, duration: 2.5))
    }

    func testTonicResolutionIsSingleHeldNote() {
        let events = Question(key: Key(tonic: 3), degree: .one).resolutionEvents(context: .cadence, noteDuration: 0.6)
        XCTAssertEqual(events, [NoteEvent(pitches: [Pitch(midi: 63)], start: 0, duration: 1.2)])
    }
}
