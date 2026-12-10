import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadTsModule } from "./helpers/loadTs.mjs";

const analytics = loadTsModule("src/utils/recordsAnalytics.ts");
const chartMod = loadTsModule("src/features/reportFlow/components/GroupProgressChart.tsx", {
  "../../../theme/styles": { styles: { card: {}, subheading: {} } },
});

const catalog = {
  fronts: [
    { ID_Frente: 1, ID_Proyecto: 1, Nombre_Frente: "Frente 1" },
    { ID_Frente: 5, ID_Proyecto: 2, Nombre_Frente: "Frente 5" },
  ],
  localities: [
    { ID_Localidad: 10, ID_Frente: 1, Nombre_Localidad: "ACHUAL TIPISHCA" },
    { ID_Localidad: 70, ID_Frente: 5, Nombre_Localidad: "ALTO SOMONTONARI" },
  ],
  activities: [
    {
      ID_Actividad: 1,
      Nombre_Actividad: "001. Llegada a la localidad",
      Grupo: "Levantamiento Topografico",
      Item: "Sistema Convencional",
      Categoria: null,
    },
    {
      ID_Actividad: 3,
      Nombre_Actividad: "003. Ortofoto",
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
      ID_Actividad: 42,
      Nombre_Actividad: "001. Llegada a la localidad",
      Grupo: "Resistividad ",
      Item: "Estudios Complementarios",
      Categoria: null,
    },
    {
      ID_Actividad: 43,
      Nombre_Actividad: "002. Foto de la medición",
      Grupo: "Resistividad",
      Item: "Estudios Complementarios",
      Categoria: null,
    },
  ],
  details: [
    // Proyecto 1, Frente 1, Localidad 10
    { ID_DetallesActividad: 100, ID_Actividad: 1, ID_Localidad: 10, Latitud: 0, Longitud: 0, Nombre_Detalle: "REDES SECUNDARIAS" },
    { ID_DetallesActividad: 101, ID_Actividad: 3, ID_Localidad: 10, Latitud: 0, Longitud: 0, Nombre_Detalle: "REDES SECUNDARIAS" },
    { ID_DetallesActividad: 102, ID_Actividad: 13, ID_Localidad: 10, Latitud: 0, Longitud: 0, Nombre_Detalle: "REDES SECUNDARIAS" },
    { ID_DetallesActividad: 103, ID_Actividad: 42, ID_Localidad: 10, Latitud: 0, Longitud: 0, Nombre_Detalle: "COMPLEMENTARIOS" },
    { ID_DetallesActividad: 104, ID_Actividad: 43, ID_Localidad: 10, Latitud: 0, Longitud: 0, Nombre_Detalle: "COMPLEMENTARIOS" },
    // Proyecto 2, Frente 5, Localidad 70
    { ID_DetallesActividad: 200, ID_Actividad: 1, ID_Localidad: 70, Latitud: 0, Longitud: 0, Nombre_Detalle: "LINEA PRIMARIA" },
  ],
};

