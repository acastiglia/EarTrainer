import XCTest
@testable import EarTrainerCore

final class KeyboardTests: XCTestCase {
    func testSpansTonicToTheOctaveWhenBothAreWhiteKeys() {
        XCTAssertEqual(Keyboard.pitches(.oneOctave, in: Key(tonic: 0)), 60...72)
        XCTAssertEqual(Keyboard.pitches(.oneOctave, in: Key(tonic: 11)), 71...83)
    }

    func testWidensBySemitoneAtEachBlackKeyEnd() {
        XCTAssertEqual(Keyboard.pitches(.oneOctave, in: Key(tonic: 1)), 60...74)
        XCTAssertEqual(Keyboard.pitches(.twoOctaves, in: Key(tonic: 6)), 65...91)
    }

    func testTwoOctavesCoverEveryOctaveOneNoteInEveryKey() {
        for key in Key.all {
            let range = Keyboard.pitches(.twoOctaves, in: key)
            XCTAssertTrue(range.contains(key.tonicPitch.midi) && range.contains(key.tonicPitch.midi + 24), key.name)
        }
    }

    func testBlackKeys() {
        XCTAssertEqual((60...71).filter(Keyboard.isBlackKey), [61, 63, 66, 68, 70])
    }
}
