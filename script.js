// Blackstone Ridge Power Station's page: the dashboard, the dispatch forms and
// the demo dispatch plan. The page's own buttons and forms, and the assistant
// (site-actions.js and site.js), call the same methods on App.page, so both
// follow one set of rules.
//
// All plant figures are fictional demo data (see js/plant-data.js).
import { PlantData } from "./js/plant-data.js";

/**
 * Runs the power station page and keeps its state in page memory.
 *
 * One instance, App.page, exists per page. Its operations check their whole
 * input first, refuse by returning {ok: false, reason, field} and change
 * nothing then. Focus moves and form resets stay in the page's own handlers,
 * so the assistant never moves focus or erases what the visitor typed.
 */
export class App {
  /**
   * The page object that the page, site-actions.js and site.js share. Set once below.
   */
  static page = null;

  /**
   * A fixed clock for tests, as a date-time string such as "2026-12-08T14:30:00", or
   * null for the real clock.
   */
  static fixedNow = null;

  /**
   * Facts that only the page's HTML holds, by topic, with the id of the element that
   * holds each one.
   */
  static FACTS = {
    demo: "demo-note",
    about: "about-note",
    limits: "limits-note",
    contact: "contact-note",
  };

  /**
   * Find the page's elements and start with the recommended dispatch for 1020 MW.
   */
  constructor() {
    // The dispatch scenario the visitor and the assistant change together.
    // Goes up on every dispatch change, so a saved plan never uses a scenario
    // the visitor did not see.
    this.version = 0;
    this.savedPlan = null;
    this.planCount = 0;
    const recommended = PlantData.recommendDispatch(1020);
    this.scenario = {
      targetMW: recommended.targetMW,
      unit1MW: recommended.unit1MW,
      unit2MW: recommended.unit2MW,
    };
    this.targetForm = document.querySelector("#target-form");
    this.targetField = document.querySelector("#target-load");
    this.unitsForm = document.querySelector("#units-form");
    this.unit1Field = document.querySelector("#unit-1-set");
    this.unit2Field = document.querySelector("#unit-2-set");
    this.saveForm = document.querySelector("#save-form");
    this.saveButton = document.querySelector("#save-plan");
    this.savedPanel = document.querySelector("#saved-plan");
    this.dispatchStatus = document.querySelector("#dispatch-status");
  }

  /**
   * Return the current time, or the fixed test clock when one is set.
   *
   * :return: The current date and time.
   */
  static now() {
    return App.fixedNow === null ? new Date() : new Date(App.fixedNow);
  }

