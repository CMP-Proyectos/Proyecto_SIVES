import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadTsModule } from "./helpers/loadTs.mjs";

describe("Sincronización offline (src/services/offlineSyncService.ts)", () => {
  it("construye payload multi-archivo preservando MIME y sincroniza tolerando fallos parciales", async () => {
    const deletedIds = [];
    const uploadedPayloads = [];

    const offlineMod = loadTsModule("src/services/offlineSyncService.ts", {
      "../lib/logger": { logger: { error: () => {}, warn: () => {}, info: () => {} } },
      "./db_local": {
        db: {
          pendingUploads: {
            add: async () => 1,
            toArray: async () => [],
            delete: async (id) => deletedIds.push(id),
          },
        },
      },
      "../repositories/reports.repository": {
        saveReportOnline: async (payload) => {
          if (payload.detailId === 999) {
            throw new Error("Simulated upload error");
          }
          uploadedPayloads.push(payload);
          return { checkedActivityId: 10, recordId: 20 };
        },
      },
    });

    const p1 = {
      id: 1,
      ...offlineMod.createPendingReportPayload({
        timestamp: 1700000000000,
        bucketName: "user-assets",
        evidenceFiles: [
          {
            file: new Blob(["pdf-content"], { type: "application/pdf" }),
            fileName: "informe.pdf",
            path: "lagunas/estudios_complementarios/complementarios/ambiental/informe/informe.pdf",
            fileType: "application/pdf",
          },
        ],
        userId: "user-1",
        detailId: 100,
        lat: -5.1,
        lng: -75.2,
        comment: "Informe offline",
        ohms: null,
      }),
    };

    const p2Fail = {
      id: 2,
      ...offlineMod.createPendingReportPayload({
        timestamp: 1700000000001,
        bucketName: "user-assets",
        evidenceFiles: [
          {
            file: new Blob(["img"], { type: "image/jpeg" }),
            fileName: "foto.jpg",
            path: "lagunas/foto.jpg",
            fileType: "image/jpeg",
          },
        ],
        userId: "user-1",
        detailId: 999,
        lat: -5.1,
        lng: -75.2,
        comment: "Fallará",
      }),
    };

    assert.equal(p1.fileTypes[0], "application/pdf");
    const result = await offlineMod.syncPendingReports([p1, p2Fail], "user-assets");
    assert.deepEqual(result, { syncedCount: 1, failedCount: 1 });
    assert.deepEqual(deletedIds, [1]);
    assert.equal(uploadedPayloads.length, 1);
    assert.equal(uploadedPayloads[0].evidenceFiles[0].fileType, "application/pdf");
  });
});

describe("Servicio de datos SIVES (src/services/dataService.ts)", () => {
  it("resuelve nombres de archivo, valida coordenadas, detecta errores de red y no llama check_metrado_status", async () => {
    let rpcCalled = false;
    const dataMod = loadTsModule("src/services/dataService.ts", {
      "./supabaseClient": {
        supabase: {
          from: () => ({
            insert: () => ({
              select: () => ({
                single: async () => ({ data: { ID_Verificada: 321 }, error: null }),
              }),
            }),
          }),
          rpc: async () => {
            rpcCalled = true;
            return { data: null, error: null };
          },
        },
      },
      "./db_local": { db: {} },
    });

    assert.equal(
      dataMod.resolveFileName("informe_final.pdf", null, null),
      "informe_final.pdf"
    );
    assert.equal(
      dataMod.resolveFileName(null, "lagunas/estudios/plano%201.pdf", null),
      "plano 1.pdf"
    );
    assert.equal(
      dataMod.resolveFileName(null, null, null, "respaldo", "jpg"),
      "respaldo.jpg"
    );

    assert.equal(dataMod.isValidCoordinate(-11.2, -74.6), true);
    assert.equal(dataMod.isValidCoordinate(95, -74.6), false);
    assert.equal(dataMod.isValidCoordinate(null, -74.6), false);

    assert.equal(dataMod.isNetworkUnavailableError({ message: "TypeError: Failed to fetch" }), true);
    assert.equal(dataMod.isNetworkUnavailableError({ message: "Permission denied" }), false);

    const created = await dataMod.createCheckedActivity({
      ID_DetallesActividad: 100,
      Latitud: -5.1,
      Longitud: -75.2,
    });
    assert.deepEqual(created, { ID_Verificada: 321 });
    assert.equal(rpcCalled, false);
  });
});

describe("Rutas de recuperación y descargas (authRouting.ts y download.ts)", () => {
  it("detecta contexto de recuperación en URL y limpia el historial de forma segura", () => {
    const authRouting = loadTsModule("src/hooks/flow/authRouting.ts");
    const prevWindow = globalThis.window;
    const prevDocument = globalThis.document;
    let replacedUrl = null;

    globalThis.document = { title: "SIVES" };
    globalThis.window = {
      location: {
        origin: "https://sives.app",
        pathname: "/login",
        search: "?recovery=1",
        hash: "#type=recovery&access_token=abc",
      },
      history: {
        replaceState: (_state, _title, url) => {
          replacedUrl = url;
        },
      },
    };

    try {
      const state = authRouting.getRecoveryUrlState();
      assert.equal(state.hasRecoveryQuery, true);
      assert.equal(state.hasRecoveryHash, true);
      assert.equal(state.hasRecoveryError, false);
      assert.equal(authRouting.hasRecoveryContextInUrl(), true);

      authRouting.clearRecoveryUrl();
      assert.equal(replacedUrl, "https://sives.app/login");
    } finally {
      globalThis.window = prevWindow;
      globalThis.document = prevDocument;
    }
  });

  it("downloadRemoteFile valida URL vacía y triggerBrowserDownload es seguro en SSR", async () => {
    const downloadMod = loadTsModule("src/utils/download.ts");
    await assert.rejects(() => downloadMod.downloadRemoteFile("", "test.pdf"), /URL válida/);
    assert.doesNotThrow(() => downloadMod.triggerBrowserDownload(new Blob(["ok"]), "test.pdf"));
  });
});
