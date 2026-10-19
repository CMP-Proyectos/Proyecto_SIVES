import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchGlobalMapRecords,
  getUserMapRecords,
  isNetworkUnavailableError,
  MapRecord,
  ProjectRecord,
} from "../../services/dataService";
import type { UserRecord } from "../../types/records.types";
import { useRecordFilters } from "./useRecordFilters";

export type MapMode = "mine" | "global";

type ToastType = "success" | "error" | "info";

type UseMapFlowParams = {
  isActive: boolean;
  isOnline: boolean;
  sessionUserId?: string;
  projects: ProjectRecord[];
  userRecords: UserRecord[];
  isLoadingUserRecords: boolean;
  loadUserRecords: () => Promise<void>;
  showToast: (msg: string, type: ToastType) => void;
};

export type UseMapFlowResult = {
  mode: MapMode;
  setMode: (mode: MapMode) => void;
  selectedProjectId: number | null;
  selectedItem: string | null;
  selectedFrontId: number | null;
  selectedLocalityId: number | null;
  selectedSubstation: string | null;
  selectedStructure: string | null;
  selectedGroup: string | null;
  selectedActivityId: number | null;
  projects: ProjectRecord[];
  items: string[];
  fronts: { id: number | null; name: string }[];
  localities: { id: number | null; name: string }[];
  substations: string[];
  structures: string[];
  groups: string[];
  activities: { id: number | null; name: string }[];
  selectedProjectName: string | null;
  selectedFrontName: string | null;
  selectedLocalityName: string | null;
  selectedActivityName: string | null;
  shouldShowSubstationFilter: boolean;
  isLoadingRecords: boolean;
  globalError: string | null;
  filteredRecords: MapRecord[];
  selectedRecord: MapRecord | null;
  selectedRecordId: number | null;
  setSelectedRecordId: (id: number | null) => void;
  setSelectedProjectId: (projectId: number | null) => void;
  setSelectedItem: (item: string | null) => void;
  setSelectedFrontId: (frontId: number | null) => void;
  setSelectedLocalityId: (localityId: number | null) => void;
  setSelectedSubstation: (substation: string | null) => void;
  setSelectedStructure: (structure: string | null) => void;
  setSelectedGroup: (group: string | null) => void;
  setSelectedActivityId: (activityId: number | null) => void;
  clearFilters: () => void;
  refreshGlobalRecords: () => Promise<void>;
};

