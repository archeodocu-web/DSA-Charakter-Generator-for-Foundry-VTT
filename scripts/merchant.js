const ID = "dsa5-auto-character-generator";
const SHEET = "dsa5.CharacterMerchantSheetDSA5";
const PRESETS = {
  provisions: { label: "Mittelreich · Proviant", items: [["Proviantpaket", 6], ["Wasserschlauch", 4]] },
  household: { label: "Mittelreich · Speisen und Waren", items: [["Proviantpaket", 3], ["Becher", 6], ["Essbesteck", 4], ["Krug", 2], ["Seife", 5]] },
  travel: { label: "Mittelreich · Reisebedarf", items: [["Wasserschlauch", 4], ["Wolldecke", 3], ["Gürteltasche", 4], ["Lederrucksack", 2]] }
};
const esc = value => String(value).replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[c]));
const normalize = value => String(value).trim().toLocaleLowerCase("de");
const active = new Set();

async function findSources(names) {
  const found = new Map(names.map(name => [normalize(name), []]));
  function add(name, type, uuid, source) {
    const list = found.get(normalize(name));
    if (list && uuid && ["equipment", "consumable"].includes(type) && !list.some(x => x.uuid === uuid))
      list.push({uuid, source});
  }
  for (const item of game.items.contents) add(item.name, item.type, item.uuid, "Welt");
  for (const pack of game.packs) {
    if (pack.documentName !== "Item" || !pack.visible) continue;
    try {
      const index = await pack.getIndex({fields:["name", "type"]});
      for (const entry of index) {
        const uuid = entry.uuid ?? `Compendium.${pack.collection}.Item.${entry._id}`;
        add(entry.name, entry.type, uuid, pack.title);
      }
    } catch (error) {
      console.warn(ID, "Kompendium konnte nicht gelesen werden", pack.collection, error);
    }
  }
  return found;
}

