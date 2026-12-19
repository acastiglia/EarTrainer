/// How the key is established before a question.
public enum KeyContext: String, CaseIterable, Codable, Sendable, Identifiable {
    case cadence
    case drone

    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .cadence: "Cadence"
        case .drone: "Drone"
        }
    }
}
