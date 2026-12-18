/// Running score for the current practice session.
public struct SessionScore: Equatable, Sendable {
    public private(set) var answered = 0
    public private(set) var correct = 0
    public private(set) var streak = 0
    public private(set) var bestStreak = 0

    public init() {}

    public var accuracy: Double? {
        answered == 0 ? nil : Double(correct) / Double(answered)
    }

    public mutating func record(correct isCorrect: Bool) {
        answered += 1
        if isCorrect {
            correct += 1
            streak += 1
            bestStreak = max(bestStreak, streak)
        } else {
            streak = 0
        }
    }
}

/// Lifetime results per answer, so the app can show what needs work. Codable for persistence.
public struct Statistics: Codable, Equatable, Sendable {
    public struct Record: Codable, Equatable, Sendable {
        public var attempts = 0
        public var correct = 0
        /// How often each wrong answer was given for this item, keyed by answer id.
        public var confusions: [String: Int] = [:]

        public var accuracy: Double? {
            attempts == 0 ? nil : Double(correct) / Double(attempts)
        }
    }

    public private(set) var records: [String: Record] = [:]

    public init() {}

    public mutating func record(question: Question, given: Answer) {
        var record = records[question.correctAnswer.id, default: Record()]
        record.attempts += 1
        if question.isCorrect(given) {
            record.correct += 1
        } else {
            record.confusions[given.id, default: 0] += 1
        }
        records[question.correctAnswer.id] = record
    }

    public func record(for answer: Answer) -> Record {
        records[answer.id] ?? Record()
    }

    /// Answers with the lowest accuracy first, ignoring ones tried fewer than `minimumAttempts` times.
    public func weakest(among answers: [Answer], minimumAttempts: Int = 5) -> [Answer] {
        answers
            .compactMap { answer -> (Answer, Double)? in
                let record = record(for: answer)
                guard record.attempts >= minimumAttempts, let accuracy = record.accuracy else { return nil }
                return (answer, accuracy)
            }
            .sorted { $0.1 < $1.1 }
            .map(\.0)
    }

    public mutating func reset() {
        records = [:]
    }
}
