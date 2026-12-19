import XCTest
@testable import EarTrainerCore

final class LabelsTests: XCTestCase {
    func testLabelStyles() {
        let key = Key(tonic: 1)
        XCTAssertEqual(DegreeLabelStyle.solfege.label(for: .flatSix, in: key), "le")
        XCTAssertEqual(DegreeLabelStyle.number.label(for: .flatSix, in: key), "♭6")
        XCTAssertEqual(DegreeLabelStyle.noteName.label(for: .flatSix, in: key), "B𝄫")
    }

    func testStyleTitles() {
        XCTAssertEqual(DegreeLabelStyle.allCases.map(\.title), ["Solfège", "Numbers", "Note names"])
    }
}
