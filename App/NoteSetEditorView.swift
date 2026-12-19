import EarTrainerCore
import SwiftUI

/// A sheet for making or changing one of the learner's note sets by toggling keys.
struct NoteSetEditorView: View {
    /// The custom set being changed, or nil for a new one.
    let editing: NoteSet?

    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var notes: Set<PresetNote>
    @State private var title: String
    @State private var isTitleEdited: Bool
    @State private var isConfirmingDelete = false

    static let invalidMessage = "Choose at least two different degrees"

    private struct StartingPoint {
        let title: String
        let degrees: [ScaleDegree]
    }

    private static let startingPoints = [
        StartingPoint(title: "Triad", degrees: [.one, .three, .five]),
        StartingPoint(title: "Pentatonic", degrees: [.one, .two, .three, .five, .six]),
        StartingPoint(title: "Major scale", degrees: ScaleDegree.diatonic),
        StartingPoint(title: "All 12", degrees: ScaleDegree.allCases),
        StartingPoint(title: "Clear", degrees: []),
    ]

    init(editing: NoteSet?) {
        self.editing = editing
        _notes = State(initialValue: Set(editing?.notes ?? []))
        _title = State(initialValue: editing?.title ?? "")
        _isTitleEdited = State(initialValue: editing.map { $0.title != NoteSet.defaultTitle(for: $0.notes) } ?? false)
    }

    private var isValid: Bool {
        NoteSet(id: "", title: "", notes: Array(notes)) != nil
    }

    private var countLine: String {
        let degreeCount = Set(notes.map(\.degree)).count
        return "\(counted(notes.count, "note")) · \(counted(degreeCount, "degree"))"
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    LabeledContent("Name") {
                        TextField("Name", text: titleBinding, prompt: Text("Named after its notes"))
                    }
                }
                Section {
                    NoteSetKeyboard(selected: notes, onToggle: toggle)
                        .listRowInsets(EdgeInsets())
                    startFrom
                } footer: {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(countLine)
                        if !isValid {
                            Text(Self.invalidMessage)
                        }
                    }
                }
                Section {
                    Button("Hear It", action: hear)
                        .disabled(notes.isEmpty)
                }
                if let editing {
                    Section {
                        Button("Delete Note Set", role: .destructive) { isConfirmingDelete = true }
                            .confirmationDialog("Delete this note set?", isPresented: $isConfirmingDelete,
                                                titleVisibility: .visible) {
                                Button("Delete", role: .destructive) { delete(editing) }
                            }
                    }
                }
            }
            .formStyle(.grouped)
            .navigationTitle(editing == nil ? "New Note Set" : "Edit Note Set")
            #if os(iOS)
            .navigationBarTitleDisplayMode(.inline)
            #endif
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save", action: save)
                        .disabled(!isValid)
                }
            }
        }
        #if os(macOS)
        .frame(minWidth: 560, minHeight: 520)
        #endif
        .onDisappear { model.audio.stop() }
    }

    private var startFrom: some View {
        VStack(alignment: .leading) {
            Text("Start from")
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 110), alignment: .leading)], alignment: .leading) {
                ForEach(Self.startingPoints, id: \.title) { point in
                    Button(point.title) { start(from: point.degrees) }
                        .buttonStyle(.bordered)
                }
            }
        }
    }

    /// The name follows the notes until one is typed; clearing it makes it follow again.
    private var titleBinding: Binding<String> {
        Binding {
            title
        } set: { newTitle in
            isTitleEdited = !newTitle.trimmingCharacters(in: .whitespaces).isEmpty
            title = isTitleEdited ? newTitle : NoteSet.defaultTitle(for: Array(notes))
        }
    }

    private func toggle(_ note: PresetNote) {
        if notes.contains(note) {
            notes.remove(note)
        } else {
            notes.insert(note)
        }
        notesChanged()
    }

    private func start(from degrees: [ScaleDegree]) {
        notes = Set(degrees.map { PresetNote($0) })
        notesChanged()
    }

    private func notesChanged() {
        if !isTitleEdited {
            title = NoteSet.defaultTitle(for: Array(notes))
        }
    }

    private func hear() {
        let key = Key.all.randomElement() ?? Key(tonic: 0)
        model.audio.play(NoteSet.previewEvents(of: Array(notes), in: key, noteDuration: model.settings.noteDuration))
    }

    private func save() {
        let typedTitle = title.trimmingCharacters(in: .whitespaces)
        guard let noteSet = NoteSet(id: editing?.id ?? NoteSet.customIDPrefix + UUID().uuidString.lowercased(),
                                    title: typedTitle.isEmpty ? NoteSet.defaultTitle(for: Array(notes)) : typedTitle,
                                    notes: Array(notes))
        else { return }
        model.saveNoteSet(noteSet)
        dismiss()
    }

    private func delete(_ noteSet: NoteSet) {
        model.deleteNoteSet(id: noteSet.id)
        dismiss()
    }

    private func counted(_ count: Int, _ noun: String) -> String {
        "\(count) \(noun)\(count == 1 ? "" : "s")"
    }
}

