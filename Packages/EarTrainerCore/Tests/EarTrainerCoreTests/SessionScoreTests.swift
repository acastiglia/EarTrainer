import XCTest
@testable import EarTrainerCore

final class SessionScoreTests: XCTestCase {
    func testTracksStreaks() {
        var score = SessionScore()
        XCTAssertNil(score.accuracy)
        [true, true, false, true, true, true].forEach { score.record(correct: $0) }
        XCTAssertEqual(score.answered, 6)
        XCTAssertEqual(score.correct, 5)
        XCTAssertEqual(score.streak, 3)
        XCTAssertEqual(score.bestStreak, 3)
        XCTAssertEqual(score.accuracy!, 5.0 / 6.0, accuracy: 1e-9)
    }
}
