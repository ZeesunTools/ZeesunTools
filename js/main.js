const csInterface = new CSInterface();
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");

// ====== PENYIMPANAN PERMANEN (TIDAK HILANG SAAT AE DITUTUP) ======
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
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(updated, null, 2), "utf8");
  } catch (e) {}
}

const config = loadConfig();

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

// Elemen Halaman 2 (Presets & Tools)
const pageTabs = document.querySelectorAll(".page-tab");
const pageContents = document.querySelectorAll(".page-content");
const btnPickPresetFolder = document.getElementById("btnPickPresetFolder");
const btnPresetBack = document.getElementById("btnPresetBack");
const presetPathLabel = document.getElementById("presetPathLabel");
const btnRefreshPresets = document.getElementById("btnRefreshPresets");
const searchUserPreset = document.getElementById("searchUserPreset");
const userPresetList = document.getElementById("userPresetList");

// Elemen Preview
const previewBox = document.getElementById("previewBox");
const previewTitle = document.getElementById("previewTitle");
const previewBody = document.getElementById("previewBody");
const btnClosePreview = document.getElementById("btnClosePreview");
const btnPreviewApply = document.getElementById("btnPreviewApply");

// Elemen UI Download Progress
const dlStatus = document.getElementById("dlStatus");
const dlPercent = document.getElementById("dlPercent");
const dlBar = document.getElementById("dlBar");
const dlLog = document.getElementById("dlLog");

let rootLibraryDir = config.rootLibraryDir || localStorage.getItem("zeesun_library_root") || "";
let currentDir = config.lastOpenDir || rootLibraryDir || "";
let currentEntries = [];
let rootPresetDir = config.rootPresetDir || "";
let currentPresetDir = config.lastPresetDir || "";
let presetEntries = [];
let userPresetsEntries = [];
let activeCategory = "all";
let spinTimeout = null;
let savedDownloadDir = config.savedDownloadDir || localStorage.getItem("zeesun_save_dir") || "";
let previewedEntry = null;

// State Waveform Audio Player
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
  spinTimeout = setTimeout(() => {
    statusLogo.classList.remove("spinning");
  }, duration);
}

function runJSX(code) {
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
  if (entry.category === "lut") {
    runJSX(`applyLutFile("${escapePath(entry.path)}")`);
  } else {
    runJSX(`importAndAddLayer("${escapePath(entry.path)}")`);
  }
}

// ====== SWITCH HALAMAN 1 (LIBRARY) & HALAMAN 2 (PRESETS & TOOLS) ======
pageTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const targetId = tab.getAttribute("data-page");
    pageTabs.forEach((t) => t.classList.remove("active"));
    pageContents.forEach((c) => c.classList.remove("active"));

    tab.classList.add("active");
    const targetEl = document.getElementById(targetId);
    if (targetEl) targetEl.classList.add("active");

    if (targetId === "pagePresets" && presetEntries.length === 0) {
      loadUserPresetsList();
    }
  });
});

// ====== USER PRESETS (.FFX) - DIRECT FOLDER + PILIH FOLDER ======
function findAEUserPresetsDir() {
  const exactPath = "C:\\Users\\User\\Documents\\Adobe\\After Effects 2025\\User Presets";
  if (fs.existsSync(exactPath)) return exactPath;

  const docsAdobe = path.join(os.homedir(), "Documents", "Adobe");
  if (fs.existsSync(docsAdobe)) {
    const folders = fs
      .readdirSync(docsAdobe)
      .filter((name) => name.toLowerCase().startsWith("after effects"))
      .sort()
      .reverse();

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
  try {
    items = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch (e) {
    userPresetList.innerHTML = `<div class="empty-msg">Gagal membaca folder preset.</div>`;
    return;
  }

  const folders = items
    .filter((it) => it.isDirectory())
    .map((it) => ({ isDir: true, name: it.name, path: path.join(dirPath, it.name) }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const files = items
    .filter((it) => !it.isDirectory() && path.extname(it.name).toLowerCase() === ".ffx")
    .map((it) => ({ isDir: false, name: it.name, path: path.join(dirPath, it.name) }))
    .sort((a, b) => a.name.localeCompare(b.name));

  presetEntries = [...folders, ...files];
  userPresetsEntries = files;
  renderUserPresets(searchUserPreset.value);
}

function loadUserPresetsList() {
  if (!rootPresetDir) {
    rootPresetDir = findAEUserPresetsDir() || "";
  }
  const target = currentPresetDir || rootPresetDir || "";
  openPresetDirectory(target);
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
      div.addEventListener("click", () => {
        searchUserPreset.value = "";
        openPresetDirectory(entry.path);
      });
    } else {
      div.className = "asset-item";
      div.innerHTML = `<span class="asset-name">${entry.name.replace(/\.ffx$/i, "")}</span><span class="asset-ext">FFX</span>`;
      div.addEventListener("click", () => {
        runJSX(`applyPresetFile("${escapePath(entry.path)}")`);
      });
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
    if (parent && fs.existsSync(parent)) {
      searchUserPreset.value = "";
      openPresetDirectory(parent);
    }
  });
}

if (btnSavePreset) {
  btnSavePreset.addEventListener("click", () => {
    runJSX("saveAnimationPreset()");
  });
}

if (btnRefreshPresets) {
  btnRefreshPresets.addEventListener("click", () => {
    loadUserPresetsList();
    setStatus("User Presets di-refresh!", false);
    pulseSpin(350);
  });
}

if (searchUserPreset) {
  searchUserPreset.addEventListener("input", (e) => {
    renderUserPresets(e.target.value);
  });
}

// ====== CACHE PREVIEW VIDEO UNTUK MOV / MKV / AVI ======
function getPreviewVideoPath(entry, onReady) {
  if (entry.ext === "mp4" || entry.ext === "webm") {
    onReady(null, entry.path);
    return;
  }

  if (!fs.existsSync(PREVIEW_CACHE_DIR)) {
    fs.mkdirSync(PREVIEW_CACHE_DIR, { recursive: true });
  }

  let fileSize = 0;
  try {
    fileSize = fs.statSync(entry.path).size;
  } catch (e) {}

  const safeName =
    entry.name.replace(/[^a-z0-9]/gi, "_") + "_" + fileSize + ".mp4";
  const cachedPath = path.join(PREVIEW_CACHE_DIR, safeName);

  if (fs.existsSync(cachedPath)) {
    onReady(null, cachedPath);
    return;
  }

  const extDir = csInterface.getSystemPath(SystemPath.EXTENSION);
  const ffmpegPath = path.join(extDir, "ffmpeg.exe");
  if (!fs.existsSync(ffmpegPath)) {
    onReady(new Error("ffmpeg.exe tidak ditemukan di folder ZeesunTools."));
    return;
  }

  const args = [
    "-y",
    "-i", entry.path,
    "-vf", "scale='min(480,iw)':-2",
    "-c:v", "libx264",
    "-preset", "ultrafast",
    "-crf", "28",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac",
    "-b:a", "96k",
    "-movflags", "+faststart",
    cachedPath
  ];

  const proc = spawn(ffmpegPath, args);
  proc.on("close", (code) => {
    if (code === 0 && fs.existsSync(cachedPath)) {
      onReady(null, cachedPath);
    } else {
      onReady(new Error("Gagal membuat preview (code " + code + ")."));
    }
  });
  proc.on("error", (err) => {
    onReady(err);
  });
}

// ====== DUAL-CHANNEL WAVEFORM AUDIO PREVIEW ======
function stopActiveAudio() {
  if (activeWaveRAF) {
    cancelAnimationFrame(activeWaveRAF);
    activeWaveRAF = null;
  }
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl.src = "";
    activeAudioEl = null;
  }
}

function buildWaveformPlayer(entry) {
  const wrap = document.createElement("div");
  wrap.className = "wave-player";

  wrap.innerHTML = `
    <div class="wave-controls">
      <div class="wave-btns">
        <button class="wave-btn" id="wPlayBtn" title="Play/Pause">▶</button>
        <button class="wave-btn" id="wStopBtn" title="Stop">■</button>
        <button class="wave-btn active" id="wLoopBtn" title="Loop">↻</button>
        <input type="range" id="wVol" class="wave-vol" min="0" max="1" step="0.01" value="0.9">
      </div>
      <div class="wave-time">
        <div id="wCur">00:00:00:00</div>
        <div id="wDur">00:00:00:00</div>
      </div>
    </div>
    <div class="wave-canvas-wrap" id="wCanvasWrap">
      <canvas class="wave-canvas" id="wCanvas" width="520" height="150"></canvas>
    </div>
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

  let leftPeaks = [];
  let rightPeaks = [];
  const barCount = 160;

  function drawWave(progress = 0) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = "#2b2d31";
    ctx.fillRect(0, 0, w, h);

    const midTop = h * 0.27;
    const midBot = h * 0.73;
    const maxAmp = h * 0.22;

    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midTop);
    ctx.lineTo(w, midTop);
    ctx.moveTo(0, midBot);
    ctx.lineTo(w, midBot);
    ctx.stroke();

    if (leftPeaks.length > 0) {
      const step = w / barCount;
      ctx.fillStyle = "#f1f5f9";
      for (let i = 0; i < barCount; i++) {
        const lH = Math.max(1.5, leftPeaks[i] * maxAmp);
        const rH = Math.max(1.5, rightPeaks[i] * maxAmp);
        const x = i * step;
        const barW = Math.max(1.5, step - 0.8);
        ctx.fillRect(x, midTop - lH, barW, lH * 2);
        ctx.fillRect(x, midBot - rH, barW, rH * 2);
      }
    }

    const px = Math.max(0, Math.min(w, progress * w));
    ctx.strokeStyle = "#3b82f6";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.stroke();
  }

  drawWave(0);

  try {
    const fileBuf = fs.readFileSync(entry.path);
    const arrayBuf = fileBuf.buffer.slice(fileBuf.byteOffset, fileBuf.byteOffset + fileBuf.byteLength);
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const audioCtx = new AudioCtx();
    audioCtx.decodeAudioData(
      arrayBuf,
      (audioBuffer) => {
        const chL = audioBuffer.getChannelData(0);
        const chR = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : chL;
        const blockSize = Math.floor(chL.length / barCount);

        leftPeaks = [];
        rightPeaks = [];
        for (let i = 0; i < barCount; i++) {
          let maxL = 0;
          let maxR = 0;
          const start = i * blockSize;
          for (let j = 0; j < blockSize; j++) {
            const vl = Math.abs(chL[start + j] || 0);
            const vr = Math.abs(chR[start + j] || 0);
            if (vl > maxL) maxL = vl;
            if (vr > maxR) maxR = vr;
          }
          leftPeaks.push(maxL);
          rightPeaks.push(maxR);
        }
        durLabel.textContent = formatTimecode(audioBuffer.duration);
        drawWave(audio.duration ? audio.currentTime / audio.duration : 0);
        audioCtx.close().catch(() => {});
      },
      () => {
        audioCtx.close().catch(() => {});
      }
    );
  } catch (e) {}

  function animate() {
    if (!activeAudioEl) return;
    const prog = audio.duration ? audio.currentTime / audio.duration : 0;
    curLabel.textContent = formatTimecode(audio.currentTime);
    if (audio.duration) durLabel.textContent = formatTimecode(audio.duration);
    drawWave(prog);
    activeWaveRAF = requestAnimationFrame(animate);
  }

  playBtn.addEventListener("click", () => {
    if (audio.paused) {
      audio.play().catch(() => {});
      playBtn.textContent = "❚❚";
    } else {
      audio.pause();
      playBtn.textContent = "▶";
    }
  });

  stopBtn.addEventListener("click", () => {
    audio.pause();
    audio.currentTime = 0;
    playBtn.textContent = "▶";
    curLabel.textContent = formatTimecode(0);
    drawWave(0);
  });

  loopBtn.addEventListener("click", () => {
    audio.loop = !audio.loop;
    loopBtn.classList.toggle("active", audio.loop);
  });

  volSlider.addEventListener("input", () => {
    audio.volume = parseFloat(volSlider.value);
  });

  canvasWrap.addEventListener("click", (e) => {
    if (!audio.duration) return;
    const rect = canvasWrap.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * audio.duration;
    drawWave(ratio);
  });

  audio.play().then(() => {
    playBtn.textContent = "❚❚";
  }).catch(() => {});

  animate();
}

// ====== PREVIEW LOGIC ======
function closePreview() {
  stopActiveAudio();
  previewBox.classList.add("hidden");
  previewBody.innerHTML = "";
  previewedEntry = null;
}

function openPreview(entry) {
  stopActiveAudio();
  previewedEntry = entry;
  previewTitle.textContent = entry.name;
  previewBody.innerHTML = "";
  previewBox.classList.remove("hidden");

  const fileUrl = toFileUrl(entry.path);
  let sizeText = "";
  try {
    const stat = fs.statSync(entry.path);
    sizeText = (stat.size / (1024 * 1024)).toFixed(2) + " MB";
  } catch (e) {}

  if (entry.category === "video") {
    btnPreviewApply.textContent = "Import Video ke Layer";

    if (entry.ext === "mp4" || entry.ext === "webm") {
      const video = document.createElement("video");
      video.src = fileUrl;
      video.controls = true;
      video.autoplay = true;
      video.loop = true;
      previewBody.appendChild(video);
    } else {
      previewBody.innerHTML = `<div class="preview-info">Membuat preview <b>.${entry.ext.toUpperCase()}</b>...<br>Mohon tunggu sebentar...</div>`;
      getPreviewVideoPath(entry, (err, previewFilePath) => {
        if (previewedEntry !== entry) return;
        if (err) {
          previewBody.innerHTML = `<div class="preview-info">Preview tidak tersedia: ${err.message}<br>Ukuran file: ${sizeText}<br>File asli tetap bisa di-import ke AE!</div>`;
          return;
        }
        previewBody.innerHTML = "";
        const video = document.createElement("video");
        video.src = toFileUrl(previewFilePath);
        video.controls = true;
        video.autoplay = true;
        video.loop = true;
        previewBody.appendChild(video);
      });
    }
  } else if (entry.category === "audio") {
    buildWaveformPlayer(entry);
    btnPreviewApply.textContent = "Import Audio ke Layer";
  } else if (entry.category === "image") {
    if (entry.ext === "psd") {
      previewBody.innerHTML = `<div class="preview-info">File Photoshop (.PSD)<br>Ukuran: ${sizeText}</div>`;
    } else {
      const img = document.createElement("img");
      img.src = fileUrl;
      previewBody.appendChild(img);
    }
    btnPreviewApply.textContent = "Import Gambar ke Layer";
  } else if (entry.category === "lut") {
    previewBody.innerHTML = `<div class="preview-info">🎨 Color LUT (.${entry.ext.toUpperCase()})<br>Ukuran: ${sizeText}<br>Akan dipasang via efek <b>Apply Color LUT</b>.</div>`;
    btnPreviewApply.textContent = "Terapkan LUT ke Layer";
  }
}

btnClosePreview.addEventListener("click", closePreview);
btnPreviewApply.addEventListener("click", () => {
  if (previewedEntry) applyEntry(previewedEntry);
});

// ====== FOLDER SIMPAN DOWNLOAD ======
function chooseSaveFolder() {
  const folderPick = window.cep.fs.showOpenDialog(
    false,
    true,
    "Pilih Folder Simpan Hasil Download"
  );
  if (folderPick.err === 0 && folderPick.data && folderPick.data.length > 0) {
    savedDownloadDir = folderPick.data[0];
    saveConfig({ savedDownloadDir });
    updateSaveDirLabel();
    return savedDownloadDir;
  }
  return null;
}

btnChangeSaveDir.addEventListener("click", () => {
  const picked = chooseSaveFolder();
  if (picked) {
    setStatus("Folder disimpan!", false);
    setDownloadUI("Folder diperbarui", 0, picked, "success");
    pulseSpin(400);
  }
});

// Helper: Download direct link pakai curl.exe bawaan Windows
function downloadDirectFile(url, destPathWithoutExt, forcedExt = "", isImageMode = false) {
  return new Promise((resolve, reject) => {
    const tempPath = destPathWithoutExt + ".tmp";
    const args = ["-L", "-s", "-S", "-f", "-A", "Mozilla/5.0", "-o", tempPath, "-w", "%{content_type}", url];

    let contentTypeOut = "";
    let errOut = "";
    const proc = spawn("curl.exe", args);

    proc.stdout.on("data", (d) => { contentTypeOut += d.toString(); });
    proc.stderr.on("data", (d) => { errOut += d.toString(); });

    proc.on("close", (code) => {
      if (code !== 0 || !fs.existsSync(tempPath)) {
        try { fs.unlinkSync(tempPath); } catch (e) {}
        return reject(new Error(errOut.trim() || "Gagal mengunduh file (code " + code + ")."));
      }

      const contentType = contentTypeOut.toLowerCase().split(";")[0].trim();
      const mimeMap = {
        "image/png": ".png",
        "image/jpeg": ".jpg",
        "image/jpg": ".jpg",
        "image/gif": ".gif",
        "image/bmp": ".bmp",
        "image/tiff": ".tif",
        "image/vnd.adobe.photoshop": ".psd",
        "image/webp": ".webp",
        "image/avif": ".avif",
        "image/svg+xml": ".svg",
        "audio/mpeg": ".mp3",
        "audio/wav": ".wav",
        "video/mp4": ".mp4"
      };

      let ext = forcedExt || mimeMap[contentType] || "";

      if (isImageMode) {
        const supportedImages = [".png", ".jpg", ".jpeg", ".gif", ".bmp", ".tif", ".tiff", ".psd"];
        if (!ext) {
          try { fs.unlinkSync(tempPath); } catch (e) {}
          return reject(new Error("Link bukan file gambar yang dikenali."));
        }
        if (!supportedImages.includes(ext.toLowerCase())) {
          try { fs.unlinkSync(tempPath); } catch (e) {}
          return reject(new Error("Format " + ext.toUpperCase() + " tidak didukung AE. Gunakan PNG/JPG."));
        }
      }

      if (!ext) {
        try { fs.unlinkSync(tempPath); } catch (e) {}
        return reject(new Error("Format file tidak didukung atau tidak dikenali."));
      }

      const finalPath = destPathWithoutExt + ext;
      try {
        if (fs.existsSync(finalPath)) fs.unlinkSync(finalPath);
        fs.renameSync(tempPath, finalPath);
        resolve(finalPath);
      } catch (e) {
        reject(e);
      }
    });

    proc.on("error", (err) => reject(err));
  });
}

// Tombol Import dari Link
btnPasteImport.addEventListener("click", async () => {
  let url = linkInput.value.trim();
  if (!url) {
    try {
      url = await navigator.clipboard.readText();
      linkInput.value = url.trim();
    } catch (e) {}
  }

  if (!url || !url.startsWith("http")) {
    setStatus("Link tidak valid!", false);
    setDownloadUI("Link tidak valid", 0, "Pastikan link diawali http:// atau https://", "error");
    return;
  }

  if (!savedDownloadDir || !fs.existsSync(savedDownloadDir)) {
    const picked = chooseSaveFolder();
    if (!picked) {
      setStatus("Import dibatalkan.", false);
      return;
    }
  }
  const downloadDir = savedDownloadDir;
  const chosenFormat = importFormat.value;

  const cleanUrl = url.split("?")[0];
  const extMatch = cleanUrl.match(/\.[a-z0-9]{2,5}$/i);
  const urlExt = extMatch ? extMatch[0].toLowerCase() : "";

  const supportedImages = [".png", ".jpg", ".jpeg", ".gif", ".bmp", ".tif", ".tiff", ".psd"];
  const unsupportedImages = [".webp", ".avif", ".heic", ".heif", ".svg", ".ico"];
  const directMedia = [".mp3", ".mp4", ".wav", ".mov", ".m4a"];

  if (chosenFormat === "image") {
    if (urlExt && unsupportedImages.includes(urlExt)) {
      setStatus("Format tidak support!", false);
      setDownloadUI(
        "File tidak didukung",
        0,
        "Format " + urlExt.toUpperCase() + " tidak didukung AE. Gunakan PNG, JPG, GIF, atau PSD.",
        "error"
      );
      return;
    }

    const baseDest = path.join(downloadDir, "ae_img_" + Date.now());
    setStatus("Mengunduh gambar...", true);
    setDownloadUI("Memeriksa & mengunduh gambar...", 0, "Mengecek format file...");
    try {
      const savedPath = await downloadDirectFile(url, baseDest, urlExt, true);
      setDownloadUI("Selesai! Masuk ke layer...", 100, path.basename(savedPath), "success");
      runJSX(`importAndAddLayer("${escapePath(savedPath)}")`);
    } catch (err) {
      setStatus("Format tidak support!", false);
      setDownloadUI("Gagal / Tidak didukung", 0, err.message, "error");
    }
    return;
  }

  if (urlExt && unsupportedImages.includes(urlExt)) {
    setStatus("Format tidak support!", false);
    setDownloadUI(
      "File tidak didukung",
      0,
      "Format " + urlExt.toUpperCase() + " tidak didukung AE. Gunakan PNG/JPG.",
      "error"
    );
    return;
  }

  if (urlExt && (directMedia.includes(urlExt) || supportedImages.includes(urlExt))) {
    const baseDest = path.join(downloadDir, "ae_import_" + Date.now());
    setStatus("Mengunduh...", true);
    setDownloadUI("Mengunduh direct link...", 0, "ae_import" + urlExt);
    try {
      const savedPath = await downloadDirectFile(url, baseDest, urlExt, false);
      setDownloadUI("Selesai! Masuk ke layer...", 100, path.basename(savedPath), "success");
      runJSX(`importAndAddLayer("${escapePath(savedPath)}")`);
    } catch (err) {
      setStatus("Gagal download.", false);
      setDownloadUI("Gagal download", 0, err.message, "error");
    }
    return;
  }

  const extDir = csInterface.getSystemPath(SystemPath.EXTENSION);
  const ytdlpPath = path.join(extDir, "yt-dlp.exe");
  if (!fs.existsSync(ytdlpPath)) {
    setStatus("yt-dlp.exe belum ada.", false);
    setDownloadUI("yt-dlp.exe belum ada", 0, "Taruh yt-dlp.exe di folder ZeesunTools.", "error");
    return;
  }

  const outTemplate = path.join(downloadDir, "%(title).60s.%(ext)s");
  setStatus("Mengunduh...", true);
  setDownloadUI("Menghubungkan (" + chosenFormat.toUpperCase() + ")...", 0, "Menjalankan yt-dlp...");

  let args = [];
  if (chosenFormat === "mp3") {
    args = [
      "--no-playlist",
      "--newline",
      "--ffmpeg-location", extDir,
      "-x",
      "--audio-format", "mp3",
      "--audio-quality", "0",
      "-o", outTemplate,
      "--print", "after_move:filepath",
      url
    ];
  } else {
    args = [
      "--no-playlist",
      "--newline",
      "--ffmpeg-location", extDir,
      "-f", "bv*[ext=mp4][vcodec^=avc]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b",
      "--merge-output-format", "mp4",
      "--recode-video", "mp4",
      "-o", outTemplate,
      "--print", "after_move:filepath",
      url
    ];
  }

  let lastFilePath = "";
  let lastError = "";

  const child = spawn(ytdlpPath, args);

  child.stdout.on("data", (data) => {
    const text = data.toString();
    const lines = text.split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      const match = line.match(/(\d+(?:\.\d+)?)%/);
      if (match) {
        setDownloadUI("Mengunduh (" + chosenFormat.toUpperCase() + ")...", parseFloat(match[1]), line.trim());
      } else if (fs.existsSync(line.trim())) {
        lastFilePath = line.trim();
      } else {
        setDownloadUI("Memproses...", undefined, line.trim());
      }
    }
  });

  child.stderr.on("data", (data) => {
    const errText = data.toString().trim();
    if (errText) {
      lastError = errText.split(/\r?\n/).pop();
      setDownloadUI("Proses / Peringatan...", undefined, lastError, "error");
    }
  });

  child.on("close", (code) => {
    if (code === 0 && lastFilePath && fs.existsSync(lastFilePath)) {
      setDownloadUI("Selesai! Masuk ke layer...", 100, path.basename(lastFilePath), "success");
      runJSX(`importAndAddLayer("${escapePath(lastFilePath)}")`);
    } else {
      setStatus("Gagal download.", false);
      setDownloadUI(
        "Download gagal",
        0,
        lastError || "Cek koneksi atau update yt-dlp.exe (code " + code + ")",
        "error"
      );
    }
  });
});

// ================= FOLDER EXPLORER (HALAMAN 1) =================
function openDirectory(dirPath) {
  if (!dirPath || !fs.existsSync(dirPath)) return;
  currentDir = dirPath;
  saveConfig({ lastOpenDir: currentDir });
  currentPathLabel.textContent = dirPath;
  currentPathLabel.title = dirPath;

  const isAtRoot = path.resolve(currentDir) === path.resolve(rootLibraryDir);
  btnFolderBack.disabled = !rootLibraryDir || isAtRoot;

  let items = [];
  try {
    items = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch (e) {
    setStatus("Gagal baca folder.", false);
    return;
  }

  const folders = [];
  const files = [];

  for (const item of items) {
    const fullPath = path.join(dirPath, item.name);
    if (item.isDirectory()) {
      folders.push({ isDir: true, name: item.name, path: fullPath });
    } else {
      const ext = path.extname(item.name).toLowerCase();
      if (ALL_ALLOWED_EXT.includes(ext)) {
        const cleanExt = ext.replace(".", "");
        files.push({
          isDir: false,
          name: item.name,
          path: fullPath,
          ext: cleanExt,
          category: getCategory(cleanExt)
        });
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

  const filtered = currentEntries.filter((entry) => {
    const matchText = entry.name.toLowerCase().includes(q);
    if (entry.isDir) return matchText;
    const matchCat = activeCategory === "all" || entry.category === activeCategory;
    return matchText && matchCat;
  });

  if (filtered.length === 0) {
    assetList.innerHTML = `<div class="empty-msg">Tidak ada folder/file yang cocok di folder ini.</div>`;
    return;
  }

  filtered.forEach((entry) => {
    const div = document.createElement("div");
    if (entry.isDir) {
      div.className = "asset-item is-folder";
      div.innerHTML = `<span class="asset-name">📁 ${entry.name}</span><span class="asset-ext folder">Folder</span>`;
      div.addEventListener("click", () => {
        searchPreset.value = "";
        closePreview();
        openDirectory(entry.path);
      });
    } else {
      div.className = "asset-item";
      const extClass = entry.category === "lut" ? "cube" : "";
      div.innerHTML = `
        <span class="asset-name">${entry.name}</span>
        <div class="asset-actions">
          <button class="btn-preview" title="Preview">Preview</button>
          <span class="asset-ext ${extClass}">${entry.ext}</span>
        </div>
      `;

      const previewBtn = div.querySelector(".btn-preview");
      previewBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openPreview(entry);
      });

      div.addEventListener("click", () => {
        applyEntry(entry);
      });
    }
    assetList.appendChild(div);
  });
}

btnFolderBack.addEventListener("click", () => {
  if (!currentDir || !rootLibraryDir) return;
  const parent = path.dirname(currentDir);
  if (parent && fs.existsSync(parent)) {
    searchPreset.value = "";
    closePreview();
    openDirectory(parent);
  }
});

categoryTabs.addEventListener("click", (e) => {
  const btn = e.target.closest(".cat-btn");
  if (!btn) return;
  categoryTabs.querySelectorAll(".cat-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  activeCategory = btn.getAttribute("data-cat");
  renderExplorer(searchPreset.value);
});

btnPickFolder.addEventListener("click", () => {
  const result = window.cep.fs.showOpenDialog(false, true, "Pilih Folder Utama Library / Assets / LUTs");
  if (result.err === 0 && result.data && result.data.length > 0) {
    rootLibraryDir = result.data[0];
    saveConfig({ rootLibraryDir, lastOpenDir: rootLibraryDir });
    searchPreset.value = "";
    closePreview();
    openDirectory(rootLibraryDir);
    setStatus("Folder dibuka.", false);
    pulseSpin(400);
  }
});

searchPreset.addEventListener("input", (e) => {
  renderExplorer(e.target.value);
});

if (currentDir && fs.existsSync(currentDir)) {
  openDirectory(currentDir);
} else if (rootLibraryDir && fs.existsSync(rootLibraryDir)) {
  openDirectory(rootLibraryDir);
}

// ====== AUTO-UPDATE EXTENSION (CEK -> UPDATE -> VERSI FINAL) ======
const CURRENT_VERSION = "1.0.0";
const UPDATE_MANIFEST_URL = "https://raw.githubusercontent.com/ZeesunTools/ZeesunTools/main/version.json";

const btnCheckUpdate = document.getElementById("btnCheckUpdate");
let pendingUpdateData = null;

function isNewerVersion(remoteVer, localVer) {
  const r = String(remoteVer).split(".").map((n) => parseInt(n, 10) || 0);
  const l = String(localVer).split(".").map((n) => parseInt(n, 10) || 0);
  const len = Math.max(r.length, l.length);
  for (let i = 0; i < len; i++) {
    if ((r[i] || 0) > (l[i] || 0)) return true;
    if ((r[i] || 0) < (l[i] || 0)) return false;
  }
  return false;
}

function curlFetchText(url) {
  return new Promise((resolve, reject) => {
    const proc = spawn("curl.exe", ["-L", "-s", "-S", "-f", url]);
    let out = "";
    let err = "";
    proc.stdout.on("data", (d) => { out += d.toString(); });
    proc.stderr.on("data", (d) => { err += d.toString(); });
    proc.on("close", (code) => {
      if (code === 0) resolve(out);
      else reject(new Error(err.trim() || "Gagal terhubung ke server update (code " + code + ")."));
    });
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
    proc.on("close", (code) => {
      if (code === 0 && fs.existsSync(destPath)) resolve(destPath);
      else reject(new Error(err.trim() || "Gagal download " + path.basename(destPath)));
    });
    proc.on("error", reject);
  });
}

if (btnCheckUpdate) {
  btnCheckUpdate.addEventListener("click", async () => {
    if (pendingUpdateData) {
      const extDir = csInterface.getSystemPath(SystemPath.EXTENSION);
      btnCheckUpdate.disabled = true;
      btnCheckUpdate.textContent = "Updating...";
      setStatus("Mengunduh update...", true);

      try {
        const files = pendingUpdateData.files || [
          "index.html",
          "css/style.css",
          "js/main.js",
          "jsx/hostscript.jsx"
        ];
        const base = pendingUpdateData.baseUrl.endsWith("/")
          ? pendingUpdateData.baseUrl
          : pendingUpdateData.baseUrl + "/";

        for (const relPath of files) {
          setStatus("Update: " + relPath, true);
          await curlDownloadToFile(base + relPath, path.join(extDir, relPath));
        }

        setStatus("Update selesai! Memuat ulang...", false);
        btnCheckUpdate.textContent = "Selesai!";
        pendingUpdateData = null;

        setTimeout(() => {
          window.location.reload();
        }, 900);
      } catch (err) {
        setStatus("Update gagal: " + err.message, false);
        btnCheckUpdate.textContent = "Coba Lagi";
        btnCheckUpdate.disabled = false;
      }
      return;
    }

    btnCheckUpdate.disabled = true;
    btnCheckUpdate.textContent = "Mengecek...";
    setStatus("Cek update...", true);

    try {
      const raw = await curlFetchText(UPDATE_MANIFEST_URL + "?t=" + Date.now());
      const manifest = JSON.parse(raw);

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
