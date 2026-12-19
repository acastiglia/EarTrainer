import Foundation
import XCTest
@testable import EarTrainerCore

final class SessionHistoryTests: XCTestCase {
    private let doMiSol = NoteSet.doMiSol.exerciseIdentity(context: .cadence, cadenceFrequency: .every, targetRange: .oneOctave)
    private let doMiSolDrone = NoteSet.doMiSol.exerciseIdentity(context: .drone, cadenceFrequency: .every, targetRange: .oneOctave)

    func testRecordCodingRoundTripsAndOmitsAbsentOptionals() throws {
        let record = session("a", correct: 3, of: 4)
        let data = try JSONEncoder().encode(record)
        XCTAssertEqual(try JSONDecoder().decode(SessionRecord.self, from: data), record)
        let json = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
        let settings = try XCTUnwrap(json["settings"] as? [String: Any])
        XCTAssertNil(settings["level"])
        XCTAssertNil(settings["practiceKey"])
        let answer = try XCTUnwrap((json["answers"] as? [[String: Any]])?.first)
        XCTAssertEqual(answer["key"] as? Int, 2)
    }

    func testDecodingRejectsAnInvalidKey() {
        let json = #"{"key": 12, "degree": 0, "octave": 0, "answered": 0, "replays": 0, "seconds": 1.5}"#
        XCTAssertThrowsError(try JSONDecoder().decode(AnswerRecord.self, from: Data(json.utf8)))
    }

    func testAccuracyIsNilWithoutAnswers() {
        XCTAssertNil(session("a", correct: 0, of: 0).accuracy)
        XCTAssertEqual(session("a", correct: 3, of: 4).accuracy, 0.75)
    }

    func testAddKeepsTheMostRecentRecords() {
        var history = SessionHistory()
        for index in 0...SessionHistory.limit {
            history.add(session("\(index)", correct: 1, of: 1))
        }
        XCTAssertEqual(history.records.count, SessionHistory.limit)
        XCTAssertEqual(history.records.first?.id, "1")
        XCTAssertEqual(history.records.last?.id, "\(SessionHistory.limit)")
    }

    func testInitKeepsTheMostRecentRecords() {
        let records = (0...SessionHistory.limit).map { session("\($0)", correct: 1, of: 1) }
        XCTAssertEqual(SessionHistory(records: records).records.first?.id, "1")
    }

    func testSessionsForAnExerciseKeepTheirOrder() {
        let history = SessionHistory(records: [
            session("a", correct: 1, of: 5), session("b", correct: 1, of: 5, exercise: doMiSolDrone), session("c", correct: 1, of: 5),
        ])
        XCTAssertEqual(history.sessions(for: doMiSol).map(\.id), ["a", "c"])
        XCTAssertTrue(history.sessions(for: "other").isEmpty)
    }

    func testFirstSessionHasNothingToCompare() {
        let first = session("a", correct: 4, of: 5)
        let comparison = SessionHistory(records: [first]).comparison(for: first)
        XCTAssertEqual(comparison, SessionComparison(accuracy: 0.8, previousAccuracy: nil, previousSessionCount: 0, isPersonalBest: false))
        XCTAssertTrue(comparison?.isFirst ?? false)
    }

    func testShortSessionsAreNotCompared() {
        let short = session("b", correct: 4, of: 4)
        let history = SessionHistory(records: [session("a", correct: 1, of: 5), short])
        XCTAssertNil(history.comparison(for: short))
    }

    func testShortSessionsDontCountAsEarlierSessions() {
        let latest = session("c", correct: 5, of: 5)
        let history = SessionHistory(records: [session("a", correct: 1, of: 4), session("b", correct: 0, of: 4), latest])
        XCTAssertEqual(history.comparison(for: latest)?.isFirst, true)
    }

    func testComparesWithTheMeanOfTheLastFiveSessionsOfTheExercise() {
        let earlier = [0, 1, 2, 3, 4, 5].map { session("e\($0)", correct: $0 % 2 == 0 ? 5 : 3, of: 10) }
        let latest = session("latest", correct: 9, of: 10)
        let history = SessionHistory(records: earlier + [session("drone", correct: 0, of: 10, exercise: doMiSolDrone), latest])
        let comparison = history.comparison(for: latest)
        XCTAssertEqual(comparison?.previousSessionCount, 5)
        XCTAssertEqual(comparison?.previousAccuracy ?? 0, (0.3 + 0.5 + 0.3 + 0.5 + 0.3) / 5, accuracy: 1e-12)
        XCTAssertEqual(comparison?.accuracy, 0.9)
    }

    func testComparesOnlyWithSessionsBeforeIt() {
        let middle = session("b", correct: 5, of: 10)
        let history = SessionHistory(records: [session("a", correct: 2, of: 10), middle, session("c", correct: 10, of: 10)])
        XCTAssertEqual(history.comparison(for: middle)?.previousAccuracy, 0.2)
        XCTAssertEqual(history.comparison(for: middle)?.previousSessionCount, 1)
    }

    func testASessionOutsideTheHistoryComparesWithAllOfIt() {
        let history = SessionHistory(records: [session("a", correct: 2, of: 10), session("b", correct: 4, of: 10)])
        XCTAssertEqual(history.comparison(for: session("new", correct: 5, of: 10))?.previousSessionCount, 2)
    }

