/**
 * TrailGear v0.3 — Safe Legacy Data Migration (v0.1 / v0.2 -> v0.3) (TASK-007)
 * Never destroys legacy data; creates a pre-migration backup before transforming.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TGMigration = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function (root) {
  "use strict";

  function parseLegacyJSON(raw, label) {
    if (raw === null || raw === undefined || raw === "") return { ok: true, value: null };
    try {
      return { ok: true, value: JSON.parse(raw) };
    } catch {
      return { ok: false, error: `旧版数据「${label}」JSON 解析失败` };
    }
  }

  function mapLegacyStatus(oldStatus) {
    if (oldStatus === "packed") return "packed";
    if (oldStatus === "owned") return "ready";
    if (oldStatus === "wishlist") return "wishlist";
    if (oldStatus === "excluded") return "excluded";
    return "ready";
  }

  function inferCarry(gearId, catalogById, customById) {
    const g = catalogById.get(gearId) || customById.get(gearId);
    if (!g) return "base";
    if (g.defaultCarry === "worn" || g.defaultCarry === "consumable") return g.defaultCarry;
    if (g.category === "footwear") return "worn";
    return "base";
  }

  /**
   * Run startup migration if v0.3 schemaVersion is not yet initialized.
   *
   * @param {Object} adapter - TGStorage adapter
   * @param {Array} catalogGears - Standardized public catalog gears
   * @returns {Object} { status: "already_v03"|"fresh"|"migrated"|"failed", ... }
   */
  function runMigrationIfNeeded(adapter, catalogGears = []) {
    const KEYS = adapter.KEYS;
    const LEGACY = adapter.LEGACY_KEYS;

    const currentVersion = adapter.getRaw(KEYS.SCHEMA_VERSION);
    if (currentVersion === adapter.SCHEMA_VERSION) {
      return { status: "already_v03" };
    }

    const rawV2Packs = adapter.getRaw(LEGACY.PACKS_V2);
    const rawV2Active = adapter.getRaw(LEGACY.ACTIVE_PACK_V2);
    const rawV1Pack = adapter.getRaw(LEGACY.PACK_V1);
    const rawCustom = adapter.getRaw(LEGACY.CUSTOM_GEARS_V1);

    const hasLegacy = Boolean(rawV2Packs || rawV1Pack || rawCustom);
    if (!hasLegacy) {
      // Fresh v0.3 installation: create one starter default trip list
      const defaultPack = {
        id: "trip-default",
        name: "默认徒步行程",
        trailId: null,
        tripDate: "",
        days: 2,
        lodging: "camp",
        minTempC: null,
        maxTempC: null,
        rainRisk: "medium",
        windLevel: "medium",
        targetWeightG: 8000,
        budget: null,
        notes: "",
        consumables: { waterMl: 0, foodG: 0, fuelG: 0, otherG: 0 },
        items: []
      };
      const saveRes = adapter.saveAllV03({
        personalGear: [],
        packingLists: [defaultPack],
        activePackId: defaultPack.id,
        customGear: [],
        settings: {}
      });
      if (!saveRes.ok) {
        return { status: "failed", error: saveRes.error, legacyBackup: null };
      }
      return { status: "fresh" };
    }

    // Step 1: Save pre-migration backup snapshot (non-destructive)
    const legacyBackup = {
      backedUpAt: new Date().toISOString(),
      fromVersion: rawV2Packs ? "0.2" : "0.1",
      raw: {
        [LEGACY.PACKS_V2]: rawV2Packs,
        [LEGACY.ACTIVE_PACK_V2]: rawV2Active,
        [LEGACY.PACK_V1]: rawV1Pack,
        [LEGACY.CUSTOM_GEARS_V1]: rawCustom
      }
    };
    adapter.setJSON(KEYS.MIGRATION_BACKUP, legacyBackup);

    // Step 2: Parse & validate legacy JSON
    const pPacksV2 = parseLegacyJSON(rawV2Packs, "行程清单 v2");
    const pActiveV2 = parseLegacyJSON(rawV2Active, "当前行程 ID");
    const pPackV1 = parseLegacyJSON(rawV1Pack, "行程清单 v1");
    const pCustom = parseLegacyJSON(rawCustom, "自定义装备");

    const parseError = [pPacksV2, pActiveV2, pPackV1, pCustom].find((r) => !r.ok);
    if (parseError) {
      return {
        status: "failed",
        error: parseError.error,
        legacyBackup
      };
    }

    const legacyCustomList = Array.isArray(pCustom.value) ? pCustom.value : [];
    let legacyPacks = [];
    if (Array.isArray(pPacksV2.value) && pPacksV2.value.length > 0) {
      legacyPacks = pPacksV2.value;
    } else if (Array.isArray(pPackV1.value)) {
      legacyPacks = [{ id: "trip-default", name: "默认徒步行程", trailId: null, items: pPackV1.value }];
    } else {
      legacyPacks = [{ id: "trip-default", name: "默认徒步行程", trailId: null, items: [] }];
    }

    // Step 3: Transform into v0.3 models
    const catalogById = new Map(catalogGears.map((g) => [g.id, g]));
    const customById = new Map();
    const personalGear = [];
    const customToPersonalId = new Map();
    const ownedCatalogToPersonalId = new Map();

    // 3a. Migrate legacy custom gears into personalGear (gearId: null)
    legacyCustomList.forEach((cg, idx) => {
      if (!cg || typeof cg !== "object" || !cg.name) return;
      customById.set(cg.id, cg);
      const pid = `pg-migrated-custom-${idx + 1}-${Date.now()}`;
      const weightNum = Number(cg.weightG);
      const priceNum = Number(cg.price);
      personalGear.push({
        id: pid,
        gearId: null,
        legacyCustomId: cg.id || null,
        name: String(cg.name).trim(),
        brand: String(cg.brand || "自备").trim(),
        category: cg.category || "accessories",
        status: "owned",
        purchasePrice: Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : null,
        actualWeight: Number.isFinite(weightNum) && weightNum > 0 ? weightNum : null,
        quantity: 1,
        size: "",
        purchaseDate: "",
        usageCount: 0,
        defaultCarry: cg.defaultCarry || "base",
        notes: String(cg.buyingAdvice || cg.summary || "").trim(),
        image: cg.image || null
      });
      if (cg.id) customToPersonalId.set(cg.id, pid);
    });

    // 3b. Migrate packs -> packingLists
    const packingLists = legacyPacks.map((lp, pIdx) => {
      const packId = String(lp?.id || `trip-migrated-${pIdx + 1}`);
      const rawItems = Array.isArray(lp?.items) ? lp.items : [];
      const seenItemIds = new Set();
      const items = [];

      rawItems.forEach((it, iIdx) => {
        if (!it || !it.gearId) return;
        const legacyGearId = String(it.gearId);
        const catalogGear = catalogById.get(legacyGearId) || null;
        const legacyCustom = customById.get(legacyGearId) || null;

        let personalGearId = customToPersonalId.get(legacyGearId) || null;

        // If user marked a catalog item as owned/packed in v0.2, mirror it into personalGear once
        if (!personalGearId && catalogGear && (it.status === "owned" || it.status === "packed")) {
          if (ownedCatalogToPersonalId.has(catalogGear.id)) {
            personalGearId = ownedCatalogToPersonalId.get(catalogGear.id);
          } else {
            personalGearId = `pg-migrated-cat-${personalGear.length + 1}-${Date.now()}`;
            personalGear.push({
              id: personalGearId,
              gearId: catalogGear.id,
              name: catalogGear.name,
              brand: catalogGear.brand,
              category: catalogGear.category,
              status: "owned",
              purchasePrice: catalogGear.referencePrice ?? catalogGear.price ?? null,
              actualWeight: catalogGear.weight?.value ?? catalogGear.weightG ?? null,
              quantity: 1,
              size: "",
              purchaseDate: "",
              usageCount: 0,
              defaultCarry: catalogGear.defaultCarry || "base",
              notes: "由 v0.2 已拥有清单自动迁移",
              image: catalogGear.image || null
            });
            ownedCatalogToPersonalId.set(catalogGear.id, personalGearId);
          }
        }

        const itemId = `item-${packId}-${iIdx + 1}`;
        if (seenItemIds.has(itemId)) return;
        seenItemIds.add(itemId);

        const qty = Math.max(1, Math.floor(Number(it.qty) || 1));
        const carryType =
          it.carryType === "worn" || it.carryType === "consumable" || it.carryType === "base"
            ? it.carryType
            : inferCarry(legacyGearId, catalogById, customById);

        items.push({
          id: itemId,
          gearId: catalogGear ? catalogGear.id : null,
          personalGearId,
          nameSnapshot: legacyCustom?.name || catalogGear?.name || legacyGearId,
          brandSnapshot: legacyCustom?.brand || catalogGear?.brand || "—",
          categorySnapshot: legacyCustom?.category || catalogGear?.category || "accessories",
          qty,
          carryType,
          status: mapLegacyStatus(it.status),
          overrideWeightG: null
        });
      });

      return {
        id: packId,
        name: String(lp?.name || `迁移行程 ${pIdx + 1}`),
        trailId: lp?.trailId || null,
        tripDate: "",
        days: 2,
        lodging: lp?.trailId === "hutiaoxia" ? "inn" : "camp",
        minTempC: null,
        maxTempC: null,
        rainRisk: "medium",
        windLevel: "medium",
        targetWeightG: 8000,
        budget: null,
        notes: "",
        consumables: { waterMl: 0, foodG: 0, fuelG: 0, otherG: 0 },
        items
      };
    });

    const activePackId =
      packingLists.some((p) => p.id === pActiveV2.value)
        ? pActiveV2.value
        : packingLists[0].id;

    // Step 4: Save migrated v0.3 payload
    const saveRes = adapter.saveAllV03({
      personalGear,
      packingLists,
      activePackId,
      customGear: legacyCustomList,
      settings: { migratedFrom: legacyBackup.fromVersion, migratedAt: new Date().toISOString() }
    });

    if (!saveRes.ok) {
      return { status: "failed", error: saveRes.error, legacyBackup };
    }

    return {
      status: "migrated",
      fromVersion: legacyBackup.fromVersion,
      summary: {
        personalCount: personalGear.length,
        packCount: packingLists.length
      }
    };
  }

  return {
    runMigrationIfNeeded
  };
});
