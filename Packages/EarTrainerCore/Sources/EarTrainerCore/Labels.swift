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

/// A note a preset can ask: a scale degree, `octave` octaves above the tonic's octave.
public struct PresetNote: Hashable, Sendable {
    public let degree: ScaleDegree
    public let octave: Int

    public init(_ degree: ScaleDegree, octave: Int = 0) {
        self.degree = degree
        self.octave = octave
    }
}

public enum DegreePreset: String, CaseIterable, Codable, Sendable, Identifiable {
    case doMiSol, doMiSolDo, doReMiFa, solLaTiDo, diatonic, chromatic

    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .doMiSol: "Do, Mi, Sol"
        case .doMiSolDo: "Do, Mi, Sol, Do"
        case .doReMiFa: "Do, Re, Mi, Fa"
        case .solLaTiDo: "Sol, La, Ti, Do"
        case .diatonic: "Diatonic"
        case .chromatic: "Chromatic"
        }
    }

    /// The notes questions are drawn from.
    public var notes: [PresetNote] {
        switch self {
        case .doMiSolDo: [PresetNote(.one), PresetNote(.three), PresetNote(.five), PresetNote(.one, octave: 1)]
        default: degrees.map { PresetNote($0) }
        }
    }

    /// The distinct scale degrees the preset covers.
    public var degrees: [ScaleDegree] {
        switch self {
        case .doMiSol, .doMiSolDo: [.one, .three, .five]
        case .doReMiFa: [.one, .two, .three, .four]
        case .solLaTiDo: [.one, .five, .six, .seven]
        case .diatonic: ScaleDegree.diatonic
        case .chromatic: ScaleDegree.allCases
        }
    }
}
