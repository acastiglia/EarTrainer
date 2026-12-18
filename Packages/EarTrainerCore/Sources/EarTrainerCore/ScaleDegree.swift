/// A chromatic scale degree relative to a major tonic; the raw value is the semitone distance above it.
public enum ScaleDegree: Int, CaseIterable, Codable, Sendable, Identifiable {
    case one, flatTwo, two, flatThree, three, four, sharpFour, five, flatSix, six, flatSeven, seven

    public static let diatonic: [ScaleDegree] = [.one, .two, .three, .four, .five, .six, .seven]

    public var id: Int { rawValue }

    public var semitones: Int { rawValue }

    public var isDiatonic: Bool { Self.diatonic.contains(self) }

    public var solfege: String {
        ["do", "ra", "re", "me", "mi", "fa", "fi", "sol", "le", "la", "te", "ti"][rawValue]
    }

    public var number: String {
        ["1", "♭2", "2", "♭3", "3", "4", "♯4", "5", "♭6", "6", "♭7", "7"][rawValue]
    }
}
