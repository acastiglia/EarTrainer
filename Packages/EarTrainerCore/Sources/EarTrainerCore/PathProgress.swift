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

    /// The levels, in path order, that the session passes: those of its exercise not passed before whose rule
    /// `history` now meets, and every earlier level not passed before whose notes all belong to one of them, since
    /// passing a level shows the earlier ones it includes are known. `history` should already include the session.
    public func newlyPassedLevels(after session: SessionRecord, on path: LevelPath, history: SessionHistory,
                                  timeZone: TimeZone) -> [Level] {
        let met = path.levels.filter { level in
            level.exercise == session.exercise && !isPassed(level)
                && history.unlockProgress(for: level, timeZone: timeZone).isMet
        }
        let metIDs = Set(met.map(\.id))
        return path.levels.enumerated().filter { index, level in
            metIDs.contains(level.id)
                || (!isPassed(level) && met.contains { passed in
                    (path.levels.firstIndex { $0.id == passed.id } ?? -1) > index
                        && Set(level.noteSet.notes).isSubset(of: Set(passed.noteSet.notes))
                })
        }.map(\.element)
    }

    public mutating func pass(_ levels: [Level]) {
        for level in levels where !isPassed(level) {
            passedLevelIDs.append(level.id)
        }
    }
}
