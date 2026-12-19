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

    func testSingleNoteStaysWithinPeakAndIsReleasedByTheEnd() {
        let renderer = ToneRenderer(sampleRate: 8_000)
        let samples = renderer.render([NoteEvent(pitches: [.a4], start: 0, duration: 1)])
        let maxAmplitude = samples.map(abs).max()!
        XCTAssertLessThanOrEqual(maxAmplitude, renderer.peak)
        XCTAssertGreaterThan(maxAmplitude, renderer.peak / 2)
        XCTAssertEqual(samples.last!, 0, accuracy: 1e-3, "note should be released by the end")
    }

    func testNoteIsAsLoudAfterACadenceAsAlone() {
        let renderer = ToneRenderer(sampleRate: 8_000)
        let key = Key(tonic: 0)
        let cadence = Cadence.events(in: key, noteDuration: 0.6)
        let target = NoteEvent(pitches: [Pitch(midi: 67)], start: 3, duration: 0.9)
        let afterCadence = renderer.render(cadence + [target])
        let alone = renderer.render([NoteEvent(pitches: [Pitch(midi: 67)], start: 0, duration: 0.9)])
        XCTAssertEqual(peak(afterCadence, seconds: 3...3.5, rate: 8_000), peak(alone, seconds: 0...0.5, rate: 8_000),
                       accuracy: 1e-4)
    }

    func testLoudMixIsScaledDownToTheCeiling() {
        let renderer = ToneRenderer(sampleRate: 8_000)
        let cluster = NoteEvent(pitches: (60..<68).map(Pitch.init(midi:)), start: 0, duration: 1)
        let maxAmplitude = renderer.render([cluster]).map(abs).max()!
        XCTAssertEqual(maxAmplitude, ToneRenderer.ceiling, accuracy: 1e-4)
    }

    func testEmptyInputRendersSilence() {
        let samples = ToneRenderer(sampleRate: 8_000).render([])
        XCTAssertTrue(samples.allSatisfy { $0 == 0 })
    }

    private func peak(_ samples: [Float], seconds: ClosedRange<Double>, rate: Double) -> Float {
        samples[Int(seconds.lowerBound * rate)..<Int(seconds.upperBound * rate)].map(abs).max()!
    }

    func testSustainedNoteKeepsAmplitudeWhileNormalNoteDecays() {
        let renderer = ToneRenderer(sampleRate: 8_000, peak: 1)
        func lateToEarlyRatio(isSustained: Bool) -> Float {
            let note = NoteEvent(pitches: [.a4], start: 0, duration: 3, isSustained: isSustained)
            let samples = renderer.render([note])
            return peak(samples, seconds: 2.5...2.9, rate: 8_000) / peak(samples, seconds: 0.1...0.5, rate: 8_000)
        }
        XCTAssertEqual(lateToEarlyRatio(isSustained: true), 1, accuracy: 0.01)
        XCTAssertLessThan(lateToEarlyRatio(isSustained: false), 0.2)
    }

    func testLevelScalesNoteRelativeToAnother() {
        let renderer = ToneRenderer(sampleRate: 8_000, peak: 1)
        let events = [NoteEvent(pitches: [.a4], start: 0, duration: 0.5),
                      NoteEvent(pitches: [.a4], start: 1, duration: 0.5, level: 0.5)]
        let samples = renderer.render(events)
        let ratio = peak(samples, seconds: 1.0...1.1, rate: 8_000) / peak(samples, seconds: 0...0.1, rate: 8_000)
        XCTAssertEqual(ratio, 0.5, accuracy: 0.05)
    }
}
