import XCTest
@testable import EarTrainerCore

final class NoteSetTests: XCTestCase {
    func testBuiltInIDsAndTitles() {
        XCTAssertEqual(NoteSet.builtIns.map(\.id), ["doMiSol", "doMiSolDo", "doMiSolFaTi", "doReMiFa", "solLaTiDo", "diatonic", "chromatic"])
        XCTAssertEqual(NoteSet.builtIns.map(\.title),
                       ["Do, Mi, Sol", "Do, Mi, Sol, Do", "Do, Mi, Sol + Fa, Ti", "Do, Re, Mi, Fa", "Sol, La, Ti, Do", "Diatonic", "Chromatic"])
    }

    func testBuiltInNotesAndDegrees() {
        XCTAssertEqual(NoteSet.doMiSol.degrees, [.one, .three, .five])
        XCTAssertEqual(NoteSet.doMiSolDo.degrees, [.one, .three, .five])
        XCTAssertEqual(NoteSet.doMiSolDo.notes,
                       [PresetNote(.one), PresetNote(.three), PresetNote(.five), PresetNote(.one, octave: 1)])
        XCTAssertEqual(NoteSet.diatonic.notes, ScaleDegree.diatonic.map { PresetNote($0) })
        XCTAssertEqual(NoteSet.doMiSolFaTi.notes, [ScaleDegree.one, .three, .four, .five, .seven].map { PresetNote($0) })
        XCTAssertEqual(NoteSet.doReMiFa.degrees, [.one, .two, .three, .four])
        XCTAssertEqual(NoteSet.solLaTiDo.degrees, [.one, .five, .six, .seven])
        XCTAssertEqual(NoteSet.diatonic.degrees, ScaleDegree.diatonic)
        XCTAssertEqual(NoteSet.chromatic.degrees, ScaleDegree.allCases)
    }

    func testLooksUpBuiltInsByID() {
        XCTAssertEqual(NoteSet.builtIn(id: "solLaTiDo"), .solLaTiDo)
        XCTAssertNil(NoteSet.builtIn(id: "nope"))
        XCTAssertNil(NoteSet.builtIn(id: ""))
    }

    func testSortsNotesByPitchAboveTheTonic() {
        let noteSet = NoteSet(id: "x", title: "x",
                              notes: [PresetNote(.two, octave: 1), PresetNote(.seven), PresetNote(.one, octave: 1), PresetNote(.three)])
        XCTAssertEqual(noteSet?.notes,
                       [PresetNote(.three), PresetNote(.seven), PresetNote(.one, octave: 1), PresetNote(.two, octave: 1)])
        XCTAssertEqual(noteSet?.degrees, [.one, .two, .three, .seven])
    }

    func testRemovesDuplicateNotes() {
        let noteSet = NoteSet(id: "x", title: "x", notes: [PresetNote(.five), PresetNote(.one), PresetNote(.five)])
        XCTAssertEqual(noteSet?.notes, [PresetNote(.one), PresetNote(.five)])
    }

    func testRejectsFewerThanTwoDegrees() {
        XCTAssertNil(NoteSet(id: "x", title: "x", notes: []))
        XCTAssertNil(NoteSet(id: "x", title: "x", notes: [PresetNote(.one)]))
        XCTAssertNil(NoteSet(id: "x", title: "x", notes: [PresetNote(.one), PresetNote(.one, octave: 1)]))
    }

    func testRejectsOctavesOutsideZeroAndOne() {
        XCTAssertNil(NoteSet(id: "x", title: "x", notes: [PresetNote(.one), PresetNote(.three, octave: 2)]))
        XCTAssertNil(NoteSet(id: "x", title: "x", notes: [PresetNote(.one), PresetNote(.three, octave: -1)]))
    }

    func testExerciseIdentity() {
        XCTAssertEqual(NoteSet.doMiSol.exerciseIdentity(context: .cadence, cadenceFrequency: .every, targetRange: .oneOctave),
                       "0.0,4.0,7.0|cadence|every|oneOctave")
        XCTAssertEqual(NoteSet.doMiSolDo.exerciseIdentity(context: .drone, cadenceFrequency: .every, targetRange: .twoOctaves),
                       "0.0,4.0,7.0,0.1|drone|every|twoOctaves")
    }

    func testExerciseIdentityIgnoresIDAndTitle() {
        let copy = NoteSet(id: "custom", title: "Triad", notes: [PresetNote(.five), PresetNote(.three), PresetNote(.one)])!
        XCTAssertEqual(copy.exerciseIdentity(context: .cadence, cadenceFrequency: .every, targetRange: .oneOctave),
                       NoteSet.doMiSol.exerciseIdentity(context: .cadence, cadenceFrequency: .every, targetRange: .oneOctave))
    }
}
