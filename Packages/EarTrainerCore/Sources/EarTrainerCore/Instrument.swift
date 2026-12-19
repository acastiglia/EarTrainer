/// What plays the notes: recorded piano samples or the built-in synthesizer.
public enum Instrument: String, CaseIterable, Codable, Sendable, Identifiable {
    case piano
    case synth

    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .piano: "Piano"
        case .synth: "Synthesizer"
        }
    }
}
