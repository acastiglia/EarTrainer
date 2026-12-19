import AVFoundation
import EarTrainerCore

/// Plays note events through AVAudioEngine.
@MainActor
final class AudioPlayer {
    private let engine = AVAudioEngine()
    private let player = AVAudioPlayerNode()
    private let synth = ToneRenderer()
    private var piano: PianoRenderer?
    private let format: AVAudioFormat

    /// The piano plays only once its samples are loaded; until then, and for `.synth`, the synthesizer plays.
    var instrument = Instrument.piano

    init() {
        format = AVAudioFormat(standardFormatWithSampleRate: synth.sampleRate, channels: 1)!
        engine.attach(player)
        engine.connect(player, to: engine.mainMixerNode, format: format)
        loadPianoSamples()
    }

    func play(_ events: [NoteEvent]) {
        let samples = render(events)
        guard !samples.isEmpty,
              let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(samples.count)),
              let channel = buffer.floatChannelData?[0]
        else { return }

        buffer.frameLength = AVAudioFrameCount(samples.count)
        samples.withUnsafeBufferPointer { source in
            channel.update(from: source.baseAddress!, count: samples.count)
        }

        do {
            try startEngineIfNeeded()
        } catch {
            print("Audio engine failed to start: \(error)")
            return
        }
        player.stop()
        player.scheduleBuffer(buffer, at: nil, options: .interrupts)
        player.play()
    }

    func stop() {
        player.stop()
    }

    private func render(_ events: [NoteEvent]) -> [Float] {
        if instrument == .piano, let piano { return piano.render(events) }
        return synth.render(events)
    }

    private func loadPianoSamples() {
        Task {
            do {
                let samples = try await Task.detached(priority: .utility) { try PianoSampleLoader.load() }.value
                piano = PianoRenderer(samples: samples, synth: synth)
            } catch {
                print("Piano samples didn't load, so the synthesizer will play instead: \(error)")
            }
        }
    }

    private func startEngineIfNeeded() throws {
        guard !engine.isRunning else { return }
        #if os(iOS)
        try AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)
        try AVAudioSession.sharedInstance().setActive(true)
        #endif
        try engine.start()
    }
}
