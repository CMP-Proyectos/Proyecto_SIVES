import { useCallback, useMemo, useState } from "react";
import type { ProjectRecord } from "../../services/dataService";
import type { UserRecord } from "../../types/records.types";
import { isRegistroUsuarios } from "../../utils/activity";
import { normalizeText, sortByLabel } from "../../utils/text";

type NamedItem = { id: number | null; name: string };

export type UseRecordFiltersResult = {
  selectedProjectId: number | null;
  selectedItem: string | null;
  selectedFrontId: number | null;
  selectedLocalityId: number | null;
  selectedSubstation: string | null;
  selectedStructure: string | null;
  selectedGroup: string | null;
  selectedActivityId: number | null;
  selectedRecordId: number | null;
  dniFilter: string;

  projects: { id: number; name: string }[];
  items: string[];
  fronts: NamedItem[];
  localities: NamedItem[];
  substations: string[];
  structures: string[];
  groups: string[];
  activities: NamedItem[];

  selectedProjectName: string | null;
  selectedFrontName: string | null;
  selectedLocalityName: string | null;
  selectedActivityName: string | null;

  filteredRecords: UserRecord[];

  setSelectedRecordId: (id: number | null) => void;
  setSelectedProjectId: (id: number | null) => void;
  setSelectedItem: (item: string | null) => void;
  setSelectedFrontId: (id: number | null) => void;
  setSelectedLocalityId: (id: number | null) => void;
  setSelectedSubstation: (substation: string | null) => void;
  setSelectedStructure: (structure: string | null) => void;
  setSelectedGroup: (group: string | null) => void;
  setSelectedActivityId: (id: number | null) => void;
  setDniFilter: (dni: string) => void;
  clearFilters: () => void;
};

