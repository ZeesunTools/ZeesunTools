// Import file media (mp3, mp4, gambar, mov) dan langsung masukkan ke Comp aktif
function importAndAddLayer(filePath) {
    var comp = app.project.activeItem;
    if (!comp || !(comp instanceof CompItem)) {
        return "ERROR: Buka salah satu Composition dulu!";
    }

    var file = new File(filePath);
    if (!file.exists) {
        return "ERROR: File tidak ditemukan.";
    }

    app.beginUndoGroup("Zeesun Import Media");
    try {
        var io = new ImportOptions(file);
        var footage = app.project.importFile(io);
        var layer = comp.layers.add(footage);
        layer.startTime = comp.time;
        app.endUndoGroup();
        return "OK: Berhasil masuk ke layer!";
    } catch (e) {
        app.endUndoGroup();
        return "ERROR: " + e.toString();
    }
}

// Terapkan preset .ffx ke layer yang dipilih
function applyPresetFile(presetPath) {
    var comp = app.project.activeItem;
    if (!comp || !(comp instanceof CompItem) || comp.selectedLayers.length === 0) {
        return "ERROR: Pilih layer dulu di timeline!";
    }

    var file = new File(presetPath);
    if (!file.exists) {
        return "ERROR: Preset tidak ditemukan.";
    }

    app.beginUndoGroup("Zeesun Apply Preset");
    for (var i = 0; i < comp.selectedLayers.length; i++) {
        comp.selectedLayers[i].applyPreset(file);
    }
    app.endUndoGroup();
    return "OK: Preset diterapkan!";
}

// Buka dialog "Save Animation Preset..." langsung dari tombol
function saveAnimationPreset() {
    var comp = app.project.activeItem;
    if (!comp || !(comp instanceof CompItem)) {
        return "ERROR: Buka salah satu Composition dulu!";
    }
    if (comp.selectedProperties.length === 0) {
        return "ERROR: Pilih efek/properti di layer dulu!";
    }
    try {
        var cmdId = app.findMenuCommandId("Save Animation Preset...");
        if (cmdId && cmdId !== 0) {
            app.executeCommand(cmdId);
        } else {
            app.executeCommand(3075);
        }
        return "OK: Dialog Save Preset dibuka!";
    } catch (e) {
        return "ERROR: " + e.toString();
    }
}

// Terapkan LUT (.cube) menggunakan efek Apply Color LUT ke layer terpilih
function applyLutFile(lutPath) {
    var comp = app.project.activeItem;
    if (!comp || !(comp instanceof CompItem) || comp.selectedLayers.length === 0) {
        return "ERROR: Pilih layer dulu di timeline!";
    }

    var file = new File(lutPath);
    if (!file.exists) {
        return "ERROR: File LUT tidak ditemukan.";
    }

    app.beginUndoGroup("Zeesun Apply LUT");
    try {
        for (var i = 0; i < comp.selectedLayers.length; i++) {
            var layer = comp.selectedLayers[i];
            var fx = layer.property("ADBE Effect Parade").addProperty("ADBE Apply Color LUT");
            if (fx) {
                fx.name = "LUT: " + decodeURI(file.name);
                var lutProp = fx.property(1);
                if (lutProp) {
                    try {
                        lutProp.setValue(file.fsName);
                    } catch (e2) {}
                }
            }
        }
        app.endUndoGroup();
        return "OK: LUT ditambahkan ke layer!";
    } catch (e) {
        app.endUndoGroup();
        return "ERROR: " + e.toString();
    }
}

// Shortcut Editing
function duplicateLayer() {
    var comp = app.project.activeItem;
    if (!comp || !(comp instanceof CompItem) || comp.selectedLayers.length === 0) {
        return "ERROR: Pilih layer dulu!";
    }
    app.beginUndoGroup("Duplicate Layer");
    var layers = comp.selectedLayers;
    for (var i = 0; i < layers.length; i++) {
        layers[i].duplicate();
    }
    app.endUndoGroup();
    return "OK: Layer diduplikat!";
}

function splitLayer() {
    var comp = app.project.activeItem;
    if (!comp || !(comp instanceof CompItem) || comp.selectedLayers.length === 0) {
        return "ERROR: Pilih layer dulu di timeline!";
    }

    var currentTime = comp.time;
    var layers = comp.selectedLayers;
    var newLayers = [];

    app.beginUndoGroup("Split Layer (Ctrl+Shift+D)");

    for (var i = 0; i < layers.length; i++) {
        var layer = layers[i];
        if (currentTime > layer.inPoint && currentTime < layer.outPoint) {
            var dup = layer.duplicate();
            layer.outPoint = currentTime;
            dup.inPoint = currentTime;
            dup.moveBefore(layer);
            newLayers.push(dup);
        }
    }

    if (newLayers.length > 0) {
        for (var j = 1; j <= comp.numLayers; j++) {
            comp.layer(j).selected = false;
        }
        for (var k = 0; k < newLayers.length; k++) {
            newLayers[k].selected = true;
        }
    }

    app.endUndoGroup();
    return "OK: Layer berhasil dipotong!";
}

