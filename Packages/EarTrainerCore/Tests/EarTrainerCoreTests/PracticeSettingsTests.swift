import XCTest
@testable import EarTrainerCore

final class PracticeSettingsTests: XCTestCase {
    func testDefaults() {
        let settings = PracticeSettings.default
        XCTAssertEqual(settings.preset, .doMiSol)
        XCTAssertEqual(settings.labelStyle, .solfege)
        XCTAssertEqual(settings.noteDuration, 0.6)
        XCTAssertEqual(settings.context, .cadence)
        XCTAssertEqual(settings.instrument, .piano)
    }

    func testCodableRoundTrip() throws {
        let settings = PracticeSettings(preset: .chromatic, labelStyle: .noteName, noteDuration: 0.9, context: .drone,
                                        instrument: .synth)
        let decoded = try JSONDecoder().decode(PracticeSettings.self, from: JSONEncoder().encode(settings))
        XCTAssertEqual(decoded, settings)
    }

    func testDecodesSettingsSavedWithoutContext() throws {
        let json = Data(#"{"preset":"chromatic","labelStyle":"noteName","noteDuration":0.9}"#.utf8)
        let decoded = try JSONDecoder().decode(PracticeSettings.self, from: json)
        XCTAssertEqual(decoded, PracticeSettings(preset: .chromatic, labelStyle: .noteName, noteDuration: 0.9))
        XCTAssertEqual(decoded.context, .cadence)
        XCTAssertEqual(decoded.instrument, .piano)
    }

    func testRejectsAnUnknownInstrument() {
        let json = Data(#"{"preset":"chromatic","labelStyle":"noteName","noteDuration":0.9,"instrument":"organ"}"#.utf8)
        XCTAssertThrowsError(try JSONDecoder().decode(PracticeSettings.self, from: json))
    }

    func testInstrumentTitles() {
        XCTAssertEqual(Instrument.allCases.map(\.title), ["Piano", "Synthesizer"])
        XCTAssertEqual(Instrument.allCases.map(\.id), ["piano", "synth"])
    }
}
