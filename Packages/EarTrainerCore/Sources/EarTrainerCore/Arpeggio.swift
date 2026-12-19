import Foundation

public enum Arpeggio {
    /// The I arpeggio in `key`, rising from the tonic: do, mi, sol and the do above, one note per
    /// `noteDuration`, with the top do held for two.
    public static func events(in key: Key, noteDuration: Double) -> [NoteEvent] {
        let tonic = key.tonicPitch
        let offsets = [0, 4, 7, 12]
        return offsets.enumerated().map { index, offset in
            let isLast = index == offsets.count - 1
            return NoteEvent(pitches: [tonic.transposed(by: offset)],
                             start: Double(index) * noteDuration,
                             duration: isLast ? 2 * noteDuration : noteDuration)
        }
    }
}
