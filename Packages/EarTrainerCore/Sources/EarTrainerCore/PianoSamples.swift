import Foundation

/// One recorded piano note, ready to play: it starts just before its onset and peaks at 1.
public struct RecordedNote: Sendable {
    public let pitch: Pitch
    public let sampleRate: Double
    public let samples: [Float]

    /// Samples below this fraction of the peak count as leading silence.
    static let onsetThreshold = 0.02
    /// Seconds kept before the onset, so the attack isn't cut.
    static let preroll = 0.001

    /// Trims the leading silence of `samples` and normalizes them to a peak of 1.
    /// A silent recording leaves no samples.
    public init(pitch: Pitch, sampleRate: Double, samples: [Float]) {
        self.pitch = pitch
        self.sampleRate = sampleRate
        let peak = samples.reduce(0) { max($0, abs($1)) }
        guard peak > 0,
              let onset = samples.firstIndex(where: { Double(abs($0)) > Self.onsetThreshold * Double(peak) })
        else {
            self.samples = []
            return
        }
        let start = max(0, onset - Int((Self.preroll * sampleRate).rounded()))
        self.samples = samples[start...].map { $0 / peak }
    }
}

/// A recorded file of the bundled piano samples and the pitch it holds.
public struct PianoSampleFile: Hashable, Sendable {
    /// The file name without its extension, such as "A2" or "Ds3".
    public let name: String
    public let pitch: Pitch
}

/// Recorded piano notes, from which `PianoRenderer` plays the nearest to each pitch.
public struct PianoSamples: Sendable {
    /// Sorted from lowest to highest.
    public let notes: [RecordedNote]

    public init(_ notes: [RecordedNote]) {
        self.notes = notes.sorted { $0.pitch < $1.pitch }
    }

    /// The bundled samples, every minor third from A2 to C7, so no note is repitched by more than a semitone.
    /// Both apps load `<name>.m4a` for each.
    public static let files: [PianoSampleFile] = stride(from: 45, through: 96, by: 3).map { midi in
        let pitch = Pitch(midi: midi)
        return PianoSampleFile(name: pitch.name.replacingOccurrences(of: "♯", with: "s"), pitch: pitch)
    }

    /// The recorded note closest to `pitch`, the lower of two equally close; nil if there are none.
    public func nearest(to pitch: Pitch) -> RecordedNote? {
        func distance(_ note: RecordedNote) -> Int { abs(note.pitch.midi - pitch.midi) }
        var nearest: RecordedNote?
        for note in notes {
            if let closest = nearest, distance(closest) <= distance(note) { continue }
            nearest = note
        }
        return nearest
    }
}
