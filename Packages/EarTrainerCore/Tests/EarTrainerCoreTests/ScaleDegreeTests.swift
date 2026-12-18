import XCTest
@testable import EarTrainerCore

final class ScaleDegreeTests: XCTestCase {
    func testSolfegeLabels() {
        XCTAssertEqual(ScaleDegree.allCases.map(\.solfege),
                       ["do", "ra", "re", "me", "mi", "fa", "fi", "sol", "le", "la", "te", "ti"])
    }

    func testNumberLabels() {
        XCTAssertEqual(ScaleDegree.allCases.map(\.number),
                       ["1", "♭2", "2", "♭3", "3", "4", "♯4", "5", "♭6", "6", "♭7", "7"])
    }

    func testSemitonesCoverOneOctave() {
        XCTAssertEqual(ScaleDegree.allCases.map(\.semitones), Array(0...11))
        XCTAssertEqual(ScaleDegree.allCases.map(\.id), Array(0...11))
    }

    func testDiatonicDegrees() {
        XCTAssertEqual(ScaleDegree.diatonic.map(\.semitones), [0, 2, 4, 5, 7, 9, 11])
        XCTAssertEqual(ScaleDegree.allCases.filter(\.isDiatonic), ScaleDegree.diatonic)
    }
}
