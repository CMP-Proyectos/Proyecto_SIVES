import { describe, it } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadTsModule } from "./helpers/loadTs.mjs";

const mockStyles = {
  styles: {
    card: {},
    subheading: {},
    heading: {},
    label: {},
    text: {},
    monoText: {},
    listItem: {},
    btnPrimary: { backgroundColor: "#003366" },
    btnSecondary: {},
    btnDanger: {},
    detailOverlay: {},
    detailHeader: {},
    detailContent: {},
    backArrowBtn: {},
  },
};

const { RecordsKpiCards } = loadTsModule("src/features/reportFlow/components/RecordsKpiCards.tsx", {
  "../../../theme/styles": mockStyles,
});

const { GroupProgressChart } = loadTsModule(
  "src/features/reportFlow/components/GroupProgressChart.tsx",
  {
    "../../../theme/styles": mockStyles,
  }
);

const sampleSummary = {
  mode: "activities",
  unitLabel: "actividades",
  totalScheduled: 10,
  completedCount: 6,
  pendingCount: 4,
  overallPercentage: 60,
  verifiedSupervisorCount: 2,
  verifiedSpecialistCount: 4,
  verifiedEitherCount: 5,
  totalRecordsCount: 12,
  groups: [
    { group: "Levantamiento Topografico", completed: 3, total: 5, pending: 2, percentage: 60, color: "#003366" },
    { group: "Padrón de Usuarios", completed: 2, total: 2, pending: 0, percentage: 100, color: "#0EA5E9" },
    { group: "Resistividad", completed: 1, total: 3, pending: 2, percentage: 33.3, color: "#10B981" },
  ],
};

describe("Renderizado SSR de tarjetas KPI (RecordsKpiCards.tsx)", () => {
  it("renderiza indicadores físicos, etiqueta de alcance y sin toggle cuando no hay onModeChange", () => {
    const html = renderToStaticMarkup(
      React.createElement(RecordsKpiCards, {
        summary: sampleSummary,
        scopeLabel: "Lagunas / Sistema Convencional",
      })
    );

    assert.equal(html.includes("Resumen de Avance"), true);
    assert.equal(html.includes("Lagunas / Sistema Convencional"), true);
    assert.equal(html.includes("60.0%"), true);
    assert.equal(html.includes("Calidad (Sup / Esp)"), true);
    assert.equal(html.includes("Sup: 2"), true);
    assert.equal(html.includes("Esp: 4"), true);
    assert.equal(html.includes("Financiero (S/)"), false);
  });
});

describe("Renderizado SSR del gráfico polar (GroupProgressChart.tsx)", () => {
  it("maneja 0 grupos, 1 grupo con anillos <circle> y múltiples grupos con selección activa", () => {
    const emptyHtml = renderToStaticMarkup(
      React.createElement(GroupProgressChart, {
        groups: [],
        overallPercentage: 0,
        totalScheduled: 0,
        completedCount: 0,
        selectedGroup: null,
        onSelectGroup: () => {},
      })
    );
    assert.equal(emptyHtml.includes("Sin actividades programadas para este alcance."), true);

    const singleHtml = renderToStaticMarkup(
      React.createElement(GroupProgressChart, {
        groups: [sampleSummary.groups[0]],
        overallPercentage: 60,
        totalScheduled: 5,
        completedCount: 3,
        selectedGroup: null,
        onSelectGroup: () => {},
      })
    );
    assert.equal(singleHtml.includes("<circle"), true);
    assert.equal(singleHtml.includes("<path"), false);

    const multiHtml = renderToStaticMarkup(
      React.createElement(GroupProgressChart, {
        groups: sampleSummary.groups,
        overallPercentage: 60,
        totalScheduled: 10,
        completedCount: 6,
        selectedGroup: "Resistividad",
        onSelectGroup: () => {},
      })
    );
    assert.equal(multiHtml.includes("Mostrar todos"), true);
    assert.equal(multiHtml.includes("Resistividad"), true);
    assert.equal(multiHtml.includes("<path"), true);
  });
});

