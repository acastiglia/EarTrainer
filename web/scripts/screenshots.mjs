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

/** Level 6 of the Major keys path (Fa): its course, notes as [degree, octave] and exercise identity. */
const levelSix = {
  id: "majorKeys.6",
  title: "Level 6 · Fa",
  notes: [[0, 0], [2, 0], [4, 0], [5, 0], [7, 0], [9, 0], [0, 1]],
  exercise: "dictation|0.0,2.0,4.0,5.0,7.0,9.0,0.1|len1|cadence|every|oneOctave",
};

/** Course 2 of Scale degrees (Mi), described as `levelSix` is. */
const courseTwo = {
  id: "scaleDegrees.2",
  title: "Course 2 · Mi",
  notes: [[0, 0], [4, 0], [7, 0]],
  exercise: "dictation|0.0,4.0,7.0|len1|cadence|every|oneOctave",
};

/** A 20-answer session of a course, started `hoursAgo`, with wrong answers at `wrongIndices`. */
function courseSession(course, id, hoursAgo, wrongIndices) {
  const startedAt = new Date(Date.now() - hoursAgo * 3_600_000).toISOString();
  const answers = Array.from({ length: 20 }, (_, index) => {
    const [degree, octave] = course.notes[index % course.notes.length];
    const answered = wrongIndices.includes(index) ? (degree + 1) % 12 : degree;
    return { key: index % 12, degree, octave, answered, replays: 0, seconds: 1.5 };
  });
  const notes = course.notes.map(([degree, octave]) => ({ degree, octave }));
  return {
    id,
    startedAt,
    endedAt: startedAt,
    exercise: course.exercise,
    settings: {
      noteSet: { id: course.id, title: course.title, notes },
      context: "cadence",
      cadenceFrequency: "every",
      keyboardRange: "oneOctave",
      questionCount: 20,
      playKeyArpeggio: false,
      level: course.id,
    },
    answers,
    endedEarly: false,
  };
}

const levelSixSession = (id, hoursAgo, wrongIndices) => courseSession(levelSix, id, hoursAgo, wrongIndices);

/** Two sessions of level 6 on one day, with fa still weak. */
const levelSixUnderway = [levelSixSession("a", 3, [3]), levelSixSession("b", 2, [1, 10, 17])];
/**
 * Strong sessions of level 6 on two days, the last two without a mistake, so one more answer, right or
 * wrong, masters it: the last 30 answers then span two days with every degree at 80% or more.
 */
const levelSixReady = [levelSixSession("a", 50, [1]), levelSixSession("b", 26, []), levelSixSession("c", 1, [])];

/**
 * Replaces the saved progress with courses 1 to `passedCount` of `curriculum` passed and `sessions`, and reloads on
 * the path.
 */
async function openPath(page, sessions, curriculum = "classic", passedCount = 5) {
  const prefix = curriculum === "classic" ? "majorKeys" : curriculum;
  const passed = Array.from({ length: passedCount }, (_, index) => `${prefix}.${index + 1}`);
  await page.evaluate(
    ({ passed, sessions, curriculum }) => {
      localStorage.setItem("earTrainer.practiceMode", JSON.stringify("path"));
      localStorage.setItem("earTrainer.curriculum", JSON.stringify(curriculum));
      localStorage.setItem("earTrainer.introducedExerciseTypes", JSON.stringify(["dictation"]));
      localStorage.setItem(
        "earTrainer.curriculumProgress",
        JSON.stringify({ [curriculum]: { passedCourseIDs: passed, masteredExercises: {} } }),
      );
      localStorage.removeItem("earTrainer.selectedCourse");
      localStorage.setItem("earTrainer.sessions", JSON.stringify(sessions));
      location.hash = "#practice";
    },
    { passed, sessions, curriculum },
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
    await page.getByText("Play the notes in order").waitFor();
    await page.keyboard.press("a");
    await shoot("dictation");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Done" }).click();
    await page.locator("[data-role=notesPerQuestion]").selectOption("1");
    await openPath(page, levelSixUnderway);
    await page.getByText("Course 6 · Fa", { exact: true }).waitFor();
    await shoot("path");
    await page.getByRole("button", { name: "All courses ›" }).click();
    await shoot("levels");
    await openPath(page, [courseSession(courseTwo, "d", 2, [1, 10])], "scaleDegrees", 1);
    await page.getByText("Course 2 · Mi", { exact: true }).waitFor();
    await shoot("course-card");
    await page.locator(".exercise-trigger").first().click();
    await shoot("exercise-explained");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "How to pass this course" }).click();
    await shoot("to-pass-explained");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "All courses ›" }).click();
    await page.getByRole("radiogroup", { name: "Curriculum" }).waitFor();
    await shoot("curriculum-picker");
    await openPath(page, levelSixReady);
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await page.getByText("Which note was it?").waitFor();
    await page.keyboard.press("s");
    await page.keyboard.press("Escape");
    await page.getByText("Course 6 · Fa passed").waitFor();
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
