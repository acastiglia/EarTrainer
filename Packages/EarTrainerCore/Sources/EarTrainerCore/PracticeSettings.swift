public struct PracticeSettings: Codable, Equatable, Sendable {
    public var preset: DegreePreset
    public var labelStyle: DegreeLabelStyle
    /// Seconds per note.
    public var noteDuration: Double
    public var context: KeyContext

    public init(preset: DegreePreset = .doMiSol, labelStyle: DegreeLabelStyle = .solfege, noteDuration: Double = 0.6,
                context: KeyContext = .cadence) {
        self.preset = preset
        self.labelStyle = labelStyle
        self.noteDuration = noteDuration
        self.context = context
    }

    public init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        preset = try container.decode(DegreePreset.self, forKey: .preset)
        labelStyle = try container.decode(DegreeLabelStyle.self, forKey: .labelStyle)
        noteDuration = try container.decode(Double.self, forKey: .noteDuration)
        context = try container.decodeIfPresent(KeyContext.self, forKey: .context) ?? .cadence
    }

    public static let `default` = PracticeSettings()
}
