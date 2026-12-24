// Usage: node scripts/screenshots.mjs <output-dir>
// Serves the built site (run `npm run build` first) and saves <device>-<scene>.png for each
// device and scene. Fails if the page logs an error. Set CHROMIUM_PATH to use a browser that
// Playwright did not install itself.
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { preview } from "vite";

const devices = [
  { name: "phone", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { name: "ipad-landscape", viewport: { width: 1194, height: 834 }, deviceScaleFactor: 1, hasTouch: true },
  { name: "desktop", viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
];

/** Lesson 6 of Scale degrees (Fa): its id, title, notes as [degree, octave] and exercise identity. */
const lessonSix = {
  id: "scaleDegrees.6",
  title: "Lesson 6 · Fa",
  notes: [[0, 0], [2, 0], [4, 0], [5, 0], [7, 0], [9, 0], [0, 1]],
  exercise: "dictation|0.0,2.0,4.0,5.0,7.0,9.0,0.1|len1|cadence|every|oneOctave",
};

/** Lesson 2 of Scale degrees (Mi), described as `lessonSix` is. */
const lessonTwo = {
  id: "scaleDegrees.2",
  title: "Lesson 2 · Mi",
  notes: [[0, 0], [4, 0], [7, 0]],
  exercise: "dictation|0.0,4.0,7.0|len1|cadence|every|oneOctave",
};

/** A session of a lesson with `count` answers, started `hoursAgo`, with wrong answers at `wrongIndices`. */
function lessonSession(lesson, id, hoursAgo, wrongIndices, count = 20) {
  const startedAt = new Date(Date.now() - hoursAgo * 3_600_000).toISOString();
  const answers = Array.from({ length: count }, (_, index) => {
    const [degree, octave] = lesson.notes[index % lesson.notes.length];
    const answered = wrongIndices.includes(index) ? (degree + 1) % 12 : degree;
    return { key: index % 12, degree, octave, answered, replays: 0, seconds: 1.5 };
  });
  const notes = lesson.notes.map(([degree, octave]) => ({ degree, octave }));
  return {
    id,
    startedAt,
    endedAt: startedAt,
    exercise: lesson.exercise,
    settings: {
      noteSet: { id: lesson.id, title: lesson.title, notes },
      context: "cadence",
      cadenceFrequency: "every",
      keyboardRange: "oneOctave",
      questionCount: count,
      playKeyArpeggio: false,
      level: lesson.id,
    },
    answers,
    endedEarly: false,
  };
}

const lessonSixSession = (id, hoursAgo, wrongIndices) => lessonSession(lessonSix, id, hoursAgo, wrongIndices);

/** Two sessions of lesson 6 on one day, with fa still weak. */
const lessonSixUnderway = [lessonSixSession("a", 3, [3]), lessonSixSession("b", 2, [1, 10, 17])];
/**
 * A strong session of lesson 6 on an earlier day, so one more answer today, right or wrong, masters it: the last 30
 * answers then span two days with every degree at 80% or more.
 */
const lessonSixReady = [lessonSession(lessonSix, "a", 26, [], 40)];

/**
 * Replaces the saved progress with lessons 1 to `passedCount` passed and `sessions`, and reloads on the path.
 */
async function openPath(page, sessions, passedCount = 5) {
  const passed = Array.from({ length: passedCount }, (_, index) => `scaleDegrees.${index + 1}`);
  await page.evaluate(
    ({ passed, sessions }) => {
      localStorage.setItem("earTrainer.practiceMode", JSON.stringify("path"));
      localStorage.setItem("earTrainer.introducedExerciseTypes", JSON.stringify(["dictation"]));
      localStorage.setItem(
        "earTrainer.courseProgress",
        JSON.stringify({ scaleDegrees: { passedLessonIDs: passed, masteredExercises: {} } }),
      );
      localStorage.removeItem("earTrainer.selectedLesson");
      localStorage.setItem("earTrainer.sessions", JSON.stringify(sessions));
      location.hash = "#practice";
    },
    { passed, sessions },
  );
  await page.reload();
}

const outputDir = resolve(process.argv[2] ?? "screenshots");
await mkdir(outputDir, { recursive: true });

const server = await preview({ preview: { port: 4173, strictPort: false }, logLevel: "warn" });
const baseUrl = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--autoplay-policy=no-user-gesture-required"],
});
const errors = [];