    func testPersonalBestBeatsEveryEarlierSessionWithAsManyAnswers() {
        let best = session("best", correct: 9, of: 10)
        let history = SessionHistory(records: [session("a", correct: 8, of: 10), session("short", correct: 5, of: 5), best])
        XCTAssertEqual(history.comparison(for: best)?.isPersonalBest, true)
    }

    func testATieIsNotAPersonalBest() {
        let tie = session("tie", correct: 8, of: 10)
        let history = SessionHistory(records: [session("a", correct: 16, of: 20), tie])
        XCTAssertEqual(history.comparison(for: tie)?.isPersonalBest, false)
    }

    func testNoPersonalBestWithoutAnEarlierSessionAsLong() {
        let long = session("long", correct: 20, of: 20)
        let history = SessionHistory(records: [session("a", correct: 5, of: 10), long])
        XCTAssertEqual(history.comparison(for: long)?.isPersonalBest, false)
    }

    func testMovedDegreesNeedTwoFullWindows() {
        let history = SessionHistory(records: [degreeSession("a", .three, results: Array(repeating: false, count: 20) + Array(repeating: true, count: 19))])
        XCTAssertTrue(history.movedDegrees(for: doMiSol).isEmpty)
    }

    func testMovedDegreeComparesTheLastTwentyAnswersWithTheTwentyBefore() {
        let old = Array(repeating: true, count: 10)
        let previous = Array(repeating: false, count: 9) + Array(repeating: true, count: 11)
        let recent = Array(repeating: false, count: 5) + Array(repeating: true, count: 15)
        let history = SessionHistory(records: [
            degreeSession("a", .three, results: old + previous), degreeSession("b", .three, results: recent),
        ])
        XCTAssertEqual(history.movedDegrees(for: doMiSol), [MovedDegree(degree: .three, previousAccuracy: 0.55, recentAccuracy: 0.75)])
    }

    func testAChangeUnderTwentyPointsIsNotReported() {
        let previous = Array(repeating: false, count: 10) + Array(repeating: true, count: 10)
        let recent = Array(repeating: false, count: 7) + Array(repeating: true, count: 13)
        let history = SessionHistory(records: [degreeSession("a", .three, results: previous + recent)])
        XCTAssertTrue(history.movedDegrees(for: doMiSol).isEmpty)
    }

    func testMovedDegreesListImprovementsFirstThenLargerChangesThenLowerDegrees() {
        func results(previous: Int, recent: Int) -> [Bool] {
            window(correct: previous) + window(correct: recent)
        }
        let history = SessionHistory(records: [
            degreeSession("one", .one, results: results(previous: 20, recent: 4)),
            degreeSession("three", .three, results: results(previous: 10, recent: 14)),
            degreeSession("five", .five, results: results(previous: 10, recent: 18)),
            degreeSession("seven", .seven, results: results(previous: 2, recent: 6)),
        ])
        XCTAssertEqual(history.movedDegrees(for: doMiSol).map(\.degree), [.five, .three, .seven])
    }

    func testMovedDegreesOnlyCountTheExercise() {
        let history = SessionHistory(records: [
            degreeSession("a", .three, results: window(correct: 0)),
            degreeSession("b", .three, results: window(correct: 20), exercise: doMiSolDrone),
        ])
        XCTAssertTrue(history.movedDegrees(for: doMiSol).isEmpty)
    }

    func testTrendHasARollingMeanOverFiveComparableSessions() {
        let records = [2, 4, 6, 8, 10, 10].map { session("s\($0)", correct: $0, of: 10) }
        let history = SessionHistory(records: [session("short", correct: 0, of: 4)] + records)
        let trend = history.trend(for: doMiSol)
        XCTAssertEqual(trend.map(\.sessionID), records.map(\.id))
        XCTAssertEqual(trend.map(\.accuracy), [0.2, 0.4, 0.6, 0.8, 1, 1])
        XCTAssertEqual(trend[0].rollingMean, 0.2, accuracy: 1e-12)
        XCTAssertEqual(trend[1].rollingMean, 0.3, accuracy: 1e-12)
        XCTAssertEqual(trend[5].rollingMean, 0.76, accuracy: 1e-12)
    }

    func testTrendIsEmptyWithoutSessions() {
        XCTAssertTrue(SessionHistory().trend(for: doMiSol).isEmpty)
    }

    private func window(correct: Int) -> [Bool] {
        Array(repeating: false, count: SessionHistory.degreeWindow - correct) + Array(repeating: true, count: correct)
    }

    private func session(_ id: String, correct: Int, of count: Int, exercise: String? = nil) -> SessionRecord {
        let results = Array(repeating: true, count: correct) + Array(repeating: false, count: count - correct)
        return degreeSession(id, .one, results: results, exercise: exercise)
    }

    private func degreeSession(_ id: String, _ degree: ScaleDegree, results: [Bool], exercise: String? = nil) -> SessionRecord {
        let answers = results.map { correct in
            AnswerRecord(key: Key(tonic: 2), degree: degree, answered: correct ? degree : .two, replays: 1, seconds: 1.2)
        }
        let settings = SessionRecord.Settings(noteSet: .init(.doMiSol), context: .cadence, questionCount: 20)
        return SessionRecord(id: id, startedAt: "2026-12-19T10:00:00.000Z", endedAt: "2026-12-19T10:05:00.000Z",
                             exercise: exercise ?? doMiSol, settings: settings, answers: answers, endedEarly: false)
    }
}
