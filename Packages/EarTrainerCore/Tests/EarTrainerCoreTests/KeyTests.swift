import XCTest
@testable import EarTrainerCore

final class KeyTests: XCTestCase {
    func testNames() {
        XCTAssertEqual(Key.all.map(\.name),
                       ["C major", "D♭ major", "D major", "E♭ major", "E major", "F major",
                        "F♯ major", "G major", "A♭ major", "A major", "B♭ major", "B major"])
    }

    func testTonicPitchIsInFourthOctave() {
        XCTAssertEqual(Key.all.map(\.tonicPitch.midi), Array(60...71))
    }

    func testNoteNamesInCMajor() {
        let names = ScaleDegree.allCases.map { Key(tonic: 0).noteName(of: $0) }
        XCTAssertEqual(names, ["C", "D♭", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"])
    }

    func testNoteNamesInFSharpMajor() {
        let names = ScaleDegree.diatonic.map { Key(tonic: 6).noteName(of: $0) }
        XCTAssertEqual(names, ["F♯", "G♯", "A♯", "B", "C♯", "D♯", "E♯"])
    }

    func testNoteNamesInBFlatMajor() {
        let names = ScaleDegree.diatonic.map { Key(tonic: 10).noteName(of: $0) }
        XCTAssertEqual(names, ["B♭", "C", "D", "E♭", "F", "G", "A"])
    }

    func testNoteNamesInFMajor() {
        let key = Key(tonic: 5)
        XCTAssertEqual(key.noteName(of: .four), "B♭")
        XCTAssertEqual(key.noteName(of: .sharpFour), "B")
    }

    func testDoubleFlatAndSharpSpelling() {
        XCTAssertEqual(Key(tonic: 1).noteName(of: .flatSix), "B𝄫")
        XCTAssertEqual(Key(tonic: 6).noteName(of: .seven), "E♯")
        XCTAssertEqual(Key(tonic: 3).noteName(of: .flatThree), "G♭")
        XCTAssertEqual(Key(tonic: 6).noteName(of: .sharpFour), "B♯")
    }

    func testDegreeOfPitchAcrossOctaves() {
        let key = Key(tonic: 7)
        for octaveShift in [-24, -12, 0, 12, 24] {
            for degree in ScaleDegree.allCases {
                let pitch = key.pitch(of: degree).transposed(by: octaveShift)
                XCTAssertEqual(key.degree(of: pitch), degree)
            }
        }
    }

    func testPitchOfDegreeAddsSemitonesToTonic() {
        let key = Key(tonic: 9)
        XCTAssertEqual(key.pitch(of: .five).midi, 69 + 7)
    }

    func testDegreeOfPitchBelowMiddleC() {
        XCTAssertEqual(Key(tonic: 2).degree(of: Pitch(midi: 0)), .flatSeven)
    }
}
