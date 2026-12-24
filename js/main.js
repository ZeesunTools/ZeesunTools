const csInterface = new CSInterface();
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const { spawn } = require("child_process");

// ====== PENYIMPANAN PERMANEN ======
const CONFIG_DIR = path.join(os.homedir(), ".zeesun_tools");
const CONFIG_FILE = path.join(CONFIG_DIR, "config.json");
const PREVIEW_CACHE_DIR = path.join(CONFIG_DIR, "preview_cache");

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
    }
  } catch (e) {}
  return {};
}

function saveConfig(partial) {
  try {
    if (!fs.existsSync(CONFIG_DIR)) {
      fs.mkdirSync(CONFIG_DIR, { recursive: true });
    }
    const current = loadConfig();
    const updated = Object.assign({}, current, partial);
    Object.assign(config, updated);
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(updated, null, 2), "utf8");
  } catch (e) {}
}

const config = loadConfig();

// ====== ELEMEN UTAMA ======
const statusText = document.getElementById("statusText");
const statusLogo = document.getElementById("statusLogo");
const linkInput = document.getElementById("linkInput");
const importFormat = document.getElementById("importFormat");
const btnPasteImport = document.getElementById("btnPasteImport");
const btnChangeSaveDir = document.getElementById("btnChangeSaveDir");
const saveDirLabel = document.getElementById("saveDirLabel");
const btnSavePreset = document.getElementById("btnSavePreset");
const btnPickFolder = document.getElementById("btnPickFolder");
const btnFolderBack = document.getElementById("btnFolderBack");
const currentPathLabel = document.getElementById("currentPathLabel");
const searchPreset = document.getElementById("searchPreset");
const assetList = document.getElementById("assetList");
const categoryTabs = document.getElementById("categoryTabs");

// Halaman 2
const pageTabs = document.querySelectorAll(".page-tab");
const pageContents = document.querySelectorAll(".page-content");
const btnPickPresetFolder = document.getElementById("btnPickPresetFolder");
const btnPresetBack = document.getElementById("btnPresetBack");
const presetPathLabel = document.getElementById("presetPathLabel");
const btnRefreshPresets = document.getElementById("btnRefreshPresets");
const searchUserPreset = document.getElementById("searchUserPreset");
const userPresetList = document.getElementById("userPresetList");

// Preview
const previewBox = document.getElementById("previewBox");
const previewTitle = document.getElementById("previewTitle");
const previewBody = document.getElementById("previewBody");
const btnClosePreview = document.getElementById("btnClosePreview");
const btnPreviewApply = document.getElementById("btnPreviewApply");

// Download UI
const dlStatus = document.getElementById("dlStatus");
const dlPercent = document.getElementById("dlPercent");
const dlBar = document.getElementById("dlBar");
const dlLog = document.getElementById("dlLog");

// Pengaturan & Gate Lisensi
const btnOpenSettings = document.getElementById("btnOpenSettings");
const btnCloseSettings = document.getElementById("btnCloseSettings");
const settingsModal = document.getElementById("settingsModal");
const settingsTabs = document.querySelectorAll(".settings-tab");
const settingsPanels = document.querySelectorAll(".settings-panel");

const uiScaleRange = document.getElementById("uiScaleRange");
const uiScaleValue = document.getElementById("uiScaleValue");
const btnResetScale = document.getElementById("btnResetScale");
const btnThemeDark = document.getElementById("btnThemeDark");
const btnThemeLight = document.getElementById("btnThemeLight");

const licenseBadge = document.getElementById("licenseBadge");
const licenseDeviceInfo = document.getElementById("licenseDeviceInfo");
const licenseKeyInput = document.getElementById("licenseKeyInput");
const btnActivateLicense = document.getElementById("btnActivateLicense");
const btnClearLicense = document.getElementById("btnClearLicense");
const licenseMsg = document.getElementById("licenseMsg");

const licenseGate = document.getElementById("licenseGate");
const gateDeviceId = document.getElementById("gateDeviceId");
const gateKeyInput = document.getElementById("gateKeyInput");
const btnGateActivate = document.getElementById("btnGateActivate");
const btnGateSettings = document.getElementById("btnGateSettings");
const gateMsg = document.getElementById("gateMsg");

// ====== LISENSI 1-DEVICE + DEVELOPER/TESTER ======
const DEV_MASTER_KEY = "0000-0000-0000-0000";
const ALLOWED_SINGLE_DEVICE_KEYS = new Set([
  "6382-7363-8361-7362",
  "1357-7362-7371-7272",
  "6328-7272-0929-9158",
  "4189-0761-5189-9621",
  "6183-9376-6289-9716",
  "0200-7269-0277-7189",
  "6767-6767-6767-6767",
  "0808-0808-0808-0808",
  "6262-6262-6262-6262",
  "1122-3344-5566-7788",
  "1029-8374-6574-8391",
  "7482-9174-6178-8390",
  "7368-8263-9277-7299"
]);

function getDeviceFingerprint() {
  try {
    const nets = os.networkInterfaces();
    const macs = [];
    for (const name of Object.keys(nets)) {
      for (const net of nets[name] || []) {
        if (net && net.mac && net.mac !== "00:00:00:00:00:00") {
          macs.push(net.mac.toLowerCase());
        }
      }
    }
    const raw = [os.hostname(), os.platform(), os.arch(), os.homedir(), macs.sort().join(",")].join("|");
    return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 16).toUpperCase();
  } catch (e) {
    return "LOCAL-DEVICE";
  }
}

const currentDeviceId = getDeviceFingerprint();

