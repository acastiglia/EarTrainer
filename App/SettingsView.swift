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
            Section {
                Picker("Sound", selection: $model.settings.instrument) {
                    ForEach(Instrument.allCases) { instrument in
                        Text(instrument.title).tag(instrument)
                    }
                }
                LabeledContent("Note length") {
                    Slider(value: $model.settings.noteDuration, in: 0.3...1.0, step: 0.05)
                        .frame(minWidth: 140)
                    Text(model.settings.noteDuration, format: .number.precision(.fractionLength(2)))
                        .monospacedDigit()
                        .frame(width: 40, alignment: .trailing)
                }
            } header: {
                Text("Playback")
            } footer: {
                Text("Piano samples: [Salamander Grand Piano](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html) by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)")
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
