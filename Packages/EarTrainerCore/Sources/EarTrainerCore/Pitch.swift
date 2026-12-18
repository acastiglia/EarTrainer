import Foundation

/// A single pitch, identified by its MIDI note number (60 = middle C).
public struct Pitch: Hashable, Comparable, Codable, Sendable {
    public let midi: Int

    public init(midi: Int) {
        self.midi = midi
    }

    public static let middleC = Pitch(midi: 60)
    public static let a4 = Pitch(midi: 69)

    private static let sharpNames = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"]

    /// Pitch class, 0 (C) through 11 (B).
    public var pitchClass: Int { ((midi % 12) + 12) % 12 }

    /// Scientific octave number (middle C is C4).
    public var octave: Int { Int((Double(midi) / 12).rounded(.down)) - 1 }

    /// Display name such as "C4" or "F♯3", always spelled with sharps.
    public var name: String { "\(Self.sharpNames[pitchClass])\(octave)" }

    /// Frequency in hertz in twelve-tone equal temperament.
    public func frequency(concertA: Double = 440) -> Double {
        concertA * pow(2, Double(midi - 69) / 12)
    }

    public func transposed(by semitones: Int) -> Pitch {
        Pitch(midi: midi + semitones)
    }

    public static func < (lhs: Pitch, rhs: Pitch) -> Bool { lhs.midi < rhs.midi }
}
