import * as THREE from "three";
import { createSalvageField, zoneAt } from "./salvage.js";
import { getDailySeed, loadProgress, saveProgress } from "./save.js";

const RUN_DURATION = 240;
const UPGRADE_PRICES = [90, 160, 260];
const SAFE_TENSION_MIN = 0.3;
const SAFE_TENSION_MAX = 0.72;

export function createGame({ scene, skiff, terrain, ui, audio, seed = getDailySeed(), onCollect = () => {} }) {
  const progress = loadProgress();
  const salvage = createSalvageField(scene, terrain, seed);
  let state = "title";
  let timeLeft = RUN_DURATION;
  let cargo = 0;
  let runScore = 0;
  let bestScore = progress.bestScore;
  let currentTarget = null;
  let actionDown = false;
  let tension = 0.5;
  let winchProgress = 0;
  let elapsed = 0;
  let scannerText = "Ready";
  let message = "Scan to locate a fallen probe.";
  let freshRunAfterShop = false;

  function currentDistance(item) {
    return Math.hypot(item.x - skiff.position.x, item.z - skiff.position.z);
  }

  function scannerRadius() {
    return 24 + progress.upgrades.scanner * 13;
  }

  function displayMessage(text) {
    message = text;
  }

  function updateShop() {
    ui.updateShop(progress, UPGRADE_PRICES);
  }

  function updateHUD() {
    ui.updateHUD({
      timeLeft,
      cargo,
      zone: zoneAt(skiff.position.x, skiff.position.z),
      scannerText,
      message,
      tension,
      winching: Boolean(currentTarget && currentDistance(currentTarget) <= 7),
    });
  }

  function saveBestScore() {
    bestScore = Math.max(bestScore, runScore);
    progress.bestScore = bestScore;
    progress.dailySeed = seed;
    ui.elements.bestScore.textContent = bestScore.toString();
    saveProgress(progress);
  }

  function finishRun(tideReached) {
    state = "results";
    actionDown = false;
    if (tideReached) runScore += cargo * 50;
    if (tideReached) audio?.play("warning");
    saveBestScore();
    ui.showResults({ score: runScore, cargo, bestScore, tideReached });
  }

  function openShop(startFreshRun = false) {
    state = "shop";
    actionDown = false;
    freshRunAfterShop = startFreshRun;
    updateShop();
    ui.setScreen("shop");
  }

  function startRun() {
    timeLeft = RUN_DURATION;
    cargo = 0;
    runScore = 0;
    currentTarget = null;
    actionDown = false;
    tension = 0.5;
    winchProgress = 0;
    elapsed = 0;
    scannerText = "Ready";
    message = "Scan to locate a fallen probe.";
    salvage.reset();
    state = "playing";
    audio?.play("launch");
    ui.setScreen("playing");
    updateHUD();
  }

  function scan() {
    if (state !== "playing") return;
    const nearest = salvage.items
      .filter((item) => !item.collected)
      .map((item) => ({ item, distance: currentDistance(item) }))
      .filter(({ distance }) => distance <= scannerRadius())
      .sort((a, b) => a.distance - b.distance)[0];

    if (!nearest) {
      currentTarget = null;
      scannerText = "No signal";
      displayMessage("No probe in range. Follow the scanner pulse farther out.");
      return;
    }

    currentTarget = nearest.item;
    currentTarget.scanned = true;
    scannerText = `${Math.round(nearest.distance)} m`;
    audio?.play("ping");
    displayMessage(`${currentTarget.zone} signal acquired: ${currentTarget.name}.`);
  }

  function setActionPressed(pressed) {
    if (state !== "playing") return;
    if (actionDown === pressed) return;
    actionDown = pressed;
    if (!pressed && !currentTarget) {
      if (cargo > 0 && Math.hypot(skiff.position.x, skiff.position.z) <= 16) returnToBase();
      else scan();
    }
  }

  function returnToBase() {
    if (state !== "playing") return;
    if (Math.hypot(skiff.position.x, skiff.position.z) > 16) {
      displayMessage("Return to the beacon before banking your cargo.");
      return;
    }

    progress.credits += cargo * 45;
    runScore += cargo * 100;
    cargo = 0;
    currentTarget = null;
    audio?.play("salvage");
    saveBestScore();
    saveProgress(progress);
    displayMessage("Cargo secured. Upgrade your gear, then launch again.");
    openShop();
  }

  function purchase(upgrade) {
    const level = progress.upgrades[upgrade];
    if (level >= 3) return;
    const cost = UPGRADE_PRICES[level];
    if (progress.credits < cost) return;
    progress.credits -= cost;
    progress.upgrades[upgrade] += 1;
    saveProgress(progress);
    audio?.play("upgrade");
    updateShop();
  }

  function update(delta) {
    if (state !== "playing") return;
    elapsed += delta;
    timeLeft -= delta;
    if (timeLeft <= 0) {
      timeLeft = 0;
      finishRun(true);
      return;
    }

    salvage.update(delta, elapsed, Math.max(
      -1.3 + (1 - timeLeft / RUN_DURATION) * 3,
      -1.3,
    ));
    if (currentTarget && !currentTarget.collected) {
      const distance = currentDistance(currentTarget);
      scannerText = `${Math.round(distance)} m`;
      if (distance <= 7) {
        const winchFactor = 1 + progress.upgrades.winch * 0.18;
        tension = THREE.MathUtils.clamp(tension + (actionDown ? 0.52 : -0.38) * delta / winchFactor, 0, 1);
        if (actionDown && tension >= SAFE_TENSION_MIN && tension <= SAFE_TENSION_MAX) {
          winchProgress += delta * (1 + progress.upgrades.winch * 0.35);
          displayMessage(`Winching ${currentTarget.name} · keep tension in the safe band.`);
        } else if (actionDown && tension > SAFE_TENSION_MAX) {
          displayMessage("Tension high · release briefly to protect the cable.");
        } else if (!actionDown && tension < SAFE_TENSION_MIN) {
          displayMessage("Cable slack · hold to bring tension back into the green.");
        }

        if (tension >= 0.97) {
          tension = 0.25;
          winchProgress = Math.max(0, winchProgress - 0.45);
          displayMessage("Cable slipped. Reacquire a safe tension.");
        }

        if (winchProgress >= 3.2) {
          currentTarget.collected = true;
          currentTarget.mesh.visible = false;
          cargo += 1;
          const points = currentTarget.zone === "Night Trench" ? 250 : currentTarget.zone === "Basalt Teeth" ? 175 : 100;
          runScore += points;
          message = `${currentTarget.name}: ${currentTarget.log}`;
          ui.showLog(currentTarget);
          onCollect(currentTarget);
          currentTarget = null;
          actionDown = false;
          winchProgress = 0;
          tension = 0.5;
          scannerText = "Recovered";
        }
      } else {
        tension = THREE.MathUtils.damp(tension, 0.5, 2.4, delta);
        if (actionDown) displayMessage("Move within winch range to recover the probe.");
      }
    } else {
      tension = THREE.MathUtils.damp(tension, 0.5, 2, delta);
      if (!currentTarget) scannerText = "Ready";
    }
    updateHUD();
  }

  ui.elements.start.addEventListener("click", startRun);
  ui.elements.howtoOpen.addEventListener("click", ui.showHowTo);
  ui.elements.howtoClose.addEventListener("click", () => ui.elements.howto.hidden = true);
  ui.elements.resume.addEventListener("click", () => {
    if (state === "paused") {
      state = "playing";
      ui.setScreen("playing");
    }
  });
  ui.elements.end.addEventListener("click", () => finishRun(false));
  ui.elements.resultShop.addEventListener("click", () => openShop(true));
  ui.elements.resultTitle.addEventListener("click", () => {
    state = "title";
    ui.setScreen("title");
  });
  ui.elements.launch.addEventListener("click", () => {
    if (freshRunAfterShop) {
      freshRunAfterShop = false;
      startRun();
    } else {
      state = "playing";
      ui.setScreen("playing");
      displayMessage("Expedition resumed. The tide is still rising.");
    }
  });
  for (const upgrade of ["engine", "scanner", "winch"]) {
    ui.elements.upgradeButtons[upgrade].addEventListener("click", () => purchase(upgrade));
  }

  ui.elements.action.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    ui.elements.action.setPointerCapture(event.pointerId);
    setActionPressed(true);
  });
  ui.elements.action.addEventListener("pointerup", () => setActionPressed(false));
  ui.elements.action.addEventListener("pointercancel", () => setActionPressed(false));

  window.addEventListener("keydown", (event) => {
    if (event.repeat) return;
    if (event.key.toLowerCase() === "e") scan();
    if (event.key.toLowerCase() === "f") setActionPressed(true);
    if (event.key.toLowerCase() === "r") returnToBase();
    if (event.key === "Escape" && state === "playing") {
      state = "paused";
      actionDown = false;
      ui.setScreen("paused");
    } else if (event.key === "Escape" && state === "paused") {
      state = "playing";
      ui.setScreen("playing");
    }
  });
  window.addEventListener("keyup", (event) => {
    if (event.key.toLowerCase() === "f") setActionPressed(false);
  });
  window.addEventListener("blur", () => setActionPressed(false));

  ui.elements.dailySeed.textContent = seed;
  ui.elements.bestScore.textContent = bestScore.toString();
  ui.setScreen("title");

  return {
    get state() { return state; },
    get salvageMaterials() { return salvage.materials; },
    get engineMultiplier() { return 1 + progress.upgrades.engine * 0.18; },
    get scannerRadius() { return scannerRadius(); },
    get isActionPressed() { return actionDown; },
    get tideLevel() { return -1.3 + (1 - timeLeft / RUN_DURATION) * 3; },
    update,
    startRun,
    scan,
    setActionPressed,
    returnToBase,
  };
}
