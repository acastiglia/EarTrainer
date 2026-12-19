import Foundation
import XCTest
@testable import EarTrainerCore

final class PianoRendererTests: XCTestCase {
    private let rate = 8_000.0
    private let a3 = Pitch(midi: 57)

    /// A decaying sine at `pitch`, standing in for a recording.
    private func sineNote(_ pitch: Pitch, sampleRate: Double = 16_000, seconds: Double = 3, decay: Double = 0.5) -> RecordedNote {
        let frequency = pitch.frequency()
        let samples = (0..<Int(seconds * sampleRate)).map { index in
            let time = Double(index) / sampleRate
            return Float(sin(2 * Double.pi * frequency * time) * exp(-decay * time))
        }
        return RecordedNote(pitch: pitch, sampleRate: sampleRate, samples: samples)
    }

    private func renderer(_ notes: [RecordedNote], peak: Float = 0.9, reverbLevel: Double = 0) -> PianoRenderer {
        PianoRenderer(samples: PianoSamples(notes), synth: ToneRenderer(sampleRate: rate, peak: peak, reverbLevel: reverbLevel))
    }

    private var bank: [RecordedNote] { [48, 57, 66, 75].map { sineNote(Pitch(midi: $0)) } }

    func testLengthCoversEventsReleaseAndReverbTail() {
        let events = [NoteEvent(pitches: [.a4], start: 0, duration: 0.5),
                      NoteEvent(pitches: [.middleC], start: 0.5, duration: 0.5)]
        let reverberant = renderer(bank, reverbLevel: 0.2)
        XCTAssertEqual(reverberant.render(events).count,
                       Int(((1.0 + reverberant.release + reverberant.synth.reverbTime) * rate).rounded(.up)))
        let dry = renderer(bank)
        XCTAssertEqual(dry.render(events).count, Int(((1.0 + dry.release) * rate).rounded(.up)))
    }

    func testEmptyInputRendersSilence() {
        XCTAssertTrue(renderer(bank).render([]).allSatisfy { $0 == 0 })
    }

    func testRepitchesTheRecordingToTheTargetFrequency() {
        for bankRate in [rate, 16_000, 44_100] {
            let samples = renderer([sineNote(a3, sampleRate: bankRate)])
                .render([NoteEvent(pitches: [Pitch(midi: 58)], start: 0, duration: 1)])
            let target = Pitch(midi: 58).frequency()
            XCTAssertGreaterThan(magnitude(of: target, in: samples, seconds: 0...0.5),
                                 10 * magnitude(of: a3.frequency(), in: samples, seconds: 0...0.5), "bank rate \(bankRate)")
        }
    }

    func testConcertARetunesTheRecording() {
        let samples = renderer([sineNote(.a4)]).render([NoteEvent(pitches: [.a4], start: 0, duration: 1)], concertA: 415)
        XCTAssertGreaterThan(magnitude(of: 415, in: samples, seconds: 0...0.5),
                             10 * magnitude(of: 440, in: samples, seconds: 0...0.5))
    }

    func testPlaysTheNearestRecording() {
        let samples = renderer([sineNote(Pitch(midi: 57)), sineNote(Pitch(midi: 69))])
            .render([NoteEvent(pitches: [Pitch(midi: 68)], start: 0, duration: 1)])
        let fromA4 = Pitch(midi: 68).frequency()
        let fromA3 = fromA4 / 2
        XCTAssertGreaterThan(magnitude(of: fromA4, in: samples, seconds: 0...0.5),
                             10 * magnitude(of: fromA3, in: samples, seconds: 0...0.5))
    }

    func testFadesOutOverTheReleaseAfterTheEvent() {
        let piano = renderer([sineNote(.a4, decay: 0)])
        let samples = piano.render([NoteEvent(pitches: [.a4], start: 0, duration: 0.5)])
        let releaseEnd = 0.5 + piano.release
        XCTAssertEqual(rms(samples, seconds: 0.4...0.5), rms(samples, seconds: 0.1...0.2), accuracy: 0.01)
        XCTAssertLessThan(rms(samples, seconds: releaseEnd - 0.05...releaseEnd), 0.2 * rms(samples, seconds: 0.4...0.5))
        XCTAssertEqual(samples.count, Int((releaseEnd * rate).rounded(.up)))
        XCTAssertLessThan(abs(samples.last!), 0.01)
    }

