/**
 * TrailGear v0.3 — Unified Local Storage Adapter (FR-11 / Section 8.5)
 * Supports injectable storage backend for testing and future IndexedDB extension.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TGStorage = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const SCHEMA_VERSION = "0.3";

  const KEYS = {
    SCHEMA_VERSION: "trailgear:v03:schemaVersion",
    PERSONAL_GEAR: "trailgear:v03:personalGear",
    PACKING_LISTS: "trailgear:v03:packingLists",
    ACTIVE_PACK_ID: "trailgear:v03:activePackId",
    CUSTOM_GEAR: "trailgear:v03:customGear",
    SETTINGS: "trailgear:v03:settings",
    MIGRATION_BACKUP: "trailgear:v03:migrationBackup"
  };

  // 保持原有本地键和迁移标识；备份文件版本独立升级。
  const BACKUP_VERSION = "0.6.1";
  const FIELDS = {
    personalGear: [KEYS.PERSONAL_GEAR, []],
    packingLists: [KEYS.PACKING_LISTS, []],
    activePackId: [KEYS.ACTIVE_PACK_ID, null],
    customGear: [KEYS.CUSTOM_GEAR, []],
    settings: [KEYS.SETTINGS, {}],
    customTrails: ["trailgear:v04:customTrails", []],
    priceHistory: ["trailgear:v06:priceHistory", {}],
    testLogs: ["trailgear:v06:testLogs", {}]
  };

  function snapshot(state) {
    const data = {};
    for (const key of Object.keys(FIELDS)) data[key] = state[key];
    data.packingLists = state.packs;
    data.customGear = state.personalGear.filter(g => g.gearId === null);
    return data;
  }

  const LEGACY_KEYS = {
    PACK_V1: "trailgear_my_pack_v1",
    PACKS_V2: "trailgear_packs_v2",
    ACTIVE_PACK_V2: "trailgear_active_pack_v2",
    CUSTOM_GEARS_V1: "trailgear_custom_gears_v1"
  };

  function createStorageAdapter(backend) {
    const store = backend || (typeof localStorage !== "undefined" ? localStorage : null);

    function isAvailable() {
      if (!store) return false;
      try {
        const testKey = "__tg_probe__";
        store.setItem(testKey, "1");
        store.removeItem(testKey);
        return true;
      } catch {
        return false;
      }
    }

    function getRaw(key) {
      if (!store) return null;
      try {
        return store.getItem(key);
      } catch {
        return null;
      }
    }

    function setRaw(key, value) {
      if (!store) {
        return { ok: false, error: "本地存储不可用" };
      }
      try {
        store.setItem(key, value);
        return { ok: true };
      } catch (err) {
        const isQuota =
          err &&
          (err.name === "QuotaExceededError" ||
            err.code === 22 ||
            /quota/i.test(String(err.message || "")));
        return {
          ok: false,
          error: isQuota ? "本地存储空间不足，请先导出 JSON 备份并清理部分旧数据" : "写入本地存储失败"
        };
      }
    }

    function getJSON(key, fallback) {
      const raw = getRaw(key);
      if (raw === null || raw === undefined) return fallback;
      try {
        return JSON.parse(raw);
      } catch {
        return fallback;
      }
    }

    function setJSON(key, value) {
      try {
        return setRaw(key, JSON.stringify(value));
      } catch {
        return { ok: false, error: "数据序列化失败" };
      }
    }

    function remove(key) {
      if (!store) return;
      try {
        store.removeItem(key);
      } catch {
        // ignore
      }
    }

    function loadAllV03() {
      const data = { schemaVersion: getRaw(KEYS.SCHEMA_VERSION) };
      for (const [field, [key, fallback]] of Object.entries(FIELDS)) {
        data[field] = getJSON(key, structuredClone(fallback));
      }
      return data;
    }

    function saveAllV03(payload) {
      const changes = [];
      try {
        for (const [field, [key]] of Object.entries(FIELDS)) {
          if (payload[field] !== undefined) changes.push([key, JSON.stringify(payload[field])]);
        }
      } catch {
        return { ok: false, error: "数据序列化失败" };
      }
      changes.push([KEYS.SCHEMA_VERSION, SCHEMA_VERSION]);
      // localStorage 不支持事务，写入失败时按相反顺序恢复旧值。
      const undo = [];
      for (const [key, value] of changes) {
        const old = getRaw(key);
        if (old === value) continue;
        const result = setRaw(key, value);
        if (!result.ok) {
          for (const [k, previous] of undo.reverse()) {
            if (previous === null) remove(k);
            else if (!setRaw(k, previous).ok) result.error += "；部分旧值无法恢复";
          }
          return result;
        }
        undo.push([key, old]);
      }
      return { ok: true };
    }

    return {
      SCHEMA_VERSION,
      KEYS,
      LEGACY_KEYS,
      isAvailable,
      getRaw,
      setRaw,
      getJSON,
      setJSON,
      remove,
      loadAllV03,
      saveAllV03
    };
  }

  return {
    SCHEMA_VERSION,
    KEYS,
    LEGACY_KEYS,
    BACKUP_VERSION, FIELDS, snapshot,
    createStorageAdapter
  };
});
