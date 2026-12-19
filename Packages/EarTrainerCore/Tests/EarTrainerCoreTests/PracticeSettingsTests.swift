import XCTest
@testable import EarTrainerCore

final class PracticeSettingsTests: XCTestCase {
    func testDefaults() {
        let settings = PracticeSettings.default
        XCTAssertEqual(settings.noteSetID, "doMiSol")
        XCTAssertEqual(settings.noteSet, .doMiSol)
        XCTAssertEqual(settings.labelStyle, .solfege)
        XCTAssertEqual(settings.noteDuration, 0.6)
        XCTAssertEqual(settings.context, .cadence)
        XCTAssertEqual(settings.instrument, .piano)
    }

    func testCodableRoundTrip() throws {
        let settings = PracticeSettings(noteSetID: "chromatic", labelStyle: .noteName, noteDuration: 0.9, context: .drone,
                                        instrument: .synth)
        let decoded = try JSONDecoder().decode(PracticeSettings.self, from: JSONEncoder().encode(settings))
        XCTAssertEqual(decoded, settings)
    }

    func testEncodesTheNoteSetUnderNoteSetID() throws {
        let json = try JSONSerialization.jsonObject(with: JSONEncoder().encode(PracticeSettings(noteSetID: "diatonic")))
        let object = try XCTUnwrap(json as? [String: Any])
        XCTAssertEqual(object["noteSetID"] as? String, "diatonic")
        XCTAssertNil(object["preset"])
    }

    func testDecodesSettingsSavedWithoutContext() throws {
        let json = Data(#"{"noteSetID":"chromatic","labelStyle":"noteName","noteDuration":0.9}"#.utf8)
        let decoded = try JSONDecoder().decode(PracticeSettings.self, from: json)
        XCTAssertEqual(decoded, PracticeSettings(noteSetID: "chromatic", labelStyle: .noteName, noteDuration: 0.9))
        XCTAssertEqual(decoded.context, .cadence)
        XCTAssertEqual(decoded.instrument, .piano)
    }

    func testDecodesALegacyPresetAsItsNoteSet() throws {
        for noteSet in NoteSet.builtIns {
            let json = Data(#"{"preset":"\#(noteSet.id)","labelStyle":"noteName","noteDuration":0.9}"#.utf8)
            let decoded = try JSONDecoder().decode(PracticeSettings.self, from: json)
            XCTAssertEqual(decoded.noteSet, noteSet)
        }
    }

    func testPrefersNoteSetIDOverALegacyPreset() throws {
        let json = Data(#"{"noteSetID":"diatonic","preset":"chromatic","labelStyle":"noteName","noteDuration":0.9}"#.utf8)
        XCTAssertEqual(try JSONDecoder().decode(PracticeSettings.self, from: json).noteSet, .diatonic)
    }

    func testRejectsSettingsWithoutANoteSet() {
        let json = Data(#"{"labelStyle":"noteName","noteDuration":0.9}"#.utf8)
        XCTAssertThrowsError(try JSONDecoder().decode(PracticeSettings.self, from: json))
    }

    func testUnknownNoteSetFallsBackToDoMiSol() throws {
        let json = Data(#"{"noteSetID":"deleted","labelStyle":"noteName","noteDuration":0.9}"#.utf8)
        XCTAssertEqual(try JSONDecoder().decode(PracticeSettings.self, from: json).noteSet, .doMiSol)
    }

    func testSettingTheNoteSetStoresItsID() {
        var settings = PracticeSettings.default
        settings.noteSet = .solLaTiDo
        XCTAssertEqual(settings.noteSetID, "solLaTiDo")
    }

    func testRejectsAnUnknownInstrument() {
        let json = Data(#"{"noteSetID":"chromatic","labelStyle":"noteName","noteDuration":0.9,"instrument":"organ"}"#.utf8)
        XCTAssertThrowsError(try JSONDecoder().decode(PracticeSettings.self, from: json))
    }

    func testInstrumentTitles() {
        XCTAssertEqual(Instrument.allCases.map(\.title), ["Piano", "Synthesizer"])
        XCTAssertEqual(Instrument.allCases.map(\.id), ["piano", "synth"])
    }
}