    func testStopsWhenTheRecordingEnds() {
        let samples = renderer([sineNote(.a4, seconds: 0.5, decay: 0)])
            .render([NoteEvent(pitches: [.a4], start: 0, duration: 2)])
        XCTAssertGreaterThan(rms(samples, seconds: 0.4...0.49), 0.1)
        XCTAssertTrue(samples[Int(0.5 * rate)...].allSatisfy { $0 == 0 })
    }

    func testNotePeaksAtTheSynthPeakTimesItsLevel() {
        let note = [NoteEvent(pitches: [.a4], start: 0, duration: 1, level: 0.5)]
        let dry = renderer(bank).render(note)
        XCTAssertEqual(dry.map(abs).max()!, 0.45, accuracy: 0.01)
        let reverberant = renderer(bank, reverbLevel: 0.2).render(note)
        XCTAssertLessThanOrEqual(reverberant.map(abs).max()!, 0.45)
    }

    func testSustainedNotesComeFromTheSynth() {
        let drone = [NoteEvent(pitches: [Pitch(midi: 48)], start: 0, duration: 1, level: 0.35, isSustained: true)]
        for reverbLevel in [0, 0.2] {
            let piano = renderer(bank, reverbLevel: reverbLevel)
            let sampled = piano.render(drone)
            let synthesized = piano.synth.render(drone)
            XCTAssertEqual(Array(sampled[..<synthesized.count]), synthesized, "reverb \(reverbLevel)")
            if reverbLevel == 0 {
                XCTAssertTrue(sampled[synthesized.count...].allSatisfy { $0 == 0 })
            }
        }
    }

    func testNoteIsAsLoudAfterACadenceAsAlone() {
        let (afterCadence, alone) = targetPeaks(renderer(bank, peak: 0.5))
        XCTAssertEqual(afterCadence, alone, accuracy: 1e-6)
    }

    func testNoteIsNearlyAsLoudAfterACadenceWithReverb() {
        let (afterCadence, alone) = targetPeaks(renderer(bank, peak: 0.5, reverbLevel: 0.2))
        XCTAssertEqual(afterCadence / alone, 1, accuracy: 0.03)
    }

    /// The cadence's four voices at level 0.35 can't pass the ceiling at a peak of 0.5, however their peaks line up.
    private func targetPeaks(_ piano: PianoRenderer) -> (afterCadence: Float, alone: Float) {
        let cadence = Cadence.events(in: Key(tonic: 0), noteDuration: 0.6)
        let target = NoteEvent(pitches: [Pitch(midi: 67)], start: 3, duration: 0.9)
        let afterCadence = piano.render(cadence + [target])
        let alone = piano.render([NoteEvent(pitches: [Pitch(midi: 67)], start: 0, duration: 0.9)])
        return (peak(afterCadence, seconds: 3...3.5), peak(alone, seconds: 0...0.5))
    }

    func testLoudMixIsScaledDownToTheCeiling() {
        let cluster = NoteEvent(pitches: (60..<68).map(Pitch.init(midi:)), start: 0, duration: 1)
        let samples = renderer([sineNote(.middleC, decay: 0)]).render([cluster])
        XCTAssertEqual(samples.map(abs).max()!, ToneRenderer.ceiling, accuracy: 1e-4)
    }

    func testRenderIsDeterministic() {
        let piano = renderer(bank, reverbLevel: 0.2)
        let events = Cadence.events(in: Key(tonic: 3), noteDuration: 0.6)
        XCTAssertEqual(piano.render(events), piano.render(events))
    }

    func testEmptyBankLeavesStruckNotesSilent() {
        let samples = renderer([]).render([NoteEvent(pitches: [.a4], start: 0, duration: 0.5)])
        XCTAssertFalse(samples.isEmpty)
        XCTAssertTrue(samples.allSatisfy { $0 == 0 })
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
