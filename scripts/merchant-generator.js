import { getMerchantPresets, prepareStock, applyStock } from "./merchant.js";

const TYPES = {
  weapons:{label:"Waffenhändler",goods:"weapons",hint:"waffen|schmied"},
  armor:{label:"Rüstungshändler",goods:"armor",hint:"rüstung|schmied"},
  general: {label:"Allgemeiner Händler", goods:"household", hint:""},
  provisions: {label:"Proviant und Versorgung", goods:"provisions", hint:"proviant|lebensmittel|nahrung|speise"},
  household: {label:"Haushaltswaren", goods:"household", hint:"krämer|haushalt|waren"},
  travel: {label:"Reisebedarf", goods:"travel", hint:"reise|fernhandel|karawan"}
};
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[c]));
const plain = value => String(value ?? "").replace(/<[^>]*>/g, " ").toLocaleLowerCase("de");
const merchantName = name => /händler|händlerin|kaufmann|kauffrau|krämer|krämerin|handelsreisend|warenhändler/i.test(name);

export function rankMerchantCareers(careers, type, roleOf) {
  const hint = TYPES[type]?.hint;
  const pattern = hint ? new RegExp(hint, "i") : null;
  return careers.filter(c => roleOf(c) === "mundane" && (merchantName(c.name) || /\bhandel\b/i.test(plain(c.system?.skills?.value))))
    .sort((a,b) => Number(!!pattern?.test(b.name)) - Number(!!pattern?.test(a.name))
      || a.name.localeCompare(b.name, "de"));
}

function options(documents, selected, sourceLabel, placeholder) {
  return `<option value="">${esc(placeholder)}</option>` + documents.map(d =>
    `<option value="${esc(d.uuid)}" ${d.uuid === selected ? "selected" : ""}>${esc(d.name)} · ${esc(sourceLabel(d))}</option>`).join("");
}

