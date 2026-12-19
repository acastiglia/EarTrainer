public enum DegreeLabelStyle: String, CaseIterable, Codable, Sendable, Identifiable {
    case solfege, number, noteName

    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .solfege: "Solfège"
        case .number: "Numbers"
        case .noteName: "Note names"
        }
    }

    public func label(for degree: ScaleDegree, in key: Key) -> String {
        switch self {
        case .solfege: degree.solfege
        case .number: degree.number
        case .noteName: key.noteName(of: degree)
        }
    }
}

/// A note an exercise can ask: a scale degree, `octave` octaves above the tonic's octave.
public struct PresetNote: Hashable, Sendable {
    public let degree: ScaleDegree
    public let octave: Int

    public init(_ degree: ScaleDegree, octave: Int = 0) {
        self.degree = degree
        self.octave = octave
    }
}
