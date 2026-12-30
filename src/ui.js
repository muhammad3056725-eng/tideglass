export function createUI() {
  const elements = {
    title: document.querySelector("#title-screen"),
    howto: document.querySelector("#howto-screen"),
    pause: document.querySelector("#pause-screen"),
    results: document.querySelector("#results-screen"),
    shop: document.querySelector("#shop-screen"),
    hud: document.querySelector("#run-hud"),
    start: document.querySelector("#start-run"),
    howtoOpen: document.querySelector("#howto-open"),
    howtoClose: document.querySelector("#howto-close"),
    resume: document.querySelector("#resume-run"),
    end: document.querySelector("#end-run"),
    resultShop: document.querySelector("#results-shop"),
    resultTitle: document.querySelector("#results-title-button"),
    launch: document.querySelector("#launch-run"),
    action: document.querySelector("#action-button"),
    dailySeed: document.querySelector("#daily-seed"),
    bestScore: document.querySelector("#best-score"),
    timer: document.querySelector("#run-timer"),
    cargo: document.querySelector("#cargo-count"),
    zone: document.querySelector("#zone-name"),
    scanner: document.querySelector("#scanner-status"),
    message: document.querySelector("#run-message"),
    tension: document.querySelector("#tension-meter"),
    tensionMarker: document.querySelector("#tension-marker"),
    resultsTitle: document.querySelector("#results-title"),
    resultsSummary: document.querySelector("#results-summary"),
    shopCredits: document.querySelector("#shop-credits"),
    upgradeButtons: {
      engine: document.querySelector("#upgrade-engine"),
      scanner: document.querySelector("#upgrade-scanner"),
      winch: document.querySelector("#upgrade-winch"),
    },
    upgradeLevels: {
      engine: document.querySelector("#engine-level"),
      scanner: document.querySelector("#scanner-level"),
      winch: document.querySelector("#winch-level"),
    },
  };

  function setScreen(screen) {
    elements.title.hidden = screen !== "title";
    elements.hud.hidden = screen !== "playing" && screen !== "paused";
    elements.pause.hidden = screen !== "paused";
    elements.results.hidden = screen !== "results";
    elements.shop.hidden = screen !== "shop";
    if (screen !== "howto") elements.howto.hidden = true;
  }

  function showHowTo() {
    elements.howto.hidden = false;
  }

  function updateHUD({ timeLeft, cargo, zone, scannerText, message, tension, winching }) {
    const seconds = Math.max(0, Math.ceil(timeLeft));
    const minutes = Math.floor(seconds / 60);
    elements.timer.textContent = `${minutes.toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
    elements.cargo.textContent = `${cargo} / 12`;
    elements.zone.textContent = zone.toUpperCase();
    elements.scanner.textContent = scannerText.toUpperCase();
    if (message) elements.message.textContent = message;
    elements.tension.hidden = !winching;
    elements.tensionMarker.style.left = `${Math.min(1, Math.max(0, tension)) * 100}%`;
    elements.action.textContent = winching ? "HOLD TO WINCH" : "SCAN / WINCH";
    elements.action.setAttribute("aria-pressed", String(winching));
  }

  function showResults({ score, cargo, bestScore, tideReached }) {
    elements.resultsTitle.textContent = tideReached ? "The tide caught you." : "Expedition complete.";
    elements.resultsSummary.textContent = `${cargo} probes recovered · ${score} points · best ${bestScore}. Return to the shop to prepare another run.`;
    setScreen("results");
  }

  function updateShop(progress, prices) {
    elements.shopCredits.textContent = progress.credits.toString();
    for (const upgrade of ["engine", "scanner", "winch"]) {
      const level = progress.upgrades[upgrade];
      elements.upgradeLevels[upgrade].textContent = `LV ${level} / 3`;
      const button = elements.upgradeButtons[upgrade];
      const cost = prices[level];
      button.textContent = level >= 3 ? "MAX LEVEL" : `UPGRADE · ${cost} CR`;
      button.disabled = level >= 3 || progress.credits < cost;
    }
  }

  function showLog(item) {
    elements.message.textContent = `${item.name}: ${item.log}`;
  }

  return { elements, setScreen, showHowTo, updateHUD, showResults, updateShop, showLog };
}
