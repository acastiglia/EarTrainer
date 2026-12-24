export const styles = `
:root {
  color-scheme: light dark;
  --accent: #4f61c7;
  --background: #f2f2f7;
  --surface: #ffffff;
  --text: #000000;
  --secondary: #6c6c70;
  --separator: #d1d1d6;
  --green: #34c759;
  --orange: #ff9500;
  --red: #ff3b30;
  --key-outline: rgba(0, 0, 0, 0.6);
}
@media (prefers-color-scheme: dark) {
  :root {
    --accent: #7e8ef0;
    --background: #000000;
    --surface: #1c1c1e;
    --text: #ffffff;
    --secondary: #98989f;
    --separator: #38383a;
  }
}
* { box-sizing: border-box; }
html, body { height: 100%; margin: 0; }
body {
  background: var(--background);
  color: var(--text);
  font: 16px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
[hidden] { display: none !important; }
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
button, select, input { font: inherit; color: inherit; }
button {
  background: color-mix(in srgb, var(--accent) 15%, transparent);
  color: var(--accent);
  border: 0;
  border-radius: 8px;
  padding: 8px 14px;
  cursor: pointer;
}
button:disabled { opacity: 0.4; cursor: default; }
button.primary, .start-button { background: var(--accent); color: #fff; }
button.destructive { color: var(--red); background: none; }
select {
  background: var(--surface);
  border: 1px solid var(--separator);
  border-radius: 8px;
  padding: 6px 8px;
}
h2 { margin: 0; }

ear-trainer-app { display: flex; flex-direction: column; height: 100dvh; }
ear-trainer-app main { flex: 1; min-height: 0; overflow: auto; }
.tab-bar {
  display: flex;
  justify-content: center;
  gap: 8px;
  padding: 8px;
  background: var(--surface);
  border-bottom: 1px solid var(--separator);
}
.tab-bar a {
  color: var(--secondary);
  text-decoration: none;
  padding: 6px 16px;
  border-radius: 8px;
  font-weight: 500;
}
.tab-bar a[aria-current="page"] { color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, transparent); }
@media (max-width: 599px) {
  .tab-bar {
    order: 2;
    justify-content: space-around;
    gap: 0;
    border-bottom: 0;
    border-top: 1px solid var(--separator);
    padding-bottom: calc(8px + env(safe-area-inset-bottom));
  }
  .tab-bar a { flex: 1; text-align: center; font-size: 13px; }
}

practice-screen {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 16px;
  gap: 16px;
  container-type: size;
}
.question-panel-slot { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; align-items: center; }
.question-panel-slot:has(.card) { justify-content: center; justify-content: safe center; }
/* The Path / Free practice switch stays at the top, so it doesn't move when the mode changes;
   the options below it sit a little above the middle of the space that's left, two parts of it above and three below. */
.question-panel-slot:has(.start-card) { justify-content: flex-start; }
.start-card { flex: 1 0 auto; }
.start-body { flex: 1 0 auto; display: flex; flex-direction: column; align-items: center; gap: inherit; width: 100%; }
.start-body::before, .start-body::after { content: ""; }
.start-body::before { flex: 2; margin-bottom: -12px; }
.start-body::after { flex: 3; margin-top: -12px; }
.keyboard-slot {
  display: block;
  flex: none;
  width: 100%;
  max-width: calc(var(--white-keys, 15) * 80px);
  margin-inline: auto;
  height: min(max(50cqh, 200px), 420px);
}
.card { display: flex; flex-direction: column; align-items: center; gap: 16px; width: 100%; max-width: 360px; text-align: center; }
.card .group { width: 100%; text-align: left; }
.card:has(.level-card) { gap: 12px; }
.start-options { gap: 16px; }
.start-option { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex: 1; min-width: 0; }
.start-option select { min-width: 0; }
.card .result { margin: 0; font-size: 18px; }
.card .comparison { margin: 0; font-size: 15px; }
.card .personal-best { margin: 0; font-size: 15px; font-weight: 600; }
.moved-degrees { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 16px; margin: 0; padding: 0; list-style: none; font-size: 14px; color: var(--secondary); font-variant-numeric: tabular-nums; }
.start-button { font-size: 20px; padding: 14px 40px; border-radius: 12px; }
button.link-button { background: none; padding: 4px 8px; }
.mode-switch { display: flex; width: 100%; padding: 2px; gap: 2px; border: 1.5px solid var(--accent); border-radius: 10px; background: none; }
.mode-switch button { flex: 1; padding: 7px 8px; border-radius: 7px; background: none; color: var(--accent); }
.mode-switch button:hover { background: color-mix(in srgb, var(--accent) 12%, transparent); }
.mode-switch button:is([aria-pressed="true"], [aria-checked="true"]) { background: var(--accent); color: #fff; font-weight: 600; cursor: default; }
@media (prefers-color-scheme: dark) { .mode-switch button:is([aria-pressed="true"], [aria-checked="true"]) { color: #000; } }
.course-switch button { flex: auto; }
.level-card { display: flex; flex-direction: column; align-items: center; gap: 6px; width: 100%; }
.level-card p, .level-card h3 { margin: 0; }
.level-card .lesson-exercises { margin-block: 8px 4px; }
.level-path { font-size: 14px; color: var(--secondary); }
.level-position { font-size: 22px; }
.note-chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin: 0; padding: 0; list-style: none; }
.note-chip { padding: 4px 10px; border-radius: 14px; background: var(--surface); border: 1px solid var(--separator); }
.note-chip.new { border-color: var(--accent); color: var(--accent); font-weight: 600; }
.new-tag { margin-left: 2px; font-size: 11px; font-weight: 600; text-transform: uppercase; }
.level-card .unlock-heading { margin-top: 4px; font-size: 13px; font-weight: 400; text-transform: uppercase; color: var(--secondary); }
.unlock-rows { width: 100%; text-align: left; font-variant-numeric: tabular-nums; }
.unlock-rows .row { padding-block: 6px; min-height: 0; font-size: 15px; }
.unlock-rows dt { flex: none; }
.unlock-rows dd { margin: 0; text-align: right; }
.unlock-rows .needed { color: var(--secondary); font-size: 14px; white-space: nowrap; }
.session-scores { display: inline-flex; gap: 10px; }
.level-passed { font-weight: 600; }
.card .level-result { margin: 0; font-size: 18px; font-weight: 600; }
.card .next-level, .card .short-session { margin: 0; font-size: 15px; }
.card .short-session { color: var(--secondary); }
.card .earlier-passed { margin: 0; font-size: 15px; color: var(--secondary); }
.level-list { display: flex; flex-direction: column; gap: 12px; width: 100%; max-width: 480px; }
.level-list-header { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 8px; }
.level-list-header h2 { font-size: 17px; text-align: center; }
.level-list-header .back-button { white-space: nowrap; justify-self: start; background: none; padding-inline: 0; }
.level-row { background: none; color: var(--text); }
li + li > .level-row { border-top: 1px solid var(--separator); }
.level-row.selected { background: color-mix(in srgb, var(--accent) 10%, transparent); }
.level-symbol { width: 1.2em; text-align: center; font-weight: 700; color: var(--secondary); }
.level-row.passed .level-symbol { color: var(--green); }
.level-row.suggested .level-symbol { color: var(--accent); }
.level-text { display: flex; flex-direction: column; flex: 1; min-width: 0; }
.level-row-title { font-weight: 500; }
.level-row.suggested .level-row-title { font-weight: 700; }
.level-row-notes { font-size: 13px; color: var(--secondary); }
.level-status { font-size: 14px; color: var(--secondary); }
.level-row.suggested .level-status { color: var(--accent); font-weight: 600; }
.level-path .inline-link { padding: 0 2px; font-size: inherit; }
.lesson-objective { font-size: 15px; }
.lesson-exercises { font-size: 15px; }
.to-pass { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 6px 14px; font-size: 13px; text-transform: uppercase; color: var(--secondary); }
.to-pass.passed { color: var(--green); font-weight: 600; }
.pass-bar { flex: 1; height: 6px; border-radius: 3px; overflow: hidden; background: var(--separator); }
.pass-bar span { display: block; height: 100%; background: var(--accent); }
.exercise-list { margin: 0; padding: 0; list-style: none; }
.exercise-row { border-top: 1px solid var(--separator); }
.exercise-row explain-this { display: block; }
.exercise-trigger { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 6px 14px; border-radius: 0; background: none; color: var(--text); text-align: left; }
.exercise-trigger:hover { background: color-mix(in srgb, var(--accent) 8%, transparent); }
.exercise-trigger:focus-visible { outline-offset: -2px; }
.exercise-name { flex: 1; min-width: 0; }
.mastery-ring { flex: none; width: 28px; height: 28px; }
.ring-track { stroke: var(--separator); }
.ring-arc { stroke: var(--accent); }
.mastery-ring text { font-size: 14px; font-weight: 700; }
.mastery-ring.mastered .ring-arc { stroke: var(--green); }
.mastery-ring.mastered text { fill: var(--green); }
.mastery-ring.needsReview .ring-arc { stroke: var(--orange); }
.mastery-ring.needsReview text { fill: var(--orange); }
.info-button { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 32px; height: 32px; margin-block: -6px; padding: 0; border-radius: 50%; background: none; vertical-align: middle; }
.info-icon { width: 18px; height: 18px; }
.explanation {
  position: fixed;
  inset: auto;
  margin: 0;
  width: max-content;
  max-width: min(320px, 100vw - 24px);
  padding: 10px 14px;
  border: 1px solid var(--separator);
  border-radius: 12px;
  background: var(--surface);
  color: var(--text);
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.2);
  font-size: 14px;
  font-weight: 400;
  text-align: left;
  text-transform: none;
}
.explanation p { margin: 0; }
.explanation p + p, .explanation p + .check-list { margin-top: 6px; }
.check-list { margin: 0; padding-left: 18px; list-style: disc; font-variant-numeric: tabular-nums; }
.check-list .met > span { color: var(--green); font-weight: 700; }
.course-description { margin: 0 16px; font-size: 14px; color: var(--secondary); }
.unit-title { margin: 4px 16px -6px; font-size: 13px; font-weight: 400; text-transform: uppercase; color: var(--secondary); }
.exercise-line { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 0; font-size: 15px; }
.stretch-tag { padding: 1px 8px; border-radius: 10px; font-size: 13px; font-weight: 600; color: var(--orange); border: 1px solid var(--orange); }
.type-intro { display: flex; align-items: center; gap: 12px; width: 100%; padding: 8px 12px; border-radius: 12px; background: var(--surface); font-size: 14px; }
.type-intro p { margin: 0; flex: 1; }
.mastered-exercises { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 8px; font-size: 15px; }
.mastered-exercises ul { display: contents; list-style: none; }
.mastered-exercises li + li::before { content: "· "; color: var(--secondary); }
.header-level { color: var(--secondary); font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.question-panel { display: flex; flex-direction: column; gap: 16px; align-items: center; width: 100%; max-width: 640px; }
.question-part { display: contents; }
.question-part.unrevealed > * { visibility: hidden; }
.question-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; width: 100%; }
.question-header h2 { font-size: 22px; white-space: nowrap; }
.header-actions { display: flex; gap: 8px; align-items: center; min-width: 0; }
.header-actions select { min-width: 0; max-width: 100%; }
button.secondary-button { background: none; border: 1px solid var(--separator); color: var(--secondary); }
.controls { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px 12px; }
.replay-row { display: flex; justify-content: center; gap: 8px; }
.replay-button { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 6px 14px; border-radius: 20px; }
.replay-icon { width: 16px; height: 16px; flex: none; }
.session-progress { display: flex; align-items: center; justify-content: center; gap: 12px; width: 100%; max-width: 360px; min-height: 20px; font-size: 14px; color: var(--secondary); font-variant-numeric: tabular-nums; }
.progress-bar { display: flex; flex: 1; height: 6px; border-radius: 3px; overflow: hidden; background: color-mix(in srgb, var(--secondary) 25%, transparent); }
.progress-bar span { display: block; height: 100%; transition: width 0.2s; }
.progress-correct { background: var(--green); }
.progress-missed { background: var(--red); }
.streak { flex: none; padding: 1px 8px; border-radius: 10px; font-weight: 600; color: var(--orange); border: 1px solid var(--orange); }
.score { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 16px; margin: 0; font-size: 14px; color: var(--secondary); font-variant-numeric: tabular-nums; }
.feedback { min-height: 44px; margin: 0; width: 100%; }
.prompt { display: flex; align-items: center; justify-content: center; font-weight: 600; color: var(--secondary); }
.answer { display: flex; align-items: center; gap: 12px; }
.answer .icon { font-size: 28px; font-weight: 700; }
.answer.correct .icon { }
.answer.wrong .icon { color: var(--red); }
.verdict { display: flex; flex-direction: column; flex: 1; }
.answer-entry { display: flex; align-items: flex-start; gap: 8px; width: 100%; }
.answer-slots { display: flex; flex: 1; justify-content: center; gap: 6px; min-width: 0; margin: 0; padding: 0; list-style: none; }
.slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1 1 0;
  min-width: 0;
  max-width: 72px;
  min-height: 56px;
  padding: 6px 2px;
  border: 1.5px solid var(--separator);
  border-radius: 8px;
  background: var(--surface);
  font-size: 15px;
  line-height: 1.25;
  text-align: center;
}
.slot.empty { border-style: dashed; }
.slot.filled { border-color: var(--accent); }
.slot.correct { border-color: var(--green); }
.slot.wrong { border-color: var(--red); }
.slot-note, .slot-correct { min-width: 0; max-width: 100%; overflow-wrap: anywhere; }
.slot.wrong .slot-note { text-decoration: line-through; color: var(--secondary); }
.slot-mark { font-weight: 700; }
.slot.correct .slot-mark { color: var(--green); }
.slot.wrong .slot-mark { color: var(--red); }
.slot-correct { font-weight: 600; }
/* A given note of a melody with notes filled in: muted, and a button that plays it. */
.slot.given { padding: 0; border-color: var(--separator); background: var(--background); color: var(--secondary); }
.slot-button {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  width: 100%; min-height: inherit; padding: 6px 2px; border: 0; border-radius: inherit;
  background: none; color: inherit; font: inherit; cursor: pointer;
}
.slot.given.played { border-color: var(--accent); color: var(--text); }
/* The note sounding now, and the one the learner plays next in a melody with notes filled in. */
.slot.playing { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent); }
.slot.waiting { border-style: solid; border-color: var(--accent); animation: slot-waiting 1.2s ease-in-out infinite; }
@keyframes slot-waiting { 50% { box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 35%, transparent); } }
@media (prefers-reduced-motion: reduce) { .slot.waiting { animation: none; box-shadow: 0 0 0 2px var(--accent); } }
.verdict span { font-size: 14px; color: var(--secondary); }
/* Short screens, such as an iPhone SE with Safari's bars: a shorter keyboard and tighter spacing, so a
   question, its answer slots and the keyboard fit without scrolling. */
@container (max-height: 520px) {
  .keyboard-slot { height: max(36cqh, 160px); }
  .question-panel { gap: 10px; }
}

piano-keyboard { display: block; }
piano-keyboard svg { display: block; width: 100%; height: 100%; touch-action: manipulation; user-select: none; -webkit-user-select: none; }
.piano-key { cursor: pointer; }
.piano-key .base { fill: #fff; }
.piano-key.black .base { fill: #000; }
.piano-key .fill { fill: #fff; stroke: var(--key-outline); stroke-width: 1; }
.piano-key.black .fill { fill: #000; }
.piano-key.tonic .fill { fill: color-mix(in srgb, var(--accent) 25%, #fff); }
.piano-key.black.tonic .fill { fill: color-mix(in srgb, var(--accent) 60%, #000); }
.piano-key.dimmed .fill { fill: color-mix(in srgb, #8e8e93 30%, #fff); }
.piano-key.black.dimmed .fill { fill: color-mix(in srgb, #8e8e93 40%, #000); }
.piano-key.dimmed text { opacity: 0.5; }
.piano-key.lit .fill { fill: var(--accent); }
.piano-key.correct .fill { fill: var(--green); }
.piano-key.wrong .fill { fill: var(--red); }
.piano-key text { pointer-events: none; font-family: inherit; }
.piano-key text.dark { fill: #000; }
.piano-key text.light { fill: #fff; }

progress-screen, settings-screen { display: block; padding: 16px; }
.readable { max-width: 720px; margin: 0 auto; }
.section-title { font-size: 13px; font-weight: 400; text-transform: uppercase; color: var(--secondary); margin: 0 16px 6px; }
.readable > section { margin-top: 20px; }
input[type="range"] { accent-color: var(--accent); }
.group { background: var(--surface); border-radius: 12px; margin: 0; padding: 0; list-style: none; overflow: hidden; }
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 11px 16px;
  min-height: 44px;
  border-radius: 0;
  text-align: left;
}
.row + .row { border-top: 1px solid var(--separator); }
.secondary { color: var(--secondary); }
.count { font-variant-numeric: tabular-nums; min-width: 60px; text-align: right; }
.degree-row > span:first-child { flex: 1; }
.bar { width: 100px; height: 6px; border-radius: 3px; background: var(--separator); overflow: hidden; }
.bar > span { display: block; height: 100%; }
.bar.good > span { background: var(--green); }
.bar.fair > span { background: var(--orange); }
.bar.poor > span { background: var(--red); }
.slider { display: flex; align-items: center; gap: 8px; }
.slider output { width: 40px; text-align: right; font-variant-numeric: tabular-nums; }
.section-footer { font-size: 13px; color: var(--secondary); margin: 6px 16px 0; }
.audio-status { font-size: 13px; margin: 0; padding: 0 16px 10px; overflow-wrap: anywhere; }
.credit { font-size: 13px; color: var(--secondary); margin: 20px 16px 0; }
.credit a { color: inherit; }
.link-row { color: inherit; text-decoration: none; }
.confirm-actions { display: flex; gap: 8px; }
.note-set-picker { display: flex; align-items: center; gap: 8px; min-width: 0; }
.note-set-picker select { min-width: 0; max-width: 200px; }

dialog.sheet {
  width: min(720px, calc(100vw - 16px));
  max-width: none;
  max-height: calc(100dvh - 32px);
  padding: 0;
  border: 0;
  border-radius: 14px;
  background: var(--background);
  color: var(--text);
}
dialog.sheet::backdrop { background: rgba(0, 0, 0, 0.4); }
.sheet-header {
  position: sticky;
  top: 0;
  z-index: 2;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--surface);
  border-bottom: 1px solid var(--separator);
}
.sheet-header h2 { font-size: 17px; text-align: center; }
.sheet-header [data-action="cancel"] { justify-self: start; background: none; }
.sheet-header [data-action="save"] { justify-self: end; }
.sheet-body { display: flex; flex-direction: column; gap: 16px; padding: 16px; }
.sheet-body input[name="title"] { flex: 1; min-width: 0; border: 0; background: none; text-align: right; }
.sheet-body p { margin: 0; }
.editor-keyboard-scroll { overflow-x: auto; }
.editor-keyboard { position: relative; height: 160px; min-width: 560px; }
.editor-key {
  position: absolute;
  top: 0;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 0 0 10px;
  border-radius: 0 0 6px 6px;
  font-size: 14px;
}
.editor-key.white { height: 100%; background: #fff; color: #000; border: 1px solid var(--key-outline); }
.editor-key.black { z-index: 1; height: 60%; background: #000; color: #fff; font-size: 12px; }
.editor-key[aria-pressed="true"] { background: var(--accent); color: #fff; font-weight: 700; }
.editor-key:focus-visible { outline: 3px solid var(--orange); outline-offset: -3px; }
.start-from { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.start-from > span { color: var(--secondary); margin-right: 4px; }
.chip { border-radius: 16px; padding: 6px 12px; }
.note-count { font-variant-numeric: tabular-nums; }
.validity { color: var(--secondary); }
.validity:empty { display: none; }
.sheet-body .controls { justify-content: flex-start; }

.empty-state { text-align: center; color: var(--secondary); padding: 64px 16px; }
.empty-state h2 { color: var(--text); font-size: 20px; margin-bottom: 8px; }
`;

export function installStyles(): void {
  if (document.getElementById("ear-trainer-styles")) return;
  const style = document.createElement("style");
  style.id = "ear-trainer-styles";
  style.textContent = styles;
  document.head.append(style);
}