try {
  for (const { name, ...options } of devices) {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(`${name}: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(`${name}: ${message.text()}`);
    });
    const shoot = async (scene) => {
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${outputDir}/${name}-${scene}.png` });
    };

    await page.goto(baseUrl);
    await page.getByRole("button", { name: "Free practice" }).click();
    await page.locator("[data-role=noteSet]").selectOption("new");
    await page.getByRole("button", { name: "Triad" }).click();
    await page.getByRole("button", { name: "Upper re" }).click();
    await shoot("note-set-editor");
    await page.getByRole("button", { name: "Cancel" }).click();
    await shoot("free-start");
    await page.getByRole("button", { name: "Start" }).click();
    await page.getByText("Which note was it?").waitFor();
    await shoot("practice");
    await page.keyboard.press("s");
    await page.locator(".feedback.answer").waitFor();
    await shoot("answered");
    for (let question = 2; question <= 5; question++) {
      await page.keyboard.press("Enter");
      await page.keyboard.press("s");
    }
    await page.keyboard.press("Escape");
    await page.getByText("Session ended").waitFor();
    await shoot("summary");
    await page.getByRole("link", { name: "Progress" }).click();
    await shoot("progress");
    await page.getByRole("link", { name: "Settings" }).click();
    await shoot("settings");
    await page.getByRole("link", { name: "Practice" }).click();
    await page.getByRole("button", { name: "Done" }).click();
    await page.locator("[data-role=notesPerQuestion]").selectOption("3");
    await shoot("free-start-melody");
    await page.getByRole("button", { name: "Start" }).click();
    await shoot("new-key");
    await page.getByText("Play the notes in order").waitFor();
    await page.keyboard.press("a");
    await shoot("dictation");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Done" }).click();
    await page.locator("[data-role=missingNotes]").selectOption("1");
    await page.getByRole("button", { name: "Start" }).click();
    await page.getByText("Play the melody, filling in the gap").waitFor();
    await page.locator(".slot.playing").first().waitFor();
    await page.locator(".slot.playing").waitFor({ state: "detached" });
    await page.locator(".slot.waiting").waitFor();
    await shoot("fill-in");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Done" }).click();
    await page.locator("[data-role=missingNotes]").selectOption("all");
    await page.locator("[data-role=notesPerQuestion]").selectOption("1");
    await openPath(page, lessonSixUnderway);
    await page.getByText("Lesson 6 · Fa", { exact: true }).waitFor();
    await shoot("path");
    await page.getByRole("button", { name: "All lessons ›" }).click();
    await shoot("levels");
    await openPath(page, [lessonSession(lessonTwo, "d", 2, [1, 10])], 1);
    await page.getByText("Lesson 2 · Mi", { exact: true }).waitFor();
    await shoot("lesson-card");
    await page.locator(".exercise-trigger").first().click();
    await shoot("exercise-explained");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "How to pass this lesson" }).click();
    await shoot("to-pass-explained");
    await page.keyboard.press("Escape");
    await openPath(page, lessonSixReady);
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await page.getByText("Which note was it?").waitFor();
    await page.keyboard.press("s");
    await page.keyboard.press("Escape");
    await page.getByText("Lesson 6 · Fa passed").waitFor();
    await shoot("path-summary");
    await context.close();
  }
} finally {
  await browser.close();
  await new Promise((done) => server.httpServer.close(done));
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`Saved screenshots to ${outputDir}`);
