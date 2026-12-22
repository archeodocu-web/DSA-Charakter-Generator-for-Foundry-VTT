const ID = "dsa5-auto-character-generator";
const sheets = {npc:"dsa5.MerchantSheetDSA5", character:"dsa5.CharacterMerchantSheetDSA5"};
const allowed = ["equipment","consumable","rangeweapon","meleeweapon","armor","ammunition"];

const PRESETS = {
  weapons:{label:"Waffen",items:[["Dolch",5],["Kurzschwert",3],["Langschwert",2],["Kurzbogen",2],["Pfeil",30]]},
  armor:{label:"Rüstungen",items:[["Gambeson",3],["Lederrüstung",2],["Kettenhemd",1]]},
  provisions: { label: "Proviant", items: [["Proviantpaket", 6], ["Wasserschlauch", 4]] },
  household: { label: "Speisen und Waren", items: [["Proviantpaket", 3], ["Becher", 6], ["Essbesteck", 4], ["Krug", 2], ["Seife", 5]] },
  travel: { label: "Reisebedarf", items: [["Wasserschlauch", 4], ["Wolldecke", 3], ["Gürteltasche", 4], ["Lederrucksack", 2]] }
};
export function registerMerchantSettings() {
  game.settings.register(ID, "merchantPresets", {
    name:"Eigene Händler-Warensets (JSON)", scope:"world", config:true, type:String, default:"",
    hint:"Optionale Liste zusätzlicher Sets mit id, label und items als Paar aus Itemname und Menge."
  });
}
export function getMerchantPresets() {
  let custom = "";
  try { custom = game.settings?.get(ID, "merchantPresets") ?? ""; } catch {}
  const result = {...PRESETS};
  if (!custom.trim()) return result;
  const entries = JSON.parse(custom);
  if (!Array.isArray(entries)) throw new Error("Warensets müssen eine JSON-Liste sein.");
  for (const entry of entries) {
    if (!entry || ["auto","restore","cancel"].includes(entry.id) || !/^[a-z0-9-]+$/.test(entry.id ?? "") || typeof entry.label !== "string"
      || !Array.isArray(entry.items) || !entry.items.length
      || entry.items.some(i=>!Array.isArray(i) || typeof i[0] !== "string" || !i[0].trim()
        || !Number.isSafeInteger(i[1]) || i[1] < 1 || i[1] > 9999))
      throw new Error("Ungültiges Warenset. Erwartet werden id, label und items mit Name und Menge.");
    result[entry.id] = {label:entry.label, items:entry.items};
  }
  return result;
}
const esc = value => String(value).replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[c]));
const normalize = value => String(value).trim().toLocaleLowerCase("de");
const active = new Set();

// Curated suggestions, separate from the rules and from explicitly chosen sets.
const specialties = {
  mittelreich:{weapons:"Langschwert",travel:"Fackel",provisions:"Proviant für 1 Tag"},
  horasreich:{weapons:"Rapier",travel:"Papier",household:"Parfüm"},
  thorwal:{weapons:"Orknase",travel:"Kletterseil",household:"Holzschale"},
  bornland:{weapons:"Säbel",travel:"Wolldecke",household:"Holzschale"}
};

