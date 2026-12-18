import SwiftUI

@main
struct EarTrainerApp: App {
    @State private var model = AppModel()

    var body: some Scene {
        WindowGroup {
            MainTabView()
                .environment(model)
        }
        #if os(macOS)
        .defaultSize(width: 900, height: 620)
        #endif

        #if os(macOS)
        Settings {
            SettingsView()
                .environment(model)
                .frame(width: 460, height: 320)
        }
        #endif
    }
}

private struct MainTabView: View {
    var body: some View {
        TabView {
            NavigationStack { PracticeView() }
                .tabItem { Label("Practice", systemImage: "pianokeys") }
            NavigationStack { ProgressScreen() }
                .tabItem { Label("Progress", systemImage: "chart.bar.xaxis") }
            #if os(iOS)
            NavigationStack { SettingsView() }
                .tabItem { Label("Settings", systemImage: "gearshape") }
            #endif
        }
    }
}
