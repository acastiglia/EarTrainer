import AVFoundation
import EarTrainerCore

/// Plays rendered questions through AVAudioEngine.
@MainActor
final class AudioPlayer {
    private let engine = AVAudioEngine()
    private let player = AVAudioPlayerNode()
    private let renderer = ToneRenderer()
    private let format: AVAudioFormat

    init() {
        format = AVAudioFormat(standardFormatWithSampleRate: renderer.sampleRate, channels: 1)!
        engine.attach(player)
        engine.connect(player, to: engine.mainMixerNode, format: format)
    }

    func play(_ question: Question) {
        play(question.events)
    }

    func play(_ events: [NoteEvent]) {
        let samples = renderer.render(events)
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

    private func startEngineIfNeeded() throws {
        guard !engine.isRunning else { return }
        #if os(iOS)
        // .playback so exercises are audible with the ring/silent switch on.
        try AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)
        try AVAudioSession.sharedInstance().setActive(true)
        #endif
        try engine.start()
    }
}