describe("Renderizado SSR de UserGalleryScreen SIVES (Tablero + Drive + Salto a archivos)", () => {
  const { UserGalleryScreen } = loadTsModule(
    "src/features/reportFlow/screens/UserGalleryScreen.tsx",
    {
      "../../../theme/styles": mockStyles,
      "../../../services/supabaseClient": { supabase: { functions: { invoke: async () => ({}) } } },
      "../../../services/dataService": {
        resolveFileName: (nombre) => nombre || "archivo.jpg",
      },
      "../../../hooks/flow/useRecordsAnalytics": {
        useRecordsAnalytics: () => ({
          summary: sampleSummary,
          isLoadingCatalog: false,
        }),
      },
      jszip: class FakeJSZip {},
    }
  );

  const sampleRecord = {
    id_registro: 55,
    fecha_subida: "2026-10-10T12:00:00Z",
    url_foto: "https://example.com/plano.pdf",
    nombre_actividad: "001. Registro de Usuarios",
    nombre_localidad: "ACHUAL TIPISHCA",
    nombre_detalle: "REDES SECUNDARIAS",
    nombre_grupo: "Padrón de Usuarios",
    nombre_item: "Sistema Convencional",
    nombre_subestacion: null,
    comentario: "Obs prueba",
    ruta_archivo: "lagunas/plano.pdf",
    nombre_archivo: "plano.pdf",
    bucket: "user-assets",
    latitud: -5.1,
    longitud: -75.2,
    id_proyecto: 1,
    id_frente: 1,
    id_localidad: 10,
    id_detalle: 102,
    id_actividad: 13,
    nombre_proyecto: "Lagunas",
    nombre_frente: "Frente 1",
    imagenes: [{ url: "https://example.com/plano.pdf", ruta: "lagunas/plano.pdf", nombre: "plano.pdf", orden: 1 }],
    cantidad: 0,
    supervisor: 0,
    especialista: 1,
    correo: "tec@sives.pe",
    DNI: "12345678",
    Nombre: "JUAN PEREZ",
  };

  const buildGallery = (overrides = {}) => ({
    selectedProjectId: null,
    selectedItem: null,
    selectedFrontId: null,
    selectedLocalityId: null,
    selectedSubstation: null,
    selectedStructure: null,
    selectedGroup: null,
    selectedActivityId: null,
    selectedRecordId: null,
    dniFilter: "",
    projects: [{ id: 1, name: "Lagunas" }],
    items: ["Sistema Convencional"],
    fronts: [{ id: 1, name: "Frente 1" }],
    localities: [{ id: 10, name: "ACHUAL TIPISHCA" }],
    substations: [],
    structures: ["REDES SECUNDARIAS"],
    groups: ["Padrón de Usuarios"],
    activities: [{ id: 13, name: "001. Registro de Usuarios" }],
    selectedProjectName: null,
    selectedFrontName: null,
    selectedLocalityName: null,
    selectedActivityName: null,
    filteredRecords: [sampleRecord],
    setSelectedRecordId: () => {},
    setSelectedProjectId: () => {},
    setSelectedItem: () => {},
    setSelectedFrontId: () => {},
    setSelectedLocalityId: () => {},
    setSelectedSubstation: () => {},
    setSelectedStructure: () => {},
    setSelectedGroup: () => {},
    setSelectedActivityId: () => {},
    setDniFilter: () => {},
    clearFilters: () => {},
    globalError: null,
    ...overrides,
  });

  it("muestra tablero + carpetas Drive (sin Subestación) cuando no hay subfiltro activo", () => {
    const html = renderToStaticMarkup(
      React.createElement(UserGalleryScreen, {
        records: [sampleRecord],
        isLoading: false,
        selectedRecordId: null,
        onSelectRecord: () => {},
        onDelete: () => {},
        onEdit: () => {},
        actualizarEstado: async () => {},
        gallery: buildGallery(),
      })
    );

    assert.equal(html.includes("Resumen de Avance"), true);
    assert.equal(html.includes("Avance por Grupo"), true);
    assert.equal(html.includes("Explorador de Registros"), true);
    assert.equal(html.includes("Especialidad"), true);
    assert.equal(html.includes("DNI (Reg. Usuarios)"), true);
    assert.equal(html.includes("Subestación"), false);
    assert.equal(html.includes("Lagunas"), true);
    assert.equal(html.includes("1 ARCHIVOS"), false);
  });

  it("salta directo a archivos filtrados al elegir un Grupo y oculta Descargar carpeta sin Proyecto", () => {
    const html = renderToStaticMarkup(
      React.createElement(UserGalleryScreen, {
        records: [sampleRecord],
        isLoading: false,
        selectedRecordId: null,
        onSelectRecord: () => {},
        onDelete: () => {},
        onEdit: () => {},
        actualizarEstado: async () => {},
        gallery: buildGallery({ selectedGroup: "Padrón de Usuarios" }),
      })
    );

    assert.equal(html.includes("Grupo: Padrón de Usuarios"), true);
    assert.equal(html.includes("1 ARCHIVOS"), true);
    assert.equal(html.includes("plano.pdf"), true);
    assert.equal(html.includes("Descargar carpeta"), false);
  });

  it("muestra Descargar carpeta cuando hay Proyecto seleccionado y detalle con Nombre/DNI", () => {
    const html = renderToStaticMarkup(
      React.createElement(UserGalleryScreen, {
        records: [sampleRecord],
        isLoading: false,
        selectedRecordId: 55,
        onSelectRecord: () => {},
        onDelete: () => {},
        onEdit: () => {},
        actualizarEstado: async () => {},
        gallery: buildGallery({
          selectedProjectId: 1,
          selectedProjectName: "Lagunas",
          selectedGroup: "Padrón de Usuarios",
        }),
        isSupervisor: true,
        isEspecialista: true,
      })
    );

    assert.equal(html.includes("Descargar carpeta"), true);
    assert.equal(html.includes("JUAN PEREZ"), true);
    assert.equal(html.includes("12345678"), true);
    assert.equal(html.includes("Verificar como Supervisor"), true);
    assert.equal(html.includes("Anular Verificación"), true);
  });
});
