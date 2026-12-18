import EarTrainerCore
import Foundation
import Observation

/// App-wide state: exercise settings and lifetime statistics, saved to UserDefaults.
@MainActor
@Observable
final class AppModel {
    var settings: ExerciseSettings {
        didSet { save(settings, forKey: Keys.settings) }
    }

    private(set) var statistics: Statistics {
        didSet { save(statistics, forKey: Keys.statistics) }
    }

    let audio = AudioPlayer()

    private let defaults: UserDefaults

    private enum Keys {
        static let settings = "exerciseSettings"
        static let statistics = "statistics"
    }

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        settings = Self.load(ExerciseSettings.self, forKey: Keys.settings, from: defaults) ?? .default
        statistics = Self.load(Statistics.self, forKey: Keys.statistics, from: defaults) ?? Statistics()
    }

    func record(question: Question, given: Answer) {
        statistics.record(question: question, given: given)
    }

    func resetStatistics() {
        statistics.reset()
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
