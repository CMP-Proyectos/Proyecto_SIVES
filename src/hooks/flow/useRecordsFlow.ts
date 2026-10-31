import { useCallback, useEffect, useRef, useState } from "react";
import { fetchUserRecords } from "../../services/dataService";
import type { ConfirmModalState } from "../../features/reportFlow/types";
import { logger } from "../../lib/logger";
import {
  deleteRecordWithAssets,
  deleteSecondaryImages,
  fetchSecondaryImages,
  getMaxImageOrder,
  updateDetallesPadron,
  updateRecordWithOptionalImage,
  updateSingleSecondaryImage,
  uploadAndInsertAdditionalImages,
} from "../../repositories/records.repository";
import type { SecondaryImageInfo, UserRecord } from "../../types/records.types";
import { isRegistroUsuarios } from "../../utils/activity";
import { triggerBrowserDownload } from "../../utils/download";
import { sanitizeName } from "../../utils/text";

export function useRecordsFlow(
    sessionUserId: string | undefined,
    showToast: (msg: string, type: "success" | "error" | "info") => void,
    setConfirmModal: (modal: ConfirmModalState | null) => void,
    setIsLoading: (v: boolean) => void,
    MASTER_BUCKET: string,
    esEspecialista: boolean | undefined,
    esSupervisor: boolean | undefined,
    esVisualizador: boolean | undefined
) {
  const [userRecords, setUserRecords] = useState<UserRecord[]>([]);
  const [selectedRecordId, setSelectedRecordId] = useState<number | null>(null);
  const [isLoadingRecords, setIsLoadingRecords] = useState(false);
  const [hasLoadedUserRecords, setHasLoadedUserRecords] = useState(false);

  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [editEvidenceFile, setEditEvidenceFile] = useState<File | null>(null);
  const [Actividad, setActividad] = useState("");
  const [Grupo, setGrupo] = useState("");
  const [editComment, setEditComment] = useState("");
  const [editLatitud, setEditLatitud] = useState<number | null>(null);
  const [editLongitud, setEditLongitud] = useState<number | null>(null);
  const [editEspecificacion, setEditEspecificacion] = useState("");
  const [editPreviewUrl, setEditPreviewUrl] = useState("");
  const [editAdditionalFiles, setEditAdditionalFiles] = useState<File[]>([]);
  const [editAdditionalPreviewUrls, setEditAdditionalPreviewUrls] = useState<string[]>([]);
  const [editExistingSecondaryImages, setEditExistingSecondaryImages] = useState<SecondaryImageInfo[]>([]);
  const [editDeletedSecondaryImages, setEditDeletedSecondaryImages] = useState<SecondaryImageInfo[]>([]);
  const [editSecondaryReplacements, setEditSecondaryReplacements] = useState<{
    [id: number]: { file: File; previewUrl: string };
  }>({});
  const [editIsMultiFile, setEditIsMultiFile] = useState(false);
  const [editDni, setEditDni] = useState("");
  const [editNombre, setEditNombre] = useState("");
  const [editTipoPredio, setEditTipoPredio] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);

  useEffect(() => {
    setUserRecords([]);
    setSelectedRecordId(null);
    setHasLoadedUserRecords(false);
  }, [sessionUserId]);

  const loadUserRecords = useCallback(async () => {
    if (!sessionUserId) return;

    setIsLoadingRecords(true);
    try {
      const data = await fetchUserRecords(sessionUserId, esEspecialista, esSupervisor, esVisualizador);
      setUserRecords(data);
      setHasLoadedUserRecords(true);
    } catch (err) {
      logger.error("[useRecordsFlow] Error cargando historial", err, {
        sessionUserId,
      });
    } finally {
      setIsLoadingRecords(false);
    }
  }, [sessionUserId, esEspecialista, esSupervisor, esVisualizador]);

  const requestDeleteRecord = (i: UserRecord) => {
    setConfirmModal({
      open: true,
      title: "Borrar registro",
      message: "Eliminar permanentemente?",
      onConfirm: async () => {
        setConfirmModal(null);
        setIsLoading(true);
        try {
          await deleteRecordWithAssets({
            recordId: i.id_registro,
            checkedActivityId: i.id_verificada,
            mainImagePath: i.ruta_archivo,
            bucket: i.bucket,
            masterBucket: MASTER_BUCKET,
          });

          await loadUserRecords();
          setSelectedRecordId(null);
          showToast("Eliminado", "success");
        } catch (error) {
          logger.error("[useRecordsFlow] Error eliminando registro", error, {
            recordId: i.id_registro,
            checkedActivityId: i.id_verificada,
          });
          showToast("Error al eliminar", "error");
        } finally {
          setIsLoading(false);
        }
      },
    });
  };

  const closeEditModal = useCallback(() => {
    setIsPhotoModalOpen(false);
    setEditEvidenceFile(null);
    setEditAdditionalPreviewUrls((prev) => {
      prev.forEach((url) => URL.revokeObjectURL(url));
      return [];
    });
    setEditAdditionalFiles([]);
    setEditExistingSecondaryImages([]);
    setEditDeletedSecondaryImages([]);
    setEditSecondaryReplacements((prev) => {
      Object.values(prev).forEach((r) => URL.revokeObjectURL(r.previewUrl));
      return {};
    });
  }, []);

  const saveRecordEdits = async () => {
    if (isSavingRef.current) return;
    const item = userRecords.find((record) => record.id_registro === selectedRecordId);
    if (!item) return;

    isSavingRef.current = true;
    setIsSaving(true);
    setIsLoading(true);

    try {
      const timestamp = Date.now();
      const isRegistro = isRegistroUsuarios({
        Nombre_Actividad: item.nombre_actividad,
        Grupo: item.nombre_grupo,
      });
      // 1. Usar el DNI recién editado si existe, o el existente del registro
      const dniToUse = editDni.trim() || item.DNI?.trim() || "";
      const dniTag = isRegistro && dniToUse ? `_${dniToUse}` : "";
      const localityTag = sanitizeName(item.nombre_localidad || "Sin_Localidad").substring(0, 30);
      const fileBaseName = `${localityTag}${dniTag}_${timestamp}`;

      let replacementFileName: string | undefined = undefined;
      if (editEvidenceFile) {
        // 2. La foto principal reemplazada adopta la nomenclatura tradicional (_1.ext)
        const fileExt = editEvidenceFile.name.split(".").pop() || "jpg";
        replacementFileName = `${fileBaseName}_1.${fileExt}`;
      }

      const targetBucket = item.bucket || MASTER_BUCKET;

      await updateRecordWithOptionalImage({
        recordId: item.id_registro,
        checkedActivityId: item.id_verificada,
        comment: editComment,
        latitud: editLatitud,
        longitud: editLongitud,
        ohms: editEspecificacion,
        replacementFile: editEvidenceFile,
        replacementFileName,
        bucket: targetBucket,
        currentImagePath: item.ruta_archivo,
        masterBucket: MASTER_BUCKET,
      });

      // 3. Eliminar imágenes secundarias marcadas para eliminación
      if (editDeletedSecondaryImages.length > 0) {
        await deleteSecondaryImages({
          bucket: targetBucket,
          images: editDeletedSecondaryImages,
          recordId: item.id_registro,
        });
      }

      // 4. Procesar reemplazo de imágenes secundarias existentes
      const replacementEntries = Object.entries(editSecondaryReplacements);
      for (const [idStr, replacement] of replacementEntries) {
        const id = Number(idStr);
        const existingImg = editExistingSecondaryImages.find((img) => img.id === id);
        if (existingImg) {
          const fileExt = replacement.file.name.split(".").pop() || "jpg";
          const secFileName = `${fileBaseName}_${existingImg.orden}.${fileExt}`;
          await updateSingleSecondaryImage({
            id,
            bucket: targetBucket,
            oldPath: existingImg.path,
            replacementFile: replacement.file,
            masterBucket: MASTER_BUCKET,
            fileName: secFileName,
          });
        }
      }

      // 5. Subir nuevos archivos adicionales
      if (editAdditionalFiles.length > 0) {
        const remainingOrders = editExistingSecondaryImages.map((img) => img.orden);
        const maxRemainingOrder = remainingOrders.length > 0 ? Math.max(...remainingOrders) : 1;
        const maxDbOrder = await getMaxImageOrder(item.id_registro);
        const startOrder = Math.max(maxRemainingOrder, maxDbOrder, 1) + 1;
        await uploadAndInsertAdditionalImages({
          recordId: item.id_registro,
          files: editAdditionalFiles,
          bucket: targetBucket,
          currentImagePath: item.ruta_archivo,
          masterBucket: MASTER_BUCKET,
          startOrder,
          fileBaseName,
        });
      }

      if (editIsMultiFile) {
        await updateDetallesPadron(
          item.id_registro,
          {
            DNI: editDni,
            Nombre: editNombre,
            "Tipo de Predio": editTipoPredio,
          },
          item.id_verificada
        );
      }

      showToast("Actualizado", "success");
      setIsPhotoModalOpen(false);
      setEditEvidenceFile(null);
      setEditAdditionalPreviewUrls((prev) => {
        prev.forEach((url) => URL.revokeObjectURL(url));
        return [];
      });
      setEditAdditionalFiles([]);
      setEditExistingSecondaryImages([]);
      setEditDeletedSecondaryImages([]);
      setEditSecondaryReplacements((prev) => {
        Object.values(prev).forEach((r) => URL.revokeObjectURL(r.previewUrl));
        return {};
      });
      await loadUserRecords();
    } catch (error) {
      logger.error("[useRecordsFlow] Error actualizando registro", error, {
        recordId: item.id_registro,
        hasReplacementFile: Boolean(editEvidenceFile),
        additionalFilesCount: editAdditionalFiles.length,
      });
      showToast("Error al actualizar", "error");
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
      setIsLoading(false);
    }
  };

  const openEditModal = () => {
    const record = userRecords.find((item) => item.id_registro === selectedRecordId);
    if (record) {
      setEditComment(record.comentario ?? "");
      setEditEvidenceFile(null);
      setEditPreviewUrl(record.url_foto ?? "");
      setIsPhotoModalOpen(true);
      setEditLatitud(record.latitud ?? null);
      setEditLongitud(record.longitud ?? null);
      setActividad(record.nombre_actividad);
      setGrupo(record.nombre_grupo ?? "");
      setEditEspecificacion(record.ohms?.toString() ?? "");

      setEditAdditionalFiles([]);
      setEditAdditionalPreviewUrls([]);
      setEditExistingSecondaryImages([]);
      setEditDeletedSecondaryImages([]);
      setEditSecondaryReplacements((prev) => {
        Object.values(prev).forEach((r) => URL.revokeObjectURL(r.previewUrl));
        return {};
      });

      const isMulti = isRegistroUsuarios({
        Nombre_Actividad: record.nombre_actividad,
        Grupo: record.nombre_grupo,
      });
      setEditIsMultiFile(isMulti);

      if (isMulti) {
        setEditDni(record.DNI ?? "");
        setEditNombre(record.Nombre ?? "");
        setEditTipoPredio("");

        fetchSecondaryImages(record.id_registro)
          .then((images) => setEditExistingSecondaryImages(images))
          .catch((err) =>
            logger.warn("[useRecordsFlow] Error cargando imágenes secundarias", { err })
          );
      }
    }
  };

  const handleCreateCSV = (records: UserRecord[]) => {
    if (!records || records.length === 0) {
      alert("No hay registros para descargar.");
      return;
    }

    const headers = [
      "ID Registro",
      "Fecha",
      "Actividad",
      "Localidad",
      "Detalle",
      "Comentario",
      "Latitud",
      "Longitud",
      "Cantidad",
      "Supervisor",
      "Especialista",
    ];

    const rows = records.map((rec) => {
      return [
        rec.id_registro,
        `"${rec.fecha_subida ? new Date(rec.fecha_subida).toLocaleString("es-ES", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }) : ""}"`,
        `"${rec.nombre_actividad || ""}"`,
        `"${rec.nombre_localidad || ""}"`,
        `"${rec.nombre_detalle || ""}"`,
        `"${(rec.comentario || "").replace(/"/g, "\"\"")}"`,
        rec.latitud,
        rec.longitud,
        rec.cantidad,
        rec.supervisor,
        rec.especialista,
      ].join(";");
    });

    const csvContent = [headers.join(";"), ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    triggerBrowserDownload(blob, `Registros_${new Date().toISOString().split("T")[0]}.csv`);
  };

  return {
    Actividad,
    Grupo,
    userRecords,
    isLoadingRecords,
    hasLoadedUserRecords,
    loadUserRecords,
    selectedRecordId,
    setSelectedRecordId,
    requestDeleteRecord,
    saveRecordEdits,
    isPhotoModalOpen,
    setIsPhotoModalOpen,
    openEditModal,
    editComment,
    editLatitud,
    editLongitud,
    editEspecificacion,
    setEditLatitud,
    setEditLongitud,
    setEditEspecificacion,
    setEditComment,
    editPreviewUrl,
    setEditPreviewUrl,
    editEvidenceFile,
    setEditEvidenceFile,
    handleCreateCSV,
    editIsMultiFile,
    editDni,
    setEditDni,
    editNombre,
    setEditNombre,
    editTipoPredio,
    setEditTipoPredio,
    editAdditionalPreviewUrls,
    editExistingSecondaryImages,
    editSecondaryReplacements,
    editExistingSecondaryUrls: editExistingSecondaryImages.map((img) => img.url),
    isSaving,
    closeEditModal,
    handleDeleteExistingSecondary: (id: number) => {
      const imgToDelete = editExistingSecondaryImages.find((img) => img.id === id);
      if (!imgToDelete) return;

      setEditSecondaryReplacements((prev) => {
        if (prev[id]) {
          URL.revokeObjectURL(prev[id].previewUrl);
          const copy = { ...prev };
          delete copy[id];
          return copy;
        }
        return prev;
      });

      setEditDeletedSecondaryImages((prev) => [...prev, imgToDelete]);
      setEditExistingSecondaryImages((prev) => prev.filter((img) => img.id !== id));
    },
    handleReplaceExistingSecondary: (id: number, file: File) => {
      const previewUrl = URL.createObjectURL(file);
      setEditSecondaryReplacements((prev) => {
        if (prev[id]) {
          URL.revokeObjectURL(prev[id].previewUrl);
        }
        return { ...prev, [id]: { file, previewUrl } };
      });
    },
    handleRevertExistingSecondary: (id: number) => {
      setEditSecondaryReplacements((prev) => {
        if (prev[id]) {
          URL.revokeObjectURL(prev[id].previewUrl);
          const copy = { ...prev };
          delete copy[id];
          return copy;
        }
        return prev;
      });
    },
    handleEditFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files?.[0]) {
        setEditEvidenceFile(e.target.files[0]);
        setEditPreviewUrl(URL.createObjectURL(e.target.files[0]));
      }
      e.target.value = "";
    },
    handleEditAdditionalFiles: (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files || files.length === 0) {
        e.target.value = "";
        return;
      }

      const currentTotal = editExistingSecondaryImages.length + editAdditionalFiles.length;
      const maxNew = 3 - currentTotal; // max 3 secundarias (4 total contando la principal)
      if (maxNew <= 0) {
        e.target.value = "";
        return;
      }

      const rawFiles = Array.from(files).slice(0, maxNew);
      // Evitar archivos duplicados comparando nombre y tamaño
      const uniqueNewFiles = rawFiles.filter(
        (f) =>
          !editAdditionalFiles.some(
            (existing) => existing.name === f.name && existing.size === f.size
          )
      );

      if (uniqueNewFiles.length > 0) {
        const newUrls = uniqueNewFiles.map((f) => URL.createObjectURL(f));
        setEditAdditionalFiles((prev) => [...prev, ...uniqueNewFiles]);
        setEditAdditionalPreviewUrls((prev) => [...prev, ...newUrls]);
      }
      e.target.value = "";
    },
    handleRemoveAdditionalFile: (index: number) => {
      setEditAdditionalPreviewUrls((prev) => {
        const url = prev[index];
        if (url) URL.revokeObjectURL(url);
        return prev.filter((_, i) => i !== index);
      });
      setEditAdditionalFiles((prev) => prev.filter((_, i) => i !== index));
    },
  };
}
