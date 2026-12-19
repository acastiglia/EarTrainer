import EarTrainerCore
import Foundation
import Observation

/// App-wide state: practice settings, the learner's note sets and lifetime statistics, saved to UserDefaults.
@MainActor
@Observable
final class AppModel {
    var settings: PracticeSettings {
        didSet {
            save(settings, forKey: Keys.settings)
            audio.instrument = settings.instrument
        }
    }

    private(set) var statistics: Statistics {
        didSet { save(statistics, forKey: Keys.statistics) }
    }

    private(set) var customNoteSets: [NoteSet] {
        didSet {
            if let data = try? NoteSet.encodeCustomSets(customNoteSets) {
                defaults.set(data, forKey: Keys.noteSets)
            }
        }
    }

    /// The selected note set; Do, Mi, Sol if `settings.noteSetID` names none, for example after a deletion.
    var noteSet: NoteSet {
        NoteSet.resolve(id: settings.noteSetID, customSets: customNoteSets)
    }

    let audio = AudioPlayer()

    private let defaults: UserDefaults

    private enum Keys {
        static let settings = "practiceSettings"
        static let statistics = "statistics"
        static let noteSets = "noteSets"
    }

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        settings = Self.load(PracticeSettings.self, forKey: Keys.settings, from: defaults) ?? .default
        statistics = Self.load(Statistics.self, forKey: Keys.statistics, from: defaults) ?? Statistics()
        customNoteSets = defaults.data(forKey: Keys.noteSets).map(NoteSet.decodeCustomSets(from:)) ?? []
        audio.instrument = settings.instrument
    }

    func record(expected: ScaleDegree, answered: ScaleDegree) {
        statistics.record(expected: expected, answered: answered)
    }

    func resetStatistics() {
        statistics.reset()
    }

    /// Adds the set, or replaces the one with its id, and selects it.
    func saveNoteSet(_ noteSet: NoteSet) {
        if let index = customNoteSets.firstIndex(where: { $0.id == noteSet.id }) {
            customNoteSets[index] = noteSet
        } else {
            customNoteSets.append(noteSet)
        }
        settings.noteSetID = noteSet.id
    }

    func deleteNoteSet(id: String) {
        customNoteSets.removeAll { $0.id == id }
        if settings.noteSetID == id {
            settings.noteSetID = NoteSet.doMiSol.id
        }
    }

    private func save<T: Encodable>(_ value: T, forKey key: String) {
        if let data = try? JSONEncoder().encode(value) {
            defaults.set(data, forKey: key)
        }
    }

    private static func load<T: Decodable>(_ type: T.Type, forKey key: String, from defaults: UserDefaults) -> T? {
        guard let data = defaults.data(forKey: key) else { return nil }
        return try? JSONDecoder().decode(type, from: data)
    }
}
