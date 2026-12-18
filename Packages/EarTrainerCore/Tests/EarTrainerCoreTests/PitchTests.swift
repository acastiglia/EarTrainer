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
