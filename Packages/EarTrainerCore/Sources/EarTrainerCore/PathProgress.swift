import Foundation

/// A learner's progress on one path: the levels passed, in the order they were passed. A passed level stays
/// passed, even if the history that passed it is trimmed or later sessions are weaker.
public struct PathProgress: Codable, Equatable, Sendable {
    public private(set) var passedLevelIDs: [String]

    public init(passedLevelIDs: [String] = []) {
        self.passedLevelIDs = passedLevelIDs
    }

    public func isPassed(_ level: Level) -> Bool {
        passedLevelIDs.contains(level.id)
    }

    /// The first level, in path order, not yet passed; nil once every level is passed.
    public func suggestedLevel(in path: LevelPath) -> Level? {
        path.levels.first { !isPassed($0) }
    }

    /// The levels of the session's exercise, in path order, not passed before but whose rule `history` now meets.
    /// `history` should already include the session.
    public func newlyPassedLevels(after session: SessionRecord, on path: LevelPath, history: SessionHistory,
                                  timeZone: TimeZone) -> [Level] {
        path.levels.filter { level in
            level.exercise == session.exercise && !isPassed(level)
                && history.unlockProgress(for: level, timeZone: timeZone).isMet
        }
    }

    public mutating func pass(_ levels: [Level]) {
        for level in levels where !isPassed(level) {
            passedLevelIDs.append(level.id)
        }
    }
}
