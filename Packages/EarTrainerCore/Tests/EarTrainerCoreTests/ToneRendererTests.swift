import XCTest
@testable import EarTrainerCore

final class ToneRendererTests: XCTestCase {
    func testLengthCoversEventsPlusRelease() {
        let renderer = ToneRenderer(sampleRate: 8_000)
        let events = [NoteEvent(pitches: [.a4], start: 0, duration: 0.5),
                      NoteEvent(pitches: [.middleC], start: 0.5, duration: 0.5)]
        let samples = renderer.render(events)
        XCTAssertEqual(samples.count, Int(((1.0 + renderer.release) * 8_000).rounded(.up)))
    }

    func testOutputIsNormalisedToPeak() {
        let renderer = ToneRenderer(sampleRate: 8_000)
        let chord = [NoteEvent(pitches: [60, 64, 67, 71].map(Pitch.init(midi:)), start: 0, duration: 1)]
        let samples = renderer.render(chord)
        let maxAmplitude = samples.map(abs).max()!
        XCTAssertEqual(maxAmplitude, renderer.peak, accuracy: 1e-5)
        XCTAssertEqual(samples.last!, 0, accuracy: 1e-3, "note should be released by the end")
    }

    func testEmptyInputRendersSilence() {
        let samples = ToneRenderer(sampleRate: 8_000).render([])
        XCTAssertTrue(samples.allSatisfy { $0 == 0 })
    }
}
