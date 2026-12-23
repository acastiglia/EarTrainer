import { EarTrainerApp } from "./earTrainerApp";
import { ExplainThis } from "./explainThis";
import { NoteSetEditor } from "./noteSetEditor";
import { PianoKeyboard } from "./pianoKeyboard";
import { PracticeScreen } from "./practiceScreen";
import { ProgressScreen } from "./progressScreen";
import { SettingsScreen } from "./settingsScreen";
import { installStyles } from "./styles";

installStyles();
customElements.define("explain-this", ExplainThis);
customElements.define("piano-keyboard", PianoKeyboard);
customElements.define("note-set-editor", NoteSetEditor);
customElements.define("practice-screen", PracticeScreen);
customElements.define("progress-screen", ProgressScreen);
customElements.define("settings-screen", SettingsScreen);
customElements.define("ear-trainer-app", EarTrainerApp);
