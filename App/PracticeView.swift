import EarTrainerCore
import SwiftUI

struct PracticeView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        PracticeContent(model: model)
    }
}

private struct PracticeContent: View {
    let model: AppModel
    @State private var session: PracticeSession
    @FocusState private var isFocused: Bool

    init(model: AppModel) {
        self.model = model
        _session = State(initialValue: PracticeSession(model: model))
    }

    var body: some View {
        GeometryReader { proxy in
            VStack(spacing: 16) {
                Spacer(minLength: 0)
                questionPanel
                Spacer(minLength: 0)
                keyboard(height: Self.keyboardHeight(for: proxy.size))
            }
            .padding()
        }
        .navigationTitle("Practice")
        .focusable()
        .focused($isFocused)
        .focusEffectDisabled()
        .onKeyPress(.space) {
            session.replayNote()
            return .handled
        }
        .onKeyPress(.return) {
            guard session.isAnswered else { return .ignored }
            session.next()
            return .handled
        }
        .onKeyPress(characters: TypingKeyboard.characters, phases: .down) { press in
            guard let pitch = TypingKeyboard.pitch(for: press.characters) else { return .ignored }
            session.answer(pitch)
            return .handled
        }
        .task {
            isFocused = true
            session.start()
            #if DEBUG
            await ScreenshotMode.answerWronglyIfNeeded(session)
            #endif
        }
    }

    private static func keyboardHeight(for size: CGSize) -> CGFloat {
        min(max(size.width * 0.35, 200), max(size.height * 0.5, 200), 480)
    }

    private var questionPanel: some View {
        VStack(spacing: 16) {
            header
            controls
            ScoreView(score: session.score)
            feedback
        }
        .frame(maxWidth: 640)
    }

    private var header: some View {
        @Bindable var model = model
        return HStack {
            Text(session.question.key.name)
                .font(.title2.bold())
            Spacer()
            Picker("Notes", selection: $model.settings.preset) {
                ForEach(DegreePreset.allCases) { preset in
                    Text(preset.title).tag(preset)
                }
            }
            .pickerStyle(.menu)
        }
    }

    private var controls: some View {
        HStack(spacing: 12) {
            Button { session.replayNote() } label: {
                Label("Replay Note", systemImage: "speaker.wave.2")
            }
            Button { session.replayContext() } label: {
                Label("Replay Key", systemImage: "music.note.list")
            }
        }
        .buttonStyle(.bordered)
    }

    @ViewBuilder
    private var feedback: some View {
        if session.isAnswered {
            AnswerFeedbackView(
                isCorrect: session.answeredCorrectly,
                targetLabel: model.settings.labelStyle.label(for: session.question.degree, in: session.question.key),
                onNext: session.next
            )
        } else {
            Text("Which note was it?")
                .font(.headline)
                .foregroundStyle(.secondary)
                .frame(minHeight: 44)
        }
    }

    private func keyboard(height: CGFloat) -> some View {
        PianoKeyboardView(
            key: session.question.key,
            labelStyle: model.settings.labelStyle,
            litPitches: session.litPitches,
            answeredPitch: session.answeredPitch,
            answeredCorrectly: session.answeredCorrectly,
            onPress: session.answer
        )
        .frame(height: height)
    }
}

private struct ScoreView: View {
    let score: SessionScore

    var body: some View {
        HStack(spacing: 16) {
            Label("\(score.correct)/\(score.answered) correct", systemImage: "checkmark.seal")
            Label("Streak \(score.streak)", systemImage: "flame")
        }
        .font(.subheadline)
        .monospacedDigit()
        .foregroundStyle(.secondary)
    }
}

private struct AnswerFeedbackView: View {
    let isCorrect: Bool
    let targetLabel: String
    let onNext: () -> Void

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: isCorrect ? "checkmark.circle.fill" : "xmark.circle.fill")
                .foregroundStyle(isCorrect ? .green : .red)
                .font(.title)
            VStack(alignment: .leading) {
                Text(isCorrect ? "Correct" : "Not quite")
                    .font(.headline)
                Text("The note was \(targetLabel)")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
            Spacer()
            Button("Next", action: onNext)
                .buttonStyle(.borderedProminent)
        }
        .frame(minHeight: 44)
    }
}

private enum TypingKeyboard {
    static let semitones: [Character: Int] = [
        "a": 0, "w": 1, "s": 2, "e": 3, "d": 4, "f": 5, "t": 6,
        "g": 7, "y": 8, "h": 9, "u": 10, "j": 11, "k": 12,
    ]

    static let characters = CharacterSet(charactersIn: String(semitones.keys))

    static func pitch(for typed: String) -> Pitch? {
        guard let character = typed.lowercased().first, let offset = semitones[character] else { return nil }
        return Pitch.middleC.transposed(by: offset)
    }
}

#Preview {
    NavigationStack { PracticeView() }
        .environment(AppModel())
}
