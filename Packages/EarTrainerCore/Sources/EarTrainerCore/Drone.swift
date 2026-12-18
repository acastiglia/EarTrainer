public enum Drone {
    /// Seconds the drone keeps sounding after the target, while the learner thinks.
    public static let hold: Double = 6

    /// A sustained tonic and fifth below the key's tonic.
    public static func events(in key: Key, start: Double, duration: Double) -> [NoteEvent] {
        let tonic = key.tonicPitch.midi
        return [NoteEvent(pitches: [Pitch(midi: tonic - 12), Pitch(midi: tonic - 5)],
                          start: start, duration: duration, level: 0.35, isSustained: true)]
    }
}
