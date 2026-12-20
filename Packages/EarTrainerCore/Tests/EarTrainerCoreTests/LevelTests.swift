import XCTest
@testable import EarTrainerCore

final class LevelTests: XCTestCase {
    private let path = LevelPath.majorKeys

    func testMajorKeysHasThirteenNumberedLevelsAndDoesntLock() {
        XCTAssertEqual(path.id, "majorKeys")
        XCTAssertEqual(path.title, "Major keys")
        XCTAssertFalse(path.locksLevels)
        XCTAssertEqual(path.levels.map(\.id), (1...13).map { "majorKeys.\($0)" })
        XCTAssertEqual(path.levels[5].title, "Level 6 · Fa")
        XCTAssertEqual(path.levels[8].title, "Level 9 · Me, Le")
    }

    func testEachOfTheFirstElevenLevelsAddsItsNewNotesToTheOneBefore() {
        var previous: [PresetNote] = []
        for level in path.levels.prefix(11) {
            XCTAssertFalse(level.newNotes.isEmpty, level.id)
            XCTAssertEqual(Set(level.noteSet.notes), Set(previous + level.newNotes), level.id)
            previous = level.noteSet.notes
        }
    }

    func testUpperDoStaysInPlayUntilAllTwelve() {
        let upperDo = PresetNote(.one, octave: 1)
        XCTAssertEqual(path.levels.map { $0.noteSet.notes.contains(upperDo) },
                       [false, false] + Array(repeating: true, count: 9) + [false, false])
    }

    func testTheLastTwoLevelsAreChromaticWithACadenceThenADrone() {
        let allTwelve = path.levels[11]
        let drone = path.levels[12]
        XCTAssertEqual(allTwelve.noteSet.notes, NoteSet.chromatic.notes)
        XCTAssertEqual(drone.noteSet.notes, NoteSet.chromatic.notes)
        XCTAssertEqual(path.levels.map(\.context), Array(repeating: .cadence, count: 12) + [.drone])
    }

    func testEveryLevelIsADifferentExerciseWithTheStandardRule() {
        XCTAssertEqual(Set(path.levels.map(\.exercise)).count, path.levels.count)
        XCTAssertTrue(path.levels.allSatisfy { $0.unlock == .standard && $0.cadenceFrequency == .every && $0.targetRange == .oneOctave })
    }

    func testALevelIsTheSameExerciseAsFreePracticeOfItsNotes() {
        XCTAssertEqual(path.levels[2].exercise,
                       NoteSet.doMiSolDo.exerciseIdentity(context: .cadence, cadenceFrequency: .every, targetRange: .oneOctave))
        XCTAssertEqual(path.levels[12].exercise,
                       NoteSet.chromatic.exerciseIdentity(context: .drone, cadenceFrequency: .every, targetRange: .oneOctave))
    }

    func testLevelNeedsAValidNoteSetContainingItsNewNotes() {
        XCTAssertNil(Level(id: "a", title: "A", notes: [PresetNote(.one)], newNotes: []))
        XCTAssertNil(Level(id: "a", title: "A", notes: [PresetNote(.one), PresetNote(.five)], newNotes: [PresetNote(.two)]))
        let level = Level(id: "a", title: "A", notes: [PresetNote(.five), PresetNote(.one)], newNotes: [PresetNote(.five), PresetNote(.one)])
        XCTAssertEqual(level?.newNotes, [PresetNote(.one), PresetNote(.five)])
        XCTAssertEqual(level?.noteSet.id, "a")
    }

    func testLevelLookupByID() {
        XCTAssertEqual(path.level(id: "majorKeys.4")?.title, "Level 4 · Re")
        XCTAssertNil(path.level(id: "majorKeys.14"))
    }
}
