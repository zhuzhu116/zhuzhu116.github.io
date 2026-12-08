// Fictional demo data for Blackstone Ridge Power Station.
//
// Every number here is invented for this demo site. This is not a real power
// plant, and none of these figures describe any real unit. The site labels all
// of it as fictional demo data.
//
// The physics uses the standard Chinese metric for coal-fired units: net
// standard-coal consumption in grams of coal equivalent per kWh (gce/kWh).
// Standard coal is 29.307 MJ/kg (7000 kcal/kg), so net efficiency is
// 3.6 / (coal_gce_per_kWh * 0.029307), and one kg of standard coal makes
// about 2.66 kg of CO2. A 600 MW supercritical unit at full load burns about
// 287-292 gce/kWh, about 42% efficient, about 780 g CO2/kWh.

/**
 * The plant's data and the curves the page and the bridge share.
 * No DOM is used here, so the action bridge can import this in a frame
 * that has no page.
 */
export class PlantData {
  /**
   * The plant and its units. Loads are in MW; coal in gce/kWh.
   */
  static PLANT = {
    name: "Blackstone Ridge Power Station",
    location: "Blackstone Ridge (fictional demo site)",
    description: "A fictional 2 x 600 MW supercritical coal-fired power station, built only to demonstrate this agentic website.",
    type: "2 x 600 MW supercritical coal-fired units",
    fuel: "Bituminous coal, design lower heating value 21 MJ/kg",
    emissionControls: "Flue-gas desulfurization (FGD), selective catalytic reduction (SCR), electrostatic precipitator (ESP)",
    units: [
      {
        id: "unit1",
        name: "Unit 1",
        capacityMW: 600,
        commissioned: 2018,
        baseCoalGcePerKWh: 292,
        baseLoadMW: 540,
      },
      {
        id: "unit2",
        name: "Unit 2",
        capacityMW: 600,
        commissioned: 2020,
        baseCoalGcePerKWh: 287,
        baseLoadMW: 480,
      },
    ],
  };

  /** Minimum and maximum load of one unit, in MW. */
  static MIN_LOAD_MW = 300;
  static MAX_LOAD_MW = 600;
  /** Minimum and maximum total load of the plant, in MW. */
  static MIN_TOTAL_MW = 600;
  static MAX_TOTAL_MW = 1200;

  /** Lower heating value of standard coal, MJ/kg. */
  static STANDARD_COAL_LHV_MJ_PER_KG = 29.307;
  /** kg of CO2 per kg of standard coal. */
  static CO2_KG_PER_KGCE = 2.66;
  /** Flue-gas volume per kWh generated, Nm3/kWh. */
  static FLUE_GAS_NM3_PER_KWH = 3.1;
  /** Outlet concentrations after FGD, SCR and ESP, mg/Nm3. */
  static SO2_MG_PER_NM3 = 28;
  static NOX_MG_PER_NM3 = 42;
  static DUST_MG_PER_NM3 = 4.5;

  /**
   * Round to one decimal place, for numbers the page shows.
   *
   * :param value: The number.
   * :return: The number rounded to one decimal.
   */
  static round1(value) {
    return Math.round(value * 10) / 10;
  }

  /**
   * Net standard-coal consumption of one unit at a load.
   * Part-load operation costs more coal per kWh: the curve rises with the
   * square of the unloaded fraction.
   *
   * :param unit: One of PLANT.units.
   * :param loadMW: The unit's load in MW.
   * :return: gce/kWh.
   */
  static coalPerKWh(unit, loadMW) {
    const fraction = loadMW / unit.capacityMW;
    return unit.baseCoalGcePerKWh + 90 * (1 - fraction) * (1 - fraction);
  }

  /**
   * Net efficiency from standard-coal consumption.
   *
   * :param coalGcePerKWh: gce/kWh.
   * :return: Efficiency in percent.
   */
  static efficiencyPct(coalGcePerKWh) {
    return (3.6 / (coalGcePerKWh * (PlantData.STANDARD_COAL_LHV_MJ_PER_KG / 1000))) * 100;
  }

  /**
   * Live demo load of one unit: its base load plus a slow sinusoidal drift,
   * so the dashboard looks alive. It is a function of the clock only.
   *
   * :param unit: One of PLANT.units.
   * :param now: The current date and time.
   * :return: MW, rounded to a whole number.
   */
  static liveLoadMW(unit, now) {
    const phase = unit.id === "unit1" ? 0 : 2.1;
    const drift = 6 * Math.sin((now.getTime() / 600000) * Math.PI * 2 + phase);
    return Math.round(unit.baseLoadMW + drift);
  }

