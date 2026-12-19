import { AppModel } from "./app/appModel";
import { AudioPlayer } from "./app/audioPlayer";
import { PracticeSession } from "./app/practiceSession";
import "./ui";

const model = new AppModel(localStorage, new AudioPlayer());
const session = new PracticeSession(model);
const app = document.createElement("ear-trainer-app");
Object.assign(app, { model, session });
document.body.replaceChildren(app);
