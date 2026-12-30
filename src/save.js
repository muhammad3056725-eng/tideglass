const STORAGE_KEY = "tideglass-progress-v1";

function defaultProgress() {
  return {
    bestScore: 0,
    credits: 0,
    upgrades: { engine: 0, scanner: 0, winch: 0 },
    dailySeed: getDailySeed(),
  };
}

function normalizeProgress(value) {
  const progress = defaultProgress();
  if (!value || typeof value !== "object") return progress;
  progress.bestScore = Number.isFinite(value.bestScore) ? Math.max(0, Math.floor(value.bestScore)) : 0;
  progress.credits = Number.isFinite(value.credits) ? Math.max(0, Math.floor(value.credits)) : 0;
  for (const upgrade of ["engine", "scanner", "winch"]) {
    const level = value.upgrades?.[upgrade];
    progress.upgrades[upgrade] = Number.isInteger(level) ? Math.min(3, Math.max(0, level)) : 0;
  }
  progress.dailySeed = getDailySeed();
  return progress;
}

export function loadProgress() {
  let stored;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    console.error("TIDEGLASS could not read local save data.", error);
    return defaultProgress();
  }
  if (!stored) return defaultProgress();

  try {
    return normalizeProgress(JSON.parse(stored));
  } catch (error) {
    console.error("TIDEGLASS save data is invalid; starting with default progress.", error);
    return defaultProgress();
  }
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeProgress(progress)));
    return true;
  } catch (error) {
    console.error("TIDEGLASS could not save progress to local storage.", error);
    return false;
  }
}

export function getDailySeed(date = new Date()) {
  return date.toISOString().slice(0, 10).replaceAll("-", "");
}
