import SwiftUI

@main
struct EarTrainerApp: App {
    @State private var model = makeLaunchModel()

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

@MainActor
private func makeLaunchModel() -> AppModel {
    #if DEBUG
    if let model = ScreenshotMode.makeModel() { return model }
    #endif
    return AppModel()
}

enum AppTab {
    case practice, progress, settings

    static var launchTab: AppTab {
        #if DEBUG
        return ScreenshotMode.scene?.tab ?? .practice
        #else
        return .practice
        #endif
    }
}

private struct MainTabView: View {
    @State private var selection = AppTab.launchTab

    var body: some View {
        TabView(selection: $selection) {
            NavigationStack { PracticeView() }
                .tabItem { Label("Practice", systemImage: "pianokeys") }
                .tag(AppTab.practice)
            NavigationStack { ProgressScreen() }
                .tabItem { Label("Progress", systemImage: "chart.bar.xaxis") }
                .tag(AppTab.progress)
            #if os(iOS)
            NavigationStack { SettingsView() }
                .tabItem { Label("Settings", systemImage: "gearshape") }
                .tag(AppTab.settings)
            #endif
        }
        #if DEBUG && os(iOS)
        .task { ScreenshotMode.applyOrientation() }
        #endif
    }
}
