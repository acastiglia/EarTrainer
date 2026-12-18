import EarTrainerCore
import SwiftUI

enum Destination: Hashable {
    case exercise(ExerciseKind)
    case progress
}

struct ContentView: View {
    @State private var selection: Destination? = .exercise(.intervals)
    #if os(iOS)
    @State private var showingSettings = false
    #endif

    var body: some View {
        NavigationSplitView {
            List(selection: $selection) {
                Section("Exercises") {
                    ForEach(ExerciseKind.allCases) { kind in
                        NavigationLink(value: Destination.exercise(kind)) {
                            Label(kind.title, systemImage: kind.symbolName)
                        }
                    }
                }
                Section {
                    NavigationLink(value: Destination.progress) {
                        Label("Progress", systemImage: "chart.bar.xaxis")
                    }
                }
            }
            .navigationTitle("Ear Trainer")
            #if os(iOS)
            .toolbar {
                Button {
                    showingSettings = true
                } label: {
                    Label("Settings", systemImage: "gearshape")
                }
            }
            .sheet(isPresented: $showingSettings) {
                NavigationStack {
                    SettingsView()
                        .toolbar {
                            Button("Done") { showingSettings = false }
                        }
                }
            }
            #endif
        } detail: {
            switch selection {
            case .exercise(let kind):
                ExerciseView(kind: kind)
                    .id(kind)
            case .progress:
                ProgressScreen()
            case nil:
                ContentUnavailableView("Choose an exercise", systemImage: "ear")
            }
        }
    }
}

extension ExerciseKind {
    var symbolName: String {
        switch self {
        case .intervals: "arrow.up.and.down"
        case .chords: "pianokeys"
        case .scales: "stairs"
        }
    }
}

#Preview {
    ContentView()
        .environment(AppModel())
}
