import EarTrainerCore
import SwiftUI

struct SettingsView: View {
    @Environment(AppModel.self) private var model
    @State private var confirmingReset = false

    var body: some View {
        @Bindable var model = model

        Form {
            Section("Labels") {
                Picker("Label style", selection: $model.settings.labelStyle) {
                    ForEach(DegreeLabelStyle.allCases) { style in
                        Text(style.title).tag(style)
                    }
                }
            }
            Section("Key") {
                Picker("Key context", selection: $model.settings.context) {
                    ForEach(KeyContext.allCases) { context in
                        Text(context.title).tag(context)
                    }
                }
            }
            Section("Playback") {
                LabeledContent("Note length") {
                    Slider(value: $model.settings.noteDuration, in: 0.3...1.0, step: 0.05)
                        .frame(minWidth: 140)
                    Text(model.settings.noteDuration, format: .number.precision(.fractionLength(2)))
                        .monospacedDigit()
                        .frame(width: 40, alignment: .trailing)
                }
            }
            Section {
                Button("Reset Progress", role: .destructive) { confirmingReset = true }
            }
        }
        .formStyle(.grouped)
        .readableWidth()
        .navigationTitle("Settings")
        .confirmationDialog("Reset all progress?", isPresented: $confirmingReset) {
            Button("Reset Progress", role: .destructive) { model.resetStatistics() }
        }
    }
}

#Preview {
    NavigationStack { SettingsView() }
        .environment(AppModel())
}
