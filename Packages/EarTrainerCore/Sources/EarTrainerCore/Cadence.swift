public enum Cadence {
    /// Each chord voice's level, so a four-note chord is about as loud as a single target note.
    public static let voiceLevel = 0.35

    /// An I–IV–V–I cadence in `key`, one chord per `noteDuration`.
    public static func events(in key: Key, noteDuration: Double) -> [NoteEvent] {
        let tonic = key.tonicPitch.midi
        let chords = [
            [-12, 0, 4, 7],
            [-7, 0, 5, 9],
            [-5, -1, 2, 7],
            [-12, 0, 4, 7],
        ]
        return chords.enumerated().map { index, offsets in
            NoteEvent(pitches: offsets.map { Pitch(midi: tonic + $0) },
                      start: Double(index) * noteDuration,
                      duration: noteDuration,
                      level: voiceLevel)
        }
    }
}
