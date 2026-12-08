// The actions this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls this site, the bridge loads it in a hidden frame on this site's origin, which has
// no page. Only the names in the manifest's "actions.agentTools" reach a partner's agents.
//
// The shared read returns only fictional public demo data: the plant's facts, the live
// demo unit metrics and the recommended dispatch. It never returns a visitor's dispatch
// scenario or saved plan, which live only on the visitor's own page.
import { PlantData } from "../js/plant-data.js";
// The page's facts reader. The bridge frame has none of the page's elements, so this
// import creates no page object: script.js only starts one where #unit-1-load exists.
import { App } from "../script.js";
// Parsing a page needs the runtime's Trusted Types policy where the site turns them on.
import { trustedHtml } from "../runtime/trusted-types.js";

/**
 * Shares this site's read with the agent sites that call its network.
 *
 * A partner's agent calls it from the partner's page. The read runs here, in a hidden
 * frame on this site's origin, with this site's own code. Nothing here can see the page
 * or what one visitor did on it, such as their dispatch scenario or saved plan.
 */
class BridgeActions {
  /**
   * Every site on the web. This read returns only what the public page shows:
   * fictional demo plant facts and demo metrics, so any caller may use it.
   */
  static EVERY_SITE = ["*"];

  /**
   * The site's page, for facts that only its HTML holds.
   */
  static PAGE = new URL("../index.html", import.meta.url).href;

  /**
   * Register the shared read.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.readStateAction());
  }

  /**
   * Describe the shared read of the plant's data and the page's facts.
   *
   * :return: The action definition.
   */
  static readStateAction() {
    return {
      // The page's own action has the same name and input, so the network's
      // instructions fit both.
      name: "get_plant_state",
      description: "Read the fictional demo plant (name, type, fuel, emission controls, load limits), both units with live demo metrics (load, coal consumption in gce/kWh, net efficiency, CO2, SO2, NOx, dust), the plant totals and the recommended lowest-coal split for the default 1020 MW target, and the page's facts. Changes nothing. Call it before answering about any of these. All figures are fictional demo data.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readState,
    };
  }

  /**
   * Read the plant's data, and the facts that only the page's HTML holds.
   *
   * :return: A promise of the data and the page's facts.
   */
  static async readState() {
    const page = await BridgeActions.readPage(BridgeActions.PAGE);
    const now = new Date();
    const live = PlantData.PLANT.units.map((unit) => PlantData.unitMetrics(unit, PlantData.liveLoadMW(unit, now)));
    return {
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
      recommended: PlantData.recommendDispatch(1020),
      pageFacts: App.factsIn(page),
    };
  }

  /**
   * Fetch one of the site's pages and parse it, so its facts can be read as on the page.
   *
   * :param url: The page's address.
   * :return: A promise of the parsed document, with links resolved against the page.
   * :raises Error: When there is no DOMParser, or the page cannot be read.
   */
  static async readPage(url) {
    // Check first: Node has fetch but no DOMParser, so a test never sends a real request.
    if (typeof DOMParser === "undefined") {
      throw new Error("Reading the site's page needs a browser.");
    }
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`The site's page answered ${response.status}.`);
    }
    const page = new DOMParser().parseFromString(trustedHtml(await response.text()), "text/html");
    // A parsed page resolves links against this frame's address. A base element makes
    // them resolve against the page's own address, as they do on the page.
    const base = page.createElement("base");
    base.href = url;
    page.head.prepend(base);
    return page;
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
