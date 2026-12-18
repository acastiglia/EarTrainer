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

public enum DegreePreset: String, CaseIterable, Codable, Sendable, Identifiable {
    case doMiSol, diatonic, chromatic

    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .doMiSol: "Do, Mi, Sol"
        case .diatonic: "Diatonic"
        case .chromatic: "Chromatic"
        }
    }

    public var degrees: [ScaleDegree] {
        switch self {
        case .doMiSol: [.one, .three, .five]
        case .diatonic: ScaleDegree.diatonic
        case .chromatic: ScaleDegree.allCases
        }
    }
}
