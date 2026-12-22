import { openMerchantSetup, registerMerchantSettings } from "./merchant.js";
import { openMerchantGenerator } from "./merchant-generator.js";

const MODULE_ID = "dsa5-auto-character-generator";
const MODULE_VERSION = "0.6.1";
const BUTTON_CLASS = "dsa5acg-launch-button";

const PATH_LABELS = {
  auto: "Automatisch passend zur Beschreibung",
  profane: "Profan – allgemeiner Beruf",
  fighter: "Kämpfer",
  hunter: "Jäger / Wildnis",
  merchant: "Händler",
  artisan: "Handwerker",
  clerical: "Geweihter",
  magical: "Magisch – Zauberer",
};

let dynamicItemCache = new Map();

Hooks.once("init", registerMerchantSettings);
Hooks.once("ready", () => {
  if (game.system.id !== "dsa5") return;
  Hooks.on("renderApplicationV2", onRenderApplication);
  const manifest = game.modules.get(MODULE_ID);
  const manifestVersion = manifest?.version ?? manifest?.manifest?.version ?? "unbekannt";
  console.info(`${MODULE_ID} | Skript ${MODULE_VERSION} geladen | Manifest ${manifestVersion} | Pfad ${manifest?.path ?? "unbekannt"}`);
  if (manifestVersion !== "unbekannt" && manifestVersion !== MODULE_VERSION) {
    console.error(`${MODULE_ID} | Versionsabweichung: Skript ${MODULE_VERSION}, Manifest ${manifestVersion}. Bitte Modulordner vollständig ersetzen.`);
  }
});

Hooks.on("getHeaderControlsApplicationV2", (app, controls) => {
  const actor = app.actor ?? app.document;
  if (game.system.id !== "dsa5" || !game.user.isGM || !["npc","character"].includes(actor?.type) || actor.pack || actor.isToken || actor.documentName !== "Actor") return;
  if (controls.some(control => control.action === "dsa5acgMerchant")) return;
  controls.push({
    action: "dsa5acgMerchant", icon: "fas fa-store", label: "Händler einrichten",
    onClick: () => openMerchantSetup(app).catch(error => {
      console.error(MODULE_ID, error);
      ui.notifications.error(error.message || String(error));
    })
  });
});

function onRenderApplication(app) {
  const root = asHTMLElement(app.element);
  if (!root?.classList?.contains("DSACharBuilder")) return;
  if ((app.currentView || "chargen") !== "chargen") return;

  const panel = root.querySelector(".chargen-start-panel");
  if (!panel || panel.parentElement?.querySelector(`.${BUTTON_CLASS}`)) return;

  const wrapper = document.createElement("section");
  wrapper.className = "dsa-card-panel dsa5acg-panel dsap-3";

  const copy = document.createElement("div");
  copy.className = "dsa5acg-copy";
  const title = document.createElement("h3");
  title.textContent = "Zusätzliche Heldenerschaffung";
  const description = document.createElement("p");
  description.textContent = "Erzeuge einen Helden aus den Spezies-, Kultur- und Professionsdaten deiner installierten DSA5-Module.";
  copy.append(title, description);

  const actions = document.createElement("div");
  actions.className = "dsa5acg-actions";

  const autoButton = document.createElement("button");
  autoButton.type = "button";
  autoButton.className = `button ${BUTTON_CLASS} dsa5acg-auto-button`;
  autoButton.innerHTML = '<i class="fas fa-dice"></i><span>Held automatisch generieren</span>';
  autoButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    void openGeneratorDialog(app, "auto");
  });

  const questionnaireButton = document.createElement("button");
  questionnaireButton.type = "button";
  questionnaireButton.className = "button dsa5acg-questionnaire-button";
  questionnaireButton.innerHTML = '<i class="fas fa-clipboard-list"></i><span>Fragebogen ausfüllen</span>';
  questionnaireButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    void openGeneratorDialog(app, "questionnaire");
  });

  const merchantButton = document.createElement("button");
  merchantButton.type = "button";
  merchantButton.className = "button dsa5acg-merchant-button";
  merchantButton.innerHTML = '<i class="fas fa-store"></i><span>Händler generieren</span>';
  merchantButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    dynamicItemCache.clear();
    merchantButton.disabled = true;
    void openMerchantGenerator({
      loadItems:getItemChoiceDocuments, generateCharacter, roleOf:getCareerRole, sourceLabel:getSourceLabel
    }).catch((error) => {
      console.error(MODULE_ID, error);
      ui.notifications.error(error.message || String(error));
    }).finally(() => { merchantButton.disabled = false; });
  });
  actions.append(autoButton, questionnaireButton);
  if (game.user.isGM) actions.append(merchantButton);
  wrapper.append(copy, actions);
  panel.parentElement?.insertBefore(wrapper, panel);
}

function asHTMLElement(element) {
  if (element instanceof HTMLElement) return element;
  if (element?.[0] instanceof HTMLElement) return element[0];
  return null;
}

async function openGeneratorDialog(builder, mode = "auto") {
  const actor = builder.actor ?? builder.document;
  if (!actor || actor.type !== "character") {
    ui.notifications.error("Der Generator kann nur im DSA5-Charakterbogen verwendet werden.");
    return;
  }
  if (actor.isOwner === false) {
    ui.notifications.error("Du hast keine Berechtigung, diesen Charakter zu verändern.");
    return;
  }

  try {
    dynamicItemCache.clear();
    const [species, cultures, careers] = await Promise.all([
      getItemChoiceDocuments("species"),
      getItemChoiceDocuments("culture"),
      getItemChoiceDocuments("career"),
    ]);
    if (!species.length || !cultures.length || !careers.length) {
      throw new Error(`Die DSA5-Itembibliothek ist unvollständig (Spezies: ${species.length}, Kulturen: ${cultures.length}, Professionen: ${careers.length}). Prüfe, ob DSA5-Core und die Erweiterungsmodule vollständig geladen sind.`);
    }

    const apOptions = getAPOptions();
    const currentAP = Number(actor.system?.details?.experience?.total ?? 0);
    const defaultAP = currentAP > 0 ? currentAP : (apOptions.includes(1100) ? 1100 : (apOptions[0] ?? 1100));
    console.info(`${MODULE_ID} | Daten geladen`, {
      species: species.length,
      cultures: cultures.length,
      careers: careers.length,
      wizardAPI: {
        species: typeof game.dsa5?.wizards?.SpeciesWizard,
        culture: typeof game.dsa5?.wizards?.CultureWizard,
        career: typeof game.dsa5?.wizards?.CareerWizard,
      },
    });
    const app = new DSA5ACGQuestionnaireApp(builder, mode, { species, cultures, careers, apOptions, defaultAP });
    await app.render({ force: true });
  } catch (error) {
    console.error(`${MODULE_ID} | Fragebogen konnte nicht geöffnet werden`, error);
    ui.notifications.error(`Der Fragebogen konnte nicht geöffnet werden: ${error.message || error}`);
  }
}

