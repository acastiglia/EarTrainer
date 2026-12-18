#if DEBUG
import EarTrainerCore
import Foundation

enum ScreenshotMode {
    enum Scene: String {
        case practice, answered, progress, settings

        var tab: AppTab {
            switch self {
            case .practice, .answered: .practice
            case .progress: .progress
            case .settings: .settings
            }
        }
    }

    static let scene = UserDefaults.standard.string(forKey: "screenshot").flatMap(Scene.init)

    @MainActor
    static func makeModel() -> AppModel? {
        guard let scene else { return nil }
        let suiteName = "screenshots"
        UserDefaults.standard.removePersistentDomain(forName: suiteName)
        let model = AppModel(defaults: UserDefaults(suiteName: suiteName) ?? .standard)
        if scene == .progress {
            for (expected, answered) in sampleAnswers {
                model.record(expected: expected, answered: answered)
            }
        }
        return model
    }

    @MainActor
    static func answerWronglyIfNeeded(_ session: PracticeSession) async {
        guard scene == .answered else { return }
        try? await Task.sleep(for: .seconds(0.5))
        session.answer(session.question.target.transposed(by: 2))
    }

    private static let sampleAnswers: [(ScaleDegree, ScaleDegree)] = [
        (.one, .one), (.one, .one), (.one, .one), (.one, .one), (.one, .one), (.one, .five),
        (.two, .two), (.two, .two), (.two, .three), (.two, .three), (.two, .two),
        (.three, .three), (.three, .three), (.three, .three), (.three, .three), (.three, .one),
        (.four, .four), (.four, .four), (.four, .three), (.four, .four),
        (.five, .five), (.five, .five), (.five, .five), (.five, .five), (.five, .four), (.five, .five),
        (.six, .six), (.six, .five), (.six, .six),
        (.seven, .seven), (.seven, .six), (.seven, .seven),
    ]
}
#endif
