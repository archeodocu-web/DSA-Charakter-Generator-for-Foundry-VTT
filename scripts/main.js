const MODULE_ID = "dsa5-auto-character-generator";
const MODULE_VERSION = "0.4.3";
const BUTTON_CLASS = "dsa5acg-launch-button";

const STOP_WORDS = new Set([
  "und", "oder", "der", "die", "das", "ein", "eine", "einer", "einem", "einen",
  "mit", "aus", "von", "vom", "im", "in", "am", "an", "auf", "für", "als", "ist",
  "soll", "sein", "seine", "seiner", "seinem", "seinen", "eher", "sehr", "wenig",
  "viel", "charakter", "held", "helden", "ich", "möchte", "gerne", "gern", "haben",
  "stammen", "stammt", "kommen", "kommt", "gut", "guter", "gute", "einen", "einem",
]);

const ROLE_LABELS = {
  auto: "Automatisch erkennen",
  mundane: "Profan (z. B. Kämpfer, Handwerker, Händler)",
  clerical: "Geweiht (karmal)",
  magical: "Magisch (Zauberer)",
};

// The limits mirror the DSA5-Core CharacterCalculator creation grades (8.2.2).
const CREATION_GRADES = [
  { ap: 2100, max: 18, skill: 20, combatskill: 20 },
  { ap: 1700, max: 17, skill: 19, combatskill: 18 },
  { ap: 1400, max: 16, skill: 16, combatskill: 16 },
  { ap: 1200, max: 15, skill: 13, combatskill: 14 },
  { ap: 1100, max: 14, skill: 10, combatskill: 12 },
  { ap: 1000, max: 13, skill: 10, combatskill: 10 },
  { ap: 0, max: 12, skill: 10, combatskill: 8 },
];

const CLERICAL_TRADITIONS = [
  ["any", "Beliebige Gottheit"],
  ["Praios", "Praios"], ["Rondra", "Rondra"], ["Efferd", "Efferd"],
  ["Travia", "Travia"], ["Boron", "Boron"], ["Hesinde", "Hesinde"],
  ["Firun", "Firun"], ["Tsa", "Tsa"], ["Phex", "Phex"],
  ["Peraine", "Peraine"], ["Ingerimm", "Ingerimm"], ["Rahja", "Rahja"],
  ["Kor", "Kor"], ["Ifirn", "Ifirn"], ["Swafnir", "Swafnir"],
  ["Aves", "Aves"], ["Nandus", "Nandus"],
];

const FIGHTER_DIRECTIONS = [
  ["combat", "Kämpfer – Richtung passend auswählen"],
  ["Elenviner Krieger", "Elenviner Krieger / Akademie"],
  ["Krieger", "Krieger / andere Akademie"], ["Gardist", "Gardist / Stadtwache"],
  ["Söldner", "Söldner"], ["Ritter", "Ritter"], ["Gladiator", "Gladiator"],
  ["Schwertgeselle", "Schwertgeselle"], ["Stammeskrieger", "Stammeskrieger"],
  ["Waffenknecht", "Waffenknecht"], ["Soldat", "Soldat"],
  ["Fernkämpfer", "Fernkämpfer"], ["Schildkämpfer", "Schildkämpfer"],
];

const PROFESSION_FOCI = {
  hunter: ["Jäger", "Waldläufer", "Kundschafter", "Fallensteller", "Wildnisläufer"],
  merchant: ["Händler", "Kaufmann", "Krämer", "Fernhändler", "Karawanenführer"],
  artisan: ["Handwerker", "Zuckerbäcker", "Bäcker", "Schmied", "Schreiner", "Koch", "Schneider", "Töpfer"],
};

const PROFANE_FOCI = [
  "Bauer", "Bäcker", "Zuckerbäcker", "Wirt", "Schreiber", "Seefahrer",
  "Bote", "Gaukler", "Koch", "Schneider", "Schmied", "Schreiner",
  "Diener", "Bader", "Kräuterkundiger", "Tagelöhner",
];

const PATH_LABELS = {
  auto: "Noch offen – aus Beschreibung ableiten",
  profane: "Profan – allgemeiner Beruf",
  fighter: "Kämpfer",
  hunter: "Jäger / Wildnis",
  merchant: "Händler",
  artisan: "Handwerker",
  clerical: "Geweihter",
  magical: "Magier / Zauberer",
};

const MAGICAL_TRADITIONS = [
  ["any", "Beliebige magische Tradition"],
  ["Gildenmagier", "Gildenmagier"], ["Kristallomant", "Kristallomant"],
  ["Hexe", "Hexe"], ["Druide", "Druide"], ["Elf", "Elf"],
  ["Geode", "Geode"], ["Scharlatan", "Scharlatan"],
  ["Animist", "Animist"], ["Schelme", "Schelme"],
];

const GUILD_OPTIONS = [
  ["any", "Keine Vorgabe"],
  ["Weiße Gilde", "Weiße Gilde"],
  ["Graue Gilde", "Graue Gilde"],
  ["Schwarze Gilde", "Schwarze Gilde"],
  ["ohne Gilde", "Keiner Gilde angehörig"],
];

