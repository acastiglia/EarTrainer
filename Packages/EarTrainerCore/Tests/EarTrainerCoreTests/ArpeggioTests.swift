import XCTest
@testable import EarTrainerCore

final class ArpeggioTests: XCTestCase {
    func testRisesThroughDoMiSolDoAndHoldsTheTop() {
        let events = Arpeggio.events(in: Key(tonic: 2), noteDuration: 0.5)
        XCTAssertEqual(events.map { $0.pitches.map(\.midi) }, [[62], [66], [69], [74]])
        XCTAssertEqual(events.map(\.start), [0, 0.5, 1, 1.5])
        XCTAssertEqual(events.map(\.duration), [0.5, 0.5, 0.5, 1])
        XCTAssertTrue(events.allSatisfy { $0.level == 1 && !$0.isSustained })
    }
}
