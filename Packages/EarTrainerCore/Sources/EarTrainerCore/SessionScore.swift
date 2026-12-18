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
