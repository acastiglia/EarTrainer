import Foundation

/// When a level counts as passed, judged over a window of the learner's most recent sessions of its exercise.
public struct UnlockRule: Codable, Hashable, Sendable {
    /// How many of the latest sessions make the window.
    public let sessions: Int
    public let overallPercent: Int
    public let sessionPercent: Int
    public let degreePercent: Int
    /// The fewest answers a degree is judged on.
    public let degreeAnswers: Int
    /// How many different calendar days the window's sessions must start on.
    public let days: Int

    public init(sessions: Int, overallPercent: Int, sessionPercent: Int, degreePercent: Int, degreeAnswers: Int, days: Int) {
        self.sessions = sessions
        self.overallPercent = overallPercent
        self.sessionPercent = sessionPercent
        self.degreePercent = degreePercent
        self.degreeAnswers = degreeAnswers
        self.days = days
    }

    public static let standard = UnlockRule(sessions: 3, overallPercent: 90, sessionPercent: 80, degreePercent: 80,
                                            degreeAnswers: 5, days: 2)

    /// Shorter sessions neither pass nor block a level.
    public static let minimumSessionAnswers = 10
    /// A window with fewer answers reaches back to earlier sessions, up to `maximumWindowSessions`.
    public static let windowAnswers = 30
    public static let maximumWindowSessions = 6
}

/// How a level stands against its unlock rule, for the level card.
public struct UnlockProgress: Codable, Equatable, Sendable {
    public struct WindowSession: Codable, Equatable, Sendable {
        public let id: String
        public let correct: Int
        public let answers: Int
        public let accuracy: Double
        public let isMet: Bool
    }

    /// A degree's result over the answers it is judged on.
    public struct DegreeResult: Codable, Equatable, Sendable {
        public let degree: ScaleDegree
        public let correct: Int
        public let answers: Int
        /// Nil without answers.
        public let accuracy: Double?
        public let isMet: Bool
    }

    /// Oldest first.
    public let sessions: [WindowSession]
    /// Nil for an empty window.
    public let overallAccuracy: Double?
    /// In ascending order of degree.
    public let degrees: [DegreeResult]
    /// The lowest unmet degree if any is unmet, otherwise the lowest; a degree without answers is lowest.
    public let weakestDegree: DegreeResult
    public let days: Int
    public let hasEnoughSessions: Bool
    public let isOverallMet: Bool
    public let isEverySessionMet: Bool
    public let isEveryDegreeMet: Bool
    public let hasEnoughDays: Bool
    public let isMet: Bool
}

extension SessionHistory {
    /// The sessions a level's rule is judged on, oldest first: the latest `rule.sessions` of the exercise with at least
    /// `UnlockRule.minimumSessionAnswers` answers, reaching back while they hold fewer than `UnlockRule.windowAnswers`.
    public func unlockWindow(for exercise: String, rule: UnlockRule) -> [SessionRecord] {
        let counted = countedSessions(for: exercise)
        var count = min(rule.sessions, counted.count)
        while count < counted.count, count < UnlockRule.maximumWindowSessions,
              counted.suffix(count).map(\.answers.count).reduce(0, +) < UnlockRule.windowAnswers {
            count += 1
        }
        return Array(counted.suffix(count))
    }

    /// Days are calendar days in `timeZone`, by when each session started.
    public func unlockProgress(for level: Level, timeZone: TimeZone) -> UnlockProgress {
        let rule = level.unlock
        let window = unlockWindow(for: level.exercise, rule: rule)
        let windowAnswers = window.flatMap(\.answers)
        let countedAnswers = countedSessions(for: level.exercise).flatMap(\.answers)
        let sessions = window.map { session in
            UnlockProgress.WindowSession(id: session.id, correct: session.correctCount, answers: session.answers.count,
                                         accuracy: session.accuracy ?? 0,
                                         isMet: meets(rule.sessionPercent, correct: session.correctCount, of: session.answers.count))
        }
        let degrees = level.noteSet.degrees.map { degree in
            degreeResult(degree, windowAnswers: windowAnswers, countedAnswers: countedAnswers, rule: rule)
        }
        let correct = windowAnswers.filter(\.isCorrect).count
        let days = Set(window.compactMap { calendarDay(of: $0.startedAt, in: timeZone) }).count
        let hasEnoughSessions = window.count >= rule.sessions
        let isOverallMet = meets(rule.overallPercent, correct: correct, of: windowAnswers.count)
        let isEverySessionMet = !sessions.isEmpty && sessions.allSatisfy(\.isMet)
        let isEveryDegreeMet = degrees.allSatisfy(\.isMet)
        let hasEnoughDays = days >= rule.days
        return UnlockProgress(
            sessions: sessions,
            overallAccuracy: windowAnswers.isEmpty ? nil : Double(correct) / Double(windowAnswers.count),
            degrees: degrees,
            weakestDegree: weakest(of: degrees),
            days: days,
            hasEnoughSessions: hasEnoughSessions,
            isOverallMet: isOverallMet,
            isEverySessionMet: isEverySessionMet,
            isEveryDegreeMet: isEveryDegreeMet,
            hasEnoughDays: hasEnoughDays,
            isMet: hasEnoughSessions && isOverallMet && isEverySessionMet && isEveryDegreeMet && hasEnoughDays)
    }

    private func countedSessions(for exercise: String) -> [SessionRecord] {
        sessions(for: exercise).filter { $0.answers.count >= UnlockRule.minimumSessionAnswers }
    }

    /// Judged over the window, or over the degree's last `rule.degreeAnswers` answers when the window has fewer.
    private func degreeResult(_ degree: ScaleDegree, windowAnswers: [AnswerRecord], countedAnswers: [AnswerRecord],
                              rule: UnlockRule) -> UnlockProgress.DegreeResult {
        let inWindow = windowAnswers.filter { $0.degree == degree }
        let judged = inWindow.count >= rule.degreeAnswers
            ? inWindow
            : Array(countedAnswers.filter { $0.degree == degree }.suffix(rule.degreeAnswers))
        let correct = judged.filter(\.isCorrect).count
        return UnlockProgress.DegreeResult(
            degree: degree, correct: correct, answers: judged.count,
            accuracy: judged.isEmpty ? nil : Double(correct) / Double(judged.count),
            isMet: judged.count >= rule.degreeAnswers && meets(rule.degreePercent, correct: correct, of: judged.count))
    }

    private func weakest(of degrees: [UnlockProgress.DegreeResult]) -> UnlockProgress.DegreeResult {
        func rank(_ result: UnlockProgress.DegreeResult) -> (Int, Double) {
            (result.isMet ? 1 : 0, result.accuracy ?? -1)
        }
        var weakest = degrees[0]
        for result in degrees.dropFirst() where rank(result) < rank(weakest) {
            weakest = result
        }
        return weakest
    }

    private func meets(_ percent: Int, correct: Int, of answers: Int) -> Bool {
        answers > 0 && correct * 100 >= percent * answers
    }

    private func calendarDay(of time: String, in timeZone: TimeZone) -> String? {
        guard let date = Self.date(fromISO8601: time) else { return nil }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        let components = calendar.dateComponents([.year, .month, .day], from: date)
        guard let year = components.year, let month = components.month, let day = components.day else { return nil }
        return "\(year)-\(month)-\(day)"
    }

    private static func date(fromISO8601 time: String) -> Date? {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = formatter.date(from: time) { return date }
        formatter.formatOptions = [.withInternetDateTime]
        return formatter.date(from: time)
    }
}
