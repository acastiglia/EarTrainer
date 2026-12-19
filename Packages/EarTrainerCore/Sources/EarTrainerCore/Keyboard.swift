public enum Keyboard {
    /// The MIDI notes (C4 through C6) shown by the on-screen keyboard.
    public static let range: ClosedRange<Int> = 60...84

    /// From the tonic up one or two octaves, widened to white keys at each end.
    public static func pitches(_ range: KeyboardRange, in key: Key) -> ClosedRange<Int> {
        let tonic = key.tonicPitch.midi
        let top = tonic + (range == .twoOctaves ? 24 : 12)
        return (isBlackKey(tonic) ? tonic - 1 : tonic)...(isBlackKey(top) ? top + 1 : top)
    }

    public static func isBlackKey(_ midi: Int) -> Bool {
        blackPitchClasses.contains(Pitch(midi: midi).pitchClass)
    }

    private static let blackPitchClasses: Set<Int> = [1, 3, 6, 8, 10]
}

/// How much of the keyboard practice shows: one or two octaves up from the tonic.
public enum KeyboardRange: String, CaseIterable, Codable, Sendable {
    case oneOctave, twoOctaves
}
