import XCTest
@testable import EarTrainerCore

final class PracticeSettingsTests: XCTestCase {
    func testDefaults() {
        let settings = PracticeSettings.default
        XCTAssertEqual(settings.preset, .doMiSol)
        XCTAssertEqual(settings.labelStyle, .solfege)
        XCTAssertEqual(settings.noteDuration, 0.6)
    }

    func testCodableRoundTrip() throws {
        let settings = PracticeSettings(preset: .chromatic, labelStyle: .noteName, noteDuration: 0.9)
        let decoded = try JSONDecoder().decode(PracticeSettings.self, from: JSONEncoder().encode(settings))
        XCTAssertEqual(decoded, settings)
    }
}
