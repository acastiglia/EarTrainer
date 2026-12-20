import Foundation
import XCTest
@testable import EarTrainerCore

final class PathProgressTests: XCTestCase {
    private let path = LevelPath.majorKeys
    private let utc = TimeZone(secondsFromGMT: 0)!

    private func passingSessions(of level: Level, wrong: Int = 0) -> [SessionRecord] {
        (1...3).map { day in
            LevelSessions.session("\(level.id)-\(day)", level, startedAt: "2026-12-0\(day)T09:00:00Z",
                                  answers: LevelSessions.answers(for: level, count: 24, wrong: wrong))
        }
    }

    func testSuggestsTheFirstLevelNotYetPassed() {
        XCTAssertEqual(PathProgress().suggestedLevel(in: path)?.id, "majorKeys.1")
        XCTAssertEqual(PathProgress(passedLevelIDs: ["majorKeys.1", "majorKeys.3"]).suggestedLevel(in: path)?.id, "majorKeys.2")
    }

    func testSuggestsNothingOnceEveryLevelIsPassed() {
        XCTAssertNil(PathProgress(passedLevelIDs: path.levels.map(\.id)).suggestedLevel(in: path))
    }

    func testASessionPassesTheLevelsOfItsExerciseWhoseRuleIsMet() {
        let level = path.levels[3]
        let sessions = passingSessions(of: level)
        let history = SessionHistory(records: sessions)
        let progress = PathProgress()
        XCTAssertEqual(progress.newlyPassedLevels(after: sessions[2], on: path, history: history, timeZone: utc), [level])
        XCTAssertEqual(progress.newlyPassedLevels(after: sessions[1], on: path, history: SessionHistory(records: Array(sessions.prefix(2))),
                                                  timeZone: utc), [])
    }

    func testAnyLevelCanPassOutOfOrder() {
        let level = path.levels[9]
        let sessions = passingSessions(of: level)
        let passed = PathProgress().newlyPassedLevels(after: sessions[2], on: path, history: SessionHistory(records: sessions), timeZone: utc)
        XCTAssertEqual(passed, [level])
    }

    func testALevelAlreadyPassedIsntPassedAgain() {
        let level = path.levels[0]
        let sessions = passingSessions(of: level)
        let progress = PathProgress(passedLevelIDs: [level.id])
        XCTAssertEqual(progress.newlyPassedLevels(after: sessions[2], on: path, history: SessionHistory(records: sessions), timeZone: utc), [])
    }

    func testOnlyLevelsOfTheSessionsExerciseAreChecked() {
        let level = path.levels[0]
        let sessions = passingSessions(of: level)
        let other = LevelSessions.session("other", path.levels[1], startedAt: "2026-12-04T09:00:00Z",
                                          answers: LevelSessions.answers(for: path.levels[1], count: 3))
        let history = SessionHistory(records: sessions + [other])
        XCTAssertEqual(PathProgress().newlyPassedLevels(after: other, on: path, history: history, timeZone: utc), [])
    }

    func testPassingIsStickyAndRecordedOnce() {
        let level = path.levels[0]
        var progress = PathProgress()
        progress.pass([level])
        progress.pass([level, path.levels[1]])
        XCTAssertEqual(progress.passedLevelIDs, ["majorKeys.1", "majorKeys.2"])
        let weak = passingSessions(of: level, wrong: 24)
        XCTAssertEqual(progress.newlyPassedLevels(after: weak[2], on: path, history: SessionHistory(records: weak), timeZone: utc), [])
        XCTAssertTrue(progress.isPassed(level))
        XCTAssertEqual(progress.suggestedLevel(in: path)?.id, "majorKeys.3")
    }

    func testProgressRoundTripsThroughJSON() throws {
        let progress = PathProgress(passedLevelIDs: ["majorKeys.2", "majorKeys.1"])
        let data = try JSONEncoder().encode(progress)
        XCTAssertEqual(String(decoding: data, as: UTF8.self), #"{"passedLevelIDs":["majorKeys.2","majorKeys.1"]}"#)
        XCTAssertEqual(try JSONDecoder().decode(PathProgress.self, from: data), progress)
    }
}
