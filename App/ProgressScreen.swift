import EarTrainerCore
import SwiftUI

/// Lifetime accuracy for every interval, chord and scale.
struct ProgressScreen: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        List {
            ForEach(ExerciseKind.allCases) { kind in
                Section(kind.title) {
                    ForEach(allAnswers(for: kind)) { answer in
                        row(for: answer)
                    }
                }
            }
        }
        .navigationTitle("Progress")
        .overlay {
            if model.statistics.records.isEmpty {
                ContentUnavailableView(
                    "No answers yet",
                    systemImage: "chart.bar.xaxis",
                    description: Text("Your accuracy for each interval, chord and scale will appear here.")
                )
            }
        }
    }

    private func allAnswers(for kind: ExerciseKind) -> [Answer] {
        switch kind {
        case .intervals: Interval.allCases.map { Answer($0, kind: kind) }
        case .chords: ChordQuality.allCases.map { Answer($0, kind: kind) }
        case .scales: ScaleType.allCases.map { Answer($0, kind: kind) }
        }
    }

    private func row(for answer: Answer) -> some View {
        let record = model.statistics.record(for: answer)
        return HStack {
            Text(answer.name)
            Spacer()
            if let accuracy = record.accuracy {
                ProgressView(value: accuracy)
                    .frame(width: 100)
                    .tint(accuracy >= 0.8 ? .green : accuracy >= 0.5 ? .orange : .red)
                Text("\(record.correct)/\(record.attempts)")
                    .monospacedDigit()
                    .foregroundStyle(.secondary)
                    .frame(width: 60, alignment: .trailing)
            } else {
                Text("–").foregroundStyle(.secondary)
            }
        }
    }
}
