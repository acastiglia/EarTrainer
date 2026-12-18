/// Something the listener can be asked to recognise: an interval, chord or scale.
public protocol Recognizable: CaseIterable, Hashable, Codable, Sendable, Identifiable where AllCases == [Self] {
    /// Full name, e.g. "Perfect Fifth".
    var name: String { get }
    /// Compact label for answer buttons, e.g. "P5".
    var shortName: String { get }
    /// Semitone offsets from the root, starting with 0.
    var offsets: [Int] { get }
}

extension Recognizable where Self: RawRepresentable, RawValue == String {
    public var id: String { rawValue }
}

public enum Interval: String, Recognizable {
    case minorSecond, majorSecond, minorThird, majorThird, perfectFourth, tritone,
         perfectFifth, minorSixth, majorSixth, minorSeventh, majorSeventh, octave

    public var semitones: Int {
        switch self {
        case .minorSecond: 1
        case .majorSecond: 2
        case .minorThird: 3
        case .majorThird: 4
        case .perfectFourth: 5
        case .tritone: 6
        case .perfectFifth: 7
        case .minorSixth: 8
        case .majorSixth: 9
        case .minorSeventh: 10
        case .majorSeventh: 11
        case .octave: 12
        }
    }

    public var offsets: [Int] { [0, semitones] }

    public var name: String {
        switch self {
        case .minorSecond: "Minor Second"
        case .majorSecond: "Major Second"
        case .minorThird: "Minor Third"
        case .majorThird: "Major Third"
        case .perfectFourth: "Perfect Fourth"
        case .tritone: "Tritone"
        case .perfectFifth: "Perfect Fifth"
        case .minorSixth: "Minor Sixth"
        case .majorSixth: "Major Sixth"
        case .minorSeventh: "Minor Seventh"
        case .majorSeventh: "Major Seventh"
        case .octave: "Octave"
        }
    }

    public var shortName: String {
        switch self {
        case .minorSecond: "m2"
        case .majorSecond: "M2"
        case .minorThird: "m3"
        case .majorThird: "M3"
        case .perfectFourth: "P4"
        case .tritone: "TT"
        case .perfectFifth: "P5"
        case .minorSixth: "m6"
        case .majorSixth: "M6"
        case .minorSeventh: "m7"
        case .majorSeventh: "M7"
        case .octave: "P8"
        }
    }
}

public enum ChordQuality: String, Recognizable {
    case major, minor, diminished, augmented
    case dominantSeventh, majorSeventh, minorSeventh, halfDiminishedSeventh, diminishedSeventh

    public var offsets: [Int] {
        switch self {
        case .major: [0, 4, 7]
        case .minor: [0, 3, 7]
        case .diminished: [0, 3, 6]
        case .augmented: [0, 4, 8]
        case .dominantSeventh: [0, 4, 7, 10]
        case .majorSeventh: [0, 4, 7, 11]
        case .minorSeventh: [0, 3, 7, 10]
        case .halfDiminishedSeventh: [0, 3, 6, 10]
        case .diminishedSeventh: [0, 3, 6, 9]
        }
    }

    public var name: String {
        switch self {
        case .major: "Major"
        case .minor: "Minor"
        case .diminished: "Diminished"
        case .augmented: "Augmented"
        case .dominantSeventh: "Dominant 7th"
        case .majorSeventh: "Major 7th"
        case .minorSeventh: "Minor 7th"
        case .halfDiminishedSeventh: "Half-Diminished 7th"
        case .diminishedSeventh: "Diminished 7th"
        }
    }

    public var shortName: String {
        switch self {
        case .major: "maj"
        case .minor: "min"
        case .diminished: "dim"
        case .augmented: "aug"
        case .dominantSeventh: "7"
        case .majorSeventh: "maj7"
        case .minorSeventh: "m7"
        case .halfDiminishedSeventh: "ø7"
        case .diminishedSeventh: "°7"
        }
    }
}

public enum ScaleType: String, Recognizable {
    case major, naturalMinor, harmonicMinor, melodicMinor
    case dorian, phrygian, lydian, mixolydian, locrian
    case majorPentatonic, minorPentatonic, blues

    /// Offsets of one ascending octave, including the octave itself.
    public var offsets: [Int] {
        switch self {
        case .major: [0, 2, 4, 5, 7, 9, 11, 12]
        case .naturalMinor: [0, 2, 3, 5, 7, 8, 10, 12]
        case .harmonicMinor: [0, 2, 3, 5, 7, 8, 11, 12]
        case .melodicMinor: [0, 2, 3, 5, 7, 9, 11, 12]
        case .dorian: [0, 2, 3, 5, 7, 9, 10, 12]
        case .phrygian: [0, 1, 3, 5, 7, 8, 10, 12]
        case .lydian: [0, 2, 4, 6, 7, 9, 11, 12]
        case .mixolydian: [0, 2, 4, 5, 7, 9, 10, 12]
        case .locrian: [0, 1, 3, 5, 6, 8, 10, 12]
        case .majorPentatonic: [0, 2, 4, 7, 9, 12]
        case .minorPentatonic: [0, 3, 5, 7, 10, 12]
        case .blues: [0, 3, 5, 6, 7, 10, 12]
        }
    }

    public var name: String {
        switch self {
        case .major: "Major"
        case .naturalMinor: "Natural Minor"
        case .harmonicMinor: "Harmonic Minor"
        case .melodicMinor: "Melodic Minor"
        case .dorian: "Dorian"
        case .phrygian: "Phrygian"
        case .lydian: "Lydian"
        case .mixolydian: "Mixolydian"
        case .locrian: "Locrian"
        case .majorPentatonic: "Major Pentatonic"
        case .minorPentatonic: "Minor Pentatonic"
        case .blues: "Blues"
        }
    }

    public var shortName: String {
        switch self {
        case .major: "Major"
        case .naturalMinor: "Minor"
        case .harmonicMinor: "Harm. Minor"
        case .melodicMinor: "Mel. Minor"
        case .dorian: "Dorian"
        case .phrygian: "Phrygian"
        case .lydian: "Lydian"
        case .mixolydian: "Mixolydian"
        case .locrian: "Locrian"
        case .majorPentatonic: "Maj. Pent."
        case .minorPentatonic: "Min. Pent."
        case .blues: "Blues"
        }
    }
}
