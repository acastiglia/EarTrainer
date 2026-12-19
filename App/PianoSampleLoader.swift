import AVFoundation
import EarTrainerCore

/// Reads the bundled piano samples, the `piano` folder of the app's resources, into a bank.
enum PianoSampleLoader {
    struct UnreadableSample: Error {
        let name: String
    }

    static func load(from bundle: Bundle = .main) throws -> PianoSamples {
        let notes = try PianoSamples.files.map { file -> RecordedNote in
            guard let url = bundle.url(forResource: file.name, withExtension: "m4a", subdirectory: "piano") else {
                throw UnreadableSample(name: file.name)
            }
            return try recordedNote(file.pitch, from: url)
        }
        return PianoSamples(notes)
    }

    private static func recordedNote(_ pitch: Pitch, from url: URL) throws -> RecordedNote {
        let file = try AVAudioFile(forReading: url)
        let format = file.processingFormat
        guard let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(file.length)) else {
            throw UnreadableSample(name: url.lastPathComponent)
        }
        try file.read(into: buffer)
        guard let channel = buffer.floatChannelData?[0] else { throw UnreadableSample(name: url.lastPathComponent) }
        let samples = Array(UnsafeBufferPointer(start: channel, count: Int(buffer.frameLength)))
        return RecordedNote(pitch: pitch, sampleRate: format.sampleRate, samples: samples)
    }
}
