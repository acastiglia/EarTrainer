import { AppModel } from "./app/appModel";
import { AudioPlayer } from "./app/audioPlayer";
import { changeEvent } from "./app/contracts";
import { loadPianoSamples, usePianoSamplesWhenLoaded } from "./app/pianoSampleLoader";
import { PracticeSession } from "./app/practiceSession";
import "./ui";

const player = new AudioPlayer();
const model = new AppModel(localStorage, player);
const followInstrumentSetting = () => {
  player.instrument = model.settings.instrument;
};
followInstrumentSetting();
model.addEventListener(changeEvent, followInstrumentSetting);
void usePianoSamplesWhenLoaded(player, () => loadPianoSamples(import.meta.env.BASE_URL));

const session = new PracticeSession(model);
const app = document.createElement("ear-trainer-app");
Object.assign(app, { model, session });
document.body.replaceChildren(app);