/// Two octaves of toggle keys from do, labelled by degree, with a prime on the upper octave.
private struct NoteSetKeyboard: View {
    let selected: Set<PresetNote>
    let onToggle: (PresetNote) -> Void

    private static let whiteKeyWidth: CGFloat = 44
    private static let height: CGFloat = 150
    private static let pitches = 0..<24

    private static let whiteNotes = pitches.filter { !Keyboard.isBlackKey($0) }.map(NoteSetKeyboard.note(at:))
    private static let blackNotes = pitches.filter(Keyboard.isBlackKey).map(NoteSetKeyboard.note(at:))

    private static func note(at semitones: Int) -> PresetNote {
        PresetNote(ScaleDegree(rawValue: semitones % 12)!, octave: semitones / 12)
    }

    var body: some View {
        ScrollView(.horizontal) {
            ZStack(alignment: .topLeading) {
                HStack(spacing: 0) {
                    ForEach(Self.whiteNotes, id: \.semitones) { note in
                        key(note, isBlack: false)
                            .frame(width: Self.whiteKeyWidth, height: Self.height)
                    }
                }
                ForEach(Self.blackNotes, id: \.semitones) { note in
                    key(note, isBlack: true)
                        .frame(width: Self.whiteKeyWidth * 0.6, height: Self.height * 0.6)
                        .offset(x: blackKeyOffset(of: note))
                }
            }
            .padding()
        }
    }

    private func blackKeyOffset(of note: PresetNote) -> CGFloat {
        let whitesToTheLeft = Self.whiteNotes.filter { $0.semitones < note.semitones }.count
        return CGFloat(whitesToTheLeft) * Self.whiteKeyWidth - Self.whiteKeyWidth * 0.3
    }

    private func key(_ note: PresetNote, isBlack: Bool) -> some View {
        let isSelected = selected.contains(note)
        let name = note.degree.solfege
        let shape = UnevenRoundedRectangle(bottomLeadingRadius: 4, bottomTrailingRadius: 4)
        return Button { onToggle(note) } label: {
            ZStack(alignment: .bottom) {
                shape.fill(isSelected ? Color.accentColor : isBlack ? Color.black : Color.white)
                shape.stroke(Color.black.opacity(0.6), lineWidth: 1)
                Text(note.octave == 0 ? name : name + "′")
                    .font(.system(size: isBlack ? 12 : 15, weight: isSelected ? .bold : .regular))
                    .minimumScaleFactor(0.5)
                    .lineLimit(1)
                    .foregroundStyle(isSelected || isBlack ? Color.white : Color.black)
                    .padding(.bottom, 8)
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(note.octave == 0 ? name.capitalized : "Upper \(name)")
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}

private extension PresetNote {
    var semitones: Int { octave * 12 + degree.semitones }
}
