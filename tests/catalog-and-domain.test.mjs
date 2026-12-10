import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadTsModule } from "./helpers/loadTs.mjs";

const textUtils = loadTsModule("src/utils/text.ts");
const activityUtils = loadTsModule("src/utils/activity.ts");
const catalogHierarchy = loadTsModule("src/hooks/flow/catalogHierarchy.ts");
const reportSchema = loadTsModule("src/schema/reportSchema.ts");

describe("Utilidades de texto (src/utils/text.ts)", () => {
  it("normaliza acentos, mayúsculas y espacios", () => {
    assert.equal(textUtils.normalizeText("  Padrón de Usuarios  "), "padron de usuarios");
    assert.equal(textUtils.normalizeText("Arqueología"), "arqueologia");
    assert.equal(textUtils.normalizeText(null), "");
    assert.equal(textUtils.normalizeOptionalText("   "), null);
    assert.equal(textUtils.normalizeOptionalText("  Resistividad  "), "Resistividad");
  });

  it("sanitiza nombres para rutas de Storage sin acentos ni símbolos", () => {
    assert.equal(
      textUtils.sanitizeName("Sistema De Generación Fotovoltaico Centralizado"),
      "sistema_de_generacion_fotovoltaico_centralizado"
    );
    assert.equal(textUtils.sanitizeName("001. Padrón / Usuarios (N° 1)"), "001_padron__usuarios_n_1");
  });

  it("ordena etiquetas alfabéticamente en español", () => {
    const sorted = ["Servidumbre", "Ambiental", "Arqueología", "Padrón de Usuarios"].sort(
      textUtils.sortByLabel
    );
    assert.deepEqual(sorted, ["Ambiental", "Arqueología", "Padrón de Usuarios", "Servidumbre"]);
  });
});

describe("Reglas de actividades SIVES (src/utils/activity.ts)", () => {
  it("detecta actividades de Resistividad (Ohms)", () => {
    assert.equal(
      activityUtils.isCuadroTexto({
        Grupo: "Resistividad",
        Nombre_Actividad: "002. Foto de la medición",
      }),
      true
    );
    assert.equal(
      activityUtils.isCuadroTexto({
        Grupo: "Resistividad",
        Nombre_Actividad: "003. Calculos de Resistividad",
      }),
      true
    );
    assert.equal(
      activityUtils.isCuadroTexto({
        Grupo: "Levantamiento Topografico",
        Nombre_Actividad: "002. Foto de la medición",
      }),
      false
    );
  });

  it("detecta encuestas, padrón de usuarios, servidumbre y archivos de gabinete", () => {
    assert.equal(
      activityUtils.isRegistroUsuarios({
        Grupo: "Padrón de Usuarios",
        Nombre_Actividad: "001. Registro de Usuarios",
      }),
      true
    );
    assert.equal(
      activityUtils.isRegistroUsuarios({
        Grupo: "Padrón de Usuarios",
        Nombre_Actividad: "002. Encuesta a la vivienda",
      }),
      false
    );
    assert.equal(
      activityUtils.isEncuesta({
        Grupo: "Padrón de Usuarios",
        Nombre_Actividad: "002. Encuesta a la vivienda",
      }),
      true
    );

    const servidumbreOpts = activityUtils.getOpcionesSeleccion({
      Grupo: "Servidumbre",
      Nombre_Actividad: "001. Llegada a la localidad",
    });
    assert.equal(Array.isArray(servidumbreOpts), true);
    assert.equal(servidumbreOpts.length, 2);

    assert.equal(
      activityUtils.isIngresoPorArchivo({ Nombre_Actividad: "003. Ortofoto" }),
      true
    );
    assert.equal(
      activityUtils.isIngresoPorArchivo({ Nombre_Actividad: "011. Plano" }),
      true
    );
    assert.equal(
      activityUtils.isIngresoPorArchivo({ Nombre_Actividad: "001. Informe" }),
      true
    );
    assert.equal(
      activityUtils.isIngresoPorArchivo({ Nombre_Actividad: "001. Llegada a la localidad" }),
      false
    );
  });

  it("evalúa coordenadas obligatorias, reinicio y parseo de Ohms", () => {
    assert.equal(
      activityUtils.requiereCoordenadas({ Nombre_Actividad: "001. Llegada a la localidad" }),
      true
    );
    assert.equal(
      activityUtils.requiereCoordenadas({ Nombre_Actividad: "003. Ortofoto" }),
      false
    );
    assert.equal(
      activityUtils.puedeNoReiniciar({
        Grupo: "Padrón de Usuarios",
        Nombre_Actividad: "001. Registro de Usuarios",
      }),
      true
    );
    assert.equal(activityUtils.parseOhmsValue("12,75"), 12.75);
    assert.equal(activityUtils.parseOhmsValue("  "), null);
    assert.equal(activityUtils.parseOhmsValue("abc"), null);
  });
});