export function useMapFlow({
  isActive,
  isOnline,
  sessionUserId,
  projects,
  userRecords,
  isLoadingUserRecords,
  loadUserRecords,
  showToast,
}: UseMapFlowParams): UseMapFlowResult {
  const [mode, setMode] = useState<MapMode>("mine");
  const [globalRecordsByProject, setGlobalRecordsByProject] = useState<Record<number, MapRecord[]>>({});
  const [isLoadingGlobalRecords, setIsLoadingGlobalRecords] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [hasRequestedMineRecords, setHasRequestedMineRecords] = useState(false);

  const scopedUserRecords = useMemo(
    () =>
      userRecords.filter(
        (record) => !sessionUserId || !record.user_id || record.user_id === sessionUserId
      ),
    [sessionUserId, userRecords]
  );

  const personalMapRecords = useMemo(() => getUserMapRecords(scopedUserRecords), [scopedUserRecords]);

  // We need the selectedProjectId to resolve global records for that project
  const [activeProjectId, setActiveProjectId] = useState<number | null>(null);

  const cachedGlobalRecords = useMemo(
    () => (activeProjectId ? globalRecordsByProject[activeProjectId] || [] : []),
    [globalRecordsByProject, activeProjectId]
  );

  const baseRecords = useMemo(() => {
    return mode === "mine" ? personalMapRecords : (activeProjectId ? cachedGlobalRecords : []);
  }, [mode, personalMapRecords, activeProjectId, cachedGlobalRecords]);

  const filterState = useRecordFilters(baseRecords, projects);

  // Synchronize filterState.selectedProjectId with activeProjectId for global fetch
  useEffect(() => {
    setActiveProjectId(filterState.selectedProjectId);
  }, [filterState.selectedProjectId]);

  const refreshGlobalRecords = useCallback(async () => {
    const projectId = filterState.selectedProjectId;
    if (!projectId) return;
    if (!isOnline) {
      setGlobalError("Sin conexion para consultar el mapa global.");
      return;
    }

    setIsLoadingGlobalRecords(true);
    setGlobalError(null);

    try {
      const records = await fetchGlobalMapRecords(projectId);
      setGlobalRecordsByProject((current) => ({
        ...current,
        [projectId]: records,
      }));
    } catch (error: any) {
      console.error("[MAP] Error cargando mapa global", error);
      const message =
        error?.message?.includes("get_mapa_global") || error?.message?.includes("RPC")
          ? "No se pudo consultar la RPC get_mapa_global para este proyecto."
          : isNetworkUnavailableError(error)
            ? "Sin conexion para consultar el mapa global."
            : "No se pudo cargar el mapa global.";

      setGlobalError(message);
      showToast(message, "info");
    } finally {
      setIsLoadingGlobalRecords(false);
    }
  }, [filterState.selectedProjectId, isOnline, showToast]);

  useEffect(() => {
    setHasRequestedMineRecords(false);
  }, [sessionUserId]);

  useEffect(() => {
    const pId = filterState.selectedProjectId;
    if (!pId || globalRecordsByProject[pId] || !isActive || mode !== "global") return;
    if (!isOnline) {
      setGlobalError("Sin conexion para consultar el mapa global.");
      return;
    }
    void refreshGlobalRecords();
  }, [filterState.selectedProjectId, globalRecordsByProject, isActive, isOnline, mode, refreshGlobalRecords]);

  useEffect(() => {
    if (!isActive || mode !== "mine" || !sessionUserId || hasRequestedMineRecords || isLoadingUserRecords) return;
    if (!isOnline) return;
    if (userRecords.length > 0) {
      setHasRequestedMineRecords(true);
      return;
    }
    setHasRequestedMineRecords(true);
    void loadUserRecords();
  }, [
    hasRequestedMineRecords,
    isActive,
    isLoadingUserRecords,
    isOnline,
    loadUserRecords,
    mode,
    sessionUserId,
    userRecords.length,
  ]);

  useEffect(() => {
    if (!filterState.selectedProjectId) setGlobalError(null);
  }, [filterState.selectedProjectId]);

  const selectedRecord = useMemo(
    () => (filterState.filteredRecords.find((record) => record.id_registro === filterState.selectedRecordId) as MapRecord) || null,
    [filterState.filteredRecords, filterState.selectedRecordId]
  );

  const shouldShowSubstationFilter = Boolean(filterState.selectedLocalityId) && filterState.substations.length > 0;

  return {
    mode,
    setMode,
    selectedProjectId: filterState.selectedProjectId,
    selectedItem: filterState.selectedItem,
    selectedFrontId: filterState.selectedFrontId,
    selectedLocalityId: filterState.selectedLocalityId,
    selectedSubstation: filterState.selectedSubstation,
    selectedStructure: filterState.selectedStructure,
    selectedGroup: filterState.selectedGroup,
    selectedActivityId: filterState.selectedActivityId,
    projects,
    items: filterState.items,
    fronts: filterState.fronts,
    localities: filterState.localities,
    substations: filterState.substations,
    structures: filterState.structures,
    groups: filterState.groups,
    activities: filterState.activities,
    selectedProjectName: filterState.selectedProjectName,
    selectedFrontName: filterState.selectedFrontName,
    selectedLocalityName: filterState.selectedLocalityName,
    selectedActivityName: filterState.selectedActivityName,
    shouldShowSubstationFilter,
    isLoadingRecords: mode === "global" ? isLoadingGlobalRecords : isLoadingUserRecords,
    globalError,
    filteredRecords: filterState.filteredRecords as MapRecord[],
    selectedRecord,
    selectedRecordId: filterState.selectedRecordId,
    setSelectedRecordId: filterState.setSelectedRecordId,
    setSelectedProjectId: filterState.setSelectedProjectId,
    setSelectedItem: filterState.setSelectedItem,
    setSelectedFrontId: filterState.setSelectedFrontId,
    setSelectedLocalityId: filterState.setSelectedLocalityId,
    setSelectedSubstation: filterState.setSelectedSubstation,
    setSelectedStructure: filterState.setSelectedStructure,
    setSelectedGroup: filterState.setSelectedGroup,
    setSelectedActivityId: filterState.setSelectedActivityId,
    clearFilters: filterState.clearFilters,
    refreshGlobalRecords,
  };
}