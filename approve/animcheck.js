// spitz.dev animation checks (window.SpitzAnimCheck): the same code as Sprite Drop's tools.
// GENERATED from spitz-math.github.io studio/sprite-drop/supabase/functions/sprite-drop/animdoc.ts by make_animcheck.py. Edit that, not this.
// animdoc.ts sha256 319ffbdbadbd3a414967d50cc0972ed5ac138e1c2ec514819561f345a79d6961
var SpitzAnimCheck = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // supabase/functions/sprite-drop/animdoc.ts
  var animdoc_exports = {};
  __export(animdoc_exports, {
    DEFAULT_POINTS: () => DEFAULT_POINTS,
    EVENT_HINTS: () => EVENT_HINTS,
    EVENT_PRESETS: () => EVENT_PRESETS,
    LIMITS: () => LIMITS,
    MAX_CELLS: () => MAX_CELLS,
    MAX_DOC_BYTES: () => MAX_DOC_BYTES,
    MAX_SEQ_FRAMES: () => MAX_SEQ_FRAMES,
    MODES: () => MODES,
    attachmentAt: () => attachmentAt,
    cellStats: () => cellStats,
    check: () => check,
    newDoc: () => newDoc,
    normalize: () => normalize,
    previewStrip: () => previewStrip,
    shapeDiff: () => shapeDiff,
    uid: () => uid,
    warnKey: () => warnKey
  });
  var DEFAULT_POINTS = [
    ["left_hand", "Left hand", "#5DE4A1"],
    ["right_hand", "Right hand", "#59CFFF"],
    ["head", "Head", "#FFE368"],
    ["left_foot", "Left foot", "#FF9947"],
    ["right_foot", "Right foot", "#FF5E75"],
    ["body_pivot", "Body pivot", "#B789FF"],
    ["held_object", "Held object", "#FF892E"]
  ];
  var EVENT_PRESETS = ["ball_release", "foot_contact", "jump_start", "land", "impact", "sound_trigger"];
  var MODES = ["loop", "once", "reverse", "pingpong"];
  var MAX_CELLS = 256;
  var MAX_SEQ_FRAMES = 512;
  var MAX_DOC_BYTES = 512 * 1024;
  var COORDS = "frame pixels from the top-left; cell points are raw art pixels, add the cell offset for the aligned position";
  var LIMITS = {
    faintAlpha: 48,
    // pixels at or below this alpha count as haze, not body
    haloShare: 0.2,
    // warn when over this share of a frame's pixels is haze
    strayMin: 3,
    // warn when a frame has at least this many tiny separate specks
    scaleLow: 0.7,
    scaleHigh: 1.43,
    // body size vs the sequence's usual size
    seqScaleLow: 0.8,
    seqScaleHigh: 1.25,
    // one sequence's usual size vs the others
    offsetJump: 0.25,
    // share of the frame an alignment offset may jump between frames
    bodyJump: 0.15,
    // share of the frame width the body centre may jump sideways between frames
    attachJump: 0.4,
    // share of the frame an attachment may jump between frames
    footGround: 0.02,
    // a foot within this share of the frame height (min 2 px) of the ground counts as planted
    footSlide: 0.02,
    // a planted foot may move this share of the frame width (min 2 px) in a standing move
    seamFloor: 0.15,
    seamFactor: 2
    // loop seam: shape change over this AND over 2x the usual frame-to-frame change
  };
  var EVENT_HINTS = [
    [/shot|shoot|throw|pass|toss|pitch|release/, ["ball_release"]],
    [/jump|hop|leap/, ["jump_start", "land"]],
    [/run|walk|jog|sprint/, ["foot_contact"]],
    [/hit|punch|kick|slam|dunk|tackle|smash|attack/, ["impact"]]
  ];
  var MOVING = /run|walk|jog|sprint|skate|dash|move/;
  function cellStats(px, cell, cols, fw, fh) {
    const ox = cell % cols * fw, oy = Math.floor(cell / cols) * fh;
    let clear = false, any = false, area = 0, haze = 0, sx = 0, hash = 2166136261, x0 = fw, y0 = fh, x1 = -1, y1 = -1;
    const solid = new Uint8Array(fw * fh);
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
      const v = px.px[(oy + y) * px.w + ox + x];
      hash = Math.imul(hash ^ v, 16777619) >>> 0;
      if (!v) {
        clear = true;
        continue;
      }
      any = true;
      if ((v & 255) <= LIMITS.faintAlpha) {
        haze++;
        continue;
      }
      solid[y * fw + x] = 1;
      area++;
      sx += x;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    const edges = [];
    if (x1 >= 0) {
      if (x0 === 0) edges.push("left");
      if (x1 === fw - 1) edges.push("right");
      if (y0 === 0) edges.push("top");
    }
    let specks = 0;
    if (area) {
      const seen = new Uint8Array(fw * fh), sizes = [], stack = [];
      for (let i = 0; i < fw * fh; i++) if (solid[i] && !seen[i]) {
        let n2 = 0;
        seen[i] = 1;
        stack.push(i);
        while (stack.length) {
          const j = stack.pop(), x = j % fw, y = (j - x) / fw;
          n2++;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const X = x + dx, Y = y + dy, k = Y * fw + X;
            if (X >= 0 && Y >= 0 && X < fw && Y < fh && solid[k] && !seen[k]) {
              seen[k] = 1;
              stack.push(k);
            }
          }
        }
        sizes.push(n2);
      }
      const big = Math.max(...sizes);
      specks = sizes.filter((n2) => n2 < Math.max(6, big * 3e-3)).length;
    }
    return { empty: !any, opaque: !clear, edges, area, haze, specks, hash, box: x1 >= 0 ? { x0, y0, x1, y1 } : null, cx: area ? sx / area : fw / 2, bottom: y1 };
  }
  function shapeDiff(px, a, b, cols, fw, fh) {
    const solid = (c, x, y) => x >= 0 && y >= 0 && x < fw && y < fh && (px.px[(Math.floor(c / cols) * fh + y) * px.w + c % cols * fw + x] & 255) > LIMITS.faintAlpha;
    let both = 0, either = 0;
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
      const p = solid(a.cell, x - a.off.x, y - a.off.y), q = solid(b.cell, x - b.off.x, y - b.off.y);
      if (p || q) {
        either++;
        if (p && q) both++;
      }
    }
    return either ? 1 - both / either : 0;
  }
  var isInt = (n2) => Number.isInteger(n2) && Math.abs(n2) <= 1e5;
  var slug = (s) => String(s ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  var n = 0;
  var uid = () => (Date.now().toString(36) + (n++).toString(36) + Math.random().toString(36).slice(2, 6)).slice(-8);
  function newDoc(sheet, grid) {
    const cols = grid?.cols ?? (sheet.anim ? sheet.width / sheet.anim.frame_w : 1);
    const rows = grid?.rows ?? (sheet.anim ? sheet.height / sheet.anim.frame_h : 1);
    if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1 || cols * rows > MAX_CELLS || sheet.width % cols || sheet.height % rows)
      throw new Error(`A ${cols}x${rows} grid does not divide the ${sheet.width}x${sheet.height} sheet evenly (or has over ${MAX_CELLS} cells).`);
    const ms = grid?.ms ?? sheet.anim?.frame_ms ?? 120;
    return {
      kind: "spitz.animation",
      version: 2,
      assetId: sheet.id,
      sha256: sheet.sha256,
      width: sheet.width,
      height: sheet.height,
      cols,
      rows,
      frameWidth: sheet.width / cols,
      frameHeight: sheet.height / rows,
      order: "row-major",
      coordinates: COORDS,
      pointTypes: DEFAULT_POINTS.map(([id, label, color]) => ({ id, label, color })),
      pivot: null,
      groundY: null,
      cells: Array.from({ length: cols * rows }, () => ({ points: {}, offset: { x: 0, y: 0 } })),
      sequences: [{
        id: uid(),
        name: "main",
        mode: "loop",
        loopStart: null,
        loopEnd: null,
        release: null,
        frames: Array.from({ length: cols * rows }, (_, i) => ({ id: uid(), cell: i, ms, excluded: false, events: [] }))
      }],
      attachments: []
    };
  }
  function normalize(d0, sheet) {
    if (!d0 || typeof d0 !== "object" || Array.isArray(d0)) throw new Error("doc must be a JSON object (an Animation Studio document).");
    const d = JSON.parse(JSON.stringify(d0));
    if (d.sha256 !== void 0 && d.sha256 !== sheet.sha256) throw new Error(`This document is for a different sheet (sha256 ${String(d.sha256).slice(0, 12)}, the stored file is ${sheet.sha256.slice(0, 12)}).`);
    Object.assign(d, { kind: "spitz.animation", version: 2, sha256: sheet.sha256, assetId: sheet.id, width: sheet.width, height: sheet.height, order: "row-major" });
    if (Number.isInteger(d.cols) && Number.isInteger(d.rows) && d.cols > 0 && d.rows > 0) {
      d.frameWidth = sheet.width / d.cols;
      d.frameHeight = sheet.height / d.rows;
    }
    d.coordinates || (d.coordinates = COORDS);
    if (!Array.isArray(d.pointTypes) || !d.pointTypes.length) d.pointTypes = DEFAULT_POINTS.map(([id, label, color]) => ({ id, label, color }));
    d.pointTypes = d.pointTypes.map((t) => ({ ...t, id: typeof t?.id === "string" ? t.id : slug(t?.label), label: String(t?.label ?? t?.id ?? ""), color: t?.color || "#F2F0F8" }));
    d.pivot ?? (d.pivot = null);
    d.groundY ?? (d.groundY = null);
    if (Array.isArray(d.cells)) d.cells = d.cells.map((c) => ({ points: c?.points ?? {}, offset: c?.offset ?? { x: 0, y: 0 } }));
    if (Array.isArray(d.sequences)) d.sequences = d.sequences.map((s) => {
      const frames = (Array.isArray(s?.frames) ? s.frames : []).map((f) => ({
        id: typeof f?.id === "string" ? f.id : uid(),
        cell: f?.cell,
        ms: f?.ms ?? 120,
        excluded: !!f?.excluded,
        events: Array.isArray(f?.events) ? f.events : []
      }));
      const at = (k, i) => typeof s[k] === "string" ? s[k] : s[k] === null ? null : Number.isInteger(s[i]) && frames[s[i]] ? frames[s[i]].id : null;
      return {
        id: typeof s?.id === "string" ? s.id : uid(),
        name: s?.name,
        mode: s?.mode ?? "loop",
        frames,
        requiredEvents: s?.requiredEvents ?? [],
        release: at("release", "releaseFrame"),
        loopStart: at("loopStart", "loopStartFrame"),
        loopEnd: at("loopEnd", "loopEndFrame")
      };
    });
    d.attachments = (Array.isArray(d.attachments) ? d.attachments : []).map((t) => ({
      id: typeof t?.id === "string" ? t.id : uid(),
      name: t?.name ?? "attachment",
      sha256: t?.sha256,
      assetId: t?.assetId ?? null,
      width: t?.width,
      height: t?.height,
      point: t?.point,
      anchor: t?.anchor ?? { x: 0, y: 0 },
      scale: t?.scale ?? 1,
      behind: !!t?.behind,
      visible: t?.visible !== false,
      leaveOnRelease: !!t?.leaveOnRelease,
      launch: { vx: +t?.launch?.vx || 0, vy: +t?.launch?.vy || 0, g: +t?.launch?.g || 0 }
    }));
    delete d.exportedAt;
    delete d.howToUse;
    return d;
  }
  var aligned = (d, f, id) => {
    const c = d.cells[f.cell], p = c?.points?.[id];
    return p ? { x: p.x + c.offset.x, y: p.y + c.offset.y } : null;
  };
  function attachmentAt(d, s, pos, t) {
    const pointAt = (p2) => {
      for (let i = p2; i >= 0; i--) {
        const q = aligned(d, s.frames[i], t.point);
        if (q) return q;
      }
      return null;
    };
    const rel = s.release === null ? -1 : s.frames.findIndex((f) => f.id === s.release);
    if (t.leaveOnRelease && rel >= 0 && pos >= rel) {
      const p0 = pointAt(rel);
      if (!p0) return null;
      let ms = 0;
      for (let i = rel; i < pos; i++) if (!s.frames[i].excluded) ms += s.frames[i].ms;
      const sec = ms / 1e3;
      return { x: p0.x + t.launch.vx * sec, y: p0.y + t.launch.vy * sec + 0.5 * t.launch.g * sec * sec, flying: true };
    }
    const p = pointAt(pos);
    return p ? { ...p, flying: false } : null;
  }
  var warnKey = (f) => `${f.code}|${f.where}`;
  function check(d, sheet, pixels) {
    const failures = [], warnings = [];
    const F = (code, where, message) => failures.push({ code, where, message });
    const W = (code, where, message) => warnings.push({ code, where, message });
    const done = () => {
      const ack = new Set(Array.isArray(d?.ackWarnings) ? d.ackWarnings.filter((k) => typeof k === "string") : []);
      const open = warnings.filter((x) => !ack.has(warnKey(x))), acknowledged = warnings.filter((x) => ack.has(warnKey(x)));
      const tail = acknowledged.length ? ` ${acknowledged.length} marked as intended.` : "";
      return {
        ok: !failures.length,
        failures,
        warnings: open,
        acknowledged,
        summary: (failures.length ? `${failures.length} failure${failures.length > 1 ? "s" : ""} to fix, ${open.length} warning${open.length === 1 ? "" : "s"} to look at.` : open.length ? `No failures. ${open.length} warning${open.length > 1 ? "s" : ""} to look at (they can be intended).` : "No failures and no warnings.") + tail
      };
    };
    if (!d || typeof d !== "object") {
      F("not_a_doc", "doc", "Not a JSON object.");
      return done();
    }
    if (d.kind !== "spitz.animation" || d.version !== 2) F("wrong_kind", "doc", 'kind must be "spitz.animation" and version 2.');
    if (d.sha256 !== sheet.sha256) F("wrong_sheet", "doc.sha256", "The document is for a different sheet than the stored file.");
    if (d.width !== sheet.width || d.height !== sheet.height) F("wrong_dimensions", "doc.width/height", `The sheet is ${sheet.width}x${sheet.height}, the document says ${d.width}x${d.height}.`);
    if (JSON.stringify(d).length > MAX_DOC_BYTES) F("too_big", "doc", "The document is over 512 KB.");
    const { cols, rows } = d;
    if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1 || cols * rows > MAX_CELLS || sheet.width % cols || sheet.height % rows) {
      F("bad_grid", "doc.cols/rows", `A ${cols}x${rows} grid does not divide the ${sheet.width}x${sheet.height} sheet into whole frames (max ${MAX_CELLS}).`);
      return done();
    }
    const fw = sheet.width / cols, fh = sheet.height / rows, nCells = cols * rows;
    if (d.frameWidth !== fw || d.frameHeight !== fh) F("wrong_dimensions", "doc.frameWidth/frameHeight", `Frames are ${fw}x${fh} for this grid.`);
    if (sheet.anim && (sheet.anim.frame_w !== fw || sheet.anim.frame_h !== fh))
      W("grid_differs", "doc.cols/rows", `The sheet was dropped as ${sheet.anim.frame_w}x${sheet.anim.frame_h} frames; this document cuts ${fw}x${fh}.`);
    const types = /* @__PURE__ */ new Set();
    if (!Array.isArray(d.pointTypes)) F("bad_points", "pointTypes", "pointTypes must be a list.");
    else for (const [i, t] of d.pointTypes.entries()) {
      if (!t || typeof t.id !== "string" || slug(t.id) !== t.id) F("bad_point_id", `pointTypes[${i}]`, "Point ids are lowercase letters, numbers and _.");
      else if (types.has(t.id)) F("duplicate_point_id", `pointTypes[${i}]`, `Point "${t.id}" is listed twice.`);
      else types.add(t.id);
    }
    const inFrame = (p) => p && isInt(p.x) && isInt(p.y) && p.x >= 0 && p.y >= 0 && p.x < fw && p.y < fh;
    if (!Array.isArray(d.cells) || d.cells.length !== nCells) {
      F("bad_cells", "cells", `There must be exactly ${nCells} cells (one per grid cell).`);
      return done();
    }
    for (const [i, c] of d.cells.entries()) {
      if (!c?.offset || !isInt(c.offset.x) || !isInt(c.offset.y)) F("bad_offset", `cells[${i}].offset`, "Offsets are whole pixels {x, y}.");
      if (!c?.points || typeof c.points !== "object" || Array.isArray(c.points)) {
        F("bad_points", `cells[${i}].points`, "points must be an object {point_id: {x, y}}.");
        continue;
      }
      for (const [k, p] of Object.entries(c.points)) {
        if (!types.has(k)) F("unknown_point", `cells[${i}].points.${k}`, `"${k}" is not in pointTypes.`);
        if (!inFrame(p)) F("point_outside_frame", `cells[${i}].points.${k}`, `Points are whole raw cell pixels inside the ${fw}x${fh} frame.`);
      }
    }
    if (d.pivot !== null && !(d.pivot && isInt(d.pivot.x) && isInt(d.pivot.y))) F("bad_pivot", "pivot", "pivot is null or whole pixels {x, y}.");
    if (d.groundY !== null && !isInt(d.groundY)) F("bad_ground", "groundY", "groundY is null or a whole pixel row.");
    if (d.ackWarnings !== void 0 && !(Array.isArray(d.ackWarnings) && d.ackWarnings.length <= 500 && d.ackWarnings.every((k) => typeof k === "string" && k.length <= 300)))
      F("bad_ack", "ackWarnings", 'ackWarnings is a list of "code|where" strings (at most 500).');
    const px = pixels && pixels.w === sheet.width && pixels.h === sheet.height ? pixels : null;
    const statsCache = /* @__PURE__ */ new Map();
    const stats = (c) => {
      let v = statsCache.get(c);
      if (!v) {
        v = cellStats(px, c, cols, fw, fh);
        statsCache.set(c, v);
      }
      return v;
    };
    const seqArea = [];
    if (d.pivot === null) W("no_pivot", "pivot", "No pivot set: a game will not know which point to place on the ground spot.");
    if (d.groundY === null) W("no_ground", "groundY", "No ground line set: feet and landings cannot be checked.");
    const atts = Array.isArray(d.attachments) ? d.attachments : (F("bad_attachments", "attachments", "attachments must be a list."), []);
    const attIds = /* @__PURE__ */ new Set();
    for (const [i, t] of atts.entries()) {
      const w = `attachments[${i}]${t?.name ? ` (${t.name})` : ""}`;
      if (!t || typeof t.id !== "string" || attIds.has(t.id)) F("bad_attachment_id", w, "Each attachment needs its own id.");
      else attIds.add(t.id);
      if (!/^[0-9a-f]{64}$/.test(t?.sha256 ?? "")) F("bad_attachment_sha", w, "sha256 must be the attached image's 64-character checksum.");
      if (!types.has(t?.point)) F("unknown_point", w, `Attachment point "${t?.point}" is not in pointTypes.`);
      if (!(t?.scale > 0 && t.scale <= 20)) F("bad_scale", w, "scale must be above 0 and at most 20.");
      if (!t?.anchor || !isInt(t.anchor.x) || !isInt(t.anchor.y) || t.width > 0 && (t.anchor.x < 0 || t.anchor.x > t.width) || t.height > 0 && (t.anchor.y < 0 || t.anchor.y > t.height))
        F("bad_anchor", w, "anchor (the grip) is whole pixels inside the attached image.");
      if (!t?.assetId) W("attachment_not_stored", w, "This image is not a Sprite Drop file (no assetId), so it only shows on the device that added it.");
    }
    const names = /* @__PURE__ */ new Set();
    if (!Array.isArray(d.sequences) || !d.sequences.length) {
      F("no_sequences", "sequences", "There must be at least one sequence.");
      return done();
    }
    const releases = d.sequences.some((s) => s?.release != null && Array.isArray(s?.frames) && s.frames.some((f) => f?.id === s.release));
    if (!releases) {
      for (const t of atts) if (t?.leaveOnRelease)
        W("never_released", `attachments (${t.name ?? "attachment"})`, "Set to leave on release, but no sequence has a release frame, so it never leaves the hand.");
    }
    for (const [si, s] of d.sequences.entries()) {
      const w = `sequences[${si}]${typeof s?.name === "string" ? ` (${s.name})` : ""}`;
      if (typeof s?.name !== "string" || slug(s.name) !== s.name || !s.name) F("bad_sequence_name", w, "Sequence names are lowercase letters, numbers and _.");
      else if (names.has(s.name)) F("duplicate_sequence", w, `Two sequences are called "${s.name}".`);
      else names.add(s.name);
      if (!MODES.includes(s?.mode)) F("bad_mode", w, `mode is one of ${MODES.join(", ")}.`);
      const frames = Array.isArray(s?.frames) ? s.frames : [];
      if (!frames.length || frames.length > MAX_SEQ_FRAMES) {
        F("bad_frames", w, `A sequence has 1 to ${MAX_SEQ_FRAMES} frames.`);
        continue;
      }
      const ids = /* @__PURE__ */ new Set();
      let frameOk = true;
      for (const [fi, f] of frames.entries()) {
        const fw2 = `${w} frame ${fi + 1}`;
        if (typeof f?.id !== "string" || ids.has(f.id)) {
          F("bad_frame_id", fw2, "Each frame needs its own id within the sequence.");
          frameOk = false;
        } else ids.add(f.id);
        if (!Number.isInteger(f?.cell) || f.cell < 0 || f.cell >= nCells) {
          F("bad_cell", fw2, `cell must be 0 to ${nCells - 1}.`);
          frameOk = false;
        }
        if (!Number.isInteger(f?.ms) || f.ms < 10 || f.ms > 6e4) F("bad_duration", fw2, "ms is a whole number from 10 to 60000.");
        if (!Array.isArray(f?.events) || !f.events.every((e) => typeof e === "string" && slug(e) === e)) F("bad_events", fw2, "events are names like ball_release.");
        else for (const e of f.events) if (!EVENT_PRESETS.includes(e)) W("custom_event", fw2, `"${e}" is a custom event name (the usual ones: ${EVENT_PRESETS.join(", ")}).`);
      }
      const req = s?.requiredEvents ?? [];
      if (!Array.isArray(req) || !req.every((e) => typeof e === "string" && slug(e) === e)) F("bad_events", `${w} requiredEvents`, "requiredEvents are names like ball_release.");
      const pos = (id) => id === null || id === void 0 ? -1 : frames.findIndex((f) => f.id === id);
      for (const k of ["release", "loopStart", "loopEnd"]) if (s[k] !== null && s[k] !== void 0 && pos(s[k]) < 0) F("bad_marker", w, `${k} must name a frame id in this sequence (or be null).`);
      if (!frameOk) continue;
      const play = frames.map((f, i) => ({ f, i })).filter((x) => !x.f.excluded);
      if (!play.length) {
        F("nothing_plays", w, "Every frame is excluded.");
        continue;
      }
      const ls = pos(s.loopStart), le = pos(s.loopEnd);
      if (ls >= 0 && le >= 0 && ls > le) F("loop_backwards", w, "loopStart comes after loopEnd.");
      const rel = pos(s.release);
      if (rel >= 0 && frames[rel].excluded) F("release_excluded", w, "The release frame is excluded, so it never plays.");
      if (rel >= 0 && !frames[rel].events.some((e) => /release/.test(e))) W("missing_event", w, `Frame ${rel + 1} is the release frame but has no ball_release (or other *_release) event.`);
      const has = new Set(play.flatMap((x) => x.f.events));
      const reqList = Array.isArray(req) ? req.filter((e) => typeof e === "string") : [];
      for (const e of reqList) if (!has.has(e)) F("missing_required_event", w, `This sequence needs a "${e}" event on a playing frame and has none.`);
      for (const [re, evs] of EVENT_HINTS) if (re.test(s.name)) {
        for (const e of evs)
          if (!has.has(e) && !reqList.includes(e)) W("missing_event", w, `A "${s.name}" sequence usually has a "${e}" event, and this one has none. Add it to the right frame, or mark this as intended.`);
      }
      const relEvents = frames.flatMap((f, i) => f.events.includes("ball_release") ? [i] : []);
      if (relEvents.length && rel < 0) W("missing_marker", w, `Frame ${relEvents[0] + 1} has ball_release but the sequence has no release frame, so attachments never leave.`);
      if (relEvents.length && rel >= 0 && !relEvents.includes(rel)) W("event_marker_mismatch", w, `ball_release is on frame ${relEvents[0] + 1} but the release frame is ${rel + 1}.`);
      const bodyX = (f) => {
        const p = aligned(d, f, "body_pivot");
        if (p) return p.x;
        if (!px || stats(f.cell).empty) return null;
        return stats(f.cell).cx + d.cells[f.cell].offset.x;
      };
      for (let k = 1; k < play.length; k++) {
        const a = play[k - 1], b = play[k];
        if (a.f.cell === b.f.cell) W("duplicate_frame", `${w} frames ${a.i + 1}-${b.i + 1}`, "The same cell plays twice in a row: a longer ms on one frame does the same.");
        else if (px && !stats(a.f.cell).empty && stats(a.f.cell).hash === stats(b.f.cell).hash && stats(a.f.cell).area === stats(b.f.cell).area)
          W("duplicate_frame", `${w} frames ${a.i + 1}-${b.i + 1}`, `Cells ${a.f.cell} and ${b.f.cell} have the same pixels, so the motion stops for a frame.`);
        const oa = d.cells[a.f.cell].offset, ob = d.cells[b.f.cell].offset;
        if (Math.abs(ob.x - oa.x) > fw * LIMITS.offsetJump || Math.abs(ob.y - oa.y) > fh * LIMITS.offsetJump)
          W("pivot_jump", `${w} frames ${a.i + 1}-${b.i + 1}`, `The alignment offset jumps by (${ob.x - oa.x}, ${ob.y - oa.y}) px. Fine for a hop; otherwise check the alignment.`);
        else {
          const ba = bodyX(a.f), bb = bodyX(b.f);
          if (ba !== null && bb !== null && Math.abs(bb - ba) > fw * LIMITS.bodyJump)
            W("body_jump", `${w} frames ${a.i + 1}-${b.i + 1}`, `The body centre jumps ${Math.round(Math.abs(bb - ba))} px sideways. Fine for a dodge or a step; otherwise fix this frame's X offset.`);
        }
      }
      if ((s.mode === "loop" || s.mode === "pingpong") && play.length > 2 && play[0].f.cell === play[play.length - 1].f.cell && s.mode === "loop")
        W("loop_repeat", w, "The loop starts and ends on the same cell, so that pose shows twice each lap.");
      for (const t of atts) {
        if (!types.has(t?.point)) continue;
        const before = play.filter((x) => rel < 0 || x.i < rel || !t.leaveOnRelease);
        const missing = before.filter((x) => !aligned(d, x.f, t.point)).map((x) => x.i + 1);
        const tag = `${w} \xB7 ${t.name ?? "attachment"}`;
        if (missing.length === before.length && before.length) W("attachment_unplaced", tag, `"${t.point}" is not placed on any frame, so ${t.name ?? "the attachment"} does not show.`);
        else if (missing.length) W("attachment_gap", tag, `"${t.point}" is missing on frame${missing.length > 1 ? "s" : ""} ${missing.slice(0, 12).join(", ")}: the attachment holds its last spot there.`);
        for (let k = 1; k < before.length; k++) {
          const p = attachmentAt(d, s, before[k - 1].i, t), q = attachmentAt(d, s, before[k].i, t);
          if (p && q && Math.hypot(q.x - p.x, q.y - p.y) > Math.max(fw, fh) * LIMITS.attachJump)
            W("attachment_jump", `${tag} frames ${before[k - 1].i + 1}-${before[k].i + 1}`, `It jumps ${Math.round(Math.hypot(q.x - p.x, q.y - p.y))} px between frames.`);
        }
        if (t.leaveOnRelease && rel >= 0 && !t.launch.vx && !t.launch.vy && !t.launch.g) W("no_launch", tag, "It leaves on release with no launch speed, so it hangs in the air.");
      }
      if (d.groundY !== null && isInt(d.groundY)) {
        const tolY = Math.max(2, fh * LIMITS.footGround), tolX = Math.max(2, fw * LIMITS.footSlide), moving = MOVING.test(s.name);
        for (const foot of ["left_foot", "right_foot"]) {
          if (!types.has(foot)) continue;
          const steps = [];
          for (let k = 1; k < play.length; k++) {
            const p = aligned(d, play[k - 1].f, foot), q = aligned(d, play[k].f, foot);
            if (p && q && Math.abs(p.y - d.groundY) <= tolY && Math.abs(q.y - d.groundY) <= tolY) steps.push({ i: play[k - 1].i, j: play[k].i, dx: q.x - p.x });
          }
          if (!moving) {
            for (const st of steps) if (Math.abs(st.dx) > tolX)
              W("foot_slide", `${w} frames ${st.i + 1}-${st.j + 1}`, `The ${foot.replace("_", " ")} is on the ground in both frames but slides ${Math.abs(st.dx)} px. Fine if the character is meant to shuffle.`);
          } else if (steps.length >= 2) {
            const sorted = steps.map((x) => x.dx).sort((p, q) => p - q), m = sorted[sorted.length >> 1];
            for (const st of steps) if (Math.sign(st.dx) !== Math.sign(m) && Math.abs(st.dx) > tolX || Math.abs(st.dx - m) > Math.max(tolX * 1.5, Math.abs(m) * 0.6))
              W("foot_slide", `${w} frames ${st.i + 1}-${st.j + 1}`, `The planted ${foot.replace("_", " ")} moves ${st.dx} px here but about ${m} px on the other steps, so it skates.`);
          }
        }
      }
      if (px) {
        const seen = /* @__PURE__ */ new Set(), areas = [];
        for (const { f, i } of play) {
          if (seen.has(f.cell)) continue;
          seen.add(f.cell);
          const st = stats(f.cell), where = `${w} frame ${i + 1}`;
          if (st.empty) {
            F("empty_frame", where, `Cell ${f.cell} is completely transparent.`);
            continue;
          }
          if (st.opaque) F("no_transparency", where, `Cell ${f.cell} has no transparent pixels at all: the background was not removed.`);
          else if (st.edges.length) W("cropped", where, `Cell ${f.cell}'s art touches the ${st.edges.join(" and ")} edge: a hand, foot or hair may be cut off.`);
          if (!st.opaque && st.haze > (st.area + st.haze) * LIMITS.haloShare)
            W("soft_halo", where, `${Math.round(100 * st.haze / (st.area + st.haze))}% of cell ${f.cell}'s pixels are nearly see-through: likely a halo or haze left from the background.`);
          if (st.specks >= LIMITS.strayMin) W("stray_pixels", where, `Cell ${f.cell} has ${st.specks} tiny separate specks away from the body (leftover background?).`);
          if (st.area) areas.push(st.area);
        }
        if (areas.length >= 2) {
          const med = [...areas].sort((p, q) => p - q)[areas.length >> 1];
          seqArea.push({ w, median: med });
          const flagged = /* @__PURE__ */ new Set();
          for (const { f, i } of play) {
            const st = stats(f.cell);
            if (!st.area || flagged.has(f.cell)) continue;
            const r = st.area / med;
            if (r < LIMITS.scaleLow || r > LIMITS.scaleHigh) {
              flagged.add(f.cell);
              W("scale_change", `${w} frame ${i + 1}`, `The character in cell ${f.cell} is ${r > 1 ? "about " + Math.round((r - 1) * 100) + "% bigger" : "about " + Math.round((1 - r) * 100) + "% smaller"} than in the sequence's other frames. Fine for a crouch or a stretch; otherwise it was drawn at a different size.`);
            }
          }
        }
      }
      const loopIdx = play.filter((x) => (ls < 0 || x.i >= ls) && (le < 0 || x.i <= le));
      if ((s.mode === "loop" || ls >= 0 || le >= 0) && s.mode !== "pingpong" && s.mode !== "once" && loopIdx.length >= 3) {
        const last = loopIdx[loopIdx.length - 1], first = loopIdx[0], seam = `${w} frames ${last.i + 1}\u2192${first.i + 1}`;
        const reasons = [];
        const oa = d.cells[last.f.cell].offset, ob = d.cells[first.f.cell].offset;
        if (Math.abs(ob.x - oa.x) > fw * LIMITS.offsetJump || Math.abs(ob.y - oa.y) > fh * LIMITS.offsetJump) reasons.push(`the alignment offset jumps (${ob.x - oa.x}, ${ob.y - oa.y}) px`);
        const ba = bodyX(last.f), bb = bodyX(first.f);
        if (!reasons.length && ba !== null && bb !== null && Math.abs(bb - ba) > fw * LIMITS.bodyJump) reasons.push(`the body jumps ${Math.round(Math.abs(bb - ba))} px sideways`);
        for (const t of atts) {
          if (!types.has(t?.point) || t.leaveOnRelease && rel >= 0) continue;
          const p = attachmentAt(d, s, last.i, t), q = attachmentAt(d, s, first.i, t);
          if (p && q && Math.hypot(q.x - p.x, q.y - p.y) > Math.max(fw, fh) * LIMITS.attachJump) reasons.push(`${t.name ?? "the attachment"} jumps ${Math.round(Math.hypot(q.x - p.x, q.y - p.y))} px`);
        }
        if (px && !stats(last.f.cell).empty && !stats(first.f.cell).empty) {
          const fr = (x) => ({ cell: x.f.cell, off: d.cells[x.f.cell].offset });
          const steps = [];
          for (let k = 1; k < loopIdx.length; k++) if (!stats(loopIdx[k - 1].f.cell).empty && !stats(loopIdx[k].f.cell).empty) steps.push(shapeDiff(px, fr(loopIdx[k - 1]), fr(loopIdx[k]), cols, fw, fh));
          const usual = steps.length ? [...steps].sort((p, q) => p - q)[steps.length >> 1] : 0;
          const sd = shapeDiff(px, fr(last), fr(first), cols, fw, fh);
          if (sd > LIMITS.seamFloor && sd > usual * LIMITS.seamFactor) reasons.push(`the pose changes ${Math.round(sd * 100)}% (other steps change about ${Math.round(usual * 100)}%)`);
        }
        if (reasons.length) W("loop_seam", seam, `When the loop wraps from the last frame to the first, ${reasons.join(", and ")}. It will hitch every lap.`);
      }
    }
    if (seqArea.length >= 2) {
      const med = seqArea.map((x) => x.median).sort((p, q) => p - q)[seqArea.length >> 1];
      for (const x of seqArea) {
        const r = x.median / med;
        if (r < LIMITS.seqScaleLow || r > LIMITS.seqScaleHigh) W("scale_between_sequences", x.w, `The character is drawn about ${Math.round(Math.abs(r - 1) * 100)}% ${r > 1 ? "bigger" : "smaller"} here than in the other sequences.`);
      }
    }
    return done();
  }
  function previewStrip(d, seqName, sheet, attImgs = {}, opts = {}) {
    const s = seqName ? d.sequences.find((x) => x.name === seqName) : d.sequences[0];
    if (!s) throw new Error(`No sequence "${seqName}". Sequences: ${d.sequences.map((x) => x.name).join(", ")}.`);
    const fw = d.frameWidth, fh = d.frameHeight, cols = d.cols;
    const play = s.frames.map((f, i) => ({ f, i })).filter((x) => !x.f.excluded);
    const perRow = Math.max(1, Math.min(opts.perRow ?? 8, play.length));
    const gap = 4, maxW = opts.maxWidth ?? 1600;
    const scale = Math.max(1, Math.min(4, Math.floor((maxW - gap * (perRow + 1)) / perRow / fw), Math.floor(256 / fh) || 1));
    const tw = fw * scale, th = fh * scale, rowsN = Math.ceil(play.length / perRow);
    const W = gap + perRow * (tw + gap), H = gap + rowsN * (th + gap);
    const out = new Uint8Array(W * H * 4);
    const put = (x, y, rgb, a = 255) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const o = (y * W + x) * 4, k = a / 255;
      out[o] = Math.round((rgb >> 16 & 255) * k + out[o] * (1 - k));
      out[o + 1] = Math.round((rgb >> 8 & 255) * k + out[o + 1] * (1 - k));
      out[o + 2] = Math.round((rgb & 255) * k + out[o + 2] * (1 - k));
      out[o + 3] = 255;
    };
    for (let i = 0; i < W * H; i++) out.set([11, 12, 20, 255], i * 4);
    const rel = s.release === null ? -1 : s.frames.findIndex((f) => f.id === s.release);
    const hex = (c) => parseInt(String(c).replace("#", "").slice(0, 6), 16) || 15921400;
    const blit = (img, sx, sy, sw, sh, dx, dy, sc, clip) => {
      for (let y = 0; y < sh * sc; y++) for (let x = 0; x < sw * sc; x++) {
        const X = Math.floor(dx + x), Y = Math.floor(dy + y);
        if (X < clip[0] || Y < clip[1] || X >= clip[2] || Y >= clip[3]) continue;
        const px = img.px[(sy + Math.floor(y / sc)) * img.w + sx + Math.floor(x / sc)];
        if (px) put(X, Y, px >>> 8, px & 255);
      }
    };
    play.forEach(({ f, i }, k) => {
      const ox = gap + k % perRow * (tw + gap), oy = gap + Math.floor(k / perRow) * (th + gap);
      const clip = [ox, oy, ox + tw, oy + th];
      for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) put(ox + x, oy + y, (x >> 3) + (y >> 3) & 1 ? 1908782 : 1447970);
      const c = d.cells[f.cell], cx = f.cell % cols * fw, cy = Math.floor(f.cell / cols) * fh;
      const drawAtt = (behind) => {
        for (const t of d.attachments) {
          if (!t.visible || !!t.behind !== behind || !attImgs[t.sha256]) continue;
          const p = attachmentAt(d, s, i, t);
          if (!p) continue;
          const im = attImgs[t.sha256], sc = t.scale * scale;
          blit(im, 0, 0, im.w, im.h, ox + (p.x + 0.5) * scale - t.anchor.x * sc, oy + (p.y + 0.5) * scale - t.anchor.y * sc, sc, clip);
        }
      };
      drawAtt(true);
      blit(sheet, cx, cy, fw, fh, ox + c.offset.x * scale, oy + c.offset.y * scale, scale, clip);
      drawAtt(false);
      if (d.groundY !== null) for (let x = 0; x < tw; x++) put(ox + x, oy + d.groundY * scale + Math.floor(scale / 2), 16746798, 200);
      if (d.pivot) for (let q = -3; q <= 3; q++) {
        put(ox + d.pivot.x * scale + q, oy + d.pivot.y * scale, 12028415);
        put(ox + d.pivot.x * scale, oy + d.pivot.y * scale + q, 12028415);
      }
      for (const t of d.pointTypes) {
        const p = c.points[t.id];
        if (!p) continue;
        const x0 = ox + (p.x + c.offset.x) * scale + Math.floor(scale / 2), y0 = oy + (p.y + c.offset.y) * scale + Math.floor(scale / 2);
        for (let yy = -2; yy <= 2; yy++) for (let xx = -2; xx <= 2; xx++) put(x0 + xx, y0 + yy, Math.abs(xx) === 2 || Math.abs(yy) === 2 ? 723988 : hex(t.color));
      }
      if (i === rel) for (let q = 0; q < 2; q++) for (let x = -2; x < tw + 2; x++) {
        put(ox + x, oy - 2 + q, 16746798);
        put(ox + x, oy + th + q, 16746798);
      }
      if (i === rel) for (let q = 0; q < 2; q++) for (let y = -2; y < th + 2; y++) {
        put(ox - 2 + q, oy + y, 16746798);
        put(ox + tw + q, oy + y, 16746798);
      }
    });
    return { width: W, height: H, rgba: out, scale, frames: play.map((x) => x.i + 1), sequence: s.name, release: rel >= 0 ? rel + 1 : null };
  }
  return __toCommonJS(animdoc_exports);
})();
