import EarTrainerCore
import SwiftUI

/// Lifetime accuracy for every scale degree, plus the most common mix-ups.
struct ProgressScreen: View {
    @Environment(AppModel.self) private var model

    private let confusionLimit = 5
    private let cMajor = Key(tonic: 0)

    var body: some View {
        List {
            Section("Accuracy by degree") {
                ForEach(ScaleDegree.allCases) { degree in
                    DegreeAccuracyRow(label: label(for: degree), record: model.statistics.record(for: degree))
                }
            }
            confusionsSection
        }
        .readableWidth()
        .navigationTitle("Progress")
        .overlay {
            if model.statistics.isEmpty {
                ContentUnavailableView(
                    "No answers yet",
                    systemImage: "chart.bar.xaxis",
                    description: Text("Your accuracy for each scale degree will appear here.")
                )
            }
        }
    }

    @ViewBuilder
    private var confusionsSection: some View {
        let confusions = model.statistics.mostCommonConfusions(limit: confusionLimit)
        if !confusions.isEmpty {
            Section("Most common mix-ups") {
                ForEach(confusions, id: \.pairID) { confusion in
                    HStack {
                        Text("You hear \(label(for: confusion.expected)) as \(label(for: confusion.answered))")
                        Spacer()
                        Text("\(confusion.count)×")
                            .monospacedDigit()
                            .foregroundStyle(.secondary)
                    }
                }
            }
        }
    }

    private func label(for degree: ScaleDegree) -> String {
        model.settings.labelStyle.label(for: degree, in: cMajor)
    }
}

private struct DegreeAccuracyRow: View {
    let label: String
    let record: Statistics.Record

    var body: some View {
        HStack {
            Text(label)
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
        .accessibilityElement(children: .combine)
    }
}

private extension Statistics.Confusion {
    var pairID: String { "\(expected.id)-\(answered.id)" }
}

#Preview {
    NavigationStack { ProgressScreen() }
        .environment(AppModel())
}
