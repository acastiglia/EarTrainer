import EarTrainerCore
import SwiftUI

struct SettingsView: View {
    @Environment(AppModel.self) private var model
    @State private var confirmingReset = false

    var body: some View {
        @Bindable var model = model

        Form {
            Section("Intervals") {
                styleToggles(for: .intervals, selection: $model.settings.intervalStyles)
                itemToggles(Interval.allCases, selection: $model.settings.intervals)
            }
            Section("Chords") {
                styleToggles(for: .chords, selection: $model.settings.chordStyles)
                itemToggles(ChordQuality.allCases, selection: $model.settings.chords)
            }
            Section("Scales") {
                styleToggles(for: .scales, selection: $model.settings.scaleStyles)
                itemToggles(ScaleType.allCases, selection: $model.settings.scales)
            }
            Section("Playback") {
                LabeledContent("Note length") {
                    Slider(value: $model.settings.noteDuration, in: 0.25...1.2, step: 0.05)
                        .frame(minWidth: 140)
                    Text(model.settings.noteDuration, format: .number.precision(.fractionLength(2)))
                        .monospacedDigit()
                        .frame(width: 40, alignment: .trailing)
                }
                Picker("Register", selection: $model.settings.rootRange) {
                    Text("Low").tag(36...55)
                    Text("Middle").tag(48...67)
                    Text("High").tag(60...79)
                }
            }
            Section {
                Button("Reset Progress", role: .destructive) { confirmingReset = true }
            } footer: {
                Text("Each exercise needs at least two choices; otherwise every choice is used.")
            }
        }
        .formStyle(.grouped)
        .navigationTitle("Settings")
        .confirmationDialog("Reset all progress?", isPresented: $confirmingReset) {
            Button("Reset Progress", role: .destructive) { model.resetStatistics() }
        }
    }

    private func styleToggles(for kind: ExerciseKind, selection: Binding<Set<PlaybackStyle>>) -> some View {
        ForEach(kind.availableStyles) { style in
            Toggle(style.title, isOn: membership(style, in: selection, keepingAtLeastOne: true))
        }
    }

    private func itemToggles<T: Recognizable>(_ items: [T], selection: Binding<Set<T>>) -> some View {
        DisclosureGroup("Included (\(selection.wrappedValue.count) of \(items.count))") {
            ForEach(items) { item in
                Toggle(item.name, isOn: membership(item, in: selection))
            }
        }
    }

    private func membership<T: Hashable>(_ item: T, in set: Binding<Set<T>>, keepingAtLeastOne: Bool = false) -> Binding<Bool> {
        Binding {
            set.wrappedValue.contains(item)
        } set: { isOn in
            if isOn {
                set.wrappedValue.insert(item)
            } else if !keepingAtLeastOne || set.wrappedValue.count > 1 {
                set.wrappedValue.remove(item)
            }
        }
    }
}

#Preview {
    SettingsView()
        .environment(AppModel())
}
