/// How often the degree just asked can come up again: its weight against each other degree's.
public enum RepeatedNotes: String, CaseIterable, Codable, Sendable, Identifiable {
    case never
    case rarely
    case sometimes
    case anyTime

    public static let `default` = RepeatedNotes.sometimes

    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .never: "Never"
        case .rarely: "Rarely"
        case .sometimes: "Sometimes"
        case .anyTime: "Any time"
        }
    }

    public var repeatWeight: Int {
        switch self {
        case .never: 0
        case .rarely, .sometimes, .anyTime: 1
        }
    }

    public var otherWeight: Int {
        switch self {
        case .never, .anyTime: 1
        case .rarely: 4
        case .sometimes: 2
        }
    }
}