async function findSources(names, region) {
  const found = new Map(names.map(name => [normalize(name), []]));
  function add(name, type, uuid, source) {
    const list = found.get(normalize(name));
    if (list && uuid && allowed.includes(type) && !list.some(x => x.uuid === uuid))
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
  // Region mentions are suggestions and need the GM's review.
  if (region) {
    const term = normalize(region);
    for (const list of found.values()) {
      for (const entry of list) {
        try {
          const item = await fromUuid(entry.uuid);
          const text = normalize([item?.name, item?.system?.description?.value,
            item?.system?.source?.value].join(" ").replace(/<[^>]*>/g, " "));
          entry.regional = text.includes(term);
        } catch { entry.regional = false; }
      }
      list.sort((a,b)=>Number(!!b.regional)-Number(!!a.regional));
    }
  }
  return found;
}

export async function prepareStock(presetId, region, automatic=false) {
    const preset = structuredClone(getMerchantPresets()[presetId]);
    if (!preset) throw new Error("Warenset fehlt.");
    const extra = automatic && specialties[normalize(region)]?.[presetId];
    if (extra && !preset.items.some(([name])=>normalize(name)===normalize(extra))) preset.items.push([extra,1]);
    const sources = await findSources(preset.items.map(([name])=>name), region);
    const rows = preset.items.map(([name,quantity], index) => {
      const matches = sources.get(normalize(name)) ?? [];
      const regional = matches.filter(m=>m.regional);
      const preferred = regional.length === 1 ? regional[0].uuid : matches.length === 1 ? matches[0].uuid : "";
      const placeholder = matches.length === 0 ? "Nicht gefunden" : "Quelle auswählen";
      return `<div class="dsa5acg-merchant-row"><label>${esc(name)}
        <select name="source-${index}">
          <option value="" ${preferred ? "" : "selected"}>${placeholder}</option>
          ${matches.map(m=>`<option value="${esc(m.uuid)}" ${m.uuid === preferred ? "selected" : ""}>${esc(m.source)} · ${esc(m.uuid)}${m.regional ? " · Region im Text" : ""}</option>`).join("")}
        </select></label>
        <label>Menge<input name="quantity-${index}" type="number" min="1" max="9999" value="${quantity}" required></label></div>`;
    }).join("");
    const answer = await foundry.applications.api.DialogV2.wait({rejectClose:false,
      window:{title:"Warenquellen prüfen"},
      content:`<p>Wähle für jeden Eintrag die Quelle. Einträge ohne Auswahl werden ausgelassen.</p>
        ${region ? `<p>Region: ${esc(region)}. Texttreffer sind Vorschläge zur Prüfung.</p>` : ""}
        <div class="dsa5acg-merchant-list">${rows}</div>
        <label><input type="checkbox" name="limited"> Allen Spielern mindestens eingeschränkten Standardzugriff geben (individuelle Rechte bleiben erhalten)</label><p>Bestehende Gegenstände bleiben erhalten. Bereits vom Generator aus derselben Quelle ergänzte Waren werden übersprungen.</p>`,
      buttons:[
        {action:"apply", label:"Bestätigen", default:true, callback:(_e,b)=>({limited:b.form.elements.namedItem("limited").checked,rows:preset.items.map((_,i)=>({
          uuid:b.form.elements.namedItem(`source-${i}`).value,
          quantity:Number(b.form.elements.namedItem(`quantity-${i}`).value)
        }))})},
        {action:"cancel", label:"Abbrechen"}
      ]
    });
    const selection = answer?.rows;
    if (!Array.isArray(selection)) return null;
    if (selection.some(x=>!Number.isSafeInteger(x.quantity) || x.quantity < 1 || x.quantity > 9999))
      throw new Error("Ungültige Menge.");


    const items = new Map();
    for (const [index,{uuid,quantity}] of selection.entries()) {
      if (!uuid || items.has(uuid)) continue;
      const name = preset.items[index][0];
      if (!sources.get(normalize(name)).some(x=>x.uuid===uuid)) throw new Error("Unbekannte Quelle");
      const item = await fromUuid(uuid);
      if (item?.documentName !== "Item" || !allowed.includes(item.type) || normalize(item.name)!==normalize(name))
        throw new Error("Ware nicht mehr verfügbar – "+name);
      const data = item.toObject();
      for (const key of ["_id","folder","_stats","ownership"]) delete data[key];
      data.system.quantity = {...data.system.quantity,value:quantity};
      data.system.parent_id = "0";
      data.system.tradeLocked = false;
      if (data.system.worn) data.system.worn.value = false;
      data.flags ??= {};
      data.flags[ID] = {stockKey:presetId+"|"+uuid};
      items.set(uuid,data);
    }
    if (!items.size) throw new Error("Keine Waren ausgewählt. Bitte Warenset oder Kompendien prüfen.");
    return {items:[...items.values()], limited:answer.limited};
}

export async function applyStock(actor, plan) {
  const sheet = sheets[actor.type];
  if (!game.user.isGM || !sheet || actor.pack || actor.isToken || !actor.isOwner) throw new Error("Kein beschreibbarer Weltakteur.");
  const known = new Set(actor.items.map(i=>i.getFlag(ID,"stockKey")).filter(Boolean).map(k=>k.split("|").at(-1)));
  const additions = plan.items.filter(i=>!known.has(i.flags[ID].stockKey.split("|").at(-1)));
  const old = actor.getFlag("core","sheetClass");
  const mode = actor.system.merchant?.merchantType ?? "none";
  const changes = {"flags.core.sheetClass":sheet,"system.merchant.merchantType":"merchant"};
  if (plan.limited && !(actor.ownership?.default >= 1)) changes["ownership.default"]=1;
  if (actor.getFlag(ID,"merchantBackup")==null && (old!==sheet || mode!=="merchant"))
    changes[`flags.${ID}.merchantBackup`]={sheet:old??"",mode};
  const batch = foundry.utils?.randomID?.() ?? crypto.randomUUID();
  const docs = additions.map(data=>{const copy=structuredClone(data);copy.flags[ID].batch=batch;return copy;});
  if (actor.sheet?.rendered) await actor.sheet.close();
  try {
    if (docs.length) {
      const created = await actor.createEmbeddedDocuments("Item",docs,{render:false});
      if (created.length!==docs.length) throw new Error("Waren unvollständig.");
    }
    if (!await actor.update(changes)) throw new Error("Blattwechsel abgelehnt.");
  } catch (error) {
    const ids=actor.items.filter(i=>i.getFlag(ID,"batch")===batch).map(i=>i.id);
    if (ids.length) {
      await actor.deleteEmbeddedDocuments("Item",ids);
      if (actor.items.some(i=>ids.includes(i.id))) throw new Error("Waren konnten nicht vollständig zurückgenommen werden.");
    }
    throw error;
  }
  if (actor._sheet && typeof actor._sheet.setTradeFriend !== "function") actor._sheet = null;
  return additions.length;
}

export async function openMerchantSetup(builder) {
  const actor = builder.actor ?? builder.document;
  if (!game.user.isGM || !sheets[actor?.type] || actor.pack || actor.isToken || !actor.isOwner)
    throw new Error("Nur für Weltakteure der Spielleitung.");
  if (active.has(actor.uuid)) return;
  active.add(actor.uuid);
  try {
    const Dialog = foundry.applications.api.DialogV2;
    const presets = getMerchantPresets();
    const presetId = await Dialog.wait({rejectClose:false,
      window:{title:"Händler einrichten"},
      content:`<p>Händler für ${esc(actor.name)} einrichten. Vorhandene Charakterdaten bleiben erhalten.</p>
        <label>Warenset<select name="preset">${Object.entries(presets).map(([id,p]) =>
          `<option value="${id}">${esc(p.label)}</option>`).join("")}</select></label>`,
      buttons:[
        {action:"next", label:"Quellen prüfen", default:true, callback:(_e,b)=>b.form.elements.namedItem("preset").value},
        ...(actor.getFlag(ID,"merchantBackup") != null ?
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
      if (typeof actor.sheet?.setTradeFriend === "function" && backup.sheet !== sheets[actor.type]) actor._sheet = null;
      actor.sheet?.render(true);
      return;
    }
    if (!Object.hasOwn(presets,presetId)) return;
    const plan = await prepareStock(presetId);
    if (!plan) return;
    try {
      const count = await applyStock(actor,plan);
      ui.notifications.info(`Händler eingerichtet. ${count} Wareneinträge ergänzt.`);
    } finally { actor.sheet?.render(true); }
  } finally { active.delete(actor.uuid); }
}
