import Foundation
import XCTest
@testable import EarTrainerCore

final class UnlockRuleTests: XCTestCase {
    private let doSol = LevelPath.majorKeys.levels[0]
    private let utc = TimeZone(secondsFromGMT: 0)!

    private func good(_ id: String, day: Int, count: Int = 20) -> SessionRecord {
        LevelSessions.session(id, doSol, startedAt: time(day: day), answers: LevelSessions.answers(for: doSol, count: count))
    }

    private func scored(_ id: String, day: Int, count: Int, wrong: Int) -> SessionRecord {
        LevelSessions.session(id, doSol, startedAt: time(day: day),
                              answers: LevelSessions.answers(for: doSol, count: count, wrong: wrong))
    }

    private func time(day: Int, hour: Int = 9) -> String {
        String(format: "2026-12-%02dT%02d:00:00.000Z", day, hour)
    }

    private func progress(_ records: [SessionRecord], level: Level? = nil, timeZone: TimeZone? = nil) -> UnlockProgress {
        SessionHistory(records: records).unlockProgress(for: level ?? doSol, timeZone: timeZone ?? utc)
    }

    func testNothingIsMetWithoutSessions() {
        let progress = progress([])
        XCTAssertTrue(progress.sessions.isEmpty)
        XCTAssertNil(progress.overallAccuracy)
        XCTAssertEqual(progress.weakestDegree.answers, 0)
        XCTAssertNil(progress.weakestDegree.accuracy)
        XCTAssertFalse(progress.hasEnoughSessions || progress.isOverallMet || progress.isEverySessionMet
                       || progress.isEveryDegreeMet || progress.hasEnoughDays || progress.isMet)
    }

    func testThreeGoodSessionsOnTwoDaysPass() {
        let progress = progress([good("a", day: 1), good("b", day: 1), good("c", day: 2)])
        XCTAssertEqual(progress.sessions.map(\.id), ["a", "b", "c"])
        XCTAssertEqual(progress.overallAccuracy, 1)
        XCTAssertEqual(progress.days, 2)
        XCTAssertTrue(progress.isMet)
    }

    func testTwoSessionsAreNotEnough() {
        let progress = progress([good("a", day: 1), good("b", day: 2)])
        XCTAssertFalse(progress.hasEnoughSessions)
        XCTAssertTrue(progress.isOverallMet && progress.isEverySessionMet && progress.isEveryDegreeMet && progress.hasEnoughDays)
        XCTAssertFalse(progress.isMet)
    }

    func testWindowIsTheLatestThreeSessionsOfAtLeastTenAnswers() {
        let records = [good("a", day: 1), good("b", day: 1), good("c", day: 2), scored("short", day: 3, count: 9, wrong: 9),
                       good("d", day: 3)]
        XCTAssertEqual(SessionHistory(records: records).unlockWindow(for: doSol.exercise, rule: .standard).map(\.id), ["b", "c", "d"])
        XCTAssertTrue(progress(records).isMet)
    }

    func testSessionsOfOtherExercisesDontCount() {
        let drone = LevelSessions.session("drone", doSol, startedAt: time(day: 3),
                                          answers: LevelSessions.answers(for: doSol, count: 20, wrong: 20), context: .drone)
        XCTAssertTrue(progress([good("a", day: 1), good("b", day: 2), good("c", day: 2), drone]).isMet)
    }

    func testWindowReachesBackUntilThirtyAnswers() {
        let rule = UnlockRule(sessions: 2, overallPercent: 85, sessionPercent: 75, degreePercent: 70, degreeAnswers: 5, days: 1)
        let records = ["a", "b", "c", "d"].map { good($0, day: 1, count: 10) } + [good("e", day: 1, count: 12)]
        let history = SessionHistory(records: records)
        XCTAssertEqual(history.unlockWindow(for: doSol.exercise, rule: rule).map(\.id), ["c", "d", "e"])
        XCTAssertEqual(history.unlockWindow(for: doSol.exercise, rule: .standard).map(\.id), ["c", "d", "e"])
    }

    func testOverallAndSessionThresholdsAreInclusive() {
        let progress = progress([scored("a", day: 1, count: 10, wrong: 2), scored("b", day: 1, count: 20, wrong: 1),
                                 scored("c", day: 2, count: 20, wrong: 2)])
        XCTAssertEqual(progress.overallAccuracy, 0.9)
        XCTAssertEqual(progress.sessions.map(\.accuracy), [0.8, 0.95, 0.9])
        XCTAssertTrue(progress.isOverallMet)
        XCTAssertTrue(progress.isEverySessionMet)
    }

