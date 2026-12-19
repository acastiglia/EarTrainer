import Foundation
import XCTest
@testable import EarTrainerCore

final class ToneRendererTests: XCTestCase {
    private let rate = 8_000.0
    private let a3 = Pitch(midi: 57)
    private let a2 = Pitch(midi: 45)

    /// Plain decaying partials, with nothing else in the way of measuring their spectrum.
    private func plainRenderer(inharmonicity: Double = 0) -> ToneRenderer {
        ToneRenderer(sampleRate: rate, inharmonicity: inharmonicity, unisonDetune: 0, hammerLevel: 0, reverbLevel: 0)
    }

    func testLengthCoversEventsReleaseAndReverbTail() {
        let events = [NoteEvent(pitches: [.a4], start: 0, duration: 0.5),
                      NoteEvent(pitches: [.middleC], start: 0.5, duration: 0.5)]
        let renderer = ToneRenderer(sampleRate: rate)
        XCTAssertEqual(renderer.render(events).count,
                       Int(((1.0 + renderer.release + renderer.reverbTime) * rate).rounded(.up)))
        let dry = ToneRenderer(sampleRate: rate, reverbLevel: 0)
        XCTAssertEqual(dry.render(events).count, Int(((1.0 + dry.release) * rate).rounded(.up)))
    }

    func testSingleNoteStaysWithinPeakAndIsSilentByTheEnd() {
        let renderer = ToneRenderer(sampleRate: rate)
        for midi in 21...108 {
            let samples = renderer.render([NoteEvent(pitches: [Pitch(midi: midi)], start: 0, duration: 1)])
            XCTAssertLessThanOrEqual(samples.map(abs).max()!, renderer.peak, "MIDI \(midi)")
            XCTAssertEqual(samples.last!, 0, accuracy: 1e-3, "MIDI \(midi) should be silent by the end")
        }
        let a4 = renderer.render([NoteEvent(pitches: [.a4], start: 0, duration: 1)])
        XCTAssertGreaterThan(a4.map(abs).max()!, renderer.peak / 2)
    }

    func testNoteIsAsLoudAfterACadenceAsAlone() {
        let (afterCadence, alone) = targetPeaks(ToneRenderer(sampleRate: rate, reverbLevel: 0))
        XCTAssertEqual(afterCadence, alone, accuracy: 1e-4)
    }

    func testNoteIsNearlyAsLoudAfterACadenceWithReverb() {
        // The gain is the same, but the cadence's reverb tail still sounds faintly under the target,
        // which moves its peak by up to a couple of percent.
        let (afterCadence, alone) = targetPeaks(ToneRenderer(sampleRate: rate))
        XCTAssertEqual(afterCadence / alone, 1, accuracy: 0.03)
    }

    private func targetPeaks(_ renderer: ToneRenderer) -> (afterCadence: Float, alone: Float) {
        let cadence = Cadence.events(in: Key(tonic: 0), noteDuration: 0.6)
        let target = NoteEvent(pitches: [Pitch(midi: 67)], start: 3, duration: 0.9)
        let afterCadence = renderer.render(cadence + [target])
        let alone = renderer.render([NoteEvent(pitches: [Pitch(midi: 67)], start: 0, duration: 0.9)])
        return (peak(afterCadence, seconds: 3...3.5), peak(alone, seconds: 0...0.5))
    }

    func testLoudMixIsScaledDownToTheCeiling() {
        let renderer = ToneRenderer(sampleRate: rate)
        let cluster = NoteEvent(pitches: (60..<68).map(Pitch.init(midi:)), start: 0, duration: 1)
        let maxAmplitude = renderer.render([cluster]).map(abs).max()!
        XCTAssertEqual(maxAmplitude, ToneRenderer.ceiling, accuracy: 1e-4)
    }

    func testEmptyInputRendersSilence() {
        let samples = ToneRenderer(sampleRate: rate).render([])
        XCTAssertTrue(samples.allSatisfy { $0 == 0 })
    }

