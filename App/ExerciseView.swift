import EarTrainerCore
import SwiftUI

struct ExerciseView: View {
    let kind: ExerciseKind

    @Environment(AppModel.self) private var model
    @State private var generator = RandomQuestionGenerator()
    @State private var question: Question?
    @State private var chosen: Answer?
    @State private var score = SessionScore()

    private var answered: Bool { chosen != nil }

    var body: some View {
        ScrollView {
            VStack(spacing: 28) {
                scoreBar

                Text(kind.prompt)
                    .font(.title2.weight(.semibold))
                    .multilineTextAlignment(.center)

                if let question {
                    Text("\(question.style.title) · from \(question.root.name)")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }

                Button {
                    replay()
                } label: {
                    Label(answered ? "Play Again" : "Replay", systemImage: "speaker.wave.2.fill")
                        .frame(minWidth: 160)
                }
                .buttonStyle(.bordered)
                .controlSize(.large)
                .keyboardShortcut(.space, modifiers: [])

                choiceGrid

                feedback
            }
            .padding(24)
            .frame(maxWidth: 640)
            .frame(maxWidth: .infinity)
        }
        .navigationTitle(kind.title)
        .onAppear { nextQuestion() }
        .onDisappear { model.audio.stop() }
    }

    private var scoreBar: some View {
        HStack(spacing: 24) {
            stat("Score", "\(score.correct)/\(score.answered)")
            stat("Accuracy", score.accuracy.map { $0.formatted(.percent.precision(.fractionLength(0))) } ?? "–")
            stat("Streak", "\(score.streak)")
            stat("Best", "\(score.bestStreak)")
        }
    }

    private func stat(_ title: String, _ value: String) -> some View {
        VStack(spacing: 2) {
            Text(value).font(.title3.monospacedDigit().weight(.semibold))
            Text(title).font(.caption).foregroundStyle(.secondary)
        }
        .frame(minWidth: 64)
    }

    private var choiceGrid: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 130), spacing: 12)], spacing: 12) {
            ForEach(question?.choices ?? []) { choice in
                Button {
                    choose(choice)
                } label: {
                    VStack(spacing: 2) {
                        Text(choice.shortName).font(.headline)
                        Text(choice.name).font(.caption).lineLimit(1).minimumScaleFactor(0.7)
                    }
                    .frame(maxWidth: .infinity, minHeight: 52)
                }
                .buttonStyle(.bordered)
                .tint(tint(for: choice))
                .disabled(answered)
            }
        }
    }

    @ViewBuilder
    private var feedback: some View {
        if let chosen, let question {
            VStack(spacing: 16) {
                if question.isCorrect(chosen) {
                    Label("Correct!", systemImage: "checkmark.circle.fill")
                        .foregroundStyle(.green)
                } else {
                    Label("It was \(question.correctAnswer.name)", systemImage: "xmark.circle.fill")
                        .foregroundStyle(.red)
                }
                Button("Next") { nextQuestion() }
                    .buttonStyle(.borderedProminent)
                    .controlSize(.large)
                    .keyboardShortcut(.defaultAction)
            }
            .font(.title3.weight(.medium))
        }
    }

    private func tint(for choice: Answer) -> Color? {
        guard let chosen, let question else { return nil }
        if choice == question.correctAnswer { return .green }
        if choice == chosen { return .red }
        return nil
    }

    private func choose(_ answer: Answer) {
        guard let question, chosen == nil else { return }
        chosen = answer
        score.record(correct: question.isCorrect(answer))
        model.record(question: question, given: answer)
    }

    private func nextQuestion() {
        generator.settings = model.settings
        chosen = nil
        let next = generator.next(kind)
        question = next
        model.audio.play(next)
    }

    private func replay() {
        if let question { model.audio.play(question) }
    }
}

#Preview {
    NavigationStack {
        ExerciseView(kind: .intervals)
    }
    .environment(AppModel())
}
