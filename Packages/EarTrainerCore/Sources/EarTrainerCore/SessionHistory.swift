/// How a session compares with earlier sessions of its exercise.
public struct SessionComparison: Codable, Equatable, Sendable {
    public let accuracy: Double
    /// The mean accuracy of up to `SessionHistory.comparedSessionCount` earlier sessions; nil when there are none.
    public let previousAccuracy: Double?
    public let previousSessionCount: Int
    public let isPersonalBest: Bool

    public var isFirst: Bool { previousSessionCount == 0 }
}

/// A degree whose recent answers are clearly better or worse than the ones before them.
public struct MovedDegree: Codable, Equatable, Sendable {
    public let degree: ScaleDegree
    public let previousAccuracy: Double
    public let recentAccuracy: Double
}

/// One session's accuracy on a trend chart, with the mean of it and the sessions just before it.
public struct TrendPoint: Codable, Equatable, Sendable {
    public let sessionID: String
    public let accuracy: Double
    public let rollingMean: Double
}

/// Recorded sessions, oldest first, and the comparisons made from them.
public struct SessionHistory: Equatable, Sendable {
    public static let limit = 500
    /// Sessions with fewer answers are kept but not compared.
    public static let minimumAnswers = 5
    public static let comparedSessionCount = 5
    public static let degreeWindow = 20
    /// In percentage points.
    public static let minimumDegreeChange = 20
    public static let movedDegreeLimit = 3
    public static let trendWindow = 5

    public private(set) var records: [SessionRecord]

    /// Keeps the most recent `limit` records.
    public init(records: [SessionRecord] = []) {
        self.records = Array(records.suffix(Self.limit))
    }

    /// Appends a record, dropping the oldest beyond `limit`.
    public mutating func add(_ record: SessionRecord) {
        records.append(record)
        records.removeFirst(max(0, records.count - Self.limit))
    }

    public func sessions(for exercise: String) -> [SessionRecord] {
        records.filter { $0.exercise == exercise }
    }

    /// Nil when the session has too few answers to compare. Earlier sessions are those of the same exercise
    /// before it in the history, or all of them if it isn't in the history.
    public func comparison(for session: SessionRecord) -> SessionComparison? {
        guard isComparable(session), let accuracy = session.accuracy else { return nil }
        let earlier = earlierSessions(than: session).filter(isComparable)
        let previous = earlier.suffix(Self.comparedSessionCount).compactMap(\.accuracy)
        let rivals = earlier.filter { $0.answers.count >= session.answers.count }.compactMap(\.accuracy)
        return SessionComparison(accuracy: accuracy,
                                 previousAccuracy: previous.isEmpty ? nil : mean(previous),
                                 previousSessionCount: previous.count,
                                 isPersonalBest: !rivals.isEmpty && rivals.allSatisfy { accuracy > $0 })
    }

    /// Degrees whose last `degreeWindow` answers differ from the `degreeWindow` before them by at least
    /// `minimumDegreeChange` points, at most `movedDegreeLimit`: improvements first, then larger changes, then lower degrees.
    public func movedDegrees(for exercise: String) -> [MovedDegree] {
        let answers = sessions(for: exercise).flatMap(\.answers)
        let window = Self.degreeWindow
        let moved = ScaleDegree.allCases.compactMap { degree -> (MovedDegree, Int)? in
            let results = answers.filter { $0.degree == degree }.map(\.isCorrect)
            guard results.count >= 2 * window else { return nil }
            let recent = results.suffix(window).filter { $0 }.count
            let previous = results.dropLast(window).suffix(window).filter { $0 }.count
            let change = recent - previous
            guard abs(change) * 100 >= Self.minimumDegreeChange * window else { return nil }
            let degreeChange = MovedDegree(degree: degree,
                                           previousAccuracy: Double(previous) / Double(window),
                                           recentAccuracy: Double(recent) / Double(window))
            return (degreeChange, change)
        }
        let sorted = moved.sorted { lhs, rhs in
            if (lhs.1 > 0) != (rhs.1 > 0) { return lhs.1 > 0 }
            if abs(lhs.1) != abs(rhs.1) { return abs(lhs.1) > abs(rhs.1) }
            return lhs.0.degree.rawValue < rhs.0.degree.rawValue
        }
        return sorted.prefix(Self.movedDegreeLimit).map(\.0)
    }

    /// Each comparable session's accuracy, oldest first, with the mean over it and up to `trendWindow - 1` before it.
    public func trend(for exercise: String) -> [TrendPoint] {
        let sessions = sessions(for: exercise).filter(isComparable)
        let accuracies = sessions.compactMap(\.accuracy)
        return sessions.indices.map { index in
            let window = accuracies[max(0, index - Self.trendWindow + 1)...index]
            return TrendPoint(sessionID: sessions[index].id, accuracy: accuracies[index], rollingMean: mean(Array(window)))
        }
    }

    private func isComparable(_ session: SessionRecord) -> Bool {
        session.answers.count >= Self.minimumAnswers
    }

    private func earlierSessions(than session: SessionRecord) -> [SessionRecord] {
        let sameExercise = sessions(for: session.exercise)
        guard let index = sameExercise.firstIndex(where: { $0.id == session.id }) else { return sameExercise }
        return Array(sameExercise[..<index])
    }

    private func mean(_ values: [Double]) -> Double {
        values.reduce(0, +) / Double(values.count)
    }
}
