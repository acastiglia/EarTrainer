/// How a target note walks stepwise back to the nearest tonic.
public enum Resolution {
    public static func path(from degree: ScaleDegree) -> [ScaleDegree] {
        switch degree {
        case .one: [.one]
        case .flatTwo: [.flatTwo, .one]
        case .two: [.two, .one]
        case .flatThree: [.flatThree, .two, .one]
        case .three: [.three, .two, .one]
        case .four: [.four, .three, .two, .one]
        case .sharpFour: [.sharpFour, .five, .six, .seven, .one]
        case .five: [.five, .six, .seven, .one]
        case .flatSix: [.flatSix, .six, .seven, .one]
        case .six: [.six, .seven, .one]
        case .flatSeven: [.flatSeven, .seven, .one]
        case .seven: [.seven, .one]
        }
    }

    public static func pitches(from target: Pitch, in key: Key) -> [Pitch] {
        let start = key.degree(of: target)
        let resolvesUp = start.semitones > 5
        return path(from: start).map { degree in
            let semitones = resolvesUp && degree == .one ? 12 : degree.semitones
            return target.transposed(by: semitones - start.semitones)
        }
    }
}
