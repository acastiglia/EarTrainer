/// Lifetime results per scale degree, so the app can show what needs work. Codable for persistence.
public struct Statistics: Codable, Equatable, Sendable {
    public struct Record: Codable, Equatable, Sendable {
        public var attempts = 0
        public var correct = 0
        /// How often each wrong answer was given for this degree.
        public var confusions: [ScaleDegree: Int] = [:]

        public init() {}

        public var accuracy: Double? {
            attempts == 0 ? nil : Double(correct) / Double(attempts)
        }
    }

    public struct Confusion: Equatable, Sendable {
        public let expected: ScaleDegree
        public let answered: ScaleDegree
        public let count: Int
    }

    private var records: [ScaleDegree: Record] = [:]

    public init() {}

    public var isEmpty: Bool { records.isEmpty }

    public mutating func record(expected: ScaleDegree, answered: ScaleDegree) {
        var record = records[expected, default: Record()]
        record.attempts += 1
        if expected == answered {
            record.correct += 1
        } else {
            record.confusions[answered, default: 0] += 1
        }
        records[expected] = record
    }

    public func record(for degree: ScaleDegree) -> Record {
        records[degree] ?? Record()
    }

    /// The most frequent wrong answers, highest count first; ties order by degree.
    public func mostCommonConfusions(limit: Int) -> [Confusion] {
        let all = records.flatMap { expected, record in
            record.confusions.map { Confusion(expected: expected, answered: $0.key, count: $0.value) }
        }
        let sorted = all.sorted {
            ($1.count, $0.expected.rawValue, $0.answered.rawValue) < ($0.count, $1.expected.rawValue, $1.answered.rawValue)
        }
        return Array(sorted.prefix(limit))
    }

    public mutating func reset() {
        records = [:]
    }
}
