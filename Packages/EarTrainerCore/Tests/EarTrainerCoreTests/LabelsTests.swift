import XCTest
@testable import EarTrainerCore

final class LabelsTests: XCTestCase {
    func testLabelStyles() {
        let key = Key(tonic: 1)
        XCTAssertEqual(DegreeLabelStyle.solfege.label(for: .flatSix, in: key), "le")
        XCTAssertEqual(DegreeLabelStyle.number.label(for: .flatSix, in: key), "♭6")
        XCTAssertEqual(DegreeLabelStyle.noteName.label(for: .flatSix, in: key), "B𝄫")
    }

    func testStyleTitles() {
        XCTAssertEqual(DegreeLabelStyle.allCases.map(\.title), ["Solfège", "Numbers", "Note names"])
    }

    func testPresetTitles() {
        XCTAssertEqual(DegreePreset.allCases.map(\.title), ["Do, Mi, Sol", "Do, Mi, Sol, Do", "Do, Re, Mi, Fa", "Sol, La, Ti, Do", "Diatonic", "Chromatic"])
    }

    func testPresetDegrees() {
        XCTAssertEqual(DegreePreset.doMiSol.degrees, [.one, .three, .five])
        XCTAssertEqual(DegreePreset.doMiSolDo.degrees, [.one, .three, .five])
        XCTAssertEqual(DegreePreset.doMiSolDo.notes,
                       [PresetNote(.one), PresetNote(.three), PresetNote(.five), PresetNote(.one, octave: 1)])
        XCTAssertEqual(DegreePreset.diatonic.notes, ScaleDegree.diatonic.map { PresetNote($0) })
        XCTAssertEqual(DegreePreset.doReMiFa.degrees, [.one, .two, .three, .four])
        XCTAssertEqual(DegreePreset.solLaTiDo.degrees, [.one, .five, .six, .seven])
        XCTAssertEqual(DegreePreset.diatonic.degrees, ScaleDegree.diatonic)
        XCTAssertEqual(DegreePreset.chromatic.degrees, ScaleDegree.allCases)
    }
}