    func testSustainedNoteKeepsAmplitudeWhileNormalNoteDecays() {
        let renderer = ToneRenderer(sampleRate: rate)
        let sustained = renderer.render([NoteEvent(pitches: [.a4], start: 0, duration: 3, isSustained: true)])
        XCTAssertEqual(rms(sustained, seconds: 2.4...2.9) / rms(sustained, seconds: 1...1.5), 1, accuracy: 0.01)
        let struck = renderer.render([NoteEvent(pitches: [.a4], start: 0, duration: 3)])
        XCTAssertLessThan(rms(struck, seconds: 2.4...2.9) / rms(struck, seconds: 0.1...0.5), 0.2)
    }

    func testLevelScalesNoteRelativeToAnother() {
        let renderer = ToneRenderer(sampleRate: rate)
        let events = [NoteEvent(pitches: [.a4], start: 0, duration: 0.5),
                      NoteEvent(pitches: [.a4], start: 1, duration: 0.5, level: 0.5)]
        let samples = renderer.render(events)
        let ratio = peak(samples, seconds: 1.0...1.1) / peak(samples, seconds: 0...0.1)
        XCTAssertEqual(ratio, 0.5, accuracy: 0.05)
    }

    func testOmitsPartialsAboveNyquist() {
        func render(harmonics: [Double]) -> [Float] {
            ToneRenderer(sampleRate: 1_000, harmonics: harmonics, peak: 1, inharmonicity: 0, spectralCutoff: .infinity,
                         unisonDetune: 0, hammerLevel: 0, reverbLevel: 0)
                .render([NoteEvent(pitches: [Pitch(midi: 81)], start: 0, duration: 0.5)])
        }
        let withSecond = render(harmonics: [1, 1])
        let fundamentalOnly = render(harmonics: [1])
        XCTAssertEqual(withSecond.count, fundamentalOnly.count)
        for (sample, expected) in zip(withSecond, fundamentalOnly) {
            XCTAssertEqual(sample * 2, expected, accuracy: 1e-5)
        }
    }

    func testUpperPartialsDecayFasterThanTheFundamental() {
        let samples = plainRenderer().render([NoteEvent(pitches: [a3], start: 0, duration: 2)])
        XCTAssertLessThan(fourthToFundamental(samples, seconds: 1...1.2),
                          0.2 * fourthToFundamental(samples, seconds: 0.05...0.25))
    }

    func testSustainedNoteKeepsItsSpectrum() {
        let samples = plainRenderer().render([NoteEvent(pitches: [a3], start: 0, duration: 2, isSustained: true)])
        XCTAssertEqual(fourthToFundamental(samples, seconds: 1...1.2),
                       fourthToFundamental(samples, seconds: 0.05...0.25), accuracy: 0.01)
    }

    private func fourthToFundamental(_ samples: [Float], seconds: ClosedRange<Double>) -> Double {
        magnitude(of: 880, in: samples, seconds: seconds) / magnitude(of: 220, in: samples, seconds: seconds)
    }

    func testInharmonicityStretchesUpperPartialsSharp() {
        let inharmonicity = 1e-3
        let samples = plainRenderer(inharmonicity: inharmonicity).render([NoteEvent(pitches: [a2], start: 0, duration: 1)])
        let stretched = 8 * 110 * sqrt((1 + inharmonicity * 64) / (1 + inharmonicity))
        XCTAssertGreaterThan(magnitude(of: stretched, in: samples, seconds: 0...0.5),
                             3 * magnitude(of: 880, in: samples, seconds: 0...0.5))
    }

    func testTrebleNotesHaveWeakerOvertonesThanBassNotes() {
        let renderer = plainRenderer()
        func secondToFundamental(_ pitch: Pitch) -> Double {
            let samples = renderer.render([NoteEvent(pitches: [pitch], start: 0, duration: 0.5)])
            let frequency = pitch.frequency()
            return magnitude(of: 2 * frequency, in: samples, seconds: 0.05...0.25)
                / magnitude(of: frequency, in: samples, seconds: 0.05...0.25)
        }
        XCTAssertLessThan(secondToFundamental(Pitch(midi: 81)), 0.9 * secondToFundamental(a2))
    }

