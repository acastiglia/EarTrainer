import XCTest
@testable import EarTrainerCore

final class PianoSamplesTests: XCTestCase {
    func testTrimsLeadingSilenceToJustBeforeTheOnsetAndNormalizes() {
        let note = RecordedNote(pitch: .a4, sampleRate: 1_000, samples: [0, 0.01, 0, 0.03, 1, -2, 0.5])
        XCTAssertEqual(note.samples, [0.015, 0.5, -1, 0.25])
    }

    func testKeepsTheStartWhenTheOnsetIsWithinThePreroll() {
        let note = RecordedNote(pitch: .a4, sampleRate: 4_000, samples: [0, 0.5, -0.25])
        XCTAssertEqual(note.samples, [0, 1, -0.5])
    }

    func testSilentRecordingLeavesNoSamples() {
        XCTAssertEqual(RecordedNote(pitch: .a4, sampleRate: 1_000, samples: [0, 0, 0]).samples, [])
        XCTAssertEqual(RecordedNote(pitch: .a4, sampleRate: 1_000, samples: []).samples, [])
    }

    func testNearestPrefersTheLowerOfTwoEquallyCloseNotes() {
        let bank = PianoSamples([60, 64].reversed().map { RecordedNote(pitch: Pitch(midi: $0), sampleRate: 1_000, samples: [1]) })
        let nearest = { (midi: Int) in bank.nearest(to: Pitch(midi: midi))?.pitch.midi }
        XCTAssertEqual(nearest(60), 60)
        XCTAssertEqual(nearest(61), 60)
        XCTAssertEqual(nearest(62), 60)
        XCTAssertEqual(nearest(63), 64)
        XCTAssertEqual(nearest(64), 64)
    }

    func testNearestUsesTheEndsForPitchesOutOfRange() {
        let bank = PianoSamples([60, 64].map { RecordedNote(pitch: Pitch(midi: $0), sampleRate: 1_000, samples: [1]) })
        XCTAssertEqual(bank.nearest(to: Pitch(midi: 21))?.pitch.midi, 60)
        XCTAssertEqual(bank.nearest(to: Pitch(midi: 108))?.pitch.midi, 64)
    }

    func testEmptyBankHasNoNearestNote() {
        XCTAssertNil(PianoSamples([]).nearest(to: .a4))
    }

    func testFilesAreEveryMinorThirdFromA2ToC7() {
        let files = PianoSamples.files
        XCTAssertEqual(files.map(\.name), ["A2", "C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4", "A4",
                                           "C5", "Ds5", "Fs5", "A5", "C6", "Ds6", "Fs6", "A6", "C7"])
        XCTAssertEqual(files.map(\.pitch.midi), Array(stride(from: 45, through: 96, by: 3)))
    }
}