  /**
   * Today as the page shows it: the date the actions take, with its weekday,
   * and the time.
   *
   * :return: The date, weekday and time.
   */
  static today() {
    const now = App.now();
    const date = now.toISOString().slice(0, 10);
    const weekday = new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(now);
    const time = new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);
    return { date: date, weekday: weekday, time: time };
  }

  /**
   * Build a refusal: nothing changed, and the reason says what to fix.
   *
   * :param reason: The message for the visitor.
   * :param field: The input the message is about.
   * :return: The refusal.
   */
  static refusal(reason, field) {
    return {
      ok: false,
      reason: reason,
      field: field,
    };
  }

  /**
   * Collapse the white space in page text, as a reader sees it.
   *
   * :param text: The text.
   * :return: The text on one line, trimmed.
   */
  static plain(text) {
    return String(text).replace(/\s+/g, " ").trim();
  }

  /**
   * Create an element with optional text and class. textContent keeps visitor input as data.
   *
   * :param tag: The tag name.
   * :param text: The text, or undefined for none.
   * :param className: The class, or undefined for none.
   * :return: The new element.
   */
  static element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) {
      node.textContent = text;
    }
    if (className) {
      node.className = className;
    }
    return node;
  }

  /**
   * Connect the forms, render the dashboard and the scenario, and start the live
   * demo ticker in a browser. The ticker never runs under Node tests.
   */
  start() {
    this.targetForm.addEventListener("submit", this.onTargetSubmit.bind(this));
    this.unitsForm.addEventListener("submit", this.onUnitsSubmit.bind(this));
    this.saveForm.addEventListener("submit", this.onSaveSubmit.bind(this));
    this.targetField.addEventListener("input", this.clearMessage.bind(this));
    this.unit1Field.addEventListener("input", this.clearMessage.bind(this));
    this.unit2Field.addEventListener("input", this.clearMessage.bind(this));
    this.renderAll();
    if (typeof window !== "undefined") {
      setInterval(this.renderLive.bind(this), 5000);
    }
  }

  /**
   * Read the page's data and state for the assistant: today's date and time,
   * the plant and its units with live demo metrics, the plant totals, the
   * dispatch scenario with its version and recommendation, the saved demo
   * plan in this tab, and the page-only facts.
   *
   * :return: The state as plain JSON, with copies rather than live objects.
   */
  getState() {
    const now = App.now();
    const live = PlantData.PLANT.units.map((unit) => PlantData.unitMetrics(unit, PlantData.liveLoadMW(unit, now)));
    const current = [
      PlantData.unitMetrics(PlantData.PLANT.units[0], this.scenario.unit1MW),
      PlantData.unitMetrics(PlantData.PLANT.units[1], this.scenario.unit2MW),
    ];
    return {
      today: App.today(),
      fictional: true,
      plant: {
        name: PlantData.PLANT.name,
        location: PlantData.PLANT.location,
        description: PlantData.PLANT.description,
        type: PlantData.PLANT.type,
        fuel: PlantData.PLANT.fuel,
        emissionControls: PlantData.PLANT.emissionControls,
        capacityMW: PlantData.PLANT.capacityMW,
        minLoadMW: PlantData.MIN_LOAD_MW,
        maxLoadMW: PlantData.MAX_LOAD_MW,
        minTotalMW: PlantData.MIN_TOTAL_MW,
        maxTotalMW: PlantData.MAX_TOTAL_MW,
      },
      units: live,
      totals: PlantData.plantTotals(live),
      dispatch: {
        targetMW: this.scenario.targetMW,
        unit1MW: this.scenario.unit1MW,
        unit2MW: this.scenario.unit2MW,
        version: this.version,
        expected: PlantData.plantTotals(current),
        recommended: PlantData.recommendDispatch(this.scenario.targetMW),
      },
      savedPlan: this.savedPlan === null ? null : JSON.parse(JSON.stringify(this.savedPlan)),
      pageFacts: App.factsIn(document),
    };
  }

  /**
   * Read the facts that only the page's HTML holds, with each link's address.
   *
   * :param doc: The document to read.
   * :return: The facts by topic, each with its text and links.
   */
  static factsIn(doc) {
    const facts = {};
    for (const [topic, id] of Object.entries(App.FACTS)) {
      facts[topic] = App.fact(doc.querySelector(`#${id}`));
    }
    return facts;
  }

  /**
   * Read one page element's text and the address of each link in it.
   *
   * :param element: The element.
   * :return: The text and the links.
   */
  static fact(element) {
    const links = [];
    // textContent leaves out a link's address, so read each href too.
    for (const link of element.querySelectorAll("a")) {
      links.push({
        text: App.plain(link.textContent),
        href: link.href,
      });
    }
    return {
      text: App.plain(element.textContent),
      links: links,
    };
  }

  /**
   * Set the total target load and apply the lowest-coal split for it.
   *
   * :param targetMW: The total load in MW, 600 to 1200.
   * :return: The new scenario with its recommendation, or a refusal.
   */
  setDispatchTarget(targetMW) {
    if (!Number.isInteger(targetMW)) {
      return App.refusal("The target load must be a whole number of MW.", "targetMW");
    }
    if (targetMW < PlantData.MIN_TOTAL_MW || targetMW > PlantData.MAX_TOTAL_MW) {
      return App.refusal(`The target load must be between ${PlantData.MIN_TOTAL_MW} and ${PlantData.MAX_TOTAL_MW} MW.`, "targetMW");
    }
    const recommended = PlantData.recommendDispatch(targetMW);
    this.scenario = {
      targetMW: recommended.targetMW,
      unit1MW: recommended.unit1MW,
      unit2MW: recommended.unit2MW,
    };
    this.version += 1;
    this.renderScenario();
    return {
      ok: true,
      scenario: {
        targetMW: this.scenario.targetMW,
        unit1MW: this.scenario.unit1MW,
        unit2MW: this.scenario.unit2MW,
        version: this.version,
      },
      recommendation: recommended,
    };
  }

  /**
   * Set one unit's load, keeping the other unit where it is.
   *
   * :param unitId: "unit1" or "unit2".
   * :param loadMW: The unit's load in MW, 300 to 600.
   * :return: The new scenario with its expected metrics, or a refusal.
   */
  setUnitLoad(unitId, loadMW) {
    const unit = PlantData.findUnit(unitId);
    if (unit === null) {
      return App.refusal(`There is no unit called ${unitId}.`, "unitId");
    }
    if (!Number.isInteger(loadMW)) {
      return App.refusal("A unit load must be a whole number of MW.", "loadMW");
    }
    if (loadMW < PlantData.MIN_LOAD_MW || loadMW > PlantData.MAX_LOAD_MW) {
      return App.refusal(`A unit load must be between ${PlantData.MIN_LOAD_MW} and ${PlantData.MAX_LOAD_MW} MW.`, "loadMW");
    }
    const other = unitId === "unit1" ? this.scenario.unit2MW : this.scenario.unit1MW;
    const total = loadMW + other;
    if (total < PlantData.MIN_TOTAL_MW || total > PlantData.MAX_TOTAL_MW) {
      return App.refusal(`The two units together must stay between ${PlantData.MIN_TOTAL_MW} and ${PlantData.MAX_TOTAL_MW} MW.`, "loadMW");
    }
    if (unitId === "unit1") {
      this.scenario.unit1MW = loadMW;
    } else {
      this.scenario.unit2MW = loadMW;
    }
    this.scenario.targetMW = total;
    this.version += 1;
    this.renderScenario();
    return {
      ok: true,
      scenario: {
        targetMW: this.scenario.targetMW,
        unit1MW: this.scenario.unit1MW,
        unit2MW: this.scenario.unit2MW,
        version: this.version,
      },
      expected: PlantData.plantTotals([
        PlantData.unitMetrics(PlantData.PLANT.units[0], this.scenario.unit1MW),
        PlantData.unitMetrics(PlantData.PLANT.units[1], this.scenario.unit2MW),
      ]),
    };
  }

  /**
   * Set both units' loads at once, for the page's own form. Checks both
   * before changing either.
   *
   * :param unit1MW: Unit 1's load in MW.
   * :param unit2MW: Unit 2's load in MW.
   * :return: The new scenario, or a refusal.
   */
  setUnitLoads(unit1MW, unit2MW) {
    for (const [loadMW, field] of [[unit1MW, "unit1MW"], [unit2MW, "unit2MW"]]) {
      if (!Number.isInteger(loadMW)) {
        return App.refusal("A unit load must be a whole number of MW.", field);
      }
      if (loadMW < PlantData.MIN_LOAD_MW || loadMW > PlantData.MAX_LOAD_MW) {
        return App.refusal(`A unit load must be between ${PlantData.MIN_LOAD_MW} and ${PlantData.MAX_LOAD_MW} MW.`, field);
      }
    }
    const total = unit1MW + unit2MW;
    if (total < PlantData.MIN_TOTAL_MW || total > PlantData.MAX_TOTAL_MW) {
      return App.refusal(`The two units together must stay between ${PlantData.MIN_TOTAL_MW} and ${PlantData.MAX_TOTAL_MW} MW.`, "unit1MW");
    }
    this.scenario = { targetMW: total, unit1MW: unit1MW, unit2MW: unit2MW };
    this.version += 1;
    this.renderScenario();
    return {
      ok: true,
      scenario: {
        targetMW: this.scenario.targetMW,
        unit1MW: this.scenario.unit1MW,
        unit2MW: this.scenario.unit2MW,
        version: this.version,
      },
    };
  }

  /**
   * The read-only check a dispatch plan runs first: the scenario version the
   * visitor saw must still be current.
   *
   * :param args: The save arguments, with expectedVersion.
   * :return: The check with the plan preview, or a refusal.
   */
  checkPlan(args) {
    if (args.expectedVersion !== this.version) {
      return App.refusal("The dispatch changed since you saw it. Please look at the current dispatch and save it again.", "expectedVersion");
    }
    const metrics = PlantData.plantTotals([
      PlantData.unitMetrics(PlantData.PLANT.units[0], this.scenario.unit1MW),
      PlantData.unitMetrics(PlantData.PLANT.units[1], this.scenario.unit2MW),
    ]);
    return {
      ok: true,
      targetMW: this.scenario.targetMW,
      unit1MW: this.scenario.unit1MW,
      unit2MW: this.scenario.unit2MW,
      version: this.version,
      expectedCoalGcePerKWh: metrics.avgCoalGcePerKWh,
      expectedEfficiencyPct: metrics.avgEfficiencyPct,
      expectedCo2TonnesPerHour: metrics.totalCo2TonnesPerHour,
    };
  }

  /**
   * Save the current dispatch scenario as a demo plan. This is a demo record
   * in this tab only: it controls no real plant.
   *
   * :param args: The save arguments, with expectedVersion.
   * :return: The saved plan receipt, or a refusal.
   */
  savePlan(args) {
    const check = this.checkPlan(args);
    if (!check.ok) {
      return check;
    }
    this.planCount += 1;
    const date = App.today().date.replaceAll("-", "");
    const plan = {
      id: `DSP-${date}-${String(this.planCount).padStart(4, "0")}`,
      targetMW: this.scenario.targetMW,
      unit1MW: this.scenario.unit1MW,
      unit2MW: this.scenario.unit2MW,
      version: this.version,
      expectedCoalGcePerKWh: check.expectedCoalGcePerKWh,
      expectedEfficiencyPct: check.expectedEfficiencyPct,
      expectedCo2TonnesPerHour: check.expectedCo2TonnesPerHour,
      savedAt: App.today().weekday,
    };
    this.savedPlan = plan;
    this.renderSavedPlan();
    return {
      ok: true,
      plan: JSON.parse(JSON.stringify(plan)),
    };
  }

  /**
   * Render the live unit cards and the plant totals.
   */
  renderLive() {
    const now = App.now();
    const live = PlantData.PLANT.units.map((unit) => PlantData.unitMetrics(unit, PlantData.liveLoadMW(unit, now)));
    for (const metrics of live) {
      const prefix = metrics.id === "unit1" ? "#unit-1" : "#unit-2";
      const load = document.querySelector(`${prefix}-load`);
      if (load !== null) {
        load.textContent = `${metrics.loadMW} MW`;
      }
      const coal = document.querySelector(`${prefix}-coal`);
      if (coal !== null) {
        coal.textContent = `${metrics.coalGcePerKWh} gce/kWh`;
      }
      const eff = document.querySelector(`${prefix}-eff`);
      if (eff !== null) {
        eff.textContent = `${metrics.efficiencyPct}%`;
      }
      const co2 = document.querySelector(`${prefix}-co2`);
      if (co2 !== null) {
        co2.textContent = `${metrics.co2TonnesPerHour} t/h`;
      }
      const emissions = document.querySelector(`${prefix}-emissions`);
      if (emissions !== null) {
        emissions.textContent = `SO2 ${metrics.so2KgPerHour} kg/h · NOx ${metrics.noxKgPerHour} kg/h · dust ${metrics.dustKgPerHour} kg/h`;
      }
    }
    const totals = PlantData.plantTotals(live);
    const totalLoad = document.querySelector("#total-load");
    if (totalLoad !== null) {
      totalLoad.textContent = `${totals.totalLoadMW} MW`;
    }
    const totalCoal = document.querySelector("#total-coal");
    if (totalCoal !== null) {
      totalCoal.textContent = `${totals.avgCoalGcePerKWh} gce/kWh`;
    }
    const totalEff = document.querySelector("#total-eff");
    if (totalEff !== null) {
      totalEff.textContent = `${totals.avgEfficiencyPct}%`;
    }
    const totalCo2 = document.querySelector("#total-co2");
    if (totalCo2 !== null) {
      totalCo2.textContent = `${totals.totalCo2TonnesPerHour} t/h`;
    }
  }

  /**
   * Render the dispatch scenario panel.
   */
  renderScenario() {
    const setText = (id, text) => {
      const element = document.querySelector(id);
      if (element !== null) {
        element.textContent = text;
      }
    };
    setText("#scenario-target", `${this.scenario.targetMW} MW`);
    setText("#scenario-unit1", `${this.scenario.unit1MW} MW`);
    setText("#scenario-unit2", `${this.scenario.unit2MW} MW`);
    setText("#scenario-version", String(this.version));
    const recommended = PlantData.recommendDispatch(this.scenario.targetMW);
    setText("#scenario-note", `Lowest-coal split for ${this.scenario.targetMW} MW: Unit 1 ${recommended.unit1MW} MW, Unit 2 ${recommended.unit2MW} MW, ${recommended.avgCoalGcePerKWh} gce/kWh, ${recommended.avgEfficiencyPct}% efficient.`);
    const metrics = PlantData.plantTotals([
      PlantData.unitMetrics(PlantData.PLANT.units[0], this.scenario.unit1MW),
      PlantData.unitMetrics(PlantData.PLANT.units[1], this.scenario.unit2MW),
    ]);
    setText("#scenario-coal", `${metrics.avgCoalGcePerKWh} gce/kWh`);
    setText("#scenario-eff", `${metrics.avgEfficiencyPct}%`);
    setText("#scenario-co2", `${metrics.totalCo2TonnesPerHour} t/h`);
    const unit1Field = document.querySelector("#unit-1-set");
    if (unit1Field !== null) {
      unit1Field.value = String(this.scenario.unit1MW);
    }
    const unit2Field = document.querySelector("#unit-2-set");
    if (unit2Field !== null) {
      unit2Field.value = String(this.scenario.unit2MW);
    }
    const targetField = document.querySelector("#target-load");
    if (targetField !== null) {
      targetField.value = String(this.scenario.targetMW);
    }
  }

  /**
   * Render the saved demo plan panel.
   */
  renderSavedPlan() {
    if (this.savedPlan === null) {
      return;
    }
    const panel = document.querySelector("#saved-plan");
    if (panel !== null) {
      panel.hidden = false;
    }
    const summary = document.querySelector("#saved-plan-summary");
    if (summary !== null) {
      summary.textContent = `Demo dispatch plan ${this.savedPlan.id} saved: Unit 1 ${this.savedPlan.unit1MW} MW, Unit 2 ${this.savedPlan.unit2MW} MW, ${this.savedPlan.expectedCoalGcePerKWh} gce/kWh, ${this.savedPlan.expectedEfficiencyPct}% efficient.`;
    }
  }

  /**
   * Render everything: live values, the scenario and the saved plan.
   */
  renderAll() {
    this.renderLive();
    this.renderScenario();
    this.renderSavedPlan();
  }

  /**
   * Handle the target form: apply the lowest-coal split for the target, or
   * show the site's message on the field it is about.
   *
   * :param event: The submit event.
   */
  onTargetSubmit(event) {
    event.preventDefault();
    const result = this.setDispatchTarget(Number(this.targetField.value));
    if (!result.ok) {
      this.targetField.setCustomValidity(result.reason);
      this.targetForm.reportValidity();
      return;
    }
    this.dispatchStatus.textContent = `Dispatch set: Unit 1 ${result.scenario.unit1MW} MW, Unit 2 ${result.scenario.unit2MW} MW.`;
  }

  /**
   * Handle the units form: set both units' loads, or show the site's message
   * on the field it is about.
   *
   * :param event: The submit event.
   */
  onUnitsSubmit(event) {
    event.preventDefault();
    const result = this.setUnitLoads(Number(this.unit1Field.value), Number(this.unit2Field.value));
    if (!result.ok) {
      const field = result.field === "unit2MW" ? this.unit2Field : this.unit1Field;
      field.setCustomValidity(result.reason);
      this.unitsForm.reportValidity();
      return;
    }
    this.dispatchStatus.textContent = `Dispatch set: Unit 1 ${result.scenario.unit1MW} MW, Unit 2 ${result.scenario.unit2MW} MW.`;
  }

  /**
   * Handle the save form: save the dispatch plan the visitor sees, or show
   * the site's message. Then focus the saved plan.
   *
   * :param event: The submit event.
   */
  onSaveSubmit(event) {
    event.preventDefault();
    const result = this.savePlan({ expectedVersion: this.version });
    if (!result.ok) {
      this.dispatchStatus.textContent = result.reason;
      return;
    }
    this.dispatchStatus.textContent = `Demo dispatch plan ${result.plan.id} saved.`;
    this.savedPanel.focus();
  }

  /**
   * Clear a field's message as soon as the visitor edits it.
   *
   * :param event: The input event.
   */
  clearMessage(event) {
    event.target.setCustomValidity("");
  }
}

// Start only on the site's page. The action bridge (bridge/bridge-actions.js)
// imports the plant data directly, in a frame that has none of the page's elements.
if (typeof document !== "undefined" && document.querySelector("#unit-1-load")) {
  App.page = new App();
  App.page.start();
}
