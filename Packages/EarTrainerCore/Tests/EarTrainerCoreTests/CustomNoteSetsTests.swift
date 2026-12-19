import Foundation
import XCTest
@testable import EarTrainerCore

final class CustomNoteSetsTests: XCTestCase {
    private let miFaTi = NoteSet(id: "custom-1", title: "Mi, Fa, Ti", notes: [PresetNote(.three), PresetNote(.four), PresetNote(.seven)])!

    private func decode(_ json: String) -> [NoteSet] {
        NoteSet.decodeCustomSets(from: Data(json.utf8))
    }

    func testCustomIDsHaveThePrefixAndBuiltInsDoNot() {
        XCTAssertTrue(NoteSet.isCustomID("custom-abc"))
        XCTAssertTrue(miFaTi.isCustom)
        XCTAssertFalse(NoteSet.builtIns.contains { $0.isCustom })
    }

    func testRoundTripsThroughJSON() throws {
        let withUpperRe = NoteSet(id: "custom-2", title: "Practice", notes: [PresetNote(.one), PresetNote(.two, octave: 1)])!
        let data = try NoteSet.encodeCustomSets([miFaTi, withUpperRe])
        XCTAssertEqual(NoteSet.decodeCustomSets(from: data), [miFaTi, withUpperRe])
    }

    func testEncodesOnlyTheIDTitleAndNotes() throws {
        let data = try NoteSet.encodeCustomSets([miFaTi])
        let json = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [[String: Any]])
        XCTAssertEqual(json.first?.keys.sorted(), ["id", "notes", "title"])
    }

    func testDecodesNothingFromMalformedJSONOrANonArray() {
        XCTAssertEqual(decode(""), [])
        XCTAssertEqual(decode("{not json"), [])
        XCTAssertEqual(decode(#"{"id": "custom-1"}"#), [])
    }

    func testSkipsInvalidEntriesAndKeepsTheValidOnes() {
        let valid = #"{"id": "custom-1", "title": "Mi, Fa, Ti", "notes": [{"degree": 4, "octave": 0}, {"degree": 5, "octave": 0}, {"degree": 11, "octave": 0}]}"#
        let decoded = decode("""
            [null,
             {"id": "custom-2", "title": "One degree", "notes": [{"degree": 0, "octave": 0}, {"degree": 0, "octave": 1}]},
             {"id": "custom-3", "title": "Octave two", "notes": [{"degree": 0, "octave": 0}, {"degree": 4, "octave": 2}]},
             {"id": "custom-4", "title": "Bad degree", "notes": [{"degree": 0, "octave": 0}, {"degree": 12, "octave": 0}]},
             {"id": "custom-5", "notes": [{"degree": 0, "octave": 0}, {"degree": 4, "octave": 0}]},
             {"id": "doMiSol", "title": "Built-in id", "notes": [{"degree": 0, "octave": 0}, {"degree": 4, "octave": 0}]},
             {"id": "custom-7", "title": "No notes"},
             \(valid),
             {"id": "custom-1", "title": "Repeated id", "notes": [{"degree": 0, "octave": 0}, {"degree": 4, "octave": 0}]}]
            """)
        XCTAssertEqual(decoded, [miFaTi])
    }

    func testSortsAndRemovesDuplicateNotesOnDecode() {
        let decoded = decode(#"[{"id": "custom-1", "title": "x", "notes": [{"degree": 11, "octave": 0}, {"degree": 4, "octave": 0}, {"degree": 5, "octave": 0}, {"degree": 4, "octave": 0}]}]"#)
        XCTAssertEqual(decoded.first?.notes, miFaTi.notes)
    }

    func testResolvesBuiltInAndCustomSets() {
        XCTAssertEqual(NoteSet.resolve(id: "diatonic", customSets: [miFaTi]), .diatonic)
        XCTAssertEqual(NoteSet.resolve(id: "custom-1", customSets: [miFaTi]), miFaTi)
    }

    func testResolvesAMissingOrDeletedSetToDoMiSol() {
        XCTAssertEqual(NoteSet.resolve(id: "custom-1", customSets: []), .doMiSol)
        XCTAssertEqual(NoteSet.resolve(id: "", customSets: [miFaTi]), .doMiSol)
    }

    func testDefaultTitleNamesTheNotesInAscendingOrder() {
        XCTAssertEqual(NoteSet.defaultTitle(for: [PresetNote(.seven), PresetNote(.three), PresetNote(.four)]), "Mi, Fa, Ti")
    }

    func testDefaultTitleNamesUpperNotesWithoutOctaveMarks() {
        XCTAssertEqual(NoteSet.defaultTitle(for: [PresetNote(.one, octave: 1), PresetNote(.five), PresetNote(.one)]), "Do, Sol, Do")
    }

    func testDefaultTitleIsEmptyForNoNotes() {
        XCTAssertEqual(NoteSet.defaultTitle(for: []), "")
    }

    func testOneOctaveSetsKeepTheKeyboardSetting() {
        XCTAssertFalse(miFaTi.needsTwoOctaves)
        XCTAssertEqual(miFaTi.practiceKeyboardRange(setting: .oneOctave), .oneOctave)
        XCTAssertEqual(miFaTi.practiceKeyboardRange(setting: .twoOctaves), .twoOctaves)
    }

    func testUpperDoAloneDoesNotNeedTwoOctaves() {
        XCTAssertFalse(NoteSet.doMiSolDo.needsTwoOctaves)
        XCTAssertFalse(NoteSet.builtIns.contains { $0.needsTwoOctaves })
    }

    func testOtherOctaveOneNotesNeedTwoOctaves() {
        let withUpperRe = NoteSet(id: "custom-2", title: "", notes: [PresetNote(.one), PresetNote(.two, octave: 1)])!
        XCTAssertTrue(withUpperRe.needsTwoOctaves)
        XCTAssertEqual(withUpperRe.practiceKeyboardRange(setting: .oneOctave), .twoOctaves)
    }

    func testPreviewPlaysACadenceARestThenTheNotesAscending() {
        let key = Key(tonic: 3)
        let events = NoteSet.previewEvents(of: [PresetNote(.two, octave: 1), PresetNote(.three), PresetNote(.one)],
                                           in: key, noteDuration: 0.5)
        XCTAssertEqual(events, Cadence.events(in: key, noteDuration: 0.5) + [
            NoteEvent(pitches: [Pitch(midi: 63)], start: 2.5, duration: 0.5),
            NoteEvent(pitches: [Pitch(midi: 67)], start: 3, duration: 0.5),
            NoteEvent(pitches: [Pitch(midi: 77)], start: 3.5, duration: 0.5),
        ])
    }

    func testPreviewOfNoNotesIsTheCadence() {
        XCTAssertEqual(NoteSet.previewEvents(of: [], in: Key(tonic: 0), noteDuration: 0.5),
                       Cadence.events(in: Key(tonic: 0), noteDuration: 0.5))
    }
}