function validateLicenseState() {
  const lic = config.license || null;
  if (licenseDeviceInfo) licenseDeviceInfo.textContent = "Device ID: " + currentDeviceId;
  if (gateDeviceId) gateDeviceId.textContent = "Device ID: " + currentDeviceId;

  if (!lic || !lic.key) {
    if (licenseBadge) {
      licenseBadge.textContent = "Belum Aktif";
      licenseBadge.className = "license-badge";
    }
    return false;
  }

  if (lic.key === DEV_MASTER_KEY) {
    if (licenseBadge) {
      licenseBadge.textContent = "Developer / Tester";
      licenseBadge.className = "license-badge active-dev";
    }
    if (licenseKeyInput && !licenseKeyInput.value) licenseKeyInput.value = lic.key;
    if (licenseMsg) {
      licenseMsg.textContent = "Mode Developer/Tester aktif (tanpa batas device).";
      licenseMsg.className = "dl-log success";
    }
    return true;
  }

  if (ALLOWED_SINGLE_DEVICE_KEYS.has(lic.key) && lic.deviceId === currentDeviceId) {
    if (licenseBadge) {
      licenseBadge.textContent = "Aktif (1 Device)";
      licenseBadge.className = "license-badge active-user";
    }
    if (licenseKeyInput && !licenseKeyInput.value) licenseKeyInput.value = lic.key;
    if (licenseMsg) {
      licenseMsg.textContent = "Lisensi terikat ke device ini.";
      licenseMsg.className = "dl-log success";
    }
    return true;
  }

  if (licenseBadge) {
    licenseBadge.textContent = "Device Berbeda";
    licenseBadge.className = "license-badge";
  }
  if (licenseMsg) {
    licenseMsg.textContent = "Key ini sudah terikat ke device lain.";
    licenseMsg.className = "dl-log error";
  }
  return false;
}

function syncLicenseGateUI() {
  const valid = validateLicenseState();
  if (licenseGate) licenseGate.classList.toggle("hidden", valid);
  return valid;
}

function activateKeyFromInput(rawKey, targetMsgEl) {
  const key = String(rawKey || "").trim();
  if (key === DEV_MASTER_KEY) {
    saveConfig({ license: { key, mode: "dev", deviceId: currentDeviceId } });
    if (targetMsgEl) {
      targetMsgEl.textContent = "Developer/Tester key aktif (tanpa batas device).";
      targetMsgEl.className = "dl-log success";
    }
    syncLicenseGateUI();
    setStatus("Developer/Tester aktif!", false);
    return;
  }

  if (!ALLOWED_SINGLE_DEVICE_KEYS.has(key)) {
    if (targetMsgEl) {
      targetMsgEl.textContent = "License key tidak valid.";
      targetMsgEl.className = "dl-log error";
    }
    return;
  }

  const existing = config.license;
  if (existing && existing.key === key && existing.deviceId && existing.deviceId !== currentDeviceId) {
    if (targetMsgEl) {
      targetMsgEl.textContent = "Key sudah dipakai di device lain (limit 1 device).";
      targetMsgEl.className = "dl-log error";
    }
    return;
  }

  saveConfig({ license: { key, mode: "single", deviceId: currentDeviceId } });
  if (targetMsgEl) {
    targetMsgEl.textContent = "Lisensi 1-device aktif.";
    targetMsgEl.className = "dl-log success";
  }
  syncLicenseGateUI();
  setStatus("Lisensi 1-device aktif!", false);
}

// ====== TAMPILAN & UI ======
let uiScale = Number(config.uiScale) || 100;
let uiTheme = config.uiTheme === "light" ? "light" : "dark";

function applyAppearance() {
  const clamped = Math.max(85, Math.min(125, uiScale));
  document.documentElement.style.setProperty("--ui-scale", (clamped / 100).toFixed(2));
  if (uiScaleRange) uiScaleRange.value = String(clamped);
  if (uiScaleValue) uiScaleValue.textContent = clamped + "%";
  document.body.classList.toggle("theme-light", uiTheme === "light");
  if (btnThemeDark) btnThemeDark.classList.toggle("active", uiTheme === "dark");
  if (btnThemeLight) btnThemeLight.classList.toggle("active", uiTheme === "light");
}

applyAppearance();

if (btnOpenSettings && settingsModal) {
  btnOpenSettings.addEventListener("click", () => settingsModal.classList.remove("hidden"));
}
if (btnCloseSettings && settingsModal) {
  btnCloseSettings.addEventListener("click", () => settingsModal.classList.add("hidden"));
}
if (btnGateSettings && settingsModal) {
  btnGateSettings.addEventListener("click", () => {
    settingsModal.classList.remove("hidden");
    settingsTabs.forEach((t) => t.classList.toggle("active", t.getAttribute("data-stab") === "tabLicense"));
    settingsPanels.forEach((p) => p.classList.toggle("active", p.id === "tabLicense"));
  });
}

settingsTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const target = tab.getAttribute("data-stab");
    settingsTabs.forEach((t) => t.classList.remove("active"));
    settingsPanels.forEach((p) => p.classList.remove("active"));
    tab.classList.add("active");
    const panel = document.getElementById(target);
    if (panel) panel.classList.add("active");
  });
});

if (uiScaleRange) {
  uiScaleRange.addEventListener("input", (e) => {
    uiScale = Number(e.target.value) || 100;
    applyAppearance();
    saveConfig({ uiScale });
  });
}
if (btnResetScale) {
  btnResetScale.addEventListener("click", () => {
    uiScale = 100;
    applyAppearance();
    saveConfig({ uiScale });
  });
}
if (btnThemeDark) {
  btnThemeDark.addEventListener("click", () => {
    uiTheme = "dark";
    applyAppearance();
    saveConfig({ uiTheme });
  });
}
if (btnThemeLight) {
  btnThemeLight.addEventListener("click", () => {
    uiTheme = "light";
    applyAppearance();
    saveConfig({ uiTheme });
  });
}