function copyLayer() {
    app.executeCommand(19);
    return "OK: Copied!";
}

function pasteLayer() {
    app.executeCommand(20);
    return "OK: Pasted!";
}

// Purge & Delete Cache
function purgeAll() {
    app.purge(PurgeTarget.ALL_CACHES);
    return "OK: Semua cache dibersihkan!";
}

function purgeMemory() {
    app.purge(PurgeTarget.ALL_MEMORY_CACHES);
    return "OK: Memory dibersihkan!";
}

function purgeImage() {
    app.purge(PurgeTarget.IMAGE_CACHES);
    return "OK: Image cache dibersihkan!";
}

function purgeDisk() {
    app.executeCommand(10200);
    return "OK: Disk cache dibuka!";
}

// ====== KEYFRAME & CURVE TOOLS (HALAMAN 2) ======
function applyEasePreset(mode) {
    var comp = app.project.activeItem;
    if (!comp || !(comp instanceof CompItem)) {
        return "ERROR: Buka Composition dulu!";
    }
    var props = comp.selectedProperties;
    if (!props || props.length === 0) {
        return "ERROR: Pilih keyframe di timeline!";
    }

    app.beginUndoGroup("Zeesun Keyframe Ease");
    var count = 0;

    for (var i = 0; i < props.length; i++) {
        var prop = props[i];
        if (!prop.canVaryOverTime || prop.selectedKeys.length === 0) continue;

        for (var k = 0; k < prop.selectedKeys.length; k++) {
            var keyIdx = prop.selectedKeys[k];
            if (mode === "linear") {
                prop.setInterpolationTypeAtKey(keyIdx, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
            } else if (mode === "hold") {
                prop.setInterpolationTypeAtKey(keyIdx, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD);
            } else {
                var ease = new KeyframeEase(0, 33.333);
                var arr = [ease];
                if (prop.propertyValueType === PropertyValueType.TwoD || prop.propertyValueType === PropertyValueType.TwoD_SPATIAL) {
                    arr = [ease, ease];
                } else if (prop.propertyValueType === PropertyValueType.ThreeD || prop.propertyValueType === PropertyValueType.ThreeD_SPATIAL) {
                    arr = [ease, ease, ease];
                }
                if (mode === "easy") {
                    prop.setTemporalEaseAtKey(keyIdx, arr, arr);
                } else if (mode === "in") {
                    prop.setInterpolationTypeAtKey(keyIdx, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.LINEAR);
                    prop.setTemporalEaseAtKey(keyIdx, arr);
                } else if (mode === "out") {
                    prop.setInterpolationTypeAtKey(keyIdx, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.BEZIER);
                    prop.setTemporalEaseAtKey(keyIdx, undefined, arr);
                }
            }
            count++;
        }
    }
    app.endUndoGroup();
    return count > 0 ? "OK: " + count + " keyframe diubah!" : "ERROR: Tidak ada keyframe terpilih.";
}

function applyCurvePreset(inInfluence, outInfluence) {
    var comp = app.project.activeItem;
    if (!comp || !(comp instanceof CompItem)) {
        return "ERROR: Buka Composition dulu!";
    }
    var props = comp.selectedProperties;
    if (!props || props.length === 0) {
        return "ERROR: Pilih keyframe dulu!";
    }

    app.beginUndoGroup("Zeesun Curve Preset");
    var count = 0;

    for (var i = 0; i < props.length; i++) {
        var prop = props[i];
        if (!prop.canVaryOverTime || prop.selectedKeys.length === 0) continue;

        var inEase = new KeyframeEase(0, inInfluence);
        var outEase = new KeyframeEase(0, outInfluence);
        var inArr = [inEase];
        var outArr = [outEase];

        if (prop.propertyValueType === PropertyValueType.TwoD || prop.propertyValueType === PropertyValueType.TwoD_SPATIAL) {
            inArr = [inEase, inEase];
            outArr = [outEase, outEase];
        } else if (prop.propertyValueType === PropertyValueType.ThreeD || prop.propertyValueType === PropertyValueType.ThreeD_SPATIAL) {
            inArr = [inEase, inEase, inEase];
            outArr = [outEase, outEase, outEase];
        }

        for (var k = 0; k < prop.selectedKeys.length; k++) {
            prop.setTemporalEaseAtKey(prop.selectedKeys[k], inArr, outArr);
            count++;
        }
    }
    app.endUndoGroup();
    return count > 0 ? "OK: Curve diterapkan ke " + count + " keyframe!" : "ERROR: Pilih keyframe dulu.";
}

function reverseKeyframes() {
    var comp = app.project.activeItem;
    if (!comp || !(comp instanceof CompItem)) {
        return "ERROR: Buka Composition dulu!";
    }
    var cmdId = app.findMenuCommandId("Time-Reverse Keyframes");
    if (cmdId && cmdId !== 0) {
        app.executeCommand(cmdId);
        return "OK: Keyframe dibalik!";
    }
    return "ERROR: Pilih minimal 2 keyframe.";
}