export function useRecordFilters(
  records: UserRecord[],
  catalogProjects: ProjectRecord[] = []
): UseRecordFiltersResult {
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [selectedFrontId, setSelectedFrontId] = useState<number | null>(null);
  const [selectedLocalityId, setSelectedLocalityId] = useState<number | null>(null);
  const [selectedSubstation, setSelectedSubstation] = useState<string | null>(null);
  const [selectedStructure, setSelectedStructure] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [selectedActivityId, setSelectedActivityId] = useState<number | null>(null);
  const [selectedRecordId, setSelectedRecordId] = useState<number | null>(null);
  const [dniFilter, setDniFilter] = useState<string>("");

  const clearFilters = useCallback(() => {
    setSelectedProjectId(null);
    setSelectedItem(null);
    setSelectedFrontId(null);
    setSelectedLocalityId(null);
    setSelectedSubstation(null);
    setSelectedStructure(null);
    setSelectedGroup(null);
    setSelectedActivityId(null);
    setSelectedRecordId(null);
    setDniFilter("");
  }, []);

  const options = useMemo(() => {
    const pProj = (rec: UserRecord) => !selectedProjectId || rec.id_proyecto === selectedProjectId;
    const pItem = (rec: UserRecord) => !selectedItem || normalizeText(rec.nombre_item) === normalizeText(selectedItem);
    const pFront = (rec: UserRecord) => !selectedFrontId || rec.id_frente === selectedFrontId;
    const pLoc = (rec: UserRecord) => !selectedLocalityId || rec.id_localidad === selectedLocalityId;
    const pSubst = (rec: UserRecord) => !selectedSubstation || normalizeText(rec.nombre_subestacion) === normalizeText(selectedSubstation);
    const pStruct = (rec: UserRecord) => !selectedStructure || normalizeText(rec.nombre_detalle) === normalizeText(selectedStructure);
    const pGroup = (rec: UserRecord) => !selectedGroup || normalizeText(rec.nombre_grupo) === normalizeText(selectedGroup);
    const pAct = (rec: UserRecord) => !selectedActivityId || rec.id_actividad === selectedActivityId;

    const uniqueProjects = new Map<number, string>();
    const uniqueItems = new Set<string>();
    const uniqueFronts = new Map<number | string, NamedItem>();
    const uniqueLocalities = new Map<number | string, NamedItem>();
    const uniqueSubstations = new Set<string>();
    const uniqueStructures = new Set<string>();
    const uniqueGroups = new Set<string>();
    const uniqueActivities = new Map<number | string, NamedItem>();

    records.forEach((rec) => {
      if (pItem(rec) && pFront(rec) && pLoc(rec) && pStruct(rec) && pGroup(rec) && pAct(rec)) {
        if (rec.id_proyecto) {
          const pName =
            catalogProjects.find((p) => p.ID_Proyectos === rec.id_proyecto)?.Proyecto_Nombre ||
            rec.nombre_proyecto ||
            "Desconocido";
          uniqueProjects.set(rec.id_proyecto, pName);
        }
      }

      if (pProj(rec) && pFront(rec) && pLoc(rec) && pSubst(rec) && pStruct(rec) && pGroup(rec) && pAct(rec)) {
        if (rec.nombre_item) uniqueItems.add(rec.nombre_item);
      }
      if (pProj(rec) && pItem(rec) && pLoc(rec) && pSubst(rec) && pStruct(rec) && pGroup(rec) && pAct(rec)) {
        if (rec.nombre_frente) uniqueFronts.set(rec.id_frente || rec.nombre_frente, { id: rec.id_frente ?? null, name: rec.nombre_frente });
      }
      if (pProj(rec) && pItem(rec) && pFront(rec) && pSubst(rec) && pStruct(rec) && pGroup(rec) && pAct(rec)) {
        if (rec.nombre_localidad) uniqueLocalities.set(rec.id_localidad || rec.nombre_localidad, { id: rec.id_localidad ?? null, name: rec.nombre_localidad });
      }
      if (pProj(rec) && pItem(rec) && pFront(rec) && pLoc(rec) && pStruct(rec) && pGroup(rec) && pAct(rec)) {
        if (rec.nombre_subestacion) uniqueSubstations.add(rec.nombre_subestacion);
      }
      if (pProj(rec) && pItem(rec) && pFront(rec) && pLoc(rec) && pSubst(rec) && pGroup(rec) && pAct(rec)) {
        if (rec.nombre_detalle) uniqueStructures.add(rec.nombre_detalle);
      }
      if (pProj(rec) && pItem(rec) && pFront(rec) && pLoc(rec) && pSubst(rec) && pStruct(rec) && pAct(rec)) {
        const cleanGroup = rec.nombre_grupo?.trim();
        if (cleanGroup) uniqueGroups.add(cleanGroup);
      }
      if (pProj(rec) && pItem(rec) && pFront(rec) && pLoc(rec) && pSubst(rec) && pStruct(rec) && pGroup(rec)) {
        if (rec.nombre_actividad) uniqueActivities.set(rec.id_actividad || rec.nombre_actividad, { id: rec.id_actividad ?? null, name: rec.nombre_actividad });
      }
    });

    const projectList =
      catalogProjects.length > 0
        ? catalogProjects.map((p) => ({ id: p.ID_Proyectos, name: p.Proyecto_Nombre }))
        : Array.from(uniqueProjects.entries()).map(([id, name]) => ({ id, name }));

    return {
      projects: projectList.sort((a, b) => sortByLabel(a.name, b.name)),
      items: Array.from(uniqueItems).sort(sortByLabel),
      fronts: Array.from(uniqueFronts.values()).sort((a, b) => sortByLabel(a.name, b.name)),
      localities: Array.from(uniqueLocalities.values()).sort((a, b) => sortByLabel(a.name, b.name)),
      substations: Array.from(uniqueSubstations).sort(sortByLabel),
      structures: Array.from(uniqueStructures).sort(sortByLabel),
      groups: Array.from(uniqueGroups).sort(sortByLabel),
      activities: Array.from(uniqueActivities.values()).sort((a, b) => sortByLabel(a.name, b.name)),
    };
  }, [
    records,
    catalogProjects,
    selectedProjectId,
    selectedItem,
    selectedFrontId,
    selectedLocalityId,
    selectedSubstation,
    selectedStructure,
    selectedGroup,
    selectedActivityId,
  ]);

  const filteredRecords = useMemo(() => {
    const normalizedDni = normalizeText(dniFilter);
    return records.filter((rec) => {
      if (selectedProjectId && rec.id_proyecto !== selectedProjectId) return false;
      if (selectedItem && normalizeText(rec.nombre_item) !== normalizeText(selectedItem)) return false;
      if (selectedFrontId && rec.id_frente !== selectedFrontId) return false;
      if (selectedLocalityId && rec.id_localidad !== selectedLocalityId) return false;
      if (selectedSubstation && normalizeText(rec.nombre_subestacion) !== normalizeText(selectedSubstation)) return false;
      if (selectedStructure && normalizeText(rec.nombre_detalle) !== normalizeText(selectedStructure)) return false;
      if (selectedGroup && normalizeText(rec.nombre_grupo) !== normalizeText(selectedGroup)) return false;
      if (selectedActivityId && rec.id_actividad !== selectedActivityId) return false;
      if (normalizedDni) {
        const isRegistro = isRegistroUsuarios({
          Nombre_Actividad: rec.nombre_actividad,
          Grupo: rec.nombre_grupo,
        });
        if (!isRegistro || !normalizeText(rec.DNI).includes(normalizedDni)) {
          return false;
        }
      }
      return true;
    });
  }, [
    records,
    selectedProjectId,
    selectedItem,
    selectedFrontId,
    selectedLocalityId,
    selectedSubstation,
    selectedStructure,
    selectedGroup,
    selectedActivityId,
    dniFilter,
  ]);

  const selectedProjectName = useMemo(
    () => options.projects.find((p) => p.id === selectedProjectId)?.name || null,
    [options.projects, selectedProjectId]
  );
  const selectedFrontName = useMemo(
    () => options.fronts.find((f) => f.id === selectedFrontId)?.name || null,
    [options.fronts, selectedFrontId]
  );
  const selectedLocalityName = useMemo(
    () => options.localities.find((l) => l.id === selectedLocalityId)?.name || null,
    [options.localities, selectedLocalityId]
  );
  const selectedActivityName = useMemo(
    () => options.activities.find((a) => a.id === selectedActivityId)?.name || null,
    [options.activities, selectedActivityId]
  );

  return {
    selectedProjectId,
    selectedItem,
    selectedFrontId,
    selectedLocalityId,
    selectedSubstation,
    selectedStructure,
    selectedGroup,
    selectedActivityId,
    selectedRecordId,
    dniFilter,

    projects: options.projects,
    items: options.items,
    fronts: options.fronts,
    localities: options.localities,
    substations: options.substations,
    structures: options.structures,
    groups: options.groups,
    activities: options.activities,

    selectedProjectName,
    selectedFrontName,
    selectedLocalityName,
    selectedActivityName,

    filteredRecords,

    setSelectedRecordId,
    setSelectedProjectId,
    setSelectedItem,
    setSelectedFrontId,
    setSelectedLocalityId,
    setSelectedSubstation,
    setSelectedStructure,
    setSelectedGroup,
    setSelectedActivityId,
    setDniFilter,
    clearFilters,
  };
}
