import { getMerchantPresets, openMerchantSetup } from "./merchant.js";

const TYPES = {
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
  return careers.filter(c => roleOf(c) === "mundane" && merchantName(c.name))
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
  const form = await Dialog.wait({
    window:{title:"Neuen Händler generieren"},
    content:`<div class="dsa5acg-merchant-form">
      <label>Name <input name="name" placeholder="Optional"></label>
      <label>Region <input name="region" value="Mittelreich" required></label>
      <label>Händlerart <select name="type">${Object.entries(TYPES).map(([id,t])=>
        `<option value="${id}">${esc(t.label)}</option>`).join("")}</select></label>
      <label>Warenset <select name="goods"><option value="auto">Passend zur Händlerart</option>
        ${Object.entries(goods).map(([id,set])=>`<option value="${esc(id)}">${esc(set.label)}</option>`).join("")}</select></label>
      <label>Abenteuerpunkte <input name="ap" type="number" min="900" max="100000" value="1100" required></label>
      <p>Es wird ein neuer Charakter angelegt. Im nächsten Schritt prüfst du die DSA5-Auswahl.</p></div>`,
    buttons:[
      {action:"next",label:"Auswahl prüfen",default:true,callback:(_e,b)=>{
        const get = n=>b.form.elements.namedItem(n).value;
        return {name:get("name").trim(),region:get("region").trim(),type:get("type"),
          goods:get("goods"),ap:Number(get("ap"))};
      }},
      {action:"cancel",label:"Abbrechen"}
    ]
  });
  if (!form) return;
  if (!form.region || !TYPES[form.type] || !Number.isSafeInteger(form.ap) || form.ap < 900 || form.ap > 100000)
    throw new Error("Bitte Region und gültiges AP-Budget angeben.");
  const [species, cultures, careers] = await Promise.all([
    loadItems("species"), loadItems("culture"), loadItems("career")
  ]);
  const merchants = rankMerchantCareers(careers, form.type, roleOf);
  if (!species.length || !cultures.length || !merchants.length)
    throw new Error("Spezies, Kulturen oder passende Händlerprofessionen fehlen in der geladenen DSA5-Bibliothek.");
  const region = plain(form.region);
  const matchesRegion = c=>plain(c.name).includes(region) || plain(c.system?.description?.value).includes(region);
  const suggested = cultures.filter(matchesRegion);
  const other = cultures.filter(c=>!matchesRegion(c));
  const cultureList = [...suggested, ...other];
  const human = species.find(s=>/^mensch$/i.test(s.name));
  const selected = await Dialog.wait({
    window:{title:"Händlerdaten auswählen"},
    content:`<div class="dsa5acg-merchant-form">
      <p>Region: ${esc(form.region)}. Kulturvorschläge beruhen auf einem Texttreffer.</p>
      <label>Spezies <select name="species" required>${options(species,human?.uuid,sourceLabel,"Bitte wählen")}</select></label>
      <label>Kultur <select name="culture" required>${options(cultureList,suggested[0]?.uuid,sourceLabel,"Bitte wählen")}</select></label>
      <label>Profession <select name="career" required>${options(merchants,merchants[0]?.uuid,sourceLabel,"Bitte wählen")}</select></label>
      <p>Die vorgeschlagene Profession wird nach Namen priorisiert. Bitte Voraussetzungen und Kultur prüfen.</p></div>`,
    buttons:[
      {action:"create",label:"Händler generieren",default:true,callback:(_e,b)=>{
        const get = n=>b.form.elements.namedItem(n).value;
        return {species:get("species"),culture:get("culture"),career:get("career")};
      }},
      {action:"cancel",label:"Abbrechen"}
    ]
  });
  if (!selected) return;
  if (!species.some(d=>d.uuid===selected.species) || !cultures.some(d=>d.uuid===selected.culture)
      || !merchants.some(d=>d.uuid===selected.career))
    throw new Error("Bitte gültige Spezies, Kultur und Profession auswählen.");
  const preset = form.goods === "auto" ? TYPES[form.type].goods : form.goods;
  if (!Object.hasOwn(goods,preset)) throw new Error("Unbekanntes Warenset.");
  const actor = await Actor.create({name:form.name || `Händler aus ${form.region}`,type:"character"});
  if (!actor) throw new Error("Der Charakter konnte nicht angelegt werden.");
  const success = await generateCharacter({actor}, {
    targetAP:form.ap, speciesUuid:selected.species, cultureUuid:selected.culture,
    careerUuid:selected.career, characterPath:"merchant", characterName:actor.name,
    concept:"", selectionStyle:"concept"
  });
  if (!success) {
    ui.notifications.warn(`Der neue Charakter „${actor.name}“ bleibt zur Prüfung erhalten.`);
    actor.sheet?.render(true);
    return;
  }
  try {
    await openMerchantSetup({actor}, preset, form.region);
  } catch (error) {
    ui.notifications.warn(`„${actor.name}“ wurde erstellt. Die Waren konnten noch nicht eingerichtet werden.`);
    throw error;
  } finally {
    // Keep the new character available even if stock setup is cancelled.
    actor.sheet?.render(true);
  }
}