if (btnGateActivate) {
  btnGateActivate.addEventListener("click", () => {
    activateKeyFromInput(gateKeyInput ? gateKeyInput.value : "", gateMsg);
  });
}
if (btnActivateLicense) {
  btnActivateLicense.addEventListener("click", () => {
    activateKeyFromInput(licenseKeyInput ? licenseKeyInput.value : "", licenseMsg);
  });
}
if (btnClearLicense) {
  btnClearLicense.addEventListener("click", () => {
    saveConfig({ license: null });
    if (licenseKeyInput) licenseKeyInput.value = "";
    if (gateKeyInput) gateKeyInput.value = "";
    if (licenseMsg) {
      licenseMsg.textContent = "Lisensi direset.";
      licenseMsg.className = "dl-log";
    }
    syncLicenseGateUI();
  });
}

// ====== STATE & HELPER ======
let rootLibraryDir = config.rootLibraryDir || "";
let currentDir = config.lastOpenDir || rootLibraryDir || "";
let currentEntries = [];
let rootPresetDir = config.rootPresetDir || "";
let currentPresetDir = config.lastPresetDir || "";
let presetEntries = [];
let userPresetsEntries = [];
let activeCategory = "all";
let spinTimeout = null;
let savedDownloadDir = config.savedDownloadDir || "";
let previewedEntry = null;
let activeAudioEl = null;
let activeWaveRAF = null;

const CATEGORY_MAP = {
  video: ["mp4", "mov", "mkv", "avi", "webm"],
  audio: ["mp3", "wav", "m4a", "aac", "ogg"],
  image: ["png", "jpg", "jpeg", "gif", "bmp", "tif", "tiff", "psd"],
  lut: ["cube", "3dl", "look"]
};

const ALL_ALLOWED_EXT = [
  ".cube", ".3dl", ".look",
  ".mp3", ".wav", ".m4a", ".aac", ".ogg",
  ".mp4", ".mov", ".mkv", ".avi", ".webm",
  ".png", ".jpg", ".jpeg", ".gif", ".bmp", ".tif", ".tiff", ".psd"
];

function getCategory(ext) {
  for (const [cat, list] of Object.entries(CATEGORY_MAP)) {
    if (list.includes(ext)) return cat;
  }
  return "other";
}

function toFileUrl(filePath) {
  const normalized = filePath.replace(/\\/g, "/");
  return "file:///" + encodeURI(normalized).replace(/#/g, "%23").replace(/\?/g, "%3F");
}

function formatTimecode(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const frames = Math.floor((sec % 1) * 30);
  const pad = (n) => (n < 10 ? "0" + n : "" + n);
  return `${pad(hrs)}:${pad(mins)}:${pad(s)}:${pad(frames)}`;
}

function updateSaveDirLabel() {
  if (savedDownloadDir && fs.existsSync(savedDownloadDir)) {
    saveDirLabel.textContent = "Simpan ke: " + savedDownloadDir;
  } else {
    saveDirLabel.textContent = "Folder simpan: belum dipilih (akan diminta 1x).";
  }
}
updateSaveDirLabel();

function setDownloadUI(status, percent, logText, type = "") {
  dlStatus.textContent = status;
  if (typeof percent === "number") {
    const p = Math.max(0, Math.min(100, percent));
    dlPercent.textContent = Math.round(p) + "%";
    dlBar.style.width = p + "%";
  }
  if (logText !== undefined) {
    dlLog.textContent = logText;
    dlLog.className = "dl-log " + type;
  }
}

function setStatus(msg, isLoading = false) {
  statusText.textContent = msg;
  if (isLoading) {
    clearTimeout(spinTimeout);
    statusLogo.classList.add("spinning");
  } else {
    statusLogo.classList.remove("spinning");
  }
}

function pulseSpin(duration = 500) {
  statusLogo.classList.add("spinning");
  clearTimeout(spinTimeout);
  spinTimeout = setTimeout(() => { statusLogo.classList.remove("spinning"); }, duration);
}

function runJSX(code) {
  if (!syncLicenseGateUI()) return;
  setStatus("Memproses...", true);
  csInterface.evalScript(code, function (res) {
    if (res && res !== "undefined") {
      setStatus(res.replace("OK: ", "").replace("ERROR: ", ""), false);
    } else {
      setStatus("Selesai", false);
    }
    pulseSpin(500);
  });
}

function escapePath(p) {
  return p.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function applyEntry(entry) {
  if (entry.category === "lut") runJSX(`applyLutFile("${escapePath(entry.path)}")`);
  else runJSX(`importAndAddLayer("${escapePath(entry.path)}")`);
}

// ====== NAVIGASI 2 HALAMAN ======
pageTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const targetId = tab.getAttribute("data-page");
    pageTabs.forEach((t) => t.classList.remove("active"));
    pageContents.forEach((c) => c.classList.remove("active"));
    tab.classList.add("active");
    const targetEl = document.getElementById(targetId);
    if (targetEl) targetEl.classList.add("active");
    if (targetId === "pagePresets" && presetEntries.length === 0) loadUserPresetsList();
  });
});

