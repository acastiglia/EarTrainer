import XCTest
@testable import EarTrainerCore

final class DroneTests: XCTestCase {
    func testEventIsSustainedTonicAndFifthBelowTonic() {
        let events = Drone.events(in: Key(tonic: 2), start: 1, duration: 3)
        XCTAssertEqual(events, [NoteEvent(pitches: [Pitch(midi: 50), Pitch(midi: 57)],
                                          start: 1, duration: 3, level: 0.35, isSustained: true)])
    }

    func testHoldIsSixSeconds() {
        XCTAssertEqual(Drone.hold, 6)
    }
}