const COMBAT_SKILL_GROUPS = {
  balanced: [
    ["Schwerter", "Hiebwaffen", "Stangenwaffen", "Zweihandschwerter", "Zweihandhiebwaffen"],
    ["Raufen", "Schilde", "Dolche"],
    ["Bögen", "Armbrüste", "Wurfwaffen"],
  ],
  melee: [
    ["Schwerter", "Hiebwaffen", "Stangenwaffen", "Zweihandschwerter", "Zweihandhiebwaffen"],
    ["Raufen", "Dolche"],
    ["Schilde", "Kettenwaffen", "Spießwaffen"],
  ],
  ranged: [
    ["Bögen", "Armbrüste", "Wurfwaffen", "Schleudern"],
    ["Raufen", "Dolche"],
    ["Schwerter", "Hiebwaffen", "Schilde"],
  ],
  unarmed: [
    ["Raufen"], ["Dolche", "Schilde"], ["Hiebwaffen", "Schwerter"],
  ],
  sword: [
    ["Schwerter"], ["Schilde", "Raufen"], ["Dolche", "Fechtwaffen"],
  ],
  twohanded: [
    ["Zweihandschwerter", "Zweihandhiebwaffen", "Stangenwaffen"],
    ["Raufen", "Schilde"], ["Schwerter", "Hiebwaffen"],
  ],
};

let archetypeCache;
let combatSkillCache;

Hooks.once("ready", () => {
  if (game.system.id !== "dsa5") return;
  Hooks.on("renderApplicationV2", onRenderApplication);
  console.info(`${MODULE_ID} | ${MODULE_VERSION} bereit – DSA5-Heldenerschaffung wird erweitert.`);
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
  description.textContent = "Erzeuge einen passenden Helden über einen kurzen Assistenten oder lege die Vorgaben selbst im Fragebogen fest.";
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

  actions.append(autoButton, questionnaireButton);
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
    const [species, cultures] = await Promise.all([
      getItemChoiceNames("species"),
      getItemChoiceNames("culture"),
    ]);
    const apOptions = getAPOptions();
    const currentAP = Number(actor.system?.details?.experience?.total ?? 0);
    const defaultAP = currentAP > 0
      ? currentAP
      : (apOptions.includes(1100) ? 1100 : (apOptions[0] ?? 1100));

    const app = new DSA5ACGQuestionnaireApp(builder, mode, {
      species,
      cultures,
      apOptions,
      defaultAP,
    });
    await app.render({ force: true });
  } catch (error) {
    console.error(`${MODULE_ID} | Fragebogen konnte nicht geöffnet werden`, error);
    ui.notifications.error(`Der Fragebogen konnte nicht geöffnet werden: ${error.message || error}`);
  }
}

/**
 * One-window ApplicationV2 wizard. Navigation uses Foundry's native actions
 * (data-action + DEFAULT_OPTIONS.actions); state is copied before every render.
 */