// ====== USER PRESETS (.FFX) FOLDER EXPLORER ======
function findAEUserPresetsDir() {
  const exactPath = "C:\\Users\\User\\Documents\\Adobe\\After Effects 2025\\User Presets";
  if (fs.existsSync(exactPath)) return exactPath;
  const docsAdobe = path.join(os.homedir(), "Documents", "Adobe");
  if (fs.existsSync(docsAdobe)) {
    const folders = fs.readdirSync(docsAdobe).filter((n) => n.toLowerCase().startsWith("after effects")).sort().reverse();
    for (const f of folders) {
      const candidate = path.join(docsAdobe, f, "User Presets");
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

function openPresetDirectory(dirPath) {
  if (!dirPath || !fs.existsSync(dirPath)) {
    presetPathLabel.textContent = "Default: User Presets AE";
    btnPresetBack.disabled = true;
    userPresetList.innerHTML = `<div class="empty-msg">Folder preset belum dipilih. Klik "Pilih Folder".</div>`;
    return;
  }
  currentPresetDir = dirPath;
  saveConfig({ lastPresetDir: currentPresetDir });
  presetPathLabel.textContent = dirPath;
  presetPathLabel.title = dirPath;
  const isAtRoot = rootPresetDir && path.resolve(currentPresetDir) === path.resolve(rootPresetDir);
  btnPresetBack.disabled = !rootPresetDir || isAtRoot;

  let items = [];
  try { items = fs.readdirSync(dirPath, { withFileTypes: true }); }
  catch (e) { userPresetList.innerHTML = `<div class="empty-msg">Gagal membaca folder preset.</div>`; return; }

  const folders = items.filter((it) => it.isDirectory()).map((it) => ({ isDir: true, name: it.name, path: path.join(dirPath, it.name) })).sort((a, b) => a.name.localeCompare(b.name));
  const files = items.filter((it) => !it.isDirectory() && path.extname(it.name).toLowerCase() === ".ffx").map((it) => ({ isDir: false, name: it.name, path: path.join(dirPath, it.name) })).sort((a, b) => a.name.localeCompare(b.name));

  presetEntries = [...folders, ...files];
  userPresetsEntries = files;
  renderUserPresets(searchUserPreset.value);
}

function loadUserPresetsList() {
  if (!rootPresetDir) rootPresetDir = findAEUserPresetsDir() || "";
  openPresetDirectory(currentPresetDir || rootPresetDir || "");
}

function renderUserPresets(filter = "") {
  userPresetList.innerHTML = "";
  const q = filter.toLowerCase();
  const filtered = presetEntries.filter((p) => p.name.toLowerCase().includes(q));
  if (filtered.length === 0) {
    userPresetList.innerHTML = `<div class="empty-msg">Tidak ada folder atau preset .ffx yang cocok.</div>`;
    return;
  }
  filtered.forEach((entry) => {
    const div = document.createElement("div");
    if (entry.isDir) {
      div.className = "asset-item is-folder";
      div.innerHTML = `<span class="asset-name">📁 ${entry.name}</span><span class="asset-ext folder">Folder</span>`;
      div.addEventListener("click", () => { searchUserPreset.value = ""; openPresetDirectory(entry.path); });
    } else {
      div.className = "asset-item";
      div.innerHTML = `<span class="asset-name">${entry.name.replace(/\.ffx$/i, "")}</span><span class="asset-ext">FFX</span>`;
      div.addEventListener("click", () => runJSX(`applyPresetFile("${escapePath(entry.path)}")`));
    }
    userPresetList.appendChild(div);
  });
}

if (btnPickPresetFolder) {
  btnPickPresetFolder.addEventListener("click", () => {
    const picked = window.cep.fs.showOpenDialog(false, true, "Pilih Folder Preset (.FFX)");
    if (picked.err === 0 && picked.data && picked.data.length > 0) {
      rootPresetDir = picked.data[0];
      saveConfig({ rootPresetDir, lastPresetDir: rootPresetDir });
      searchUserPreset.value = "";
      openPresetDirectory(rootPresetDir);
      setStatus("Folder preset dibuka!", false);
      pulseSpin(350);
    }
  });
}
if (btnPresetBack) {
  btnPresetBack.addEventListener("click", () => {
    if (!currentPresetDir) return;
    const parent = path.dirname(currentPresetDir);
    if (parent && fs.existsSync(parent)) { searchUserPreset.value = ""; openPresetDirectory(parent); }
  });
}
if (btnSavePreset) btnSavePreset.addEventListener("click", () => runJSX("saveAnimationPreset()"));
if (btnRefreshPresets) btnRefreshPresets.addEventListener("click", () => { loadUserPresetsList(); setStatus("User Presets di-refresh!", false); pulseSpin(350); });
if (searchUserPreset) searchUserPreset.addEventListener("input", (e) => renderUserPresets(e.target.value));

// ====== PREVIEW & WAVEFORM ======
function getPreviewVideoPath(entry, onReady) {
  if (entry.ext === "mp4" || entry.ext === "webm") { onReady(null, entry.path); return; }
  if (!fs.existsSync(PREVIEW_CACHE_DIR)) fs.mkdirSync(PREVIEW_CACHE_DIR, { recursive: true });
  let fileSize = 0;
  try { fileSize = fs.statSync(entry.path).size; } catch (e) {}
  const cachedPath = path.join(PREVIEW_CACHE_DIR, entry.name.replace(/[^a-z0-9]/gi, "_") + "_" + fileSize + ".mp4");
  if (fs.existsSync(cachedPath)) { onReady(null, cachedPath); return; }
  const extDir = csInterface.getSystemPath(SystemPath.EXTENSION);
  const ffmpegPath = path.join(extDir, "ffmpeg.exe");
  if (!fs.existsSync(ffmpegPath)) { onReady(new Error("ffmpeg.exe tidak ditemukan.")); return; }
  const proc = spawn(ffmpegPath, ["-y", "-i", entry.path, "-vf", "scale='min(480,iw)':-2", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "28", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", cachedPath]);
  proc.on("close", (code) => (code === 0 && fs.existsSync(cachedPath) ? onReady(null, cachedPath) : onReady(new Error("Gagal preview."))));
  proc.on("error", onReady);
}

function stopActiveAudio() {
  if (activeWaveRAF) { cancelAnimationFrame(activeWaveRAF); activeWaveRAF = null; }
  if (activeAudioEl) { activeAudioEl.pause(); activeAudioEl.src = ""; activeAudioEl = null; }
}

function buildWaveformPlayer(entry) {
  const wrap = document.createElement("div");
  wrap.className = "wave-player";
  wrap.innerHTML = `
    <div class="wave-controls">
      <div class="wave-btns">
        <button class="wave-btn" id="wPlayBtn">▶</button>
        <button class="wave-btn" id="wStopBtn">■</button>
        <button class="wave-btn active" id="wLoopBtn">↻</button>
        <input type="range" id="wVol" class="wave-vol" min="0" max="1" step="0.01" value="0.9">
      </div>
      <div class="wave-time"><div id="wCur">00:00:00:00</div><div id="wDur">00:00:00:00</div></div>
    </div>
    <div class="wave-canvas-wrap" id="wCanvasWrap"><canvas class="wave-canvas" id="wCanvas" width="520" height="150"></canvas></div>
  `;
  previewBody.appendChild(wrap);
  const playBtn = wrap.querySelector("#wPlayBtn");
  const stopBtn = wrap.querySelector("#wStopBtn");
  const loopBtn = wrap.querySelector("#wLoopBtn");
  const volSlider = wrap.querySelector("#wVol");
  const curLabel = wrap.querySelector("#wCur");
  const durLabel = wrap.querySelector("#wDur");
  const canvas = wrap.querySelector("#wCanvas");
  const canvasWrap = wrap.querySelector("#wCanvasWrap");
  const ctx = canvas.getContext("2d");

  const audio = new Audio(toFileUrl(entry.path));
  audio.loop = true;
  audio.volume = parseFloat(volSlider.value);
  activeAudioEl = audio;
  let leftPeaks = [], rightPeaks = [];
  const barCount = 160;

  function drawWave(progress = 0) {
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#2b2d31";
    ctx.fillRect(0, 0, w, h);
    const midTop = h * 0.27, midBot = h * 0.73, maxAmp = h * 0.22;
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath(); ctx.moveTo(0, midTop); ctx.lineTo(w, midTop); ctx.moveTo(0, midBot); ctx.lineTo(w, midBot); ctx.stroke();
    if (leftPeaks.length > 0) {
      const step = w / barCount;
      ctx.fillStyle = "#f1f5f9";
      for (let i = 0; i < barCount; i++) {
        const lH = Math.max(1.5, leftPeaks[i] * maxAmp);
        const rH = Math.max(1.5, rightPeaks[i] * maxAmp);
        ctx.fillRect(i * step, midTop - lH, Math.max(1.5, step - 0.8), lH * 2);
        ctx.fillRect(i * step, midBot - rH, Math.max(1.5, step - 0.8), rH * 2);
      }
    }
    const px = Math.max(0, Math.min(w, progress * w));
    ctx.strokeStyle = "#3b82f6"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
  }
  drawWave(0);

  try {
    const fileBuf = fs.readFileSync(entry.path);
    const arrayBuf = fileBuf.buffer.slice(fileBuf.byteOffset, fileBuf.byteOffset + fileBuf.byteLength);
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const audioCtx = new AudioCtx();
    audioCtx.decodeAudioData(arrayBuf, (audioBuffer) => {
      const chL = audioBuffer.getChannelData(0);
      const chR = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : chL;
      const blockSize = Math.floor(chL.length / barCount);
      leftPeaks = []; rightPeaks = [];
      for (let i = 0; i < barCount; i++) {
        let maxL = 0, maxR = 0, start = i * blockSize;
        for (let j = 0; j < blockSize; j++) {
          maxL = Math.max(maxL, Math.abs(chL[start + j] || 0));
          maxR = Math.max(maxR, Math.abs(chR[start + j] || 0));
        }
        leftPeaks.push(maxL); rightPeaks.push(maxR);
      }
      durLabel.textContent = formatTimecode(audioBuffer.duration);
      drawWave(audio.duration ? audio.currentTime / audio.duration : 0);
      audioCtx.close().catch(() => {});
    }, () => audioCtx.close().catch(() => {}));
  } catch (e) {}

  function animate() {
    if (!activeAudioEl) return;
    curLabel.textContent = formatTimecode(audio.currentTime);
    if (audio.duration) durLabel.textContent = formatTimecode(audio.duration);
    drawWave(audio.duration ? audio.currentTime / audio.duration : 0);
    activeWaveRAF = requestAnimationFrame(animate);
  }

  playBtn.addEventListener("click", () => { if (audio.paused) { audio.play().catch(() => {}); playBtn.textContent = "❚❚"; } else { audio.pause(); playBtn.textContent = "▶"; } });
  stopBtn.addEventListener("click", () => { audio.pause(); audio.currentTime = 0; playBtn.textContent = "▶"; curLabel.textContent = formatTimecode(0); drawWave(0); });
  loopBtn.addEventListener("click", () => { audio.loop = !audio.loop; loopBtn.classList.toggle("active", audio.loop); });
  volSlider.addEventListener("input", () => { audio.volume = parseFloat(volSlider.value); });
  canvasWrap.addEventListener("click", (e) => { if (!audio.duration) return; const rect = canvasWrap.getBoundingClientRect(); const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)); audio.currentTime = ratio * audio.duration; drawWave(ratio); });
  audio.play().then(() => { playBtn.textContent = "❚❚"; }).catch(() => {});
  animate();
}

function closePreview() { stopActiveAudio(); previewBox.classList.add("hidden"); previewBody.innerHTML = ""; previewedEntry = null; }

function openPreview(entry) {
  stopActiveAudio(); previewedEntry = entry; previewTitle.textContent = entry.name; previewBody.innerHTML = ""; previewBox.classList.remove("hidden");
  const fileUrl = toFileUrl(entry.path);
  let sizeText = "";
  try { sizeText = (fs.statSync(entry.path).size / (1024 * 1024)).toFixed(2) + " MB"; } catch (e) {}

  if (entry.category === "video") {
    btnPreviewApply.textContent = "Import Video ke Layer";
    if (entry.ext === "mp4" || entry.ext === "webm") {
      const video = document.createElement("video"); video.src = fileUrl; video.controls = true; video.autoplay = true; video.loop = true; previewBody.appendChild(video);
    } else {
      previewBody.innerHTML = `<div class="preview-info">Membuat preview <b>.${entry.ext.toUpperCase()}</b>...</div>`;
      getPreviewVideoPath(entry, (err, previewFilePath) => {
        if (previewedEntry !== entry) return;
        if (err) { previewBody.innerHTML = `<div class="preview-info">Preview tidak tersedia: ${err.message}</div>`; return; }
        previewBody.innerHTML = "";
        const video = document.createElement("video"); video.src = toFileUrl(previewFilePath); video.controls = true; video.autoplay = true; video.loop = true; previewBody.appendChild(video);
      });
    }
  } else if (entry.category === "audio") {
    buildWaveformPlayer(entry); btnPreviewApply.textContent = "Import Audio ke Layer";
  } else if (entry.category === "image") {
    if (entry.ext === "psd") previewBody.innerHTML = `<div class="preview-info">File Photoshop (.PSD)<br>Ukuran: ${sizeText}</div>`;
    else { const img = document.createElement("img"); img.src = fileUrl; previewBody.appendChild(img); }
    btnPreviewApply.textContent = "Import Gambar ke Layer";
  } else if (entry.category === "lut") {
    previewBody.innerHTML = `<div class="preview-info">Color LUT (.${entry.ext.toUpperCase()})<br>Ukuran: ${sizeText}</div>`;
    btnPreviewApply.textContent = "Terapkan LUT ke Layer";
  }
}

btnClosePreview.addEventListener("click", closePreview);
btnPreviewApply.addEventListener("click", () => { if (previewedEntry) applyEntry(previewedEntry); });

// ====== DOWNLOAD & IMPORT ======
function chooseSaveFolder() {
  const folderPick = window.cep.fs.showOpenDialog(false, true, "Pilih Folder Simpan Hasil Download");
  if (folderPick.err === 0 && folderPick.data && folderPick.data.length > 0) {
    savedDownloadDir = folderPick.data[0];
    saveConfig({ savedDownloadDir });
    updateSaveDirLabel();
    return savedDownloadDir;
  }
  return null;
}
btnChangeSaveDir.addEventListener("click", () => { const picked = chooseSaveFolder(); if (picked) { setStatus("Folder disimpan!", false); setDownloadUI("Folder diperbarui", 0, picked, "success"); pulseSpin(400); } });

function downloadDirectFile(url, destPathWithoutExt, forcedExt = "", isImageMode = false) {
  return new Promise((resolve, reject) => {
    const tempPath = destPathWithoutExt + ".tmp";
    const proc = spawn("curl.exe", ["-L", "-s", "-S", "-f", "-A", "Mozilla/5.0", "-o", tempPath, "-w", "%{content_type}", url]);
    let contentTypeOut = "", errOut = "";
    proc.stdout.on("data", (d) => { contentTypeOut += d.toString(); });
    proc.stderr.on("data", (d) => { errOut += d.toString(); });
    proc.on("close", (code) => {
      if (code !== 0 || !fs.existsSync(tempPath)) { try { fs.unlinkSync(tempPath); } catch (e) {} return reject(new Error(errOut.trim() || "Gagal download.")); }
      const mimeMap = { "image/png": ".png", "image/jpeg": ".jpg", "image/jpg": ".jpg", "image/gif": ".gif", "image/bmp": ".bmp", "image/tiff": ".tif", "image/vnd.adobe.photoshop": ".psd", "audio/mpeg": ".mp3", "audio/wav": ".wav", "video/mp4": ".mp4" };
      const contentType = contentTypeOut.toLowerCase().split(";")[0].trim();
      const ext = forcedExt || mimeMap[contentType] || "";
      if (isImageMode && !Object.values(mimeMap).includes(ext.toLowerCase())) { try { fs.unlinkSync(tempPath); } catch (e) {} return reject(new Error("Format gambar tidak didukung AE.")); }
      if (!ext) { try { fs.unlinkSync(tempPath); } catch (e) {} return reject(new Error("Format tidak dikenali.")); }
      const finalPath = destPathWithoutExt + ext;
      try { if (fs.existsSync(finalPath)) fs.unlinkSync(finalPath); fs.renameSync(tempPath, finalPath); resolve(finalPath); } catch (e) { reject(e); }
    });
    proc.on("error", reject);
  });
}

btnPasteImport.addEventListener("click", async () => {
  if (!syncLicenseGateUI()) return;
  let url = linkInput.value.trim();
  if (!url) { try { url = (await navigator.clipboard.readText()).trim(); linkInput.value = url; } catch (e) {} }
  if (!url || !url.startsWith("http")) { setStatus("Link tidak valid!", false); setDownloadUI("Link tidak valid", 0, "Gunakan http:// atau https://", "error"); return; }
  const downloadDir = (savedDownloadDir && fs.existsSync(savedDownloadDir)) ? savedDownloadDir : chooseSaveFolder();
  if (!downloadDir) { setStatus("Import dibatalkan.", false); return; }

  const chosenFormat = importFormat.value;
  const cleanUrl = url.split("?")[0];
  const extMatch = cleanUrl.match(/\.[a-z0-9]{2,5}$/i);
  const urlExt = extMatch ? extMatch[0].toLowerCase() : "";
  const supportedImages = [".png", ".jpg", ".jpeg", ".gif", ".bmp", ".tif", ".tiff", ".psd"];
  const directMedia = [".mp3", ".mp4", ".wav", ".mov", ".m4a"];

  if (chosenFormat === "image" || (urlExt && (directMedia.includes(urlExt) || supportedImages.includes(urlExt)))) {
    const baseDest = path.join(downloadDir, "ae_import_" + Date.now());
    setStatus("Mengunduh...", true);
    setDownloadUI("Mengunduh file...", 0, "Memproses...");
    try {
      const savedPath = await downloadDirectFile(url, baseDest, urlExt, chosenFormat === "image");
      setDownloadUI("Selesai! Masuk ke layer...", 100, path.basename(savedPath), "success");
      runJSX(`importAndAddLayer("${escapePath(savedPath)}")`);
    } catch (err) {
      setStatus("Gagal download.", false);
      setDownloadUI("Gagal", 0, err.message, "error");
    }
    return;
  }

  const extDir = csInterface.getSystemPath(SystemPath.EXTENSION);
  const ytdlpPath = path.join(extDir, "yt-dlp.exe");
  if (!fs.existsSync(ytdlpPath)) { setStatus("yt-dlp.exe belum ada.", false); return; }

  const outTemplate = path.join(downloadDir, "%(title).60s.%(ext)s");
  const args = chosenFormat === "mp3"
    ? ["--no-playlist", "--newline", "--ffmpeg-location", extDir, "-x", "--audio-format", "mp3", "--audio-quality", "0", "-o", outTemplate, "--print", "after_move:filepath", url]
    : ["--no-playlist", "--newline", "--ffmpeg-location", extDir, "-f", "bv*[ext=mp4][vcodec^=avc]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b", "--merge-output-format", "mp4", "--recode-video", "mp4", "-o", outTemplate, "--print", "after_move:filepath", url];

  let lastFilePath = "", lastError = "";
  const child = spawn(ytdlpPath, args);
  child.stdout.on("data", (d) => {
    for (const line of d.toString().split(/\r?\n/).filter(Boolean)) {
      const m = line.match(/(\d+(?:\.\d+)?)%/);
      if (m) setDownloadUI("Mengunduh...", parseFloat(m[1]), line.trim());
      else if (fs.existsSync(line.trim())) lastFilePath = line.trim();
    }
  });
  child.stderr.on("data", (d) => { const t = d.toString().trim(); if (t) lastError = t.split(/\r?\n/).pop(); });
  child.on("close", (code) => {
    if (code === 0 && lastFilePath && fs.existsSync(lastFilePath)) {
      setDownloadUI("Selesai! Masuk ke layer...", 100, path.basename(lastFilePath), "success");
      runJSX(`importAndAddLayer("${escapePath(lastFilePath)}")`);
    } else {
      setStatus("Gagal download.", false);
      setDownloadUI("Download gagal", 0, lastError || "Code " + code, "error");
    }
  });
});

// ====== FOLDER EXPLORER (HALAMAN 1) ======
function openDirectory(dirPath) {
  if (!dirPath || !fs.existsSync(dirPath)) return;
  currentDir = dirPath;
  saveConfig({ lastOpenDir: currentDir });
  currentPathLabel.textContent = dirPath;
  currentPathLabel.title = dirPath;
  const isAtRoot = path.resolve(currentDir) === path.resolve(rootLibraryDir);
  btnFolderBack.disabled = !rootLibraryDir || isAtRoot;
  let items = [];
  try { items = fs.readdirSync(dirPath, { withFileTypes: true }); } catch (e) { return; }
  const folders = [], files = [];
  for (const item of items) {
    const fullPath = path.join(dirPath, item.name);
    if (item.isDirectory()) folders.push({ isDir: true, name: item.name, path: fullPath });
    else {
      const ext = path.extname(item.name).toLowerCase();
      if (ALL_ALLOWED_EXT.includes(ext)) {
        const cleanExt = ext.replace(".", "");
        files.push({ isDir: false, name: item.name, path: fullPath, ext: cleanExt, category: getCategory(cleanExt) });
      }
    }
  }
  folders.sort((a, b) => a.name.localeCompare(b.name));
  files.sort((a, b) => a.name.localeCompare(b.name));
  currentEntries = [...folders, ...files];
  renderExplorer(searchPreset.value);
}

function renderExplorer(filter = "") {
  assetList.innerHTML = "";
  const q = filter.toLowerCase();
  const filtered = currentEntries.filter((e) => e.name.toLowerCase().includes(q) && (e.isDir || activeCategory === "all" || e.category === activeCategory));
  if (filtered.length === 0) { assetList.innerHTML = `<div class="empty-msg">Tidak ada folder/file yang cocok.</div>`; return; }
  filtered.forEach((entry) => {
    const div = document.createElement("div");
    if (entry.isDir) {
      div.className = "asset-item is-folder";
      div.innerHTML = `<span class="asset-name">📁 ${entry.name}</span><span class="asset-ext folder">Folder</span>`;
      div.addEventListener("click", () => { searchPreset.value = ""; closePreview(); openDirectory(entry.path); });
    } else {
      div.className = "asset-item";
      div.innerHTML = `<span class="asset-name">${entry.name}</span><div class="asset-actions"><button class="btn-preview">Preview</button><span class="asset-ext ${entry.category === "lut" ? "cube" : ""}">${entry.ext}</span></div>`;
      div.querySelector(".btn-preview").addEventListener("click", (e) => { e.stopPropagation(); openPreview(entry); });
      div.addEventListener("click", () => applyEntry(entry));
    }
    assetList.appendChild(div);
  });
}

btnFolderBack.addEventListener("click", () => { if (currentDir && rootLibraryDir) { const p = path.dirname(currentDir); if (p && fs.existsSync(p)) { searchPreset.value = ""; closePreview(); openDirectory(p); } } });
categoryTabs.addEventListener("click", (e) => { const btn = e.target.closest(".cat-btn"); if (!btn) return; categoryTabs.querySelectorAll(".cat-btn").forEach((b) => b.classList.remove("active")); btn.classList.add("active"); activeCategory = btn.getAttribute("data-cat"); renderExplorer(searchPreset.value); });
btnPickFolder.addEventListener("click", () => { const res = window.cep.fs.showOpenDialog(false, true, "Pilih Folder Utama Library"); if (res.err === 0 && res.data && res.data.length > 0) { rootLibraryDir = res.data[0]; saveConfig({ rootLibraryDir, lastOpenDir: rootLibraryDir }); searchPreset.value = ""; closePreview(); openDirectory(rootLibraryDir); } });
searchPreset.addEventListener("input", (e) => renderExplorer(e.target.value));

if (currentDir && fs.existsSync(currentDir)) openDirectory(currentDir);
else if (rootLibraryDir && fs.existsSync(rootLibraryDir)) openDirectory(rootLibraryDir);

// ====== AUTO-UPDATE GITHUB ======
const CURRENT_VERSION = "1.0.0";
const UPDATE_MANIFEST_URL = "https://raw.githubusercontent.com/ZeesunTools/ZeesunTools/main/version.json";
const btnCheckUpdate = document.getElementById("btnCheckUpdate");
let pendingUpdateData = null;

function isNewerVersion(remoteVer, localVer) {
  const r = String(remoteVer).split(".").map((n) => parseInt(n, 10) || 0);
  const l = String(localVer).split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(r.length, l.length); i++) {
    if ((r[i] || 0) > (l[i] || 0)) return true;
    if ((r[i] || 0) < (l[i] || 0)) return false;
  }
  return false;
}

function curlFetchText(url) {
  return new Promise((resolve, reject) => {
    const proc = spawn("curl.exe", ["-L", "-s", "-S", "-f", url]);
    let out = "", err = "";
    proc.stdout.on("data", (d) => { out += d.toString(); });
    proc.stderr.on("data", (d) => { err += d.toString(); });
    proc.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error(err.trim() || "Gagal cek update."))));
    proc.on("error", reject);
  });
}

function curlDownloadToFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const dir = path.dirname(destPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const proc = spawn("curl.exe", ["-L", "-s", "-S", "-f", "-o", destPath, url]);
    let err = "";
    proc.stderr.on("data", (d) => { err += d.toString(); });
    proc.on("close", (code) => (code === 0 && fs.existsSync(destPath) ? resolve(destPath) : reject(new Error(err.trim() || "Gagal download."))));
    proc.on("error", reject);
  });
}

if (btnCheckUpdate) {
  btnCheckUpdate.addEventListener("click", async () => {
    if (pendingUpdateData) {
      const extDir = csInterface.getSystemPath(SystemPath.EXTENSION);
      btnCheckUpdate.disabled = true; btnCheckUpdate.textContent = "Updating..."; setStatus("Mengunduh update...", true);
      try {
        const files = pendingUpdateData.files || ["index.html", "css/style.css", "js/main.js", "jsx/hostscript.jsx"];
        const base = pendingUpdateData.baseUrl.endsWith("/") ? pendingUpdateData.baseUrl : pendingUpdateData.baseUrl + "/";
        for (const relPath of files) { setStatus("Update: " + relPath, true); await curlDownloadToFile(base + relPath, path.join(extDir, relPath)); }
        setStatus("Update selesai! Memuat ulang...", false); btnCheckUpdate.textContent = "Selesai!"; pendingUpdateData = null;
        setTimeout(() => window.location.reload(), 900);
      } catch (err) { setStatus("Update gagal: " + err.message, false); btnCheckUpdate.textContent = "Coba Lagi"; btnCheckUpdate.disabled = false; }
      return;
    }

    btnCheckUpdate.disabled = true; btnCheckUpdate.textContent = "Mengecek..."; setStatus("Cek update...", true);
    try {
      const manifest = JSON.parse(await curlFetchText(UPDATE_MANIFEST_URL + "?t=" + Date.now()));
      if (manifest.version && isNewerVersion(manifest.version, CURRENT_VERSION)) {
        pendingUpdateData = manifest;
        btnCheckUpdate.textContent = "Update v" + manifest.version;
        btnCheckUpdate.classList.add("has-update");
        btnCheckUpdate.disabled = false;
        setStatus("Tersedia update v" + manifest.version + "!", false);
      } else {
        pendingUpdateData = null;
        btnCheckUpdate.textContent = "Cek Update";
        btnCheckUpdate.classList.remove("has-update");
        btnCheckUpdate.disabled = false;
        setStatus("Ini versi final (v" + CURRENT_VERSION + ")", false);
      }
    } catch (err) {
      btnCheckUpdate.textContent = "Cek Update";
      btnCheckUpdate.disabled = false;
      setStatus("Gagal cek update (cek link/internet).", false);
    }
  });
}

// Sinkronkan status gate lisensi saat panel dibuka
syncLicenseGateUI();
