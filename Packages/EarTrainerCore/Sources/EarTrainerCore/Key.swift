/// A major key, identified by the pitch class of its tonic.
public struct Key: Hashable, Codable, Sendable {
    public let tonic: Int

    public init(tonic: Int) {
        self.tonic = tonic
    }

    public static let all: [Key] = (0..<12).map(Key.init(tonic:))

    private static let naturalPitchClasses = [0, 2, 4, 5, 7, 9, 11]
    private static let letters = ["C", "D", "E", "F", "G", "A", "B"]
    private static let tonicLetterIndices = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6]
    private static let letterSteps = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6]

    public var name: String { "\(noteName(of: .one)) major" }

    /// The tonic placed in 60...71 (C4 through B4).
    public var tonicPitch: Pitch { Pitch(midi: 60 + tonic) }

    /// The degree of `pitch` in this key, in any octave.
    public func degree(of pitch: Pitch) -> ScaleDegree {
        ScaleDegree(rawValue: ((pitch.pitchClass - tonic) % 12 + 12) % 12)!
    }

    public func pitch(of degree: ScaleDegree) -> Pitch {
        tonicPitch.transposed(by: degree.semitones)
    }

    /// The degree's note name spelled by function, e.g. ♭6 in D♭ major is "B𝄫".
    public func noteName(of degree: ScaleDegree) -> String {
        let letterIndex = (Self.tonicLetterIndices[tonic] + Self.letterSteps[degree.rawValue]) % 7
        let pitchClass = (tonic + degree.semitones) % 12
        let offset = (pitchClass - Self.naturalPitchClasses[letterIndex] + 18) % 12 - 6
        return Self.letters[letterIndex] + Self.accidental(for: offset)
    }

    private static func accidental(for offset: Int) -> String {
        switch offset {
        case 1: "♯"
        case 2: "𝄪"
        case -1: "♭"
        case -2: "𝄫"
        default: ""
        }
    }
}
