import { migrate } from "../core/classFile.js";

// One working copy per class. Every music site shares one web address, so a
// single key would let one class's copy overwrite another's.
const CACHE_PREFIX = "bumpItUpWall:cache:";

let fileHandle = null;
let saveTimer = null;
let saveErrorHandler = null;

// Autosave runs on a timer, so a failure has no call site to report to. The
// teacher window registers here to put the problem on screen instead of
// leaving it in the console where nobody marking a class would see it.
export function onSaveError(handler) {
  saveErrorHandler = handler;
}

export function isFileSystemAccessSupported() {
  return typeof window !== "undefined" && "showOpenFilePicker" in window;
}

function requireSupport() {
  if (!isFileSystemAccessSupported()) {
    throw new Error(
      "This browser doesn't support the File System Access API. Open this app in a Chromium-based browser (Chrome, Edge) served over http://localhost, not file://."
    );
  }
}

const FILE_PICKER_OPTIONS = {
  types: [{ description: "Bump It Up Wall class file", accept: { "application/json": [".json"] } }],
};

// showOpenFilePicker returns a read-only handle. Asking for write access here,
// while we still have the user activation from the picker, is what makes the
// grant stick: request it later (from the autosave timer) and Chrome re-prompts
// on every single write, which during marking means a dialog per tap.
async function ensureWritePermission(handle) {
  if (!handle.queryPermission) return true;
  const opts = { mode: "readwrite" };
  if ((await handle.queryPermission(opts)) === "granted") return true;
  return (await handle.requestPermission(opts)) === "granted";
}

export async function openClassFile() {
  requireSupport();
  [fileHandle] = await window.showOpenFilePicker(FILE_PICKER_OPTIONS);
  if (!(await ensureWritePermission(fileHandle))) {
    fileHandle = null;
    throw new Error(
      "Write access to that file was declined, so marks could not be saved. Open it again and choose Save changes."
    );
  }
  const file = await fileHandle.getFile();
  const raw = JSON.parse(await file.text());
  const data = migrate(raw);
  // An upgraded file is saved straight away, so it keeps the class id it was
  // just given rather than getting a new one every time it is opened.
  if (data !== raw) await writeToHandle(data);
  cacheWrite(data);
  return data;
}

export async function createClassFileOnDisk(suggestedName, initialData) {
  requireSupport();
  fileHandle = await window.showSaveFilePicker({ ...FILE_PICKER_OPTIONS, suggestedName });
  await writeToHandle(initialData);
  cacheWrite(initialData);
  return initialData;
}

export function hasOpenFile() {
  return fileHandle !== null;
}

export function currentFileName() {
  return fileHandle?.name ?? null;
}

async function writeToHandle(data) {
  // If the grant lapsed (a browser restart, or the user revoked it), bail out
  // rather than letting createWritable raise a prompt from a background timer.
  // The working cache still holds the marks, so nothing is lost.
  if (fileHandle.queryPermission && (await fileHandle.queryPermission({ mode: "readwrite" })) !== "granted") {
    throw new Error("Write access to the class file has lapsed. Open the class file again to keep saving to disk.");
  }
  const writable = await fileHandle.createWritable();
  await writable.write(JSON.stringify(data, null, 2));
  await writable.close();
}

// Caches immediately (cheap, synchronous-ish), debounces the disk write so
// rapid taps during marking don't each trigger their own file write.
export function scheduleAutosave(data, delayMs = 800) {
  cacheWrite(data);
  if (!fileHandle) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    writeToHandle(data).catch((err) => {
      console.error("Autosave to disk failed; the working cache still has the latest state.", err);
      saveErrorHandler?.(err);
    });
  }, delayMs);
}

// Forces any pending debounced write to happen now. Call before closing the
// window/tab so a change made in the last 800ms isn't lost.
export async function flushPendingSave(data) {
  clearTimeout(saveTimer);
  saveTimer = null;
  if (fileHandle) await writeToHandle(data);
}

function cacheWrite(data) {
  if (!data?.id) return;
  try {
    localStorage.setItem(CACHE_PREFIX + data.id, JSON.stringify(data));
  } catch (err) {
    console.warn("Working cache write failed (localStorage unavailable or full).", err);
  }
}

// The cache is a disposable working copy, never the source of truth (spec
// §5): the disk file is authoritative, this is only read to survive a
// reload without re-picking the file, or to recover the last-known state
// if a write to disk failed.
export function cacheRead(classId) {
  let raw = null;
  try { raw = localStorage.getItem(CACHE_PREFIX + classId); } catch { return null; }
  if (!raw) return null;
  return migrate(JSON.parse(raw));
}

export function cacheClear(classId) {
  try { localStorage.removeItem(CACHE_PREFIX + classId); } catch { /* nothing to clear */ }
}
