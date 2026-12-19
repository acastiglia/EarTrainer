import EarTrainerCore
import Foundation
import Observation

/// Drives the practice loop: asks a question, grades the answer and plays the resolution.
@MainActor
@Observable
final class PracticeSession {
    private(set) var question: Question
    /// The note set `question` came from; a change of set takes effect at the next question.
    private(set) var noteSet: NoteSet
    private(set) var score = SessionScore()
    private(set) var answeredPitch: Pitch?
    private(set) var litPitches: Set<Pitch> = []

    @ObservationIgnored private var generator: RandomQuestionGenerator
    @ObservationIgnored private var lightingTask: Task<Void, Never>?
    @ObservationIgnored private var hasStarted = false
    @ObservationIgnored private let model: AppModel

    init(model: AppModel) {
        self.model = model
        noteSet = model.noteSet
        generator = RandomQuestionGenerator(noteSet: model.noteSet)
        question = generator.next()
    }

    var isAnswered: Bool { answeredPitch != nil }

    var answeredCorrectly: Bool {
        answeredPitch.map(question.isCorrect) ?? false
    }

    private var noteDuration: Double { model.settings.noteDuration }
    private var context: KeyContext { model.settings.context }

    func start() {
        guard !hasStarted else { return }
        hasStarted = true
        model.audio.play(question.promptEvents(context: context, noteDuration: noteDuration))
    }

    func next() {
        lightingTask?.cancel()
        litPitches = []
        answeredPitch = nil
        noteSet = model.noteSet
        generator.noteSet = noteSet
        question = generator.next()
        model.audio.play(question.promptEvents(context: context, noteDuration: noteDuration))
    }

    func replayContext() {
        model.audio.play(question.contextEvents(context, noteDuration: noteDuration))
    }

    func replayNote() {
        model.audio.play(question.targetEvents(context: context, noteDuration: noteDuration))
    }

    func answer(_ pitch: Pitch) {
        guard !isAnswered else { return }
        answeredPitch = pitch
        let correct = question.isCorrect(pitch)
        score.record(correct: correct)
        model.record(expected: question.degree, answered: question.key.degree(of: pitch))

        let events = question.resolutionEvents(context: context, noteDuration: noteDuration)
        model.audio.play(events)
        light(events)
    }

    private func light(_ events: [NoteEvent]) {
        lightingTask?.cancel()
        lightingTask = Task { [weak self] in
            var elapsed = 0.0
            for event in events {
                do {
                    try await Task.sleep(for: .seconds(max(0, event.start - elapsed)))
                } catch {
                    return
                }
                elapsed = event.start
                self?.litPitches = Set(event.pitches)
            }
        }
    }
}