class DSA5ACGQuestionnaireApp extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    classes: ["dsa5acg-app"],
    window: { title: "DSA5 – Heldenfragebogen", resizable: true },
    position: { width: 660 },
    actions: {
      next: this.nextAction,
      back: this.backAction,
      finish: this.finishAction,
    },
  };

  constructor(builder, mode, lists) {
    const title = mode === "questionnaire" ? "DSA5 – Heldenfragebogen" : "DSA5 – Held automatisch generieren";
    super({ window: { title, resizable: true }, position: { width: 660 } });
    this.builder = builder;
    this.mode = mode;
    this.lists = lists;
    this.step = 0;
    this.formData = {
      targetAP: lists.defaultAP,
      speciesUuid: "any",
      cultureUuid: "any",
      characterPath: "",
      careerUuid: "any",
      careerSearch: "",
      characterName: builder.actor?.name ?? builder.document?.name ?? "",
      concept: "",
      selectionStyle: "concept",
      replaceExisting: false,
    };
  }

  async _renderHTML() {
    const wrapper = document.createElement("div");
    wrapper.className = "dsa5acg-one-window";
    wrapper.innerHTML = renderQuestionnaireMarkup(this);
    return wrapper;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    if (this.step !== 1) return;
    const root = asHTMLElement(this.element);
    if (root) attachCareerSearch(root);
  }

  readCurrentPage(validate = true) {
    const root = asHTMLElement(this.element);
    if (!root) return false;
    const value = (name) => root.querySelector(`[name="${name}"]`)?.value;
    const checked = (name) => !!root.querySelector(`[name="${name}"]`)?.checked;

    if (this.step === 0) {
      const targetAP = Number(value("targetAP"));
      if (validate && (!Number.isFinite(targetAP) || targetAP < 900)) {
        ui.notifications.warn("Bitte gib mindestens 900 Abenteuerpunkte ein.");
        return false;
      }
      const characterPath = value("characterPath");
      if (validate && !characterPath) {
        ui.notifications.warn("Bitte wähle eine Charakterart aus.");
        return false;
      }
      this.formData.targetAP = targetAP;
      this.formData.speciesUuid = value("speciesUuid") || "any";
      this.formData.cultureUuid = value("cultureUuid") || "any";
      this.formData.characterPath = characterPath;
      return true;
    }

    if (this.step === 1) {
      this.formData.careerUuid = value("careerUuid") || "any";
      this.formData.careerSearch = value("careerSearch") || "";
      return true;
    }

    if (this.step === 2) {
      this.formData.characterName = value("characterName")?.trim() || "";
      this.formData.concept = value("concept")?.trim() || "";
      this.formData.selectionStyle = value("selectionStyle") || "concept";
      this.formData.replaceExisting = checked("replaceExisting");
      if (validate && !this.formData.replaceExisting) {
        ui.notifications.warn("Bitte bestätige, dass der aktuelle Charakterbogen ersetzt werden darf.");
        return false;
      }
      return true;
    }
    return false;
  }

  static async nextAction(event) {
    event.preventDefault();
    if (!this.readCurrentPage()) return;
    this.step = Math.min(2, this.step + 1);
    await this.render();
  }

  static async backAction(event) {
    event.preventDefault();
    this.readCurrentPage(false);
    this.step = Math.max(0, this.step - 1);
    await this.render();
  }

  static async finishAction(event, target) {
    event.preventDefault();
    if (!this.readCurrentPage()) return;
    const options = buildGenerationOptions(this.formData);
    if (!options) return;
    const button = target ?? event.currentTarget;
    if (button) button.disabled = true;
    try {
      const succeeded = await generateCharacter(this.builder, options);
      if (succeeded) await this.close();
    } finally {
      if (button?.isConnected) button.disabled = false;
    }
  }
}