const records = [
  // 1 registro en Topografía (100) -> 1 de 2 en Loc 10
  {
    id_registro: 1,
    id_detalle: 100,
    id_proyecto: 1,
    id_frente: 1,
    id_localidad: 10,
    id_actividad: 1,
    nombre_item: "Sistema Convencional",
    nombre_detalle: "REDES SECUNDARIAS",
    nombre_grupo: "Levantamiento Topografico",
    nombre_actividad: "001. Llegada a la localidad",
    nombre_localidad: "ACHUAL TIPISHCA",
    supervisor: 1,
    especialista: 0,
    cantidad: 0,
  },
  // 3 registros sobre el MISMO ID_DetallesActividad = 102 (Padrón de Usuarios) -> debe contar como 1/1 (100%)
  {
    id_registro: 2,
    id_detalle: 102,
    id_proyecto: 1,
    id_frente: 1,
    id_localidad: 10,
    id_actividad: 13,
    nombre_item: "Sistema Convencional",
    nombre_detalle: "REDES SECUNDARIAS",
    nombre_grupo: "Padrón de Usuarios",
    nombre_actividad: "001. Registro de Usuarios",
    nombre_localidad: "ACHUAL TIPISHCA",
    supervisor: 0,
    especialista: 1,
    cantidad: 0,
  },
  {
    id_registro: 3,
    id_detalle: 102,
    id_proyecto: 1,
    id_frente: 1,
    id_localidad: 10,
    id_actividad: 13,
    nombre_item: "Sistema Convencional",
    nombre_detalle: "REDES SECUNDARIAS",
    nombre_grupo: "Padrón de Usuarios",
    nombre_actividad: "001. Registro de Usuarios",
    nombre_localidad: "ACHUAL TIPISHCA",
    supervisor: 0,
    especialista: 1,
    cantidad: 0,
  },
  {
    id_registro: 4,
    id_detalle: 102,
    id_proyecto: 1,
    id_frente: 1,
    id_localidad: 10,
    id_actividad: 13,
    nombre_item: "Sistema Convencional",
    nombre_detalle: "REDES SECUNDARIAS",
    nombre_grupo: "Padrón de Usuarios",
    nombre_actividad: "001. Registro de Usuarios",
    nombre_localidad: "ACHUAL TIPISHCA",
    supervisor: 1,
    especialista: 1,
    cantidad: 0,
  },
  // 1 registro en Resistividad (103) -> unificado con 104 pese al espacio final en ID 42
  {
    id_registro: 5,
    id_detalle: 103,
    id_proyecto: 1,
    id_frente: 1,
    id_localidad: 10,
    id_actividad: 42,
    nombre_item: "Estudios Complementarios",
    nombre_detalle: "COMPLEMENTARIOS",
    nombre_grupo: "Resistividad ",
    nombre_actividad: "001. Llegada a la localidad",
    nombre_localidad: "ACHUAL TIPISHCA",
    supervisor: 0,
    especialista: 0,
    cantidad: 0,
  },
];

const emptyScope = {
  selectedProjectId: null,
  selectedItem: null,
  selectedSpecialty: null,
  selectedFrontId: null,
  selectedLocalityId: null,
  selectedGroup: null,
  selectedActivityId: null,
};

