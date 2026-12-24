// ====== PENGATURAN: UKURAN UI, TEMA & LISENSI 1-DEVICE ======
const crypto = require("crypto");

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
  const nets = os.networkInterfaces();
  const macs = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net && net.mac && net.mac !== "00:00:00:00:00:00") {
        macs.push(net.mac.toLowerCase());
      }
    }
  }
  const raw = [
    os.hostname(),
    os.platform(),
    os.arch(),
    os.homedir(),
    macs.sort().join(",")
  ].join("|");
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 16).toUpperCase();
}

const currentDeviceId = getDeviceFingerprint();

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

function validateLicenseState() {
  const lic = config.license || null;
  if (licenseDeviceInfo) {
    licenseDeviceInfo.textContent = "Device ID: " + currentDeviceId;
  }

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

applyAppearance();
validateLicenseState();

if (btnOpenSettings) {
  btnOpenSettings.addEventListener("click", () => settingsModal.classList.remove("hidden"));
}
if (btnCloseSettings) {
  btnCloseSettings.addEventListener("click", () => settingsModal.classList.add("hidden"));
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

if (btnActivateLicense) {
  btnActivateLicense.addEventListener("click", () => {
    const key = (licenseKeyInput.value || "").trim();
    if (key === DEV_MASTER_KEY) {
      config.license = { key, mode: "dev", deviceId: currentDeviceId };
      saveConfig({ license: config.license });
      validateLicenseState();
      setStatus("Developer/Tester key aktif!", false);
      return;
    }

    if (!ALLOWED_SINGLE_DEVICE_KEYS.has(key)) {
      licenseMsg.textContent = "License key tidak valid.";
      licenseMsg.className = "dl-log error";
      return;
    }

    const existing = config.license;
    if (existing && existing.key === key && existing.deviceId && existing.deviceId !== currentDeviceId) {
      licenseMsg.textContent = "Key sudah dipakai di device lain (limit 1 device).";
      licenseMsg.className = "dl-log error";
      return;
    }

    config.license = { key, mode: "single", deviceId: currentDeviceId };
    saveConfig({ license: config.license });
    validateLicenseState();
    setStatus("Lisensi 1-device aktif!", false);
  });
}

if (btnClearLicense) {
  btnClearLicense.addEventListener("click", () => {
    config.license = null;
    saveConfig({ license: null });
    if (licenseKeyInput) licenseKeyInput.value = "";
    validateLicenseState();
    licenseMsg.textContent = "Lisensi direset.";
    licenseMsg.className = "dl-log";
  });
}