    func testHammerNoiseIsDeterministicAndOnlyAtTheOnset() {
        let note = [NoteEvent(pitches: [.a4], start: 0.25, duration: 0.5)]
        let renderer = ToneRenderer(sampleRate: rate, reverbLevel: 0)
        let withHammer = renderer.render(note)
        XCTAssertEqual(withHammer, renderer.render(note))

        let withoutHammer = ToneRenderer(sampleRate: rate, hammerLevel: 0, reverbLevel: 0).render(note)
        let onset = Int(0.25 * rate)
        let hammerEnd = onset + Int(renderer.hammerDuration * rate)
        XCTAssertNotEqual(Array(withHammer[onset..<hammerEnd]), Array(withoutHammer[onset..<hammerEnd]))
        XCTAssertEqual(Array(withHammer[..<onset]), Array(withoutHammer[..<onset]))
        XCTAssertEqual(Array(withHammer[hammerEnd...]), Array(withoutHammer[hammerEnd...]))
    }

    func testHammerNoiseRisesAndFallsSmoothly() {
        let note = [NoteEvent(pitches: [.a4], start: 0.25, duration: 0.5)]
        let withHammer = ToneRenderer(sampleRate: rate, reverbLevel: 0).render(note)
        let withoutHammer = ToneRenderer(sampleRate: rate, hammerLevel: 0, reverbLevel: 0).render(note)
        let hammer = zip(withHammer, withoutHammer).map { $0 - $1 }
        let onset = Int(0.25 * rate)
        XCTAssertEqual(hammer[onset], 0, accuracy: 1e-7)
        let hammerPeak = hammer.map(abs).max()!
        let rise = Int(ToneRenderer().hammerDuration * rate / 12)
        XCTAssertLessThan(hammer[onset..<onset + rise].map(abs).max()!, 0.1 * hammerPeak)
        XCTAssertLessThan(hammerPeak, 0.1 * withoutHammer.map(abs).max()!)
    }

    func testReverbRingsAfterTheReleaseAndFadesBeforeTheEnd() {
        let renderer = ToneRenderer(sampleRate: rate)
        let samples = renderer.render([NoteEvent(pitches: [.a4], start: 0, duration: 0.5)])
        let releaseEnd = 0.5 + renderer.release
        XCTAssertGreaterThan(rms(samples, seconds: releaseEnd + 0.05...releaseEnd + 0.3), 1e-3)
        let end = Double(samples.count) / rate
        XCTAssertLessThan(rms(samples, seconds: end - 0.1...end), 1e-3)
    }

    func testUnisonStringsBeatButSustainedNotesStaySteady() {
        let renderer = ToneRenderer(sampleRate: rate, harmonics: [1], decay: 0, unisonDetune: 20, unisonPartials: 1,
                                    hammerLevel: 0, reverbLevel: 0)
        func nullToStart(isSustained: Bool) -> Float {
            let samples = renderer.render([NoteEvent(pitches: [.a4], start: 0, duration: 0.5, isSustained: isSustained)])
            return rms(samples, seconds: 0.09...0.105) / rms(samples, seconds: 0.01...0.025)
        }
        XCTAssertLessThan(nullToStart(isSustained: false), 0.2)
        XCTAssertEqual(nullToStart(isSustained: true), 1, accuracy: 0.05)
    }

    private func range(_ seconds: ClosedRange<Double>) -> Range<Int> {
        Int(seconds.lowerBound * rate)..<Int(seconds.upperBound * rate)
    }

    private func peak(_ samples: [Float], seconds: ClosedRange<Double>) -> Float {
        samples[range(seconds)].map(abs).max()!
    }

    private func rms(_ samples: [Float], seconds: ClosedRange<Double>) -> Float {
        let window = samples[range(seconds)]
        return sqrt(window.reduce(0) { $0 + $1 * $1 } / Float(window.count))
    }

    /// The Goertzel algorithm: the magnitude of one DFT bin.
    private func magnitude(of frequency: Double, in samples: [Float], seconds: ClosedRange<Double>) -> Double {
        let coefficient = 2 * cos(2 * .pi * frequency / rate)
        var previous = 0.0
        var beforePrevious = 0.0
        for sample in samples[range(seconds)] {
            let current = Double(sample) + coefficient * previous - beforePrevious
            beforePrevious = previous
            previous = current
        }
        return sqrt(previous * previous + beforePrevious * beforePrevious - coefficient * previous * beforePrevious)
    }
}