function renderQuestionnaireMarkup(app) {
  const state = app.formData;
  const step = app.step;
  const apOptions = [...new Set([app.lists.defaultAP, ...app.lists.apOptions])].sort((a, b) => a - b);
  const progress = `<div class="dsa5acg-progressbar"><span style="width:${((step + 1) / 3) * 100}%"></span></div>`;
  let body = "";

  if (step === 0) {
    const speciesOptions = buildDocumentOptions(app.lists.species, state.speciesUuid, "Zufällige Spezies");
    const cultureOptions = buildDocumentOptions(app.lists.cultures, state.cultureUuid, "Zufällige Kultur");
    body = `
      <h2>1. Grunddaten</h2>
      <p class="dsa5acg-intro">Lege die Eckdaten deines Helden fest. Die Listen stammen aus den geladenen DSA5-Modulen und werden nicht anhand fester Spezies- oder Kulturnamen gefüllt.</p>
      <div class="form-group">
        <label>Wie viele Abenteuerpunkte (AP) soll der Held haben?</label>
        <input type="number" name="targetAP" min="900" max="100000" step="50" value="${escapeHtml(state.targetAP)}" list="dsa5acg-ap-list" required />
        <datalist id="dsa5acg-ap-list">${apOptions.map((ap) => `<option value="${ap}"></option>`).join("")}</datalist>
        <p class="hint">Übliche Stufen: ${apOptions.map(formatAP).join(", ")}. Du kannst einen eigenen Wert eingeben.</p>
      </div>
      <div class="form-group">
        <label>Welche Spezies soll dein Held sein?</label>
        <select name="speciesUuid">${speciesOptions}</select>
      </div>
      <div class="form-group">
        <label>Aus welcher Kultur soll dein Held stammen?</label>
        <select name="cultureUuid">${cultureOptions}</select>
      </div>
      <div class="form-group">
        <label>Welche Art Held möchtest du erschaffen?</label>
        <select name="characterPath" required>
          <option value="" ${state.characterPath ? "" : "selected"}>Bitte Charakterart auswählen</option>
          ${Object.entries(PATH_LABELS).map(([value, label]) => `<option value="${escapeHtml(value)}" ${state.characterPath === value ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}
        </select>
      </div>`;
  } else if (step === 1) {
    const careerChoices = filterCareersForPath(app.lists.careers, state.characterPath);
    const careerOptions = buildDocumentOptions(careerChoices.items, state.careerUuid, "Automatisch passende Profession auswählen");
    const filterLabel = careerChoices.note || `${careerChoices.items.length} Professionen aus den geladenen DSA5-Daten gefunden.`;
    body = `
      <h2>2. Profession und Tradition</h2>
      <p class="dsa5acg-intro">Wähle eine konkrete DSA5-Profession oder lasse eine passende Profession auswählen. Die Professionen einschließlich ihrer Traditionen werden aus allen verfügbaren DSA5-Item-Kompendien geladen.</p>
      <div class="form-group dsa5acg-career-search-group">
        <label for="dsa5acg-career-search">Profession suchen</label>
        <input id="dsa5acg-career-search" type="search" name="careerSearch" value="${escapeHtml(state.careerSearch || "")}" placeholder="z. B. Waldläufer, Gildenmagier, Rondra …" autocomplete="off" />
        <p class="hint" data-career-count>${careerChoices.items.length} Professionen verfügbar. Suche nach Name oder Modulquelle.</p>
      </div>
      <div class="form-group">
        <label for="dsa5acg-career-select">Welche Profession soll dein Held haben?</label>
        <select id="dsa5acg-career-select" name="careerUuid">${careerOptions}</select>
        <p class="hint">${escapeHtml(filterLabel)}</p>
      </div>
      <p class="hint">Quelle, falls vorhanden, steht direkt hinter dem Namen. Erweiterungsmodule können hier zusätzliche Professionen bereitstellen. Bei Geweihten und Zauberern kommen Tradition, Liturgien, Zauber und Sonderfertigkeiten aus dem jeweiligen DSA5-Professionseintrag.</p>`;
  } else {
    body = `
      <h2>3. Persönliche Vorgaben</h2>
      <p class="dsa5acg-intro">Gib deinem Helden einen Namen und beschreibe kurz seine Persönlichkeit, Herkunft oder Ausrichtung.</p>
      <div class="form-group">
        <label>Wie soll dein Held heißen? (optional)</label>
        <input type="text" name="characterName" value="${escapeHtml(state.characterName)}" placeholder="Name des Helden" />
      </div>
      <div class="form-group">
        <label>Was sollte man über den Helden wissen?</label>
        <textarea name="concept" rows="4" placeholder="Zum Beispiel: pflichtbewusst, aus dem Norden, mutig, eher zurückhaltend, guter Heiler …">${escapeHtml(state.concept)}</textarea>
      </div>
      <div class="form-group">
        <label>Wie stark soll der Zufall mitentscheiden?</label>
        <select name="selectionStyle">
          <option value="concept" ${state.selectionStyle === "concept" ? "selected" : ""}>Meine Vorgaben stärker berücksichtigen</option>
          <option value="random" ${state.selectionStyle === "random" ? "selected" : ""}>Mehr Zufall</option>
        </select>
      </div>
      <label class="dsa5acg-confirm-prompt">
        <input type="checkbox" name="replaceExisting" value="yes" ${state.replaceExisting ? "checked" : ""} required />
        <span>Ich bestätige, dass der aktuelle Charakterbogen durch den generierten Helden ersetzt werden darf.</span>
      </label>`;
  }

  const footer = `
    <div class="dsa5acg-wizard-nav">
      <button type="button" class="button" data-action="back" ${step === 0 ? "disabled" : ""}><i class="fas fa-arrow-left"></i> Zurück</button>
      <span class="dsa5acg-progress-label">Schritt ${step + 1} von 3</span>
      ${step < 2
        ? `<button type="button" class="button dsa5acg-primary" data-action="next">Weiter <i class="fas fa-arrow-right"></i></button>`
        : `<button type="button" class="button dsa5acg-primary" data-action="finish"><i class="fas fa-dice"></i> Held generieren</button>`}
    </div>`;

  return `<div class="dsa5acg-prompt-page">${progress}${body}${footer}</div>`;
}

function attachCareerSearch(root) {
  const search = root.querySelector('[name="careerSearch"]');
  const select = root.querySelector('[name="careerUuid"]');
  const count = root.querySelector('[data-career-count]');
  if (!search || !select || search.dataset.bound === "true") return;

  // Keep the full set in memory while the visible native select is filtered.
  // Rebuilding options avoids browser differences around <option hidden>.
  const allOptions = Array.from(select.options).map((option) => ({
    value: option.value,
    label: option.textContent || option.label || "",
    selected: option.selected,
  }));
  const total = allOptions.filter((option) => option.value !== "any").length;

  const applyFilter = () => {
    const previousValue = select.value;
    const query = normalize(search.value);
    const matching = allOptions.filter((option) =>
      option.value === "any" || !query || normalize(option.label).includes(query)
    );
    const selectedIsOutsideFilter = previousValue !== "any" && !matching.some((option) => option.value === previousValue);
    const visible = selectedIsOutsideFilter
      ? [...matching, allOptions.find((option) => option.value === previousValue)].filter(Boolean)
      : matching;

    select.replaceChildren(...visible.map((option) => {
      const node = document.createElement("option");
      node.value = option.value;
      node.textContent = option.label;
      return node;
    }));
    if (visible.some((option) => option.value === previousValue)) select.value = previousValue;
    else select.value = "any";

    const matchingCount = matching.filter((option) => option.value !== "any").length;
    if (count) {
      count.textContent = query
        ? `${matchingCount} von ${total} Professionen gefunden${selectedIsOutsideFilter ? " (aktuelle Auswahl bleibt erhalten)" : ""}.`
        : `${total} Professionen verfügbar. Suche nach Name oder Modulquelle.`;
    }
  };

  search.dataset.bound = "true";
  search.addEventListener("input", applyFilter);
  applyFilter();
}

function buildGenerationOptions(answers) {
  const characterPath = answers.characterPath;
  const targetAP = Number(answers.targetAP);
  const concept = String(answers.concept ?? "").trim();
  if (!Number.isFinite(targetAP) || targetAP < 900) {
    ui.notifications.warn("Bitte gib mindestens 900 AP ein.");
    return null;
  }
  if (characterPath === "auto" && !concept) {
    ui.notifications.warn("Bitte beschreibe den gewünschten Helden, wenn die Charakterart automatisch erkannt werden soll.");
    return null;
  }
  return {
    targetAP,
    speciesUuid: answers.speciesUuid || "any",
    cultureUuid: answers.cultureUuid || "any",
    characterPath,
    careerUuid: answers.careerUuid || "any",
    characterName: String(answers.characterName ?? "").trim(),
    concept,
    selectionStyle: answers.selectionStyle || "concept",
  };
}

async function getItemChoiceDocuments(type) {
  if (dynamicItemCache.has(type)) return dynamicItemCache.get(type);
  const task = (async () => {
    const found = new Map();
    const library = game.dsa5?.itemLibrary;
    if (typeof library?.getCategoryItems === "function") {
      try {
        // This is the same API used by DSA5-Core's own character builder.
        // It returns entries from the DSA5 item library, including installed expansion packs.
        const entries = await library.getCategoryItems(type, false, true);
        for (const entry of entries ?? []) {
          const document = await ensureItemDocument(entry);
          if (document?.type === type && document.system) found.set(document.uuid, document);
        }
      } catch (error) {
        console.warn(`${MODULE_ID} | DSA5-Itembibliothek für ${type} konnte nicht gelesen werden; verwende Kompendium-Fallback.`, error);
      }
    }

    // Fallback deliberately does not restrict package names to dsa5-*.
    // Any installed Item compendium can contribute a correctly typed DSA5 item.
    for (const item of Array.from(game.items ?? [])) {
      if (item?.type === type && item.system) found.set(item.uuid, item);
    }
    for (const pack of Array.from(game.packs ?? [])) {
      if (pack.documentName !== "Item") continue;
      try {
        const index = await pack.getIndex({ fields: ["name", "type"] });
        for (const entry of index.filter((candidate) => candidate.type === type)) {
          const id = entry._id ?? entry.id;
          const document = id ? await pack.getDocument(id) : null;
          if (document?.type === type && document.system) found.set(document.uuid, document);
        }
      } catch (error) {
        console.debug(`${MODULE_ID} | Item-Kompendium übersprungen: ${pack.collection}`, error);
      }
    }
    return [...found.values()].sort((a, b) => a.name.localeCompare(b.name, game.i18n?.lang ?? "de"));
  })();
  dynamicItemCache.set(type, task);
  try {
    return await task;
  } catch (error) {
    dynamicItemCache.delete(type);
    throw error;
  }
}

async function ensureItemDocument(entry) {
  if (!entry) return null;
  if (entry.documentName === "Item" && typeof entry.toObject === "function") return entry;
  if (entry.uuid && typeof fromUuid === "function") {
    try { return await fromUuid(entry.uuid); } catch { return null; }
  }
  return null;
}

function buildDocumentOptions(documents, selected = "any", anyLabel = "Keine Vorgabe") {
  const pairs = [["any", anyLabel], ...documents.map((doc) => [doc.uuid, `${doc.name} — ${getSourceLabel(doc)}`])];
  return pairs.map(([value, label]) => `<option value="${escapeHtml(value)}" ${String(value) === String(selected) ? "selected" : ""}>${escapeHtml(label)}</option>`).join("");
}

function getSourceLabel(item) {
  const packageName = item?.compendium?.metadata?.packageName
    ?? item?.parent?.metadata?.packageName
    ?? item?.pack?.metadata?.packageName;
  if (packageName) return packageName;
  const match = String(item?.uuid ?? "").match(/^Compendium\.([^.]+)/);
  return match?.[1] ?? "Welt";
}

function filterCareersForPath(careers, path) {
  // DSA5 stores the broad rules category on the profession itself. The
  // narrower labels (hunter, merchant, artisan, etc.) are not a consistent
  // schema field, so do not try to maintain a hard-coded list of profession
  // names. Keep all careers of the correct rules category available.
  const requiredRole = path === "clerical" ? "clerical"
    : path === "magical" ? "magical"
      : path === "auto" ? null : "mundane";
  let roleMatches = careers.filter((career) => !requiredRole || getCareerRole(career) === requiredRole);

  if (path === "fighter") {
    const combatCareers = roleMatches.filter(careerHasCombatFocus);
    if (combatCareers.length) roleMatches = combatCareers;
    return { items: roleMatches, note: `${roleMatches.length} profane Professionen mit hinterlegten Kampftechniken. Zusätzliche Professionen aus Erweiterungen werden automatisch ergänzt.` };
  }

  if (["hunter", "merchant", "artisan"].includes(path)) {
    return {
      items: roleMatches,
      note: `${roleMatches.length} profane Professionen. DSA5 führt diese Untergruppen nicht in einem einheitlichen Datenfeld; deshalb bleiben alle passenden Professionen sichtbar. Deine Beschreibung beeinflusst die automatische Auswahl.`,
    };
  }

  return { items: roleMatches, note: null };
}

function getCareerRole(career) {
  const value = String(getPropertySafe(career, "system.mageLevel.value") ?? "mundane").toLowerCase();
  return ["magical", "clerical"].includes(value) ? value : "mundane";
}

function careerSearchText(career) {
  const fields = [
    career?.name,
    getPropertySafe(career, "system.description.value"),
    getPropertySafe(career, "system.skills.value"),
    getPropertySafe(career, "system.combatSkills.value"),
    getPropertySafe(career, "system.specialAbilities.value"),
    getPropertySafe(career, "system.tradition.value"),
    getPropertySafe(career, "system.feature.value"),
    getPropertySafe(career, "system.spells.value"),
    getPropertySafe(career, "system.liturgies.value"),
    getPropertySafe(career, "system.blessings.value"),
    getPropertySafe(career, "system.mageLevel.value"),
  ];
  return normalize(fields.join(" "));
}

function getPropertySafe(object, path) {
  try { return foundry.utils.getProperty(object, path); } catch { return undefined; }
}

async function generateCharacter(builder, options) {
  const target = builder?.actor ?? builder?.document;
  if (!target || target.type !== "character") {
    ui.notifications.error("Der Generator kann nur im DSA5-Charakterbogen verwendet werden.");
    return false;
  }
  if (target.isOwner === false) {
    ui.notifications.error("Du hast keine Berechtigung, diesen Charakter zu verändern.");
    return false;
  }

  const wizardApi = game.dsa5?.wizards;
  if (!wizardApi?.SpeciesWizard || !wizardApi?.CultureWizard || !wizardApi?.CareerWizard) {
    ui.notifications.error("Die DSA5-Core-Wizards für Spezies, Kultur und Profession sind nicht verfügbar. Prüfe DSA5-Core.");
    return false;
  }

  let backup;
  try {
    const [speciesItems, cultureItems, careerItems] = await Promise.all([
      getItemChoiceDocuments("species"), getItemChoiceDocuments("culture"), getItemChoiceDocuments("career"),
    ]);
    const species = await chooseItemByUuidOrRandom(options.speciesUuid, speciesItems);
    const culture = await chooseItemByUuidOrRandom(options.cultureUuid, cultureItems);
    // In automatic mode, search across all three DSA5 career categories.
    // The chosen profession's own mageLevel field determines whether it is
    // mundane, magical, or clerical; no tradition or profession names are hard-coded.
    const role = options.characterPath === "auto" ? null : pathToRole(options.characterPath);
    const career = await chooseCareer(options, careerItems, role);

    if (!species || !culture || !career) {
      throw new Error("Mindestens eine benötigte DSA5-Definition (Spezies, Kultur oder Profession) wurde in den geladenen Modulen nicht gefunden.");
    }
    if (career.type !== "career") throw new Error(`Der ausgewählte Eintrag „${career.name}“ ist keine DSA5-Profession.`);
    const actualRole = getCareerRole(career);
    if (role && options.careerUuid !== "any" && actualRole !== role) {
      throw new Error(`Die Profession „${career.name}“ gehört zur Charakterart „${actualRole}“, nicht zu „${role}“.`);
    }

    if (!options.freshMerchant) backup = await snapshotActor(target);
    const nextName = options.characterName || target.name || `${species.name} ${career.name}`;
    if (options.freshMerchant) {
      await target.update({"system.details.experience.total":options.targetAP}, {render:false});
    } else await resetActorForGeneration(target, options.targetAP, nextName);

    const speciesCost = await applyCoreWizard("species", target, species);
    const cultureCost = await applyCoreWizard("culture", target, culture, options);
    const careerCost = await applyCoreWizard("career", target, career);

    if (options.concept) {
      await target.update({ "system.details.biography.value": options.concept }, { render: false });
    }

    const additionalAP = await spendRemainingAPOnCareerSkills(target, options.targetAP, actualRole, career, options.characterPath === "merchant");
    const spentAP = Number(target.system?.details?.experience?.spent ?? 0);
    const remainingAP = Math.max(0, Number(options.targetAP) - spentAP);

    await target.setFlag(MODULE_ID, "generatedFrom", {
      species: { uuid: species.uuid, name: species.name, source: getSourceLabel(species) },
      culture: { uuid: culture.uuid, name: culture.name, source: getSourceLabel(culture) },
      career: { uuid: career.uuid, name: career.name, source: getSourceLabel(career) },
      role: actualRole,
      characterPath: options.characterPath,
      concept: options.concept,
      targetAP: options.targetAP,
      wizardAP: { species: speciesCost, culture: cultureCost, career: careerCost },
      additionalSkillAP: additionalAP,
      generatedAt: new Date().toISOString(),
      moduleVersion: MODULE_VERSION,
    });

    if (!options.freshMerchant) ui.notifications.info(`Held „${target.name}“ erstellt: ${species.name}, ${culture.name}, ${career.name}. ${spentAP} von ${options.targetAP} AP ausgegeben${remainingAP ? `; ${remainingAP} AP bleiben übrig` : ""}.`);
    console.info(`${MODULE_ID} | Generierung abgeschlossen`, {
      species: species.uuid, culture: culture.uuid, career: career.uuid,
      sources: [getSourceLabel(species), getSourceLabel(culture), getSourceLabel(career)],
      spentAP, targetAP: options.targetAP,
    });
    return true;
  } catch (error) {
    console.error(`${MODULE_ID} | Heldenerschaffung fehlgeschlagen`, error);
    if (options.freshMerchant) throw error;
    if (backup && !(await restoreActor(target, backup))) return false;
    ui.notifications.error(`Der Held konnte nicht erstellt werden. ${error?.message || error} Der vorherige Charakter wurde ${backup ? "wiederhergestellt" : "nicht verändert"}.`);
    return false;
  }
}

async function chooseItemByUuidOrRandom(uuid, items) {
  if (uuid && uuid !== "any") {
    try {
      const document = await fromUuid(uuid);
      if (document?.system) return document;
    } catch (error) {
      console.warn(`${MODULE_ID} | Item-UUID konnte nicht aufgelöst werden: ${uuid}`, error);
    }
    const cached = items.find((item) => item.uuid === uuid);
    if (cached) return cached;
    throw new Error(`Der ausgewählte DSA5-Eintrag ist nicht mehr verfügbar: ${uuid}`);
  }
  return randomFrom(items);
}

async function chooseCareer(options, careerItems, role) {
  if (options.careerUuid && options.careerUuid !== "any") {
    const selected = await chooseItemByUuidOrRandom(options.careerUuid, careerItems);
    if (selected) {
      const selectedRole = getCareerRole(selected);
      if (role && selectedRole !== role) {
        throw new Error(`Die Profession „${selected.name}“ gehört zur DSA5-Charakterart „${selectedRole}“, nicht zu „${role}“.`);
      }
      if (Number(getPropertySafe(selected, "system.APValue.value")) > options.targetAP) {
        throw new Error(`Die Profession „${selected.name}“ kostet mehr AP als das gewählte Budget von ${options.targetAP} AP.`);
      }
      return selected;
    }
  }

  let candidates = careerItems.filter((career) => !role || getCareerRole(career) === role);
  if (options.characterPath === "fighter") {
    const combatCareers = candidates.filter(careerHasCombatFocus);
    if (combatCareers.length) candidates = combatCareers;
  }
  candidates = candidates.filter((career) => {
    const cost = Number(getPropertySafe(career, "system.APValue.value"));
    return !Number.isFinite(cost) || cost <= options.targetAP;
  });
  if (!candidates.length) {
    const category = role || "profane, magische oder karmale";
    throw new Error(`Keine Profession der Kategorie „${category}“ passt in das Budget von ${options.targetAP} AP.`);
  }
  if (options.selectionStyle === "random") return randomFrom(candidates);

  // Score all fields supplied by each career item. New module careers and
  // traditions become eligible automatically as soon as their data is indexed.
  const terms = normalize(options.concept).split(/\s+/).filter((term) => term.length > 2);
  if (!terms.length) return randomFrom(candidates);
  const ranked = candidates.map((career) => {
    const text = careerSearchText(career);
    const score = terms.reduce((sum, term) => sum + (text.includes(term) ? Math.min(5, term.length) : 0), 0);
    return { career, score };
  });
  const maxScore = Math.max(...ranked.map((entry) => entry.score));
  if (maxScore <= 0) return randomFrom(candidates);
  return randomFrom(ranked.filter((entry) => entry.score === maxScore).map((entry) => entry.career));
}

function pathToRole(path) {
  if (path === "clerical") return "clerical";
  if (path === "magical") return "magical";
  return "mundane";
}

async function applyCoreWizard(type, actor, item, options = {}) {
  const wizardClass = {
    species: game.dsa5.wizards.SpeciesWizard,
    culture: game.dsa5.wizards.CultureWizard,
    career: game.dsa5.wizards.CareerWizard,
  }[type];
  if (typeof wizardClass !== "function") throw new Error(`Der DSA5-Core-Wizard für „${type}“ ist nicht verfügbar.`);

  const wizard = new wizardClass();
  wizard.finalizeUpdate = () => {}; // It is used in detached mode; do not close a non-rendered Core window.
  if (type === "species") await wizard.addSpecies(actor, item);
  else await wizard[type === "culture" ? "addCulture" : "addCareer"](actor, item.toObject());

  const renderOptions = { force: true };
  await wizard._configureRenderOptions(renderOptions);

  // Mirror the exact template-preload sequence used by DSA5-Core's
  // CharBuilderCore._renderWizardPreviewTemplate(). In Foundry V14,
  // loadTemplates is the global helper used by the system; it is not exposed
  // as foundry.applications.handlebars.loadTemplates.
  const templates = [];
  for (const partName of renderOptions.parts ?? Object.keys(wizard.constructor.PARTS ?? {})) {
    const part = wizard.constructor.PARTS?.[partName];
    if (part?.templates) templates.push(...part.templates);
  }
  if (templates.length) await loadTemplates([...new Set(templates)]);

  const context = await wizard._prepareContext(renderOptions);
  const rendered = await wizard._renderHTML(context, renderOptions);
  const root = $(Object.values(rendered));
  // Core removes its own modal footer before injecting the wizard preview into
  // the character builder. Do the same; the module has its own Finish button.
  root.find(".dialog-buttons").closest(".dsa-card-panel").remove();
  if (!root.find(".dsa-card-panel[data-cost]").length) {
    throw new Error(`Die DSA5-Core-Vorlage für „${item.name}“ lieferte keinen AP-Kostenbereich.`);
  }

  // This is the same listener initialization performed by DSA5-Core after
  // rendering the wizard. It wires tabs, exclusive-choice validation,
  // optional AP recalculation and generated species controls.
  wizard.wizardListeners(root);

  if (type === "species") await rollSpeciesGeneratorDetails(wizard);
  if (type === "culture") {
    const defaultKnowledge = getPropertySafe(item, "system.localKnowledge.value") || item.name;
    root.find(".localKnowledge").val(String(defaultKnowledge));
  }
  selectCoreWizardRequirements(root, wizard);
  const cost = calculateCoreWizardAPCost(root, wizard);
  // DSA5-Core already renders the AP total inside the wizard description as
  // .apCost. Do not append a second node: jQuery .text() would concatenate
  // both values (e.g. 31 + 31 -> 3131), causing a false "Not enough AP" error.
  setCoreWizardCostDisplay(root, cost, item.name);

  const applied = await wizard.updateCharacter(root);
  if (applied !== true) {
    const remaining = Number(actor.system?.details?.experience?.total ?? 0) - Number(actor.system?.details?.experience?.spent ?? 0);
    throw new Error(`DSA5-Core konnte ${type} „${item.name}“ nicht übernehmen (benötigt: ${cost} AP, verfügbar: ${remaining} AP). Prüfe außerdem die Voraussetzungen der Profession.`);
  }
  if (wizard.errors?.length) throw new Error(`DSA5-Core meldet für „${item.name}“ nicht auflösbare Einträge: ${wizard.errors.join("; ")}`);
  return cost;
}

async function rollSpeciesGeneratorDetails(wizard) {
  // Use the species data model's own generator definitions (hair/skin, eyes,
  // body height, weight). This keeps the result compatible with future species
  // modules that add or change generator tables/formulas.
  for (const config of wizard._generatorConfigs?.() ?? []) {
    const entries = wizard.species?.system?.getGeneratorEntries?.(config.field) ?? [];
    const selectedId = wizard.selectedGeneratorEntries?.[config.field] ?? entries.find((entry) => entry.rollable)?.id;
    const selected = entries.find((entry) => entry.id === selectedId);
    if (!selected || !selected.rollable) continue;
    try {
      const results = await wizard._rollGeneratorEntry(config.field, selected.id);
      for (const result of results ?? []) wizard._storeGeneratedResult(result);
    } catch (error) {
      // A broken optional appearance table should not invalidate the species.
      console.warn(`${MODULE_ID} | Spezies-Generatorfeld ${config.field} für ${wizard.species?.name} konnte nicht ausgewürfelt werden.`, error);
    }
  }
}

function selectCoreWizardRequirements(root, wizard) {
  root.find(".tab").each((_, tab) => {
    const groups = new Set();
    for (const input of tab.querySelectorAll("input.exclusive")) {
      for (const className of input.classList) {
        if (/^exclusive_\d+$/.test(className)) groups.add(className);
      }
    }
    for (const groupClass of groups) {
      const groupIndex = groupClass.slice("exclusive_".length);
      const counter = tab.querySelector(`.allowedCount_${groupIndex}`);
      if (!counter) continue;
      const required = Math.max(0, Number(counter.dataset.count) || 0);
      const choices = [...tab.querySelectorAll(`input.exclusive.${groupClass}`)];
      const selected = choices.filter((input) => input.checked);
      if (selected.length > required) {
        for (const input of selected.filter((entry) => !entry.disabled).slice(required)) input.checked = false;
      }
      const remaining = required - choices.filter((input) => input.checked).length;
      const available = choices.filter((input) => !input.checked && !input.disabled);
      if (remaining > available.length) {
        throw new Error(`DSA5-Core verlangt ${required} Auswahl(en), bietet aber für diese Profession nur ${choices.length} passende Möglichkeit(en).`);
      }
      for (const input of shuffle(available).slice(0, remaining)) input.checked = true;
    }
  });

  const trickCounter = root.find(".maxTricks").first();
  const trickLimit = Number(trickCounter.attr("data-spelltricklimit")) || 0;
  const tricks = root.find(".exclusiveTricks").toArray();
  const current = tricks.filter((input) => input.checked);
  for (const input of current.filter((entry) => !entry.disabled).slice(trickLimit)) input.checked = false;
  const missing = trickLimit - tricks.filter((input) => input.checked).length;
  const available = shuffle(tricks.filter((input) => !input.checked && !input.disabled));
  if (missing > available.length) {
    throw new Error(`Die Profession verlangt ${trickLimit} Zaubertricks, aber nur ${tricks.length} passende Auswahl(en) wurden gefunden.`);
  }
  for (const input of available.slice(0, missing)) input.checked = true;
}

function setCoreWizardCostDisplay(root, cost, itemName = "DSA5-Eintrag") {
  const display = root.find(".apCost").first();
  if (!display.length) {
    throw new Error(`Die DSA5-Core-Vorlage für „${itemName}“ enthält keine AP-Kostenanzeige.`);
  }
  // There must be exactly one .apCost display: WizardDSA5.updateCharacter()
  // reads .text() from all matching nodes. Updating the Core's existing node
  // avoids concatenating a second value into an invalid AP amount.
  display.text(String(Math.round(Number(cost) || 0)));
}

function calculateCoreWizardAPCost(root, wizard) {
  const panel = root.find(".dsa-card-panel[data-cost]").first();
  let total = Number(panel.attr("data-cost")) || 0;
  const exceptions = wizard.constructor.abilityExceptions ?? {};
  const exceptionCosts = new Map();

  for (const input of root.find(".optional:checked").toArray()) {
    const cost = Number(input.dataset.cost) || 0;
    const name = input.getAttribute("name") || "";
    let excepted = false;
    for (const [key, expression] of Object.entries(exceptions)) {
      if (expression?.test?.(name)) {
        const previous = exceptionCosts.get(key);
        if (previous === undefined || cost < previous) exceptionCosts.set(key, cost);
        excepted = true;
        break;
      }
    }
    if (!excepted) total += cost;
  }
  for (const input of root.find(".attributes:checked").toArray()) total += Number(input.dataset.cost) || 0;
  for (const cost of exceptionCosts.values()) total += cost;
  if (!Number.isFinite(total) || total < 0) throw new Error("Die DSA5-Core-AP-Kosten konnten nicht berechnet werden.");
  return Math.round(total);
}

export async function spendRemainingAPOnCareerSkills(actor, targetAP, role, career, merchant = false) {
  const calculator = game.dsa5?.apps?.DSACharacterCalculator;
  const utility = game.dsa5?.apps?.DSA5_Utility;
  if (!calculator?.charCreationData || typeof calculator.creationValueLimit !== "function" || typeof utility?._calculateAdvCost !== "function") return 0;
  if (actor.canAdvance === false) return 0;

  const creationData = calculator.charCreationData(Number(targetAP));
  if (!creationData) return 0;
  const remainingStart = Math.max(0, Number(targetAP) - Number(actor.system.details.experience.spent ?? 0));
  if (remainingStart <= 0) return 0;

  const plans = new Map();
  const candidates = actor.items.filter((item) => ["skill", "combatskill"].includes(item.type) && item.system?.talentValue && Number.isFinite(Number(item.system.talentValue.value)));
  if (!candidates.length) return 0;

  const state = candidates.map((item) => ({
    item,
    rank: Number(item.system.talentValue.value) || 0,
    stf: String(item.system.StF?.value || "A"),
    max: getCreationMaximum(item, calculator, creationData),
  }));
  let remaining = remainingStart;
  let spent = 0;
  let iterations = 0;

  while (remaining > 0 && iterations < 1500) {
    iterations += 1;
    const eligible = state.filter((entry) => {
      if (entry.rank >= entry.max) return false;
      const cost = Number(utility._calculateAdvCost(entry.rank, entry.stf));
      return Number.isFinite(cost) && cost > 0 && cost <= remaining;
    });
    if (!eligible.length) break;

    const combatWeight = role === "mundane" && careerHasCombatFocus(career) ? 3 : 1;
    const pool = eligible.flatMap((entry) => Array(entry.item.type === "combatskill" ? combatWeight : 2).fill(entry));
    const trade = merchant && eligible.find(e => e.item.type === "skill" && /^Handel$/i.test(e.item.name));
    const selected = trade || randomFrom(pool);
    const cost = Number(utility._calculateAdvCost(selected.rank, selected.stf));
    selected.rank += 1;
    remaining -= cost;
    spent += cost;
    plans.set(selected.item.id, { _id: selected.item.id, "system.talentValue.value": selected.rank });
  }

  if (plans.size) {
    await actor.updateEmbeddedDocuments("Item", [...plans.values()], { render: false });
    await actor._updateAPs(spent, {}, { render: false });
  }
  return spent;
}

function careerHasCombatFocus(career) {
  return String(getPropertySafe(career, "system.combatSkills.value") ?? "").trim().length > 0;
}

function getCreationMaximum(item, calculator, creationData) {
  const creationLimit = Number(calculator.creationValueLimit(item.type, creationData)) || 0;
  try {
    // Mirror DSA5-Core's calculator: respect both the creation-grade cap and
    // item-specific bonuses/limits (e.g. maximum talent advancement).
    const itemLimit = item.sheet?._checkMaximumItemAdvancement?.(0);
    if (itemLimit && Number.isFinite(Number(itemLimit.max))) {
      const bonus = Number(itemLimit.maxBonus) || 0;
      return Math.max(0, Math.min(creationLimit + bonus, Number(itemLimit.max)));
    }
  } catch (error) {
    console.debug(`${MODULE_ID} | Item-Maximum für ${item.name} konnte nicht gelesen werden; verwende die DSA5-Erstellungskappe.`, error);
  }
  return creationLimit;
}

async function snapshotActor(actor) {
  return {
    name: actor.name,
    system: actor.toObject().system,
    items: actor.items.map((item) => item.toObject()),
    effects: actor.effects.map((effect) => effect.toObject()),
    generatedFlag: foundry.utils.getProperty(actor.flags, `${MODULE_ID}.generatedFrom`),
  };
}

async function resetActorForGeneration(actor, targetAP, nextName) {
  const CharacterModel = CONFIG.Actor?.dataModels?.character ?? game.dsa5?.dataModels?.Actor?.character;
  if (typeof CharacterModel !== "function") throw new Error("Das DSA5-Charakterdatenmodell ist nicht verfügbar; der bestehende Charakter wurde nicht verändert.");
  const model = new CharacterModel();
  const defaults = model.toObject ? model.toObject() : foundry.utils.duplicate(model);
  if (!defaults?.details?.experience) throw new Error("Das DSA5-Charakterdatenmodell lieferte keine gültigen Standarddaten.");
  defaults.details.experience.total = Number(targetAP);
  defaults.details.experience.spent = 0;

  await actor.update({ name: nextName, system: defaults }, { recursive: false, render: false });
  const itemIds = actor.items.map((item) => item.id);
  if (itemIds.length) await actor.deleteEmbeddedDocuments("Item", itemIds, { render: false });
  const effectIds = actor.effects.map((effect) => effect.id);
  if (effectIds.length) await actor.deleteEmbeddedDocuments("ActiveEffect", effectIds, { render: false });
}

export async function restoreActor(actor, backup) {
  try {
    const itemIds = actor.items.map((item) => item.id);
    if (itemIds.length) await actor.deleteEmbeddedDocuments("Item", itemIds, { render: false });
    const effectIds = actor.effects.map((effect) => effect.id);
    if (effectIds.length) await actor.deleteEmbeddedDocuments("ActiveEffect", effectIds, { render: false });
    await actor.update({ name: backup.name, system: backup.system }, { recursive: false, render: false });
    for (const [kind, docs] of [["Item",backup.items],["ActiveEffect",backup.effects]]) {
      if (!docs.length) continue;
      const restored = await actor.createEmbeddedDocuments(kind, docs, {render:false,keepId:true,keepEmbeddedIds:true});
      const ids = new Set(restored.map(d=>d.id));
      if (docs.some(d=>!ids.has(d._id))) throw new Error("Unvollständige Wiederherstellung");
    }
    if (backup.generatedFlag === undefined) await actor.unsetFlag(MODULE_ID, "generatedFrom");
    else await actor.setFlag(MODULE_ID, "generatedFrom", backup.generatedFlag);
    return true;
  } catch (error) {
    console.error(`${MODULE_ID} | Rollback fehlgeschlagen`, error);
    ui.notifications.error("Die Wiederherstellung des vorherigen Charakters ist fehlgeschlagen. Bitte prüfe den Actor und deine Backups.");
    return false;
  }
}

function getAPOptions() {
  const configured = Object.keys(game.dsa5?.config?.startXP ?? {})
    .map(Number)
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((a, b) => a - b);
  return configured.length ? configured : [900, 1000, 1100, 1200, 1400, 1700, 2100];
}

function randomFrom(items) {
  if (!items?.length) return null;
  return items[Math.floor(Math.random() * items.length)];
}

function shuffle(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

function normalize(value) {
  return String(value ?? "")
    .toLocaleLowerCase("de-DE")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function formatAP(value) {
  return `${Number(value).toLocaleString("de-DE")} AP`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

