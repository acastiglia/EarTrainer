import EarTrainerCore
import SwiftUI

/// A two-octave piano keyboard covering `Keyboard.range`, labelled by scale degree.
struct PianoKeyboardView: View {
    let key: Key
    let labelStyle: DegreeLabelStyle
    let litPitches: Set<Pitch>
    let answeredPitch: Pitch?
    let answeredCorrectly: Bool
    let onPress: (Pitch) -> Void

    private static let blackPitchClasses: Set<Int> = [1, 3, 6, 8, 10]

    private static let whitePitches = Keyboard.range
        .map(Pitch.init(midi:))
        .filter { !blackPitchClasses.contains($0.pitchClass) }

    private static let blackPitches = Keyboard.range
        .map(Pitch.init(midi:))
        .filter { blackPitchClasses.contains($0.pitchClass) }

    var body: some View {
        GeometryReader { proxy in
            let whiteWidth = proxy.size.width / CGFloat(Self.whitePitches.count)
            let labelSize = min(max(whiteWidth * 0.28, 12), 22)
            ZStack(alignment: .topLeading) {
                HStack(spacing: 0) {
                    ForEach(Self.whitePitches, id: \.midi) { pitch in
                        keyView(pitch, isBlack: false, labelSize: labelSize)
                            .frame(width: whiteWidth)
                    }
                }
                ForEach(Self.blackPitches, id: \.midi) { pitch in
                    keyView(pitch, isBlack: true, labelSize: labelSize * 0.8)
                        .frame(width: whiteWidth * 0.6, height: proxy.size.height * 0.6)
                        .offset(x: blackKeyOffset(of: pitch, whiteWidth: whiteWidth))
                }
            }
        }
    }

    private func blackKeyOffset(of pitch: Pitch, whiteWidth: CGFloat) -> CGFloat {
        let whitesToTheLeft = Self.whitePitches.filter { $0 < pitch }.count
        return CGFloat(whitesToTheLeft) * whiteWidth - whiteWidth * 0.3
    }

    private func keyView(_ pitch: Pitch, isBlack: Bool, labelSize: CGFloat) -> some View {
        PianoKeyView(
            pitch: pitch,
            label: labelStyle.label(for: key.degree(of: pitch), in: key),
            isBlack: isBlack,
            labelSize: labelSize,
            state: state(of: pitch),
            isTonic: key.degree(of: pitch) == .one,
            onPress: onPress
        )
    }

    private func state(of pitch: Pitch) -> PianoKeyView.KeyState {
        if pitch == answeredPitch { return answeredCorrectly ? .correct : .wrong }
        return litPitches.contains(pitch) ? .lit : .idle
    }
}

private struct PianoKeyView: View {
    enum KeyState {
        case idle, lit, correct, wrong
    }

    let pitch: Pitch
    let label: String
    let isBlack: Bool
    let labelSize: CGFloat
    let state: KeyState
    let isTonic: Bool
    let onPress: (Pitch) -> Void

    var body: some View {
        Button { onPress(pitch) } label: {
            ZStack(alignment: .bottom) {
                UnevenRoundedRectangle(bottomLeadingRadius: 4, bottomTrailingRadius: 4)
                    .fill(isBlack ? .black : .white)
                UnevenRoundedRectangle(bottomLeadingRadius: 4, bottomTrailingRadius: 4)
                    .fill(fill)
                    .overlay(
                        UnevenRoundedRectangle(bottomLeadingRadius: 4, bottomTrailingRadius: 4)
                            .stroke(Color.black.opacity(0.6), lineWidth: 1)
                    )
                Text(label)
                    .font(.system(size: labelSize, weight: isTonic ? .bold : .regular))
                    .minimumScaleFactor(0.5)
                    .lineLimit(1)
                    .foregroundStyle(textColor)
                    .padding(.bottom, labelSize * 0.5)
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(label), \(pitch.name)")
    }

    private var fill: Color {
        switch state {
        case .lit: .accentColor
        case .correct: .green
        case .wrong: .red
        case .idle: idleFill
        }
    }

    private var idleFill: Color {
        if isBlack { return isTonic ? Color.accentColor.opacity(0.6) : .black }
        return isTonic ? Color.accentColor.opacity(0.25) : .white
    }

    private var textColor: Color {
        state != .idle || isBlack ? .white : .black
    }
}

#Preview {
    PianoKeyboardView(
        key: Key(tonic: 2),
        labelStyle: .solfege,
        litPitches: [Pitch(midi: 69)],
        answeredPitch: Pitch(midi: 66),
        answeredCorrectly: false,
        onPress: { _ in }
    )
    .frame(height: 200)
    .padding()
}
