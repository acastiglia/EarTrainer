public enum Keyboard {
    /// The MIDI notes (C4 through C6) shown by the on-screen keyboard.
    public static let range: ClosedRange<Int> = 60...84
}

/// How much of the keyboard the web app shows: one or two octaves up from the tonic.
public enum KeyboardRange: String, CaseIterable, Codable, Sendable {
    case oneOctave, twoOctaves
}