export async function openMerchantSetup(builder) {
  const actor = builder.actor ?? builder.document;
  if (!game.user.isGM || actor?.type !== "character" || actor.pack || !actor.isOwner)
    throw new Error("Nur die Spielleitung kann einen eigenen Welt-Charakter als Händler einrichten.");
  if (active.has(actor.uuid)) return;
  active.add(actor.uuid);
  try {
    const Dialog = foundry.applications.api.DialogV2;
    const presetId = await Dialog.wait({
      window:{title:"Händler einrichten"},
      content:`<p>Händler für ${esc(actor.name)} einrichten. Vorhandene Charakterdaten bleiben erhalten.</p>
        <label>Warenset<select name="preset">${Object.entries(PRESETS).map(([id,p]) =>
          `<option value="${id}">${esc(p.label)}</option>`).join("")}</select></label>`,
      buttons:[
        {action:"next", label:"Quellen prüfen", default:true, callback:(_e,b)=>b.form.elements.namedItem("preset").value},
        ...(actor.getFlag(ID,"merchantBackup") !== undefined ?
          [{action:"restore", label:"Vorheriges Blatt", callback:()=>"restore"}] : []),
        {action:"cancel", label:"Abbrechen"}
      ]
    });
    if (presetId === "restore") {
      const backup = actor.getFlag(ID,"merchantBackup");
      const oldSheet = actor.sheet;
      if (oldSheet?.rendered) await oldSheet.close();
      await actor.update({
        ...(backup.sheet ? {"flags.core.sheetClass":backup.sheet} : {"flags.core.-=sheetClass":null}),
        "system.merchant.merchantType":backup.mode,
        [`flags.${ID}.-=merchantBackup`]:null
      });
      if (typeof actor.sheet?.setTradeFriend === "function" && backup.sheet !== SHEET) actor._sheet = null;
      actor.sheet?.render(true);
      return;
    }
    if (!presetId || !PRESETS[presetId]) return;
    const preset = PRESETS[presetId];
    const sources = await findSources(preset.items.map(([name])=>name));
    const rows = preset.items.map(([name,quantity], index) => {
      const matches = sources.get(normalize(name)) ?? [];
      const placeholder = matches.length === 0 ? "Nicht gefunden" : "Quelle auswählen";
      return `<div class="dsa5acg-merchant-row"><label>${esc(name)}
        <select name="source-${index}">
          <option value="" ${matches.length === 1 ? "" : "selected"}>${placeholder}</option>
          ${matches.map(m=>`<option value="${esc(m.uuid)}" ${matches.length === 1 ? "selected" : ""}>${esc(m.source)} · ${esc(m.uuid)}</option>`).join("")}
        </select></label>
        <label>Menge<input name="quantity-${index}" type="number" min="1" max="9999" value="${quantity}" required></label></div>`;
    }).join("");
    const selection = await Dialog.wait({
      window:{title:"Warenquellen prüfen"},
      content:`<p>Wähle für jeden Eintrag die Quelle. Einträge ohne Auswahl werden ausgelassen.</p>
        <div class="dsa5acg-merchant-list">${rows}</div>
        <p>Bestehende Gegenstände bleiben erhalten. Bereits aus diesem Set ergänzte Waren werden übersprungen.</p>`,
      buttons:[
        {action:"apply", label:"Händler einrichten", default:true, callback:(_e,b)=>preset.items.map((_,i)=>({
          uuid:b.form.elements.namedItem(`source-${i}`).value,
          quantity:Number(b.form.elements.namedItem(`quantity-${i}`).value)
        }))},
        {action:"cancel", label:"Abbrechen"}
      ]
    });
    if (!Array.isArray(selection)) return;
    if (selection.some(x=>!Number.isSafeInteger(x.quantity) || x.quantity < 1 || x.quantity > 9999))
      throw new Error("Ungültige Menge.");
    if (!selection.some(x=>x.uuid)) throw new Error("Keine Warenquelle ausgewählt.");
    const existing = new Set(actor.items.map(i=>i.getFlag(ID,"stockKey")).filter(Boolean));
    const additions = [];
    for (const {uuid,quantity} of selection) {
      if (!uuid) continue;
      const key = `${presetId}|${uuid}`;
      if (existing.has(key)) continue;
      const item = await fromUuid(uuid);
      if (item?.documentName !== "Item" || !["equipment","consumable"].includes(item.type))
        throw new Error(`Item nicht verfügbar: ${uuid}`);
      const data = item.toObject();
      delete data._id; delete data.folder; delete data._stats; delete data.ownership;
      data.system.quantity = {...(data.system.quantity ?? {}), value:quantity};
      data.flags ??= {};
      data.flags[ID] = {...(data.flags[ID] ?? {}), stockKey:key};
      additions.push(data);
      existing.add(key);
    }
    const currentSheet = actor.getFlag("core","sheetClass");
    const currentMode = actor.system.merchant?.merchantType ?? "none";
    const changes = {"flags.core.sheetClass":SHEET, "system.merchant.merchantType":"merchant"};
    if (actor.getFlag(ID,"merchantBackup") === undefined && (currentSheet !== SHEET || currentMode !== "merchant"))
      changes[`flags.${ID}.merchantBackup`] = {sheet:currentSheet ?? "", mode:currentMode};
    if (additions.length) await actor.createEmbeddedDocuments("Item", additions, {render:false});
    const oldSheet = actor.sheet;
    if (oldSheet?.rendered) await oldSheet.close();
    await actor.update(changes);
    // Matches the stale-sheet handling in DSA5's MerchantModeHelper.
    if (typeof actor.sheet?.setTradeFriend !== "function") actor._sheet = null;
    ui.notifications.info(`Händler eingerichtet. ${additions.length} Wareneinträge ergänzt.`);
    actor.sheet?.render(true);
  } finally { active.delete(actor.uuid); }
}
