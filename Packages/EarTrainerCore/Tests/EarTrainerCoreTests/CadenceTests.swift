import XCTest
@testable import EarTrainerCore

final class CadenceTests: XCTestCase {
    func testChordPitchesInC() {
        let events = Cadence.events(in: Key(tonic: 0), noteDuration: 0.5)
        XCTAssertEqual(events.map { $0.pitches.map(\.midi) },
                       [[48, 60, 64, 67], [53, 60, 65, 69], [55, 59, 62, 67], [48, 60, 64, 67]])
    }

    func testChordsFollowTheTonic() {
        let events = Cadence.events(in: Key(tonic: 7), noteDuration: 0.5)
        XCTAssertEqual(events[0].pitches.map(\.midi), [55, 67, 71, 74])
    }

    func testTiming() {
        let events = Cadence.events(in: Key(tonic: 0), noteDuration: 0.5)
        XCTAssertEqual(events.map(\.start), [0, 0.5, 1, 1.5])
        XCTAssertEqual(events.map(\.duration), [0.5, 0.5, 0.5, 0.5])
    }
}
