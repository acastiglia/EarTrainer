import XCTest
@testable import EarTrainerCore

final class ResolutionTests: XCTestCase {
    func testPaths() {
        let expected: [ScaleDegree: [ScaleDegree]] = [
            .one: [.one],
            .two: [.two, .one],
            .three: [.three, .two, .one],
            .four: [.four, .three, .two, .one],
            .five: [.five, .six, .seven, .one],
            .six: [.six, .seven, .one],
            .seven: [.seven, .one],
            .flatTwo: [.flatTwo, .one],
            .flatThree: [.flatThree, .two, .one],
            .sharpFour: [.sharpFour, .five, .six, .seven, .one],
            .flatSix: [.flatSix, .six, .seven, .one],
            .flatSeven: [.flatSeven, .seven, .one],
        ]
        for degree in ScaleDegree.allCases {
            XCTAssertEqual(Resolution.path(from: degree), expected[degree], "\(degree)")
        }
    }

    func testDownwardPitchesInC() {
        let pitches = Resolution.pitches(from: Pitch(midi: 64), in: Key(tonic: 0))
        XCTAssertEqual(pitches.map(\.midi), [64, 62, 60])
    }

    func testUpwardPitchesEndAnOctaveAbove() {
        let pitches = Resolution.pitches(from: Pitch(midi: 67), in: Key(tonic: 0))
        XCTAssertEqual(pitches.map(\.midi), [67, 69, 71, 72])
    }

    func testChromaticPitches() {
        let key = Key(tonic: 0)
        XCTAssertEqual(Resolution.pitches(from: Pitch(midi: 66), in: key).map(\.midi), [66, 67, 69, 71, 72])
        XCTAssertEqual(Resolution.pitches(from: Pitch(midi: 63), in: key).map(\.midi), [63, 62, 60])
    }

    func testResolutionStaysOnKeyboardAndEndsOnTonic() {
        for key in Key.all {
            for degree in ScaleDegree.allCases {
                let pitches = Resolution.pitches(from: key.pitch(of: degree), in: key)
                XCTAssertTrue(pitches.allSatisfy { Keyboard.range.contains($0.midi) }, "\(key.name) \(degree)")
                XCTAssertTrue([key.tonicPitch, key.tonicPitch.transposed(by: 12)].contains(pitches.last!))
                XCTAssertEqual(pitches.map { key.degree(of: $0) }, Resolution.path(from: degree))
            }
        }
    }
}
