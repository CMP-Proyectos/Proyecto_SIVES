import { describe, it } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadTsModule } from "./helpers/loadTs.mjs";

const { useRecordFilters } = loadTsModule("src/hooks/flow/useRecordFilters.ts");

function runFilterHook(records, projects, initialOverrides = {}) {
  let latest = null;
  let step = 0;

  // Simulamos estados iniciales reemplazando useState únicamente para capturar el cálculo memoizado
  const originalUseState = React.useState;
  const order = [
    "selectedProjectId",
    "selectedItem",
    "selectedFrontId",
    "selectedLocalityId",
    "selectedSubstation",
    "selectedStructure",
    "selectedGroup",
    "selectedActivityId",
    "selectedRecordId",
    "dniFilter",
  ];

  React.useState = (initial) => {
    const key = order[step++];
    const val = Object.prototype.hasOwnProperty.call(initialOverrides, key)
      ? initialOverrides[key]
      : initial;
    return [val, () => {}];
  };

  try {
    function Harness() {
      latest = useRecordFilters(records, projects);
      return null;
    }
    renderToStaticMarkup(React.createElement(Harness));
  } finally {
    React.useState = originalUseState;
  }

  return latest;
}

const sampleProjects = [
  { ID_Proyectos: 1, Proyecto_Nombre: "Lagunas" },
  { ID_Proyectos: 2, Proyecto_Nombre: "Río Negro" },
];

const sampleRecords = [
  {
    id_registro: 1,
    fecha_subida: "2026-10-01T10:00:00Z",
    url_foto: "https://example.com/1.jpg",
    nombre_actividad: "001. Registro de Usuarios",
    nombre_localidad: "ACHUAL TIPISHCA",
    nombre_detalle: "REDES SECUNDARIAS",
    nombre_grupo: "Padrón de Usuarios",
    nombre_item: "Sistema Convencional",
    nombre_subestacion: null,
    comentario: null,
    ruta_archivo: "lagunas/1.jpg",
    bucket: "user-assets",
    latitud: -5.1,
    longitud: -75.2,
    id_proyecto: 1,
    id_frente: 1,
    id_localidad: 10,
    id_detalle: 100,
    id_actividad: 13,
    nombre_proyecto: "Lagunas",
    nombre_frente: "Frente 1",
    cantidad: 0,
    supervisor: 0,
    especialista: 1,
    correo: "a@sives.pe",
    DNI: "45678912",
    Nombre: "MARIA LOPEZ",
  },
  {
    id_registro: 2,
    fecha_subida: "2026-10-02T10:00:00Z",
    url_foto: "https://example.com/2.pdf",
    nombre_actividad: "003. Ortofoto",
    nombre_localidad: "ACHUAL TIPISHCA",
    nombre_detalle: "LINEA PRIMARIA",
    nombre_grupo: "Levantamiento Topografico",
    nombre_item: "Sistema Convencional",
    nombre_subestacion: null,
    comentario: null,
    ruta_archivo: "lagunas/2.pdf",
    bucket: "user-assets",
    latitud: -5.1,
    longitud: -75.2,
    id_proyecto: 1,
    id_frente: 1,
    id_localidad: 10,
    id_detalle: 101,
    id_actividad: 3,
    nombre_proyecto: "Lagunas",
    nombre_frente: "Frente 1",
    cantidad: 0,
    supervisor: 1,
    especialista: 0,
    correo: "b@sives.pe",
    DNI: "45678912", // Aunque tuviera un DNI residual, NO es Registro de Usuarios
    Nombre: null,
  },
  {
    id_registro: 3,
    fecha_subida: "2026-10-03T10:00:00Z",
    url_foto: "https://example.com/3.jpg",
    nombre_actividad: "002. Foto de la medición",
    nombre_localidad: "ALTO SOMONTONARI",
    nombre_detalle: "COMPLEMENTARIOS",
    nombre_grupo: "Resistividad ",
    nombre_item: "Estudios Complementarios",
    nombre_subestacion: null,
    comentario: "10.5 ohm",
    ruta_archivo: "rio_negro/3.jpg",
    bucket: "user-assets",
    latitud: -11.2,
    longitud: -74.6,
    id_proyecto: 2,
    id_frente: 5,
    id_localidad: 70,
    id_detalle: 200,
    id_actividad: 43,
    nombre_proyecto: "Río Negro",
    nombre_frente: "Frente 5",
    cantidad: 0,
    supervisor: 0,
    especialista: 0,
    correo: "c@sives.pe",
    DNI: null,
    Nombre: null,
  },
];

