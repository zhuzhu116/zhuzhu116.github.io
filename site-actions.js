// Registers Blackstone Ridge Power Station's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps a method on App.page, the page object script.js exports, so the
// assistant and the page's own buttons share one set of rules. This module imports
// script.js by the same URL index.html loads it from, so both use the same page state.
//
// All plant figures are fictional demo data.
import { App } from "./script.js";

/**
 * Describes the power station page's operations as actions the agents can call.
 *
 * The runtime checks arguments against inputSchema before execute runs, and asks the
 * visitor to confirm "irreversible" actions first. Operations refuse bad input by
 * returning {ok: false, reason, field} and change nothing then.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.setDispatchTargetAction());
    actions.register(SiteActions.setUnitLoadAction());
    actions.register(SiteActions.saveDispatchPlanAction());
  }

  /**
   * Describe the read action that returns the page's data and current state.
   *
   * :return: The action definition.
   */
  static readStateAction() {
    return {
      name: "get_plant_state",
      description: "Read the fictional demo plant (name, type, fuel, emission controls, load limits), both units with live demo metrics (load, coal consumption in gce/kWh, net efficiency, CO2, SO2, NOx, dust), the plant totals, the dispatch scenario with its version, the recommended lowest-coal split and its expected metrics, the saved demo dispatch plan in this tab, today's date and time, and the page's facts. Call it before answering about any of these, and again in each turn that needs it: the visitor can also use the page. All figures are fictional demo data.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readState,
    };
  }

  /**
   * Return a fresh copy of the page state.
   *
   * :return: The page state as plain JSON data.
   */
  static readState() {
    return App.page.getState();
  }

  /**
   * Describe the write that sets the total target load with the lowest-coal split.
   *
   * :return: The action definition.
   */
  static setDispatchTargetAction() {
    return {
      name: "set_dispatch_target",
      description: "Call it only when the visitor asks for a total target load. Sets the plant's total target load (600 to 1200 MW) and applies the lowest-coal split between the two units, updating the visible dispatch scenario. Returns the new scenario with its version and the recommended split with its expected coal use, efficiency and CO2, or ok false with a reason. Does not save a plan.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["targetMW"],
        properties: {
          targetMW: {
            type: "integer",
            minimum: 600,
            maximum: 1200,
            description: "The total target load in MW, as the visitor asked.",
          },
        },
      },
      execute: SiteActions.setDispatchTarget,
    };
  }

  /**
   * Set the target load through the page's own dispatch operation.
   *
   * :param args: The validated arguments with targetMW.
   * :return: The updated scenario, or a refusal.
   */
  static setDispatchTarget(args) {
    return App.page.setDispatchTarget(args.targetMW);
  }

  /**
   * Describe the write that sets one unit's load.
   *
   * :return: The action definition.
   */
  static setUnitLoadAction() {
    return {
      name: "set_unit_load",
      description: "Call it only when the visitor asks to change one unit's load. Sets one unit's load (300 to 600 MW), keeping the other unit where it is, and updates the visible dispatch scenario and its total. Returns the new scenario with its version and expected metrics, or ok false with a reason. Does not save a plan.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["unitId", "loadMW"],
        properties: {
          unitId: {
            type: "string",
            enum: ["unit1", "unit2"],
            description: "The unit to change, from website_get_plant_state.",
          },
          loadMW: {
            type: "integer",
            minimum: 300,
            maximum: 600,
            description: "The unit's new load in MW, as the visitor asked.",
          },
        },
      },
      execute: SiteActions.setUnitLoad,
    };
  }

  /**
   * Set a unit's load through the page's own dispatch operation.
   *
   * :param args: The validated arguments with unitId and loadMW.
   * :return: The updated scenario, or a refusal.
   */
  static setUnitLoad(args) {
    return App.page.setUnitLoad(args.unitId, args.loadMW);
  }

  /**
   * Describe the irreversible demo plan save that the visitor must confirm.
   *
   * :return: The action definition.
   */
  static saveDispatchPlanAction() {
    return {
      name: "save_dispatch_plan",
      description: "Save the current dispatch scenario as a demo dispatch plan in this tab. It stores only a demo record with a plan number; it controls no real plant. In the turn you call it, first call website_get_plant_state and wait for its result: this needs its current version, and results from earlier turns are not kept. The browser asks the visitor to confirm. The site refuses a stale expectedVersion. Returns the saved plan with its number, loads and expected coal use, efficiency and CO2.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["expectedVersion"],
        properties: {
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "The latest dispatch version in this turn: from website_get_plant_state, or from a dispatch change made after that read.",
          },
        },
      },
      execute: SiteActions.saveDispatchPlan,
    };
  }

  /**
   * Save the plan through the same operation the page's own form uses.
   *
   * :param args: The validated, visitor-confirmed arguments.
   * :return: The saved plan receipt, or {ok: false, reason} when the site refuses.
   * :raises Error: Only on an unexpected failure; the runtime then reports "unknown".
   */
  static saveDispatchPlan(args) {
    return App.page.savePlan(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