describe("Jerarquía de catálogo SIVES (src/hooks/flow/catalogHierarchy.ts)", () => {
  const fronts = [
    { ID_Frente: 1, ID_Proyecto: 1, Nombre_Frente: "Frente 1" },
    { ID_Frente: 2, ID_Proyecto: 1, Nombre_Frente: "Frente 2" },
  ];
  const localities = [
    { ID_Localidad: 10, ID_Frente: 1, Nombre_Localidad: "ACHUAL TIPISHCA" },
    { ID_Localidad: 11, ID_Frente: 2, Nombre_Localidad: "PUCACURO" },
  ];
  const activities = [
    {
      ID_Actividad: 1,
      Nombre_Actividad: "001. Llegada a la localidad",
      Grupo: "Levantamiento Topografico",
      Item: "Sistema Convencional",
      Categoria: null,
    },
    {
      ID_Actividad: 13,
      Nombre_Actividad: "001. Registro de Usuarios",
      Grupo: "Padrón de Usuarios",
      Item: "Sistema Convencional",
      Categoria: null,
    },
    {
      ID_Actividad: 40,
      Nombre_Actividad: "001. Informe",
      Grupo: "Ambiental",
      Item: "Estudios Complementarios",
      Categoria: null,
    },
  ];
  const details = [
    {
      ID_DetallesActividad: 100,
      ID_Actividad: 1,
      ID_Localidad: 10,
      Latitud: -5.1,
      Longitud: -75.2,
      Nombre_Detalle: "REDES SECUNDARIAS",
      Subestacion: null,
    },
    {
      ID_DetallesActividad: 101,
      ID_Actividad: 13,
      ID_Localidad: 10,
      Latitud: -5.1,
      Longitud: -75.2,
      Nombre_Detalle: "REDES SECUNDARIAS",
      Subestacion: null,
    },
    {
      ID_DetallesActividad: 102,
      ID_Actividad: 40,
      ID_Localidad: 11,
      Latitud: -5.2,
      Longitud: -75.3,
      Nombre_Detalle: "COMPLEMENTARIOS",
      Subestacion: null,
    },
  ];
  const predios = [
    {
      ID_Padron: 500,
      ID_Localidad: 10,
      Nombre_Padron: "JUAN PEREZ",
      DNI_Padron: "12345678",
      Hab_Lote: 1,
      Uso_Predio: "VI",
      Latitud: -5.1,
      Longitud: -75.2,
    },
  ];

  it("navega Sección -> Especialidad -> Frente -> Localidad -> Grupo -> Actividad y filtra Predios", () => {
    const snap = catalogHierarchy.buildCatalogHierarchySnapshot({
      fronts,
      localities,
      details,
      predios,
      activities,
      selectedItem: "Sistema Convencional",
      selectedStructure: "REDES SECUNDARIAS",
      selectedFrontId: 1,
      selectedLocalityId: 10,
      selectedSubstation: null,
      selectedGroup: "Padrón de Usuarios",
    });

    assert.deepEqual(snap.items, ["Estudios Complementarios", "Sistema Convencional"]);
    assert.deepEqual(snap.structures, ["REDES SECUNDARIAS"]);
    assert.equal(snap.filteredFronts.length, 1);
    assert.equal(snap.filteredFronts[0].ID_Frente, 1);
    assert.equal(snap.filteredLocalities.length, 1);
    assert.equal(snap.hasSubstationsForCurrentSelection, false);
    assert.equal(snap.prediosForCurrentLocality.length, 1);
    assert.equal(snap.prediosForCurrentLocality[0].DNI_Padron, "12345678");
    assert.deepEqual(snap.groups, ["Levantamiento Topografico", "Padrón de Usuarios"]);
    assert.equal(snap.filteredActivities.length, 1);
    assert.equal(snap.filteredActivities[0].ID_Actividad, 13);
  });
});

describe("Validación Zod de reportes (src/schema/reportSchema.ts)", () => {
  it("valida entrada correcta y rechaza más de 5 archivos o falta de coordenadas", () => {
    const valid = reportSchema.safeValidateSaveReportInput({
      evidenceFiles: [new Blob(["img"], { type: "image/jpeg" })],
      sessionUser: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        email: "tecnico@sives.pe",
      },
      selectedDetail: {
        ID_DetallesActividad: 100,
        Latitud: -5.1,
        Longitud: -75.2,
      },
      projectInfo: {
        projectId: 1,
        frontId: 1,
        localityId: 10,
        activityName: "001. Registro de Usuarios",
      },
      isAnalyzing: false,
      isOnline: true,
    });
    assert.equal(valid.success, true);

    const tooManyFiles = reportSchema.safeValidateSaveReportInput({
      evidenceFiles: Array.from({ length: 6 }, () => new Blob(["x"])),
      sessionUser: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        email: "tecnico@sives.pe",
      },
      selectedDetail: {
        ID_DetallesActividad: 100,
        Latitud: -5.1,
        Longitud: -75.2,
      },
      projectInfo: {
        projectId: 1,
        frontId: 1,
        localityId: 10,
        activityName: "001. Registro de Usuarios",
      },
      isAnalyzing: false,
      isOnline: true,
    });
    assert.equal(tooManyFiles.success, false);
  });

  it("SaveReportResponseSchema no requiere campos legacy exceeded/accumulated", () => {
    const parsed = reportSchema.SaveReportResponseSchema.safeParse({
      success: true,
      recordId: 42,
      message: "Guardado",
      isOffline: false,
    });
    assert.equal(parsed.success, true);
    assert.equal("exceeded" in reportSchema.SaveReportResponseSchema.shape, false);
    assert.equal("accumulated" in reportSchema.SaveReportResponseSchema.shape, false);
  });
});
