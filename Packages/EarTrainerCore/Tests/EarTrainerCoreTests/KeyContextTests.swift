import XCTest
@testable import EarTrainerCore

final class KeyContextTests: XCTestCase {
    func testTitles() {
        XCTAssertEqual(KeyContext.cadence.title, "Cadence")
        XCTAssertEqual(KeyContext.drone.title, "Drone")
    }

    func testIdIsRawValue() {
        XCTAssertEqual(KeyContext.allCases.map(\.id), ["cadence", "drone"])
    }
}
