import SwiftUI

@main
struct EarTrainerApp: App {
    @State private var model = AppModel()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environment(model)
        }
        #if os(macOS)
        .defaultSize(width: 900, height: 620)

        Settings {
            SettingsView()
                .environment(model)
                .frame(width: 460, height: 560)
        }
        #endif
    }
}
