import EarTrainerCore
import Foundation
import Observation

/// App-wide state: practice settings and lifetime statistics, saved to UserDefaults.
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

    let audio = AudioPlayer()

    private let defaults: UserDefaults

    private enum Keys {
        static let settings = "practiceSettings"
        static let statistics = "statistics"
    }

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        settings = Self.load(PracticeSettings.self, forKey: Keys.settings, from: defaults) ?? .default
        statistics = Self.load(Statistics.self, forKey: Keys.statistics, from: defaults) ?? Statistics()
        audio.instrument = settings.instrument
    }

    func record(expected: ScaleDegree, answered: ScaleDegree) {
        statistics.record(expected: expected, answered: answered)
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