class DSA5ACGQuestionnaireApp extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    classes: ["dsa5acg-app"],
    window: { title: "DSA5 – Heldenfragebogen", resizable: true },
    position: { width: 620 },
    actions: {
      next: this.nextAction,
      back: this.backAction,
      finish: this.finishAction,
    },
  };

  constructor(builder, mode, lists) {
    const title = mode === "questionnaire"
      ? "DSA5 – Heldenfragebogen"
      : "DSA5 – Held automatisch generieren";
    super({ window: { title, resizable: true }, position: { width: 620 } });
    this.builder = builder;
    this.mode = mode;
    this.lists = lists;
    this.step = 0;
    this.formData = {
      targetAP: lists.defaultAP,
      species: "any",
      culture: "any",
      characterPath: "",
      clericalTradition: "any",
      fighterDirection: "",
      combatStyle: "balanced",
      magicalTradition: "any",
      magicalGuild: "any",
      professionFocus: "any",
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
      this.formData.species = value("species") || "any";
      this.formData.culture = value("culture") || "any";
      this.formData.characterPath = characterPath;
      return true;
    }

    if (this.step === 1) {
      const path = this.formData.characterPath;
      if (path === "clerical") {
        this.formData.clericalTradition = value("clericalTradition") || "any";
      } else if (path === "fighter") {
        const fighterDirection = value("fighterDirection");
        if (validate && !fighterDirection) {
          ui.notifications.warn("Bitte wähle eine Kämpferart aus, zum Beispiel Elenviner Krieger oder Gardist.");
          return false;
        }
        this.formData.fighterDirection = fighterDirection;
        this.formData.combatStyle = value("combatStyle") || "balanced";
      } else if (path === "magical") {
        this.formData.magicalTradition = value("magicalTradition") || "any";
        this.formData.magicalGuild = this.formData.magicalTradition === "Gildenmagier"
          ? (value("magicalGuild") || "any")
          : "any";
      } else if (["profane", "hunter", "merchant", "artisan"].includes(path)) {
        this.formData.professionFocus = value("professionFocus") || "any";
      } else if (path === "auto") {
        this.formData.professionHint = value("professionHint") || "";
      }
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
    const options = buildGenerationOptions({ ...this.formData, replaceExisting: this.formData.replaceExisting ? "yes" : "" });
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
    const species = app.lists.species.length ? app.lists.species : ["Mensch", "Elf", "Zwerg", "Achaz", "Ork"];
    body = `
      <h2>1. Grunddaten</h2>
      <p class="dsa5acg-intro">Lege die grundlegenden Eckdaten deines Helden fest.</p>
      <div class="form-group">
        <label>Wie viele Abenteuerpunkte (AP) soll der Held haben?</label>
        <input type="number" name="targetAP" min="900" max="100000" step="50" value="${escapeHtml(state.targetAP)}" list="dsa5acg-ap-list" required />
        <datalist id="dsa5acg-ap-list">${apOptions.map((ap) => `<option value="${ap}"></option>`).join("")}</datalist>
        <p class="hint">Übliche Stufen: ${apOptions.map(formatAP).join(", ")}. Du kannst einen eigenen Wert eingeben.</p>
      </div>
      <div class="form-group">
        <label>Welche Spezies soll dein Held sein?</label>
        <select name="species">${buildSelectOptions(species, state.species, true, "Zufällige passende Spezies")}</select>
      </div>
      <div class="form-group">
        <label>Aus welcher Kultur soll dein Held stammen?</label>
        <select name="culture">${buildSelectOptions(app.lists.cultures, state.culture, true, "Zufällige passende Kultur")}</select>
      </div>
      <div class="form-group">
        <label>Welche Art Held möchtest du erschaffen?</label>
        <select name="characterPath" required>
          <option value="" ${state.characterPath ? "" : "selected"}>Bitte Charakterart auswählen</option>
          ${Object.entries(PATH_LABELS).filter(([value]) => value !== "auto").map(([value, label]) => `<option value="${escapeHtml(value)}" ${state.characterPath === value ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}
          <option value="auto" ${state.characterPath === "auto" ? "selected" : ""}>Noch offen – aus meiner Beschreibung ableiten</option>
        </select>
      </div>`;
  } else if (step === 1) {
    const path = state.characterPath;
    body = `<h2>2. Profession und Tradition</h2><p class="dsa5acg-intro">Jetzt legen wir fest, welche konkrete Richtung dein Held einschlagen soll.</p>`;
    if (path === "clerical") {
      body += `
        <div class="form-group">
          <label>Welcher Gottheit ist dein Geweihter verpflichtet?</label>
          <select name="clericalTradition">${buildSelectOptions(CLERICAL_TRADITIONS.slice(1), state.clericalTradition, true, "Zufällige Gottheit")}</select>
          <p class="hint">Zum Beispiel Rondra, Swafnir, Peraine, Praios oder Kor.</p>
        </div>`;
    } else if (path === "fighter") {
      body += `
        <div class="form-group">
          <label>Welche Art Kämpfer soll es sein?</label>
          <select name="fighterDirection" required>
            <option value="" ${state.fighterDirection ? "" : "selected"}>Bitte Kämpferart auswählen</option>
            ${FIGHTER_DIRECTIONS.map(([value, label]) => `<option value="${escapeHtml(value)}" ${state.fighterDirection === value ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}
          </select>
          <p class="hint">Zum Beispiel Elenviner Krieger, Gardist, Ritter, Söldner, Gladiator oder Schwertgeselle.</p>
        </div>
        <div class="form-group">
          <label>Welche Kampfrichtung bevorzugst du?</label>
          <select name="combatStyle">
            ${[["balanced","Ausgewogen – Nah- und Fernkampf"],["melee","Nahkampf"],["ranged","Fernkampf"],["sword","Schwert und Schild"],["twohanded","Zweihandwaffen"],["unarmed","Raufen / waffenlos"]].map(([value,label])=>`<option value="${value}" ${state.combatStyle===value?"selected":""}>${label}</option>`).join("")}
          </select>
        </div>`;
    } else if (path === "magical") {
      body += `
        <div class="form-group">
          <label>Welcher magischen Tradition soll dein Held angehören?</label>
          <select name="magicalTradition">${buildSelectOptions(MAGICAL_TRADITIONS.slice(1), state.magicalTradition, true, "Beliebige magische Tradition")}</select>
        </div>
        <div class="form-group">
          <label>Welcher Gilde gehört der Gildenmagier an?</label>
          <select name="magicalGuild">${buildSelectOptions(GUILD_OPTIONS.slice(1), state.magicalGuild, true, "Gilde passend auswählen lassen")}</select>
          <p class="hint">Diese Auswahl wird nur verwendet, wenn du Gildenmagier auswählst.</p>
        </div>`;
    } else if (["hunter", "merchant", "artisan", "profane"].includes(path)) {
      const list = path === "hunter" ? PROFESSION_FOCI.hunter
        : path === "merchant" ? PROFESSION_FOCI.merchant
          : path === "artisan" ? PROFESSION_FOCI.artisan : PROFANE_FOCI;
      const label = path === "hunter" ? "Welche Art Jäger oder Wildnisläufer?"
        : path === "merchant" ? "Welche Art Händler?"
          : path === "artisan" ? "Welches Handwerk?" : "Welchen profanen Beruf soll dein Held ausüben?";
      body += `
        <div class="form-group">
          <label>${label}</label>
          <select name="professionFocus">${buildSelectOptions(list, state.professionFocus, true, "Passenden Beruf zufällig auswählen")}</select>
        </div>`;
    } else {
      body += `
        <div class="form-group">
          <label>Welche Richtung soll der Held ungefähr haben? (optional)</label>
          <input type="text" name="professionHint" value="${escapeHtml(state.professionHint || "")}" placeholder="z. B. Heiler, Gelehrter, Abenteurer …" />
        </div>`;
    }
  } else {
    body = `
      <h2>3. Persönliche Vorgaben</h2>
      <p class="dsa5acg-intro">Gib deinem Helden noch einen Namen und ein paar persönliche Merkmale.</p>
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

function buildGenerationOptions(answers) {
  const characterPath = answers.characterPath;
  const concept = [answers.professionHint, answers.concept].map((part) => String(part ?? "").trim()).filter(Boolean).join(" ");
  const targetAP = Number(answers.targetAP);
  if (!Number.isFinite(targetAP) || targetAP < 900) {
    ui.notifications.warn("Bitte gib mindestens 900 AP ein.");
    return null;
  }

  const requestedRole = characterPath === "clerical" ? "clerical"
    : characterPath === "magical" ? "magical"
      : characterPath === "auto" ? "auto" : "mundane";
  if (characterPath === "auto" && !concept) {
    ui.notifications.warn("Bitte beschreibe den gewünschten Helden, wenn die Charakterart automatisch erkannt werden soll.");
    return null;
  }

  const fighterDirection = characterPath === "fighter" ? (answers.fighterDirection || "combat") : "any";
  const professionFocus = ["hunter", "merchant", "artisan", "profane"].includes(characterPath)
    ? (answers.professionFocus || "any") : "any";

  if (characterPath === "clerical" && !answers.clericalTradition) {
    ui.notifications.warn("Bitte wähle eine Gottheit für den Geweihten aus.");
    return null;
  }
  if (characterPath === "magical" && !answers.magicalTradition) {
    ui.notifications.warn("Bitte wähle eine magische Tradition aus.");
    return null;
  }
  if (characterPath === "fighter" && !answers.fighterDirection) {
    ui.notifications.warn("Bitte wähle eine Kämpferart aus.");
    return null;
  }

  return {
    characterName: String(answers.characterName ?? "").trim(),
    concept,
    targetAP,
    species: answers.species || "any",
    culture: answers.culture || "any",
    characterPath,
    requestedRole,
    professionFocus,
    clericalTradition: answers.clericalTradition || "any",
    fighterDirection,
    combatStyle: answers.combatStyle || "balanced",
    magicalTradition: answers.magicalTradition || "any",
    magicalGuild: answers.magicalGuild || "any",
    selectionStyle: answers.selectionStyle || "concept",
  };
}

async function getItemChoiceNames(type) {
  const library = game.dsa5?.itemLibrary;
  if (typeof library?.getCategoryItems === "function") {
    const items = await library.getCategoryItems(type, false, true);
    const names = [...new Set((items ?? []).map((item) => item?.name).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "de-DE"));
    if (names.length) return names;
  }

  // Fallback: inspect item compendia if the system's item library is not ready.
  const names = new Set();
  for (const pack of Array.from(game.packs ?? [])) {
    if (pack.documentName !== "Item") continue;
    try {
      const index = await pack.getIndex({ fields: ["name", "type"] });
      for (const entry of index.filter((item) => item.type === type)) {
        if (entry.name) names.add(entry.name);
      }
    } catch (error) {
      console.debug(`${MODULE_ID} | Kompendium konnte nicht gelesen werden: ${pack.collection}`, error);
    }
  }
  return [...names].sort((a, b) => a.localeCompare(b, "de-DE"));
}

function buildSelectOptions(entries, selected = "any", includeAny = true, anyLabel = "Keine Vorgabe") {
  const options = includeAny ? [["any", anyLabel], ...entries.map((entry) => Array.isArray(entry) ? entry : [entry, entry])] : entries.map((entry) => Array.isArray(entry) ? entry : [entry, entry]);
  return options.map(([value, label]) => `<option value="${escapeHtml(value)}" ${String(value) === String(selected) ? "selected" : ""}>${escapeHtml(label)}</option>`).join("");
}


async function collectArchetypes() {
  if (archetypeCache) return archetypeCache;

  archetypeCache = (async () => {
    const packs = Array.from(game.packs).filter((pack) => {
      const metadata = pack.metadata ?? {};
      const packageType = metadata.packageType ?? "";
      const packageName = metadata.packageName ?? pack.collection?.split(".")?.[0] ?? "";
      const documentName = pack.documentName ?? metadata.type;
      return packageType === "module" && packageName.startsWith("dsa5-") && documentName === "Actor";
    });

    const results = await Promise.all(packs.map(async (pack) => {
      const index = await pack.getIndex({ fields: [
        "name", "type", "system.details.career.value",
        "system.status.astralenergy.value", "system.status.karmaenergy.value",
        "system.details.experience.total", "system.details.experience.spent",
      ] });

      const actors = await Promise.all(index
        .filter((entry) => entry.type === "character")
        .map(async (entry) => {
          const id = entry._id ?? entry.id;
          const source = await pack.getDocument(id);
          if (!source) return null;
          const data = source.toObject();
          const astral = Number(foundry.utils.getProperty(data, "system.status.astralenergy.value")) || 0;
          const karma = Number(foundry.utils.getProperty(data, "system.status.karmaenergy.value")) || 0;
          const roles = [];
          if (astral > 0) roles.push("magical");
          if (karma > 0) roles.push("clerical");
          if (!roles.length) roles.push("mundane");

          const career = foundry.utils.getProperty(data, "system.details.career.value") ?? "";
          const species = foundry.utils.getProperty(data, "system.details.species.value") ?? "";
          const culture = foundry.utils.getProperty(data, "system.details.culture.value") ?? "";
          const itemTexts = (data.items ?? []).map((item) => `${item.name ?? ""} ${foundry.utils.getProperty(item, "system.description.value") ?? ""}`);
          const biography = foundry.utils.getProperty(data, "system.details.biography.value") ?? "";
          const searchText = normalize([data.name, career, species, culture, biography, ...itemTexts].join(" "));
          const combats = (data.items ?? []).filter((item) => item.type === "combatskill");
          const spentValue = foundry.utils.getProperty(data, "system.details.experience.spent");
          const totalValue = foundry.utils.getProperty(data, "system.details.experience.total");

          return {
            id,
            name: data.name ?? entry.name ?? "Unbenannter Archetyp",
            career,
            species,
            culture,
            roles,
            pack,
            source,
            searchText,
            combatCount: combats.length,
            combatNames: combats.map((item) => item.name),
            spentAP: spentValue !== undefined && spentValue !== null && Number.isFinite(Number(spentValue)) ? Number(spentValue) : null,
            totalAP: totalValue !== undefined && totalValue !== null && Number.isFinite(Number(totalValue)) ? Number(totalValue) : null,
          };
        }));
      return actors.filter(Boolean);
    }));

    return results.flat();
  })();

  try {
    return await archetypeCache;
  } catch (error) {
    archetypeCache = null;
    throw error;
  }
}

/**
 * Resolves the questionnaire choices to a matching DSA5 archetype and applies
 * that archetype to the open character sheet. This function is called by the
 * final wizard action; keeping it in this module scope avoids the previous
 * ReferenceError caused by the missing generateCharacter implementation.
 */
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

  try {
    const role = options.requestedRole === "auto"
      ? detectRole(options.concept)
      : options.requestedRole;
    if (!["mundane", "clerical", "magical"].includes(role)) {
      ui.notifications.error("Die gewünschte Charakterart konnte nicht bestimmt werden.");
      return false;
    }

    const archetypes = await collectArchetypes();
    if (!archetypes.length) {
      ui.notifications.error("Es wurden keine DSA5-Charaktervorlagen in den installierten Kompendien gefunden.");
      return false;
    }

    const candidates = filterCandidates(archetypes, role, options);
    if (!candidates.length) {
      const roleCandidates = archetypes.filter((candidate) => candidate.roles.includes(role));
      const roleLabel = getRequestedTraditionLabel(role, options);
      const constraints = [
        options.species && options.species !== "any" ? `Spezies „${options.species}“` : null,
        options.culture && options.culture !== "any" ? `Kultur „${options.culture}“` : null,
        roleLabel,
      ].filter(Boolean).join(", ");
      const detail = roleCandidates.length
        ? ` Es gibt zwar ${roleCandidates.length} passende Vorlagen für diese Charakterart, aber keine erfüllt alle gewählten Filter.`
        : ` In den eingelesenen Kompendien wurde keine Vorlage für „${roleLabel}“ gefunden.`;
      ui.notifications.warn(`Keine passende Heldenvorlage gefunden (${constraints}).${detail} Der bestehende Charakter wurde nicht verändert.`);
      return false;
    }

    const selected = chooseCandidate(
      candidates,
      options.concept,
      options.selectionStyle,
      options.targetAP,
      role,
      options,
    );
    if (!selected?.source) {
      ui.notifications.error("Es konnte keine geeignete Heldenvorlage ausgewählt werden. Der bestehende Charakter wurde nicht verändert.");
      return false;
    }

    const result = await replaceCharacterFromTemplate(target, selected.source, { ...options, role });
    const combatInfo = result?.combatSkills?.length
      ? ` Zusätzlich ergänzt: ${result.combatSkills.join(", ")}.`
      : "";
    ui.notifications.info(`Held wurde aus der Vorlage „${selected.name}“ erstellt.${combatInfo}`);
    return true;
  } catch (error) {
    console.error(`${MODULE_ID} | Heldenerschaffung fehlgeschlagen`, error);
    ui.notifications.error(`Der Held konnte nicht erstellt werden: ${error?.message || error}`);
    return false;
  }
}

function filterCandidates(candidates, role, options) {
  let result = candidates.filter((candidate) => candidate.roles.includes(role));

  if (options.species && options.species !== "any") {
    const species = normalize(options.species);
    result = result.filter((candidate) => normalize(candidate.species) === species);
  }
  if (options.culture && options.culture !== "any") {
    const culture = normalize(options.culture);
    result = result.filter((candidate) => normalize(candidate.culture) === culture);
  }

  if (role === "clerical" && options.clericalTradition !== "any") {
    const needle = normalize(options.clericalTradition);
    result = result.filter((candidate) => candidate.searchText.includes(needle));
  }

  if (role === "magical") {
    if (options.magicalTradition !== "any") {
      const needle = normalize(options.magicalTradition);
      result = result.filter((candidate) => candidate.searchText.includes(needle));
    }
    if (options.magicalGuild !== "any") {
      if (options.magicalGuild === "ohne Gilde") {
        result = result.filter((candidate) => !/(weisse gilde|graue gilde|schwarze gilde)/.test(candidate.searchText));
      } else {
        const needle = normalize(options.magicalGuild);
        result = result.filter((candidate) => candidate.searchText.includes(needle));
      }
    }
  }

  if (role === "mundane") {
    if (options.characterPath === "fighter" || (options.fighterDirection && options.fighterDirection !== "any") || isFighterConcept(options.concept, options.fighterDirection, options.characterPath)) {
      if (options.fighterDirection && options.fighterDirection !== "any" && options.fighterDirection !== "combat") {
        result = result.filter((candidate) => matchesFighterDirection(candidate.searchText, options.fighterDirection));
      }
      const trained = result.filter((candidate) => candidate.combatCount > 0 || hasFighterKeywords(candidate.searchText));
      if (trained.length) result = trained;
    } else if (["profane", "hunter", "merchant", "artisan"].includes(options.characterPath)) {
      const focus = options.professionFocus && options.professionFocus !== "any" ? normalize(options.professionFocus) : "";
      const keywordGroups = {
        profane: /bauer|backer|zuckerbacker|wirt|schreiber|seefahrer|bote|gaukler|koch|schneider|schmied|schreiner|diener|bader|krauterkundiger|tagelohner/,
        hunter: /jager|waldlaufer|kundschafter|fallensteller|wildnislaufer/,
        merchant: /handler|kaufmann|kramer|fernhandler|karawanenfuhrer/,
        artisan: /handwerker|zuckerbacker|backer|schmied|schreiner|koch|schneider|topfer/,
      };
      result = result.filter((candidate) => {
        const text = candidate.searchText;
        return focus ? text.includes(focus) : keywordGroups[options.characterPath].test(text);
      });
    }
  }

  return result;
}

function matchesFighterDirection(searchText, direction) {
  const aliases = {
    "Elenviner Krieger": ["elenviner krieger", "elenvina", "kriegerakademie elenvina"],
    "Gardist": ["gardist", "stadtwache", "leibwache", "garde"],
    "Krieger": ["krieger", "kriegerakademie"],
    "Söldner": ["soldner"],
    "Ritter": ["ritter", "ritterlich"],
    "Gladiator": ["gladiator"],
    "Schwertgeselle": ["schwertgeselle", "schwertgesellin"],
    "Stammeskrieger": ["stammeskrieger"],
    "Waffenknecht": ["waffenknecht"],
    "Soldat": ["soldat", "soldatin"],
    "Fernkämpfer": ["fernkampfer", "bogenschutze"],
    "Schildkämpfer": ["schildkampfer"],
  };
  const patterns = aliases[direction] ?? [normalize(direction)];
  return patterns.some((pattern) => searchText.includes(normalize(pattern)));
}

function chooseCandidate(candidates, concept, style, targetAP, role, options) {
  const terms = normalize(concept).split(/\s+/).filter((word) => word.length > 2 && !STOP_WORDS.has(word));
  const ranked = candidates.map((candidate) => {
    let score = 0;
    for (const term of terms) {
      if (candidate.searchText.includes(term)) score += term.length > 5 ? 3 : 1;
    }
    if (isFighterConcept(concept, options.fighterDirection, options.characterPath) && candidate.combatCount > 0) score += 4;
    if (role === "mundane" && candidate.combatCount > 0) score += 1;
    if (candidate.totalAP != null) score += Math.max(0, 3 - Math.abs(candidate.totalAP - targetAP) / 300);
    return { candidate, score };
  });

  if (style === "random" || !terms.length) return randomFrom(candidates);
  const maxScore = Math.max(...ranked.map((entry) => entry.score));
  if (maxScore <= 0) return randomFrom(candidates);

  const pool = ranked
    .filter((entry) => entry.score >= Math.max(1, maxScore - 1))
    .map((entry) => entry.candidate);
  return randomFrom(pool);
}

async function replaceCharacterFromTemplate(target, source, options) {
  const sourceData = source.toObject();
  const backup = {
    system: foundry.utils.duplicate(target.system),
    items: target.items.map((item) => item.toObject()),
    effects: target.effects.map((effect) => effect.toObject()),
    name: target.name,
  };

  options.templateSpentAP = Number(foundry.utils.getProperty(sourceData, "system.details.experience.spent")) || 0;
  const combatResult = await prepareCombatSkills(sourceData.items ?? [], options);
  sourceData.items = combatResult.items;
  foundry.utils.setProperty(sourceData, "system.details.experience.total", options.targetAP);
  foundry.utils.setProperty(sourceData, "system.details.experience.spent", combatResult.spentAP);

  try {
    const nextName = options.characterName || target.name || source.name;
    await target.update({ name: nextName, system: foundry.utils.duplicate(sourceData.system) });

    const oldItemIds = target.items.map((item) => item.id);
    if (oldItemIds.length) await target.deleteEmbeddedDocuments("Item", oldItemIds);

    const newItems = (sourceData.items ?? []).map((item) => stripDocumentIds(item));
    if (newItems.length) await target.createEmbeddedDocuments("Item", newItems);

    const oldEffectIds = target.effects.map((effect) => effect.id);
    if (oldEffectIds.length) await target.deleteEmbeddedDocuments("ActiveEffect", oldEffectIds);
    const newEffects = (sourceData.effects ?? []).map((effect) => stripDocumentIds(effect));
    if (newEffects.length) await target.createEmbeddedDocuments("ActiveEffect", newEffects);

    await target.setFlag(MODULE_ID, "generatedFrom", {
      sourceUuid: source.uuid,
      sourceName: source.name,
      role: options.role,
      concept: options.concept,
      targetAP: options.targetAP,
      clericalTradition: options.clericalTradition,
      fighterDirection: options.fighterDirection,
      combatStyle: options.combatStyle,
      magicalTradition: options.magicalTradition,
      magicalGuild: options.magicalGuild,
      addedCombatSkills: combatResult.addedNames,
      combatSkillAP: combatResult.addedAP,
      generatedAt: new Date().toISOString(),
      moduleVersion: MODULE_VERSION,
    });
    return { combatSkills: combatResult.addedNames, combatAP: combatResult.addedAP };
  } catch (error) {
    console.error(`${MODULE_ID} | Rollback nach Fehler gestartet`, error);
    try {
      const currentItems = target.items.map((item) => item.id);
      if (currentItems.length) await target.deleteEmbeddedDocuments("Item", currentItems);
      const currentEffects = target.effects.map((effect) => effect.id);
      if (currentEffects.length) await target.deleteEmbeddedDocuments("ActiveEffect", currentEffects);
      await target.update({ name: backup.name, system: backup.system });
      const restoredItems = backup.items.map((item) => stripDocumentIds(item));
      if (restoredItems.length) await target.createEmbeddedDocuments("Item", restoredItems);
      const restoredEffects = backup.effects.map((effect) => stripDocumentIds(effect));
      if (restoredEffects.length) await target.createEmbeddedDocuments("ActiveEffect", restoredEffects);
    } catch (rollbackError) {
      console.error(`${MODULE_ID} | Rollback fehlgeschlagen`, rollbackError);
      ui.notifications.error("Auch die Wiederherstellung des vorherigen Charakters ist fehlgeschlagen. Bitte prüfe den Actor und deine Backups.");
    }
    throw error;
  }
}

async function prepareCombatSkills(sourceItems, options) {
  const items = sourceItems.map((item) => foundry.utils.duplicate(item));
  // The template's already spent AP remain intact; newly added combat advances are added below.
  let spentAP = Number(options.templateSpentAP ?? 0);
  const totalAP = Number(options.targetAP) || 0;
  const role = options.role;
  const fighter = role === "mundane" && isFighterConcept(options.concept, options.fighterDirection, options.characterPath);
  const existing = items.filter((item) => item.type === "combatskill");
  const addedNames = [];
  let addedAP = 0;

  if (!fighter && role !== "mundane") return { items, spentAP, addedNames, addedAP };

  const combatTemplates = await getCombatSkillTemplates();
  if (!combatTemplates.length) {
    console.warn(`${MODULE_ID} | Keine Kampftechnik-Items im DSA5-Kompendium gefunden.`);
    return { items, spentAP, addedNames, addedAP };
  }

  if (fighter) {
    const groups = COMBAT_SKILL_GROUPS[options.combatStyle] ?? COMBAT_SKILL_GROUPS.balanced;
    const requested = [];
    for (const group of groups) {
      const skill = chooseAvailableCombatSkill(combatTemplates, group, requested);
      if (skill) requested.push(skill);
    }
    // Keep at least three techniques for a combat-focused character whenever the data exists.
    if (requested.length < 3) {
      for (const preferred of ["Raufen", "Schwerter", "Hiebwaffen", "Schilde", "Dolche", "Bögen", "Armbrüste"]) {
        const skill = chooseAvailableCombatSkill(combatTemplates, [preferred], requested);
        if (skill) requested.push(skill);
        if (requested.length >= 3) break;
      }
    }

    const baseRank = Math.min(getCreationGrade(totalAP).combatskill, Math.max(8, 8 + Math.floor(Math.max(0, totalAP - 900) / 300)));
    const targetRanks = requested.map((skill, index) => ({
      skill,
      target: Math.max(6, Math.min(getCreationGrade(totalAP).combatskill, baseRank - index * 2)),
    }));
    addedAP += await mergeCombatSkillTargets(items, targetRanks, combatTemplates, totalAP, spentAP);
    spentAP += addedAP;
    for (const target of targetRanks) {
      if (items.some((item) => item.type === "combatskill" && normalize(item.name) === normalize(target.skill.name))) {
        addedNames.push(target.skill.name);
      }
    }
  } else if (role === "mundane" && !existing.some((item) => normalize(item.name) === normalize("Raufen"))) {
    // Profane non-combat professions (for example bakers and craftsmen) get a modest
    // baseline in unarmed fighting rather than being left without any way to defend themselves.
    const raufen = chooseAvailableCombatSkill(combatTemplates, ["Raufen"], []);
    if (raufen) {
      const data = toPlainItem(raufen);
      foundry.utils.setProperty(data, "system.talentValue.value", 6);
      items.push(stripDocumentIds(data));
      addedNames.push(raufen.name);
    }
  }

  return { items, spentAP, addedNames: [...new Set(addedNames)], addedAP };
}

async function mergeCombatSkillTargets(items, targets, combatTemplates, totalAP, spentAP) {
  const utility = game.dsa5?.apps?.DSA5_Utility;
  const costFunction = utility?._calculateAdvCost;
  let addedAP = 0;

  for (const { skill, target } of targets) {
    let item = items.find((entry) => entry.type === "combatskill" && normalize(entry.name) === normalize(skill.name));
    if (!item) {
      const template = toPlainItem(skill);
      foundry.utils.setProperty(template, "system.talentValue.value", 6);
      item = stripDocumentIds(template);
      items.push(item);
    }

    const currentRank = Number(foundry.utils.getProperty(item, "system.talentValue.value")) || 6;
    if (currentRank >= target || typeof costFunction !== "function") continue;

    const stf = foundry.utils.getProperty(item, "system.StF.value") || "A";
    let newRank = currentRank;
    let cost = 0;
    for (let rank = Math.max(7, currentRank + 1); rank <= target; rank++) {
      const stepCost = Number(costFunction.call(utility, rank - 1, stf));
      if (!Number.isFinite(stepCost) || spentAP + addedAP + cost + stepCost > totalAP) break;
      cost += stepCost;
      newRank = rank;
    }
    if (newRank > currentRank) {
      foundry.utils.setProperty(item, "system.talentValue.value", newRank);
      addedAP += cost;
    }
  }
  return addedAP;
}

async function getCombatSkillTemplates() {
  if (combatSkillCache) return combatSkillCache;
  combatSkillCache = (async () => {
    const utility = game.dsa5?.apps?.DSA5_Utility;
    if (typeof utility?.allCombatSkills === "function") {
      const found = await utility.allCombatSkills();
      if (found?.length) return found;
    }

    const library = game.dsa5?.itemLibrary;
    if (typeof library?.getCategoryItems === "function") {
      const found = await library.getCategoryItems("combatskill");
      if (found?.length) return found;
    }

    const items = [];
    for (const pack of game.packs) {
      if (pack.documentName !== "Item") continue;
      const index = await pack.getIndex({ fields: ["name", "type"] });
      for (const entry of index.filter((item) => item.type === "combatskill")) {
        const document = await pack.getDocument(entry._id ?? entry.id);
        if (document) items.push(document);
      }
    }
    return items;
  })();

  try {
    return await combatSkillCache;
  } catch (error) {
    combatSkillCache = null;
    throw error;
  }
}

function chooseAvailableCombatSkill(templates, preferredNames, alreadySelected) {
  const selected = new Set(alreadySelected.map((item) => normalize(item.name)));
  const normalizedPreferences = preferredNames.map(normalize);
  const matches = templates.filter((item) => {
    const name = normalize(item.name);
    return !selected.has(name) && normalizedPreferences.some((preferred) => name === preferred || name.includes(preferred));
  });
  return randomFrom(matches);
}

function toPlainItem(item) {
  return item?.toObject ? item.toObject() : foundry.utils.duplicate(item);
}

function getCreationGrade(ap) {
  return CREATION_GRADES.find((grade) => ap >= grade.ap) ?? CREATION_GRADES[CREATION_GRADES.length - 1];
}

function getAPOptions() {
  const configured = Object.keys(game.dsa5?.config?.startXP ?? {})
    .map(Number)
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((a, b) => a - b);
  return configured.length ? configured : [900, 1000, 1100, 1200, 1400, 1700, 2100];
}

function formatAP(value) {
  return `${Number(value).toLocaleString("de-DE")} AP`;
}

function getRequestedTraditionLabel(role, options) {
  if (role === "clerical" && options.clericalTradition !== "any") return `${options.clericalTradition}-Geweihter`;
  if (role === "magical") {
    const parts = [];
    if (options.magicalTradition !== "any") parts.push(options.magicalTradition);
    if (options.magicalGuild !== "any") parts.push(options.magicalGuild);
    return parts.join(" / ") || "magischem Archetyp";
  }
  if (role === "mundane") {
    if (options.characterPath === "profane") return options.professionFocus === "any" ? "profane Profession" : options.professionFocus;
    if (options.characterPath === "fighter") return options.fighterDirection === "combat" ? "Kämpfer (beliebige Richtung)" : options.fighterDirection;
    if (options.characterPath === "hunter") return options.professionFocus === "any" ? "Jäger / Wildnischarakter" : options.professionFocus;
    if (options.characterPath === "merchant") return options.professionFocus === "any" ? "Händler" : options.professionFocus;
    if (options.characterPath === "artisan") return options.professionFocus === "any" ? "Handwerker" : options.professionFocus;
  }
  return ROLE_LABELS[role] ?? "Charakter";
}

function detectRole(concept) {
  const text = normalize(concept);
  if (/geweih|priester|priesterin|karmal|liturg|peraine|praios|rondra|phex|travia|efferd|ingerimm|tsa|boron|hesinde|firun|ifirn|rahja|kor|swafnir/.test(text)) return "clerical";
  if (/magier|magierin|zauber|hex|druid|elf|magisch|gildenmag|schwarzmag|graumag|weissmag|kristallomant|geode|scharlatan/.test(text)) return "magical";
  return "mundane";
}

function isFighterConcept(concept, direction, characterPath = "") {
  if (characterPath === "fighter") return true;
  if (direction && direction !== "any") return true;
  return /kampfer|krieger|kampf|soldner|ritter|gladiator|schwertgeselle|stammeskrieger|waffenknecht|fernkampfer|schildkampfer|soldat|leibwaechter|gardist/.test(normalize(concept));
}

function hasFighterKeywords(searchText) {
  return /krieger|kampfer|soldner|ritter|gladiator|schwertgeselle|stammeskrieger|waffenknecht|soldat|gardist/.test(searchText);
}

function randomFrom(items) {
  if (!items?.length) return null;
  return items[Math.floor(Math.random() * items.length)];
}

function stripDocumentIds(documentData) {
  const data = foundry.utils.duplicate(documentData);
  delete data._id;
  delete data.id;
  delete data.folder;
  delete data.sort;
  return data;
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

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}