export async function openMerchantGenerator({loadItems, generateCharacter, roleOf, sourceLabel}) {
  if (!game.user.isGM || game.system.id !== "dsa5") return;
  const Dialog = foundry.applications.api.DialogV2;
  const goods = getMerchantPresets();
  const form = await Dialog.wait({rejectClose:false,
    window:{title:"Neuen Händler generieren"},
    content:`<div class="dsa5acg-merchant-form">
      <label>Figur<select name="kind"><option value="npc">NSC</option><option value="character">Spielercharakter</option></select></label>
      <label>Name <input name="name" placeholder="Optional"></label>
      <label>Region <input name="region" value="Mittelreich" list="acg-regions" required></label>
      <datalist id="acg-regions"><option value="Mittelreich"><option value="Horasreich"><option value="Thorwal"><option value="Bornland"></datalist>
      <label>Händlerart <select name="type">${Object.entries(TYPES).map(([id,t])=>
        `<option value="${id}" ${id==="general"?"selected":""}>${esc(t.label)}</option>`).join("")}</select></label>
      <label>Warenset <select name="goods"><option value="auto">Passend zur Händlerart</option>
        ${Object.entries(goods).map(([id,set])=>`<option value="${esc(id)}">${esc(set.label)}</option>`).join("")}</select></label>
      <label>Abenteuerpunkte <input name="ap" type="number" min="900" max="100000" value="1100" required></label>
      <p>Du prüfst zuerst Charakter und Waren. Erst die letzte Bestätigung legt den Händler an.</p></div>`,
    buttons:[
      {action:"next",label:"Auswahl prüfen",default:true,callback:(_e,b)=>{
        const get = n=>b.form.elements.namedItem(n).value;
        return {kind:get("kind"),name:get("name").trim(),region:get("region").trim(),type:get("type"),
          goods:get("goods"),ap:Number(get("ap"))};
      }},
      {action:"cancel",label:"Abbrechen"}
    ]
  });
  if (!form || form==="cancel") return;
  if (!form.region || !TYPES[form.type] || !Number.isSafeInteger(form.ap) || form.ap < 900 || form.ap > 100000)
    throw new Error("Bitte Region und gültiges AP-Budget angeben.");
  const [species, cultures, careers] = await Promise.all([
    loadItems("species"), loadItems("culture"), loadItems("career")
  ]);
  const preferred = rankMerchantCareers(careers, form.type, roleOf);
  const merchants = [...preferred,...careers.filter(c=>roleOf(c)==="mundane" && !preferred.includes(c))];
  if (!species.length || !cultures.length || !merchants.length)
    throw new Error("Spezies, Kulturen oder passende Händlerprofessionen fehlen in der geladenen DSA5-Bibliothek.");
  const region = plain(form.region);
  const aliases = {mittelreich:/mittelreich|mittelreichisch|garetien|weiden|albernia|nordmarken/,horasreich:/horasreich|horasier|liebliches feld/,thorwal:/thorwal/,bornland:/bornland|bornländ/};
  const regional = Object.hasOwn(aliases,region) ? aliases[region] : null;
  const matchesRegion = c=>regional?.test(plain(c.name)) || plain(c.name).includes(region) || plain(c.system?.description?.value).includes(region);
  const suggested = cultures.filter(matchesRegion);
  const other = cultures.filter(c=>!matchesRegion(c));
  const cultureList = [...suggested, ...other];
  const human = species.find(s=>/^mensch$/i.test(s.name));
  const selected = await Dialog.wait({rejectClose:false,
    window:{title:"Händlerdaten auswählen"},
    content:`<div class="dsa5acg-merchant-form">
      <p>Region ${esc(form.region)}. Kulturvorschläge beruhen auf einem Namens- oder Texttreffer.</p>
      <label>Spezies <select name="species" required>${options(species,human?.uuid,sourceLabel,"Bitte wählen")}</select></label>
      <label>Kultur <select name="culture" required>${options(cultureList,suggested[0]?.uuid,sourceLabel,"Bitte wählen")}</select></label>
      <label>Profession <select name="career" required>${options(merchants,preferred[0]?.uuid,sourceLabel,"Bitte wählen")}</select></label>
      <p>Vorschläge nutzen Beruf und Talent Handel. Andere profane Berufe sind manuell wählbar. Bitte Voraussetzungen und Kultur prüfen.</p></div>`,
    buttons:[
      {action:"create",label:"Waren prüfen",default:true,callback:(_e,b)=>{
        const get = n=>b.form.elements.namedItem(n).value;
        return {species:get("species"),culture:get("culture"),career:get("career")};
      }},
      {action:"cancel",label:"Abbrechen"}
    ]
  });
  if (!selected || selected==="cancel") return;
  if (!species.some(d=>d.uuid===selected.species) || !cultures.some(d=>d.uuid===selected.culture)
      || !merchants.some(d=>d.uuid===selected.career))
    throw new Error("Bitte gültige Spezies, Kultur und Profession auswählen.");
  const preset = form.goods === "auto" ? TYPES[form.type].goods : form.goods;
  if (!Object.hasOwn(goods,preset)) throw new Error("Unbekanntes Warenset.");
  const plan = await prepareStock(preset,form.region,form.goods==="auto");
  if (!plan) return;
  const kind = form.kind ?? "npc";
  if (!["npc","character"].includes(kind)) throw new Error("Unbekannter Akteurtyp.");
  const name = form.name || `Händler aus ${form.region}`;
  // The core wizards account for AP on characters. Only the new draft is ever reset.
  const draft = await Actor.create({name,type:"character",ownership:{default:0}},{renderSheet:false});
  if (!draft) throw new Error("Anlegen abgelehnt.");
  let target = draft, finished = false;
  try {
    const ok = await generateCharacter({actor:draft}, {
      freshMerchant:true, targetAP:form.ap, speciesUuid:selected.species, cultureUuid:selected.culture,
      careerUuid:selected.career, characterPath:"merchant", characterName:name,
      concept:"", selectionStyle:"concept"
    });
    if (!ok) throw new Error("DSA5-Charaktererstellung fehlgeschlagen.");
    if (kind==="npc") {
      const {system,items,effects,img,flags} = draft.toObject();
      target = await Actor.create({name,type:"npc",system,items,effects,img,
        flags:{"dsa5-auto-character-generator":flags?.["dsa5-auto-character-generator"]??{}},
        ownership:{default:0}}, {renderSheet:false,keepEmbeddedIds:true});
      if (!target) throw new Error("NSC konnte nicht angelegt werden.");
    }
    await target.setFlag("dsa5-auto-character-generator","merchantProfile",
      {region:form.region,trade:form.type,preset,ap:form.ap});
    await applyStock(target,plan);
    finished=true;
  } finally {
    for (const doc of new Set([draft,target])) {
      if (!doc || (finished && doc===target)) continue;
      try {
        await doc.delete();
        if (game.actors?.has(doc.id)) throw new Error("Löschen abgelehnt");
      } catch (error) {
        console.error(error);
        ui.notifications.warn(`Entwurf „${doc.name}“ (${doc.id}) konnte nicht entfernt werden.`);
      }
    }
  }
  ui.notifications.info(`Händler „${target.name}“ erstellt.`);
  target.sheet?.render(true);
}