    func testOneWeakSessionFailsEvenWithAHighOverall() {
        let progress = progress([good("a", day: 1), good("b", day: 1), scored("c", day: 2, count: 10, wrong: 3)])
        XCTAssertTrue(progress.isOverallMet)
        XCTAssertEqual(progress.sessions.map(\.isMet), [true, true, false])
        XCTAssertFalse(progress.isMet)
    }

    func testAWeakSessionStopsCountingOnceItLeavesTheWindow() {
        let records = [scored("weak", day: 1, count: 20, wrong: 10), good("a", day: 1), good("b", day: 2)]
        XCTAssertFalse(progress(records).isMet)
        XCTAssertTrue(progress(records + [good("c", day: 2)]).isMet)
    }

    func testSessionsOnOneDayFailTheDaysCheck() {
        let progress = progress([good("a", day: 1), good("b", day: 1), good("c", day: 1)])
        XCTAssertEqual(progress.days, 1)
        XCTAssertFalse(progress.hasEnoughDays)
        XCTAssertFalse(progress.isMet)
    }

    func testDaysAreCalendarDaysInTheLearnersTimeZone() {
        let window = ["2026-12-01T23:30:00.000Z", "2026-12-02T00:30:00Z"].enumerated().map { index, startedAt in
            LevelSessions.session("s\(index)", doSol, startedAt: startedAt, answers: LevelSessions.answers(for: doSol, count: 20))
        }
        XCTAssertEqual(progress(window).days, 2)
        XCTAssertEqual(progress(window, timeZone: TimeZone(secondsFromGMT: 2 * 3600)).days, 1)
        XCTAssertEqual(progress(window, timeZone: TimeZone(secondsFromGMT: -2 * 3600)).days, 1)
    }

    func testAnUnreadableTimeAddsNoDay() {
        let unreadable = LevelSessions.session("x", doSol, startedAt: "yesterday", answers: LevelSessions.answers(for: doSol, count: 20))
        XCTAssertEqual(progress([good("a", day: 1), unreadable]).days, 1)
    }

    func testADegreeWithFewAnswersInTheWindowIsJudgedOnItsLastFive() {
        let earlier = LevelSessions.session("earlier", doSol, startedAt: time(day: 1),
                                            answers: LevelSessions.answers(.five, correct: 1, wrong: 1)
                                                + LevelSessions.answers(.one, correct: 10))
        let recent = ["a", "b", "c"].map { id in
            LevelSessions.session(id, doSol, startedAt: time(day: 2),
                                  answers: LevelSessions.answers(.one, correct: 10) + (id == "c" ? LevelSessions.answers(.five, correct: 3) : []))
        }
        let sol = progress([earlier] + recent).degrees[1]
        XCTAssertEqual(sol.degree, .five)
        XCTAssertEqual(sol.answers, 5)
        XCTAssertEqual(sol.correct, 4)
        XCTAssertTrue(sol.isMet)
    }

    func testADegreeWithFewerThanFiveAnswersInAllIsNotMet() {
        let records = ["a", "b", "c"].map { id in
            LevelSessions.session(id, doSol, startedAt: time(day: id == "c" ? 2 : 1),
                                  answers: LevelSessions.answers(.one, correct: 10) + (id == "c" ? LevelSessions.answers(.five, correct: 4) : []))
        }
        let progress = progress(records)
        XCTAssertEqual(progress.degrees[1].answers, 4)
        XCTAssertEqual(progress.degrees[1].accuracy, 1)
        XCTAssertFalse(progress.degrees[1].isMet)
        XCTAssertEqual(progress.weakestDegree.degree, .five)
        XCTAssertFalse(progress.isEveryDegreeMet)
        XCTAssertFalse(progress.isMet)
    }

    func testWeakestDegreeIsTheLowestWhenAllAreMet() {
        let answers = LevelSessions.answers(.one, correct: 9, wrong: 1) + LevelSessions.answers(.five, correct: 10)
        let records = ["a", "b", "c"].map { LevelSessions.session($0, doSol, startedAt: time(day: 1), answers: answers) }
        let weakest = progress(records).weakestDegree
        XCTAssertEqual(weakest.degree, .one)
        XCTAssertEqual(weakest.accuracy, 0.9)
    }

    func testRuleIsJudgedPerExercise() {
        let drone = LevelPath.majorKeys.levels[12]
        let allTwelve = LevelPath.majorKeys.levels[11]
        let records = ["a", "b", "c"].enumerated().map { index, id in
            LevelSessions.session(id, allTwelve, startedAt: time(day: index + 1), answers: LevelSessions.answers(for: allTwelve, count: 24))
        }
        XCTAssertTrue(progress(records, level: allTwelve).isMet)
        let droneProgress = progress(records, level: drone)
        XCTAssertTrue(droneProgress.sessions.isEmpty)
        XCTAssertFalse(droneProgress.isMet)
    }
}
