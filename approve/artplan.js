// spitz.dev art requests (window.SpitzArtPlan): the same code as Sprite Drop's tools.
// GENERATED from spitz-math.github.io studio/sprite-drop/supabase/functions/sprite-drop/artplan.ts by make_animcheck.py. Edit that, not this.
// artplan.ts sha256 74dda4a505babcf24073f6aea27ff9d9370c59d8d2de45607150cc483cb27131
var SpitzArtPlan = (() => {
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

  // supabase/functions/sprite-drop/artplan.ts
  var artplan_exports = {};
  __export(artplan_exports, {
    COST_WORDS: () => COST_WORDS,
    PROVIDERS: () => PROVIDERS,
    artRequest: () => artRequest,
    briefFor: () => briefFor,
    provider: () => provider,
    routeFor: () => routeFor,
    taskTitle: () => taskTitle
  });
  var COST_WORDS = { free: "Free", subscription: "Your ChatGPT plan", paid: "Paid per picture" };
  var PROVIDERS = [
    {
      id: "chatgpt_chat",
      label: "Kody's ChatGPT chat",
      cost: "subscription",
      on: true,
      turn: "chatgpt_chat",
      takes_refs: true,
      good_for: ["character sheets", "new poses", "gear and props"],
      note: "Kody pastes the brief into his own ChatGPT. Nothing is spent beyond his plan. Best for characters."
    },
    {
      id: "claude_code",
      label: "Claude draws it in code",
      cost: "free",
      on: true,
      turn: "claude",
      takes_refs: true,
      good_for: ["balls", "simple gear", "glows and effects", "recolours"],
      note: "Flat or simple shapes only. Not for characters."
    },
    {
      id: "openai_worker",
      label: "OpenAI API worker",
      cost: "paid",
      on: true,
      turn: "openai_worker",
      takes_refs: true,
      good_for: ["props", "simple sprites"],
      note: "Starts by itself and pays per picture, inside the monthly cap in the worker settings. Only Kody sends work to it."
    },
    {
      id: "fal",
      label: "fal.ai",
      cost: "paid",
      on: false,
      turn: null,
      takes_refs: true,
      good_for: ["image models", "video-to-frames"],
      note: "Off. Needs Kody's OK and an account. No code calls it."
    },
    {
      id: "pixellab",
      label: "PixelLab",
      cost: "paid",
      on: false,
      turn: null,
      takes_refs: true,
      good_for: ["pixel art animation"],
      note: "Off. Kody turned down paid art tools. No code calls it."
    }
  ];
  var provider = (id) => PROVIDERS.find((p) => p.id === id) ?? null;
  function routeFor(id, byKody = false) {
    const p = provider(id);
    if (!p) return { ok: false, turn: null, why: `No art maker called "${id}". Choose one of: ${PROVIDERS.map((x) => x.id).join(", ")}.` };
    if (!p.on) return { ok: false, turn: null, why: `${p.label} is off: ${p.note}` };
    if (p.cost === "paid" && !byKody) return { ok: true, turn: "spitz", why: `${p.label} costs money, so the task waits on Kody's turn. He hands it over only if he wants to spend.` };
    return { ok: true, turn: p.turn, why: `${p.label} (${COST_WORDS[p.cost]}).` };
  }
  var MAX_POSES = 64;
  var clean = (s, n = 300) => typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, n) : "";
  var slugish = (s) => clean(s, 40).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  function cellUse(d) {
    const use = /* @__PURE__ */ new Map();
    for (const s of d.sequences ?? []) (s.frames ?? []).forEach((f, i) => {
      if (f.excluded || !Number.isInteger(f.cell)) return;
      const tag = `${s.name} ${i + 1}${f.events?.length ? " \xB7 " + f.events.join(", ") : ""}${f.id === s.release ? " \xB7 release" : ""}`;
      use.set(f.cell, [...use.get(f.cell) ?? [], tag]);
    });
    return use;
  }
  var cellName = (used, cell) => used?.length ? used[0].split(" ")[0] + " " + used[0].split(" ")[1] : `cell ${cell + 1}`;
  function artRequest(d, sheet, ask, meta = {}) {
    if (!["redraw", "poses", "gear"].includes(ask?.what)) throw new Error("what is redraw (same poses, new art), poses (new poses for this character) or gear (one image to attach).");
    if (!provider(ask.provider)) throw new Error(routeFor(ask.provider).why);
    const fw = d.frameWidth, fh = d.frameHeight;
    const use = cellUse(d);
    let cells = [], cols = d.cols, rows = d.rows;
    if (ask.what === "redraw") {
      const n = d.cols * d.rows;
      for (let c = 0; c < n; c++) cells.push({ cell: c, name: cellName(use.get(c), c), used_in: use.get(c) ?? [], points: Object.keys(d.cells?.[c]?.points ?? {}) });
    } else if (ask.what === "poses") {
      const poses = (ask.poses ?? []).map((p) => ({ name: slugish(p.name), note: clean(p.note) })).filter((p) => p.name);
      if (!poses.length || poses.length > MAX_POSES) throw new Error(`poses: give 1 to ${MAX_POSES} pose names.`);
      cols = Math.min(d.cols, poses.length);
      rows = Math.ceil(poses.length / cols);
      cells = poses.map((p, i) => ({ cell: i, name: p.name, used_in: p.note ? [p.note] : [], points: [] }));
    } else {
      const g = ask.gear;
      if (!g || !slugish(g.name)) throw new Error('gear needs a name, e.g. { name: "football", point: "held_object" }.');
      if (!(d.pointTypes ?? []).some((t) => t.id === g.point)) throw new Error(`gear.point must be one of this animation's points: ${(d.pointTypes ?? []).map((t) => t.id).join(", ")}.`);
      cols = rows = 1;
    }
    const gear = ask.what === "gear" && ask.gear ? {
      name: slugish(ask.gear.name),
      point: ask.gear.point,
      size: Number.isInteger(ask.gear.size) && ask.gear.size >= 8 && ask.gear.size <= 1024 ? ask.gear.size : Math.round(Math.min(fw, fh) * 0.24),
      note: clean(ask.gear.note) || void 0
    } : null;
    const size = gear ? gear.size * 4 : 0;
    return {
      format: "spitz.artrequest",
      version: 1,
      what: ask.what,
      provider: ask.provider,
      from: { asset_id: sheet.id, sha256: sheet.sha256, character: meta.character ?? null, animation: meta.animation ?? null },
      frame: { width: fw, height: fh, ground_y: Number.isInteger(d.groundY) ? d.groundY : null, pivot: d.pivot ?? null },
      layout: gear ? { cols: 1, rows: 1, width: size, height: size } : { cols, rows, width: cols * fw, height: rows * fh },
      cells,
      gear,
      new_character: ask.what === "redraw" ? slugish(ask.character) || null : null,
      camera: clean(ask.camera) || "the same camera angle and facing as the reference sheet",
      look: clean(ask.look) || null,
      hands: clean(ask.hands) || null,
      notes: clean(ask.notes, 1e3) || null,
      returns: gear ? "One transparent PNG dropped on the task. Claude sets the grip and scale in Animation Studio." : "One transparent PNG sheet dropped on the task, exactly this layout. When Kody approves it, the animation is copied onto it (create_animation with the new asset_id and the same document)."
    };
  }
  function briefFor(r) {
    const p = provider(r.provider);
    const L = [];
    const who = r.from.character ? r.from.character.replace(/_/g, " ") : "the character";
    if (r.what === "gear") {
      const g = r.gear;
      L.push(`Draw one ${g.name.replace(/_/g, " ")} on its own, for Animation Studio. It is a separate image that follows ${who}'s ${g.point.replace(/_/g, " ")} in every frame, so it must not include any hand or body.`);
      L.push(`Canvas ${r.layout.width} x ${r.layout.height} px, fully transparent background, the object centred and filling about 80% of it. It is shown at about ${g.size} px wide in a ${r.frame.width} x ${r.frame.height} frame.`);
      L.push(`View: ${r.camera}. Match the reference sheet's style (asset ${r.from.asset_id}) so it looks like it belongs in the same picture.`);
      if (g.note) L.push(g.note);
    } else {
      const verb = r.what === "redraw" ? `Redraw this sprite sheet${r.new_character ? " as a new character, " + r.new_character.replace(/_/g, " ") + "," : " with new art for " + who + ","} keeping every pose, size and position the same` : `Draw ${r.cells.length} new pose${r.cells.length > 1 ? "s" : ""} for ${who}, matching the reference sheet`;
      L.push(`${verb}. Reference: Sprite Drop asset ${r.from.asset_id}.`);
      L.push(`Sheet: ${r.layout.width} x ${r.layout.height} px, ${r.layout.cols} column${r.layout.cols > 1 ? "s" : ""} x ${r.layout.rows} row${r.layout.rows > 1 ? "s" : ""} of ${r.frame.width} x ${r.frame.height} px cells, left to right then down. Fully transparent background, no grid lines, labels or shadows on the ground.`);
      if (r.frame.ground_y !== null) L.push(`In every cell the feet rest on the line ${r.frame.ground_y} px from the top of the cell${r.frame.pivot ? `, with the body centred near x ${r.frame.pivot.x}` : ""}. Same body size in every cell.`);
      L.push(`View: ${r.camera}.`);
      L.push(`Keep the look identical in every cell: same face, hair, outfit, colours and outline thickness.${r.hands ? " Hands: " + r.hands + "." : " Draw the same number of fingers on every hand."}`);
      L.push("Cells:");
      for (const c of r.cells) L.push(`${c.cell + 1}. ${c.name.replace(/_/g, " ")}${c.used_in.length > 1 || c.used_in[0] && c.used_in[0] !== c.name ? " (" + c.used_in.join("; ") + ")" : ""}`);
      if (r.what === "redraw" && r.cells.some((c) => c.points.includes("held_object")))
        L.push("Where a cell holds a ball or object, leave the hand open in the same spot and do not draw the object: it is a separate image placed by the game.");
    }
    if (r.look) L.push(`Style: ${r.look}.`);
    if (r.notes) L.push(r.notes);
    L.push(`Send back: ${r.returns}`);
    if (p && p.cost === "paid") L.push(`(This maker costs money per picture: ${p.label}. Only Kody starts it.)`);
    return L.join("\n");
  }
  var taskTitle = (r) => r.what === "gear" ? `Draw ${r.gear.name.replace(/_/g, " ")} to attach (${r.from.animation ?? "animation"})` : r.what === "poses" ? `New poses for ${r.from.character ?? "character"}: ${r.cells.map((c) => c.name).slice(0, 4).join(", ")}${r.cells.length > 4 ? "\u2026" : ""}` : `Redraw ${r.from.character ?? "character"} sheet, same poses (${r.from.animation ?? "animation"})`;
  return __toCommonJS(artplan_exports);
})();
