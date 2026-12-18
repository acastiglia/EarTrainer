public struct PracticeSettings: Codable, Equatable, Sendable {
    public var preset: DegreePreset
    public var labelStyle: DegreeLabelStyle
    /// Seconds per note.
    public var noteDuration: Double

    public init(preset: DegreePreset = .doMiSol, labelStyle: DegreeLabelStyle = .solfege, noteDuration: Double = 0.6) {
        self.preset = preset
        self.labelStyle = labelStyle
        self.noteDuration = noteDuration
    }

    public static let `default` = PracticeSettings()
}
