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
      return {
        schemaVersion: getRaw(KEYS.SCHEMA_VERSION),
        personalGear: getJSON(KEYS.PERSONAL_GEAR, []),
        packingLists: getJSON(KEYS.PACKING_LISTS, []),
        activePackId: getJSON(KEYS.ACTIVE_PACK_ID, null),
        customGear: getJSON(KEYS.CUSTOM_GEAR, []),
        settings: getJSON(KEYS.SETTINGS, {})
      };
    }

    function saveAllV03(payload) {
      const results = [
        setRaw(KEYS.SCHEMA_VERSION, SCHEMA_VERSION),
        setJSON(KEYS.PERSONAL_GEAR, Array.isArray(payload.personalGear) ? payload.personalGear : []),
        setJSON(KEYS.PACKING_LISTS, Array.isArray(payload.packingLists) ? payload.packingLists : []),
        setJSON(KEYS.ACTIVE_PACK_ID, payload.activePackId || null),
        setJSON(KEYS.CUSTOM_GEAR, Array.isArray(payload.customGear) ? payload.customGear : []),
        setJSON(KEYS.SETTINGS, payload.settings && typeof payload.settings === "object" ? payload.settings : {})
      ];
      const failed = results.find((r) => !r.ok);
      return failed || { ok: true };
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
    createStorageAdapter
  };
});