describe("Filtros unificados SIVES (src/hooks/flow/useRecordFilters.ts)", () => {
  it("normaliza grupos con espacios y ordena opciones correctamente", () => {
    const state = runFilterHook(sampleRecords, sampleProjects);
    assert.deepEqual(state.groups, [
      "Levantamiento Topografico",
      "Padrón de Usuarios",
      "Resistividad",
    ]);
    assert.deepEqual(state.structures, [
      "COMPLEMENTARIOS",
      "LINEA PRIMARIA",
      "REDES SECUNDARIAS",
    ]);
    assert.equal(state.filteredRecords.length, 3);
  });

  it("filtra por Especialidad (selectedStructure) y Grupo normalizado", () => {
    const bySpecialty = runFilterHook(sampleRecords, sampleProjects, {
      selectedStructure: "REDES SECUNDARIAS",
    });
    assert.equal(bySpecialty.filteredRecords.length, 1);
    assert.equal(bySpecialty.filteredRecords[0].id_registro, 1);

    const byGroup = runFilterHook(sampleRecords, sampleProjects, {
      selectedGroup: "Resistividad",
    });
    assert.equal(byGroup.filteredRecords.length, 1);
    assert.equal(byGroup.filteredRecords[0].id_registro, 3);
  });

  it("aplica filtro DNI exclusivamente a actividades de Registro de Usuarios e ignora espacios vacíos", () => {
    const byDni = runFilterHook(sampleRecords, sampleProjects, {
      dniFilter: "  456789 ",
    });
    assert.equal(byDni.filteredRecords.length, 1);
    assert.equal(byDni.filteredRecords[0].id_registro, 1);

    const blankDni = runFilterHook(sampleRecords, sampleProjects, {
      dniFilter: "   ",
    });
    assert.equal(blankDni.filteredRecords.length, 3);
  });
});

describe("Repositorio de reportes y Padrón (src/repositories/reports.repository.ts)", () => {
  it("guarda reporte con padrón sin devolver campos legacy de check_metrado_status", async () => {
    const calls = [];
    const reportsRepo = loadTsModule("src/repositories/reports.repository.ts", {
      "../lib/logger": { logger: { error: () => {}, warn: () => {}, info: () => {} } },
      "../services/dataService": {
        createCheckedActivity: async (payload) => {
          calls.push({ op: "createCheckedActivity", payload });
          return { ID_Verificada: 777 };
        },
        uploadEvidence: async (bucket, filePath) => {
          calls.push({ op: "uploadEvidence", bucket, filePath });
          return `https://cdn.sives.pe/${filePath}`;
        },
        createRegistro: async (payload) => {
          calls.push({ op: "createRegistro", payload });
          return { data: [{ ID_Registros: 901 }], error: null };
        },
        createRegistroImagenes: async (payload) => {
          calls.push({ op: "createRegistroImagenes", payload });
          return { data: payload, error: null };
        },
        createPrediosReport: async (payload) => {
          calls.push({ op: "createPrediosReport", payload });
        },
      },
    });

    const result = await reportsRepo.saveReportOnline({
      bucket: "user-assets",
      detailId: 100,
      lat: -5.1,
      lng: -75.2,
      userId: "user-1",
      comment: "Registro en campo",
      ohms: null,
      evidenceFiles: [
        {
          file: new Blob(["f1"]),
          order: 1,
          fileName: "achual_45678912_1.jpg",
          path: "lagunas/sistema_convencional/redes_secundarias/padron_de_usuarios/registro/1.jpg",
          fileType: "image/jpeg",
        },
      ],
      padronData: {
        ID_DetallesActividad: 100,
        ID_Padron: 500,
        DNI: "45678912",
        Nombre: "MARIA LOPEZ",
        "Tipo de Predio": "VI",
      },
    });

    assert.deepEqual(result, {
      checkedActivityId: 777,
      recordId: 901,
    });
    assert.equal("exceeded" in result, false);
    assert.equal("accumulated" in result, false);

    const padronCall = calls.find((c) => c.op === "createPrediosReport");
    assert.ok(padronCall);
    assert.equal(padronCall.payload.ID_Verificada, 777);
    assert.equal(padronCall.payload.DNI, "45678912");
  });
});