  /**
   * The full metric set for one unit at a load.
   *
   * :param unit: One of PLANT.units.
   * :param loadMW: The unit's load in MW.
   * :return: Plain JSON with load, coal, efficiency and emissions.
   */
  static unitMetrics(unit, loadMW) {
    const coal = PlantData.coalPerKWh(unit, loadMW);
    const coalKgPerHour = loadMW * 1000 * coal / 1000;
    const flueGasNm3PerHour = loadMW * 1000 * PlantData.FLUE_GAS_NM3_PER_KWH;
    return {
      id: unit.id,
      name: unit.name,
      capacityMW: unit.capacityMW,
      commissioned: unit.commissioned,
      loadMW: loadMW,
      loadPct: PlantData.round1((loadMW / unit.capacityMW) * 100),
      coalGcePerKWh: PlantData.round1(coal),
      efficiencyPct: PlantData.round1(PlantData.efficiencyPct(coal)),
      coalTonnesPerHour: PlantData.round1(coalKgPerHour / 1000),
      co2TonnesPerHour: PlantData.round1((coalKgPerHour * PlantData.CO2_KG_PER_KGCE) / 1000),
      so2KgPerHour: PlantData.round1((flueGasNm3PerHour * PlantData.SO2_MG_PER_NM3) / 1000000),
      noxKgPerHour: PlantData.round1((flueGasNm3PerHour * PlantData.NOX_MG_PER_NM3) / 1000000),
      dustKgPerHour: PlantData.round1((flueGasNm3PerHour * PlantData.DUST_MG_PER_NM3) / 1000000),
    };
  }

  /**
   * The plant totals for two unit metric sets.
   *
   * :param metrics: The two unit metric objects.
   * :return: Plain JSON totals.
   */
  static plantTotals(metrics) {
    const totalLoad = metrics[0].loadMW + metrics[1].loadMW;
    const totalCoalKg = metrics[0].coalTonnesPerHour * 1000 + metrics[1].coalTonnesPerHour * 1000;
    const avgCoal = totalCoalKg / totalLoad;
    return {
      totalLoadMW: totalLoad,
      avgCoalGcePerKWh: PlantData.round1(avgCoal),
      avgEfficiencyPct: PlantData.round1(PlantData.efficiencyPct(avgCoal)),
      totalCoalTonnesPerHour: PlantData.round1(totalCoalKg / 1000),
      totalCo2TonnesPerHour: PlantData.round1((totalCoalKg * PlantData.CO2_KG_PER_KGCE) / 1000),
    };
  }

  /**
   * The lowest-coal load split for a total target load. Each unit stays
   * between its minimum and maximum load. The search tries every whole-MW
   * split and keeps the one with the lowest total standard-coal use.
   *
   * :param targetMW: The total load in MW, 600 to 1200.
   * :return: The recommended split and its expected metrics.
   */
  static recommendDispatch(targetMW) {
    let best = null;
    for (let load1 = PlantData.MIN_LOAD_MW; load1 <= PlantData.MAX_LOAD_MW; load1 += 1) {
      const load2 = targetMW - load1;
      if (load2 < PlantData.MIN_LOAD_MW || load2 > PlantData.MAX_LOAD_MW) {
        continue;
      }
      const coal1 = load1 * 1000 * PlantData.coalPerKWh(PlantData.PLANT.units[0], load1);
      const coal2 = load2 * 1000 * PlantData.coalPerKWh(PlantData.PLANT.units[1], load2);
      const totalCoalKg = (coal1 + coal2) / 1000;
      if (best === null || totalCoalKg < best.totalCoalKgPerHour) {
        best = { unit1MW: load1, unit2MW: load2, totalCoalKgPerHour: totalCoalKg };
      }
    }
    const metrics = [
      PlantData.unitMetrics(PlantData.PLANT.units[0], best.unit1MW),
      PlantData.unitMetrics(PlantData.PLANT.units[1], best.unit2MW),
    ];
    return {
      targetMW: targetMW,
      unit1MW: best.unit1MW,
      unit2MW: best.unit2MW,
      totalCoalTonnesPerHour: PlantData.round1(best.totalCoalKgPerHour / 1000),
      avgCoalGcePerKWh: PlantData.round1(best.totalCoalKgPerHour / targetMW),
      avgEfficiencyPct: PlantData.round1(PlantData.efficiencyPct(best.totalCoalKgPerHour / targetMW)),
      co2TonnesPerHour: PlantData.round1((best.totalCoalKgPerHour * PlantData.CO2_KG_PER_KGCE) / 1000),
      units: metrics,
    };
  }

  /**
   * Find a unit by id.
   *
   * :param id: "unit1" or "unit2".
   * :return: The unit, or null.
   */
  static findUnit(id) {
    for (const unit of PlantData.PLANT.units) {
      if (unit.id === id) {
        return unit;
      }
    }
    return null;
  }
}