describe("Motor de analítica SIVES (src/utils/recordsAnalytics.ts)", () => {
  it("calcula avance físico deduplicando múltiples registros sobre el mismo detalle y unifica grupos con espacios", () => {
    const summary = analytics.computeRecordsAnalytics(catalog, records, emptyScope);

    // 6 detalles programados totales; completados: 100, 102, 103 => 3 / 6 = 50%
    assert.equal(summary.mode, "activities");
    assert.equal(summary.totalScheduled, 6);
    assert.equal(summary.completedCount, 3);
    assert.equal(summary.pendingCount, 3);
    assert.equal(summary.overallPercentage, 50);

    // 3 grupos únicos (Resistividad y "Resistividad " fusionados)
    assert.equal(summary.groups.length, 3);
    const padron = summary.groups.find((g) => g.group === "Padrón de Usuarios");
    const resistividad = summary.groups.find((g) => g.group === "Resistividad");
    const topo = summary.groups.find((g) => g.group === "Levantamiento Topografico");

    assert.deepEqual({ c: padron.completed, t: padron.total, p: padron.percentage }, { c: 1, t: 1, p: 100 });
    assert.deepEqual({ c: resistividad.completed, t: resistividad.total, p: resistividad.percentage }, { c: 1, t: 2, p: 50 });
    assert.deepEqual({ c: topo.completed, t: topo.total }, { c: 1, t: 3 });

    // Calidad (Sup / Esp) sobre los 5 registros en alcance
    assert.equal(summary.totalRecordsCount, 5);
    assert.equal(summary.verifiedSupervisorCount, 2);
    assert.equal(summary.verifiedSpecialistCount, 3);
    assert.equal(summary.verifiedEitherCount, 4);
  });

  it("al seleccionar un Grupo acota los KPIs pero mantiene visibles las porciones hermanas del gráfico", () => {
    const summary = analytics.computeRecordsAnalytics(catalog, records, {
      ...emptyScope,
      selectedProjectId: 1,
      selectedGroup: "Padrón de Usuarios",
    });

    // KPIs acotados a Padrón de Usuarios en Proyecto 1 (1/1 = 100%)
    assert.equal(summary.totalScheduled, 1);
    assert.equal(summary.completedCount, 1);
    assert.equal(summary.overallPercentage, 100);
    assert.equal(summary.totalRecordsCount, 3);

    // El gráfico mantiene los 3 grupos del Proyecto 1
    assert.equal(summary.groups.length, 3);
  });

  it("filtra dinámicamente por Especialidad (Nombre_Detalle), Proyecto y Sección", () => {
    const bySpecialty = analytics.computeRecordsAnalytics(catalog, records, {
      ...emptyScope,
      selectedSpecialty: "REDES SECUNDARIAS",
    });
    assert.equal(bySpecialty.totalScheduled, 3);
    assert.equal(bySpecialty.completedCount, 2);
    assert.equal(bySpecialty.groups.length, 2);

    const byProject2 = analytics.computeRecordsAnalytics(catalog, records, {
      ...emptyScope,
      selectedProjectId: 2,
    });
    assert.equal(byProject2.totalScheduled, 1);
    assert.equal(byProject2.completedCount, 0);
    assert.equal(byProject2.overallPercentage, 0);
  });

  it("soporta modo presupuesto futuro (conteo topeado al 100% y completitud)", () => {
    const budgetDetails = [
      { id_detalle: 100, id_localidad: 10, id_actividad: 1, unidad: "glb", tipo_medicion: "completitud", cantidad: 1, costo_unitario: 1000, monto_programado: 1000 },
      { id_detalle: 102, id_localidad: 10, id_actividad: 13, unidad: "u", tipo_medicion: "conteo", cantidad: 2, costo_unitario: 250, monto_programado: 500 },
      { id_detalle: 101, id_localidad: 10, id_actividad: 3, unidad: "glb", tipo_medicion: "completitud", cantidad: 1, costo_unitario: 500, monto_programado: 500 },
    ];

    const summary = analytics.computeRecordsAnalytics(catalog, records, emptyScope, {
      mode: "budget",
      budgetDetails,
    });

    // 100: 1000/1000, 102: 3 registros sobre cantidad 2 => topeado a 500/500, 101: 0/500 => 1500/2000 = 75%
    assert.equal(summary.totalScheduled, 2000);
    assert.equal(summary.completedCount, 1500);
    assert.equal(summary.pendingCount, 500);
    assert.equal(summary.overallPercentage, 75);
    assert.match(analytics.formatMetricValue(1500, "budget"), /1[,.]500[.,]00/);
    assert.equal(analytics.formatCompactMetricValue(1_500_000, "budget"), "S/ 1.50M");
  });
});

describe("Geometría radial del gráfico polar (GroupProgressChart.tsx)", () => {
  it("calcula el radio corregido por área exactamente para 0%, 50% y 100%", () => {
    const r0 = chartMod.computeAreaCorrectedRadius(0, 42, 136);
    const r50 = chartMod.computeAreaCorrectedRadius(50, 42, 136);
    const r100 = chartMod.computeAreaCorrectedRadius(100, 42, 136);

    assert.equal(r0, 42);
    assert.equal(r100, 136);
    assert.ok(Math.abs(r50 - Math.sqrt((42 * 42 + 136 * 136) / 2)) < 1e-9);
  });

  it("genera comandos de trayectoria SVG válidos para sectores anulares", () => {
    const path = chartMod.describeAnnularSector(160, 160, 42, 136, 0, 90);
    assert.equal(path.startsWith("M "), true);
    assert.equal(path.includes(" A 136 136 "), true);
    assert.equal(path.includes(" A 42 42 "), true);
    assert.equal(path.endsWith(" Z"), true);
  });
});
