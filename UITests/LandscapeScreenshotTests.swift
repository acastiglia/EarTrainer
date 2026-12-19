import XCTest

final class LandscapeScreenshotTests: XCTestCase {
    private let scenes = ["practice", "answered", "progress", "settings", "note-set-editor"]

    @MainActor
    func testCaptureLandscapeScreenshots() throws {
        let environment = ProcessInfo.processInfo.environment
        let directory = URL(fileURLWithPath: try XCTUnwrap(environment["SCREENSHOT_DIR"]))
        let prefix = environment["SCREENSHOT_PREFIX"] ?? "landscape"
        XCUIDevice.shared.orientation = .landscapeLeft
        let app = XCUIApplication()
        for scene in scenes {
            app.launchArguments = ["-screenshot", scene]
            app.launch()
            Thread.sleep(forTimeInterval: scene == "answered" ? 6 : 3)
            let file = directory.appendingPathComponent("\(prefix)-\(scene).png")
            try XCUIScreen.main.screenshot().pngRepresentation.write(to: file)
        }
    }
}
