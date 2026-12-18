import XCTest
@testable import EarTrainerCore

final class StatisticsTests: XCTestCase {
    func testStartsEmpty() {
        var stats = Statistics()
        XCTAssertTrue(stats.isEmpty)
        XCTAssertNil(stats.record(for: .one).accuracy)
        stats.record(expected: .one, answered: .one)
        XCTAssertFalse(stats.isEmpty)
        stats.reset()
        XCTAssertTrue(stats.isEmpty)
    }

    func testRecordsAttemptsCorrectAndConfusions() {
        var stats = Statistics()
        stats.record(expected: .three, answered: .three)
        stats.record(expected: .three, answered: .four)
        stats.record(expected: .three, answered: .four)
        stats.record(expected: .three, answered: .five)

        let record = stats.record(for: .three)
        XCTAssertEqual(record.attempts, 4)
        XCTAssertEqual(record.correct, 1)
        XCTAssertEqual(record.confusions, [.four: 2, .five: 1])
        XCTAssertEqual(record.accuracy!, 0.25, accuracy: 1e-9)
        XCTAssertEqual(stats.record(for: .four).attempts, 0)
    }

    func testMostCommonConfusionsRanksByCountAndHonoursLimit() {
        var stats = Statistics()
        for _ in 0..<3 { stats.record(expected: .seven, answered: .one) }
        for _ in 0..<5 { stats.record(expected: .three, answered: .four) }
        stats.record(expected: .five, answered: .six)
        stats.record(expected: .one, answered: .one)

        XCTAssertEqual(stats.mostCommonConfusions(limit: 2), [
            Statistics.Confusion(expected: .three, answered: .four, count: 5),
            Statistics.Confusion(expected: .seven, answered: .one, count: 3),
        ])
        XCTAssertEqual(stats.mostCommonConfusions(limit: 10).count, 3)
        XCTAssertTrue(stats.mostCommonConfusions(limit: 0).isEmpty)
        XCTAssertTrue(Statistics().mostCommonConfusions(limit: 3).isEmpty)
    }

    func testCodableRoundTrip() throws {
        var stats = Statistics()
        stats.record(expected: .three, answered: .four)
        stats.record(expected: .five, answered: .five)
        let decoded = try JSONDecoder().decode(Statistics.self, from: JSONEncoder().encode(stats))
        XCTAssertEqual(decoded, stats)
    }
}
