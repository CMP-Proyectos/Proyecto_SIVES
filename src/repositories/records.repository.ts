import { logger } from "../lib/logger";
import { supabase } from "../services/supabaseClient";
import type {
  DeleteRecordParams,
  RecordImageRow,
  RecordUpdatePayload,
  SecondaryImageInfo,
  UpdateCoordenadas,
  UpdateRecordWithImageParams,
  UploadedRecordImage,
} from "../types/records.types";

export async function getRecordImagePaths(recordId: number): Promise<string[]> {
  const { data, error } = await supabase
    .from("Registro_Imagenes")
    .select("Ruta_Archivo")
    .eq("ID_Registro", recordId);

  if (error) throw error;

  return ((data || []) as RecordImageRow[])
    .map((image) => image.Ruta_Archivo?.trim())
    .filter((path): path is string => Boolean(path));
}

export async function removeBucketFiles(bucket: string, filePaths: string[]): Promise<void> {
  const cleanedPaths = filePaths
    .map((path) => path.trim())
    .filter((path) => path.length > 0);

  if (!bucket || cleanedPaths.length === 0) return;

  const { error } = await supabase.storage.from(bucket).remove(cleanedPaths);
  if (error) throw error;
}

export async function updateRecordInfo(recordId: number, updates: RecordUpdatePayload): Promise<void> {
  const { error } = await supabase
    .from("Registros")
    .update(updates)
    .eq("ID_Registros", recordId);

  if (error) throw error;
}

async function resolveVerificadaId(recordId: number, knownVerificadaId?: number | null): Promise<number> {
  if (knownVerificadaId) return knownVerificadaId;

  const { data: registroData, error: fetchError } = await supabase
    .from("Registros")
    .select("ID_Verificada")
    .eq("ID_Registros", recordId)
    .single();

  if (fetchError) throw fetchError;
  if (!registroData || !registroData.ID_Verificada) {
    throw new Error("No se encontró un ID_Verificada para este registro.");
  }

  return registroData.ID_Verificada;
}

export async function updateCoordenadas(
  recordId: number,
  updates: UpdateCoordenadas,
  knownVerificadaId?: number | null
): Promise<void> {
  const verificadaId = await resolveVerificadaId(recordId, knownVerificadaId);

  const { error: updateError } = await supabase
    .from("Actividad_Verificada")
    .update(updates)
    .eq("ID_Verificada", verificadaId);

  if (updateError) throw updateError;
}

export async function updateDetallesPadron(
  recordId: number,
  data: { DNI?: string; Nombre?: string; "Tipo de Predio"?: string },
  knownVerificadaId?: number | null
): Promise<void> {
  const verificadaId = await resolveVerificadaId(recordId, knownVerificadaId);

  const { error: updateError } = await supabase
    .from("Detalles_Padron")
    .update(data)
    .eq("ID_Verificada", verificadaId);

  if (updateError) throw updateError;
}

export async function updateRecordImageRelations(
  recordId: number,
  image: UploadedRecordImage
): Promise<void> {
  const { data: existingPrimary } = await supabase
    .from("Registro_Imagenes")
    .select("ID_RegistroImagenes")
    .eq("ID_Registro", recordId)
    .or("Es_Principal.eq.true,Orden.eq.1")
    .limit(1);

  if (existingPrimary && existingPrimary.length > 0) {
    await supabase
      .from("Registro_Imagenes")
      .update({
        URL_Archivo: image.publicUrl,
        Ruta_Archivo: image.path,
        Nombre_Archivo: image.fileName,
        Bucket: image.bucket,
        Es_Principal: true,
        Orden: 1,
      })
      .eq("ID_RegistroImagenes", existingPrimary[0].ID_RegistroImagenes);
  } else {
    await supabase.from("Registro_Imagenes").insert({
      ID_Registro: recordId,
      URL_Archivo: image.publicUrl,
      Ruta_Archivo: image.path,
      Nombre_Archivo: image.fileName,
      Bucket: image.bucket,
      Es_Principal: true,
      Orden: 1,
    });
  }
}

export async function uploadReplacementRecordImage(params: {
  bucket: string;
  currentImagePath?: string | null;
  replacementFile: File;
  masterBucket: string;
  fileName?: string;
}): Promise<UploadedRecordImage> {
  const bucketToUse = params.bucket || params.masterBucket;
  const folder = params.currentImagePath?.includes("/")
    ? params.currentImagePath.split("/").slice(0, -1).join("/")
    : "general";
  const fileExt = params.replacementFile.name.split(".").pop() || "jpg";
  const fileName = params.fileName || `edit_${Date.now()}.${fileExt}`;

  const { data, error } = await supabase.storage
    .from(bucketToUse)
    .upload(`${folder}/${fileName}`, params.replacementFile, {
      upsert: true,
    });

  if (error) throw error;

  const { data: publicUrl } = supabase.storage.from(bucketToUse).getPublicUrl(data.path);

  return {
    publicUrl: publicUrl.publicUrl,
    path: data.path,
    fileName,
    bucket: bucketToUse,
  };
}

async function deleteRecordFallback(recordId: number, checkedActivityId?: number | null): Promise<void> {
  const { error: childDeleteError } = await supabase
    .from("Registro_Imagenes")
    .delete()
    .eq("ID_Registro", recordId);
  if (childDeleteError) throw childDeleteError;

  const { error: registroDeleteError } = await supabase
    .from("Registros")
    .delete()
    .eq("ID_Registros", recordId);
  if (registroDeleteError) throw registroDeleteError;

  if (checkedActivityId) {
    const { error: checkedDeleteError } = await supabase
      .from("Actividad_Verificada")
      .delete()
      .eq("ID_Verificada", checkedActivityId);
    if (checkedDeleteError) throw checkedDeleteError;
  }
}

export async function deleteRecordWithAssets(params: DeleteRecordParams): Promise<void> {
  const filesToDelete = new Set<string>();
  const bucketToUse = params.bucket || params.masterBucket;

  if (params.mainImagePath) {
    filesToDelete.add(params.mainImagePath);
  }

  try {
    const childImagePaths = await getRecordImagePaths(params.recordId);
    childImagePaths.forEach((path) => filesToDelete.add(path));
  } catch (error) {
    logger.warn("[records.repository] No se pudieron consultar rutas hijas antes de eliminar", {
      recordId: params.recordId,
      error,
    });
  }

  if (bucketToUse && filesToDelete.size > 0) {
    try {
      await removeBucketFiles(bucketToUse, Array.from(filesToDelete));
    } catch (error) {
      logger.warn("[records.repository] No se pudieron eliminar archivos del bucket", {
        recordId: params.recordId,
        bucket: bucketToUse,
        filesToDelete: Array.from(filesToDelete),
        error,
      });
    }
  }

  const { error: rpcError } = await supabase.rpc("eliminar_evidencia_completa", {
    p_id_registro: params.recordId,
  });

  if (rpcError) {
    logger.warn("[records.repository] RPC eliminar_evidencia_completa fallo; se usa fallback manual", {
      recordId: params.recordId,
      checkedActivityId: params.checkedActivityId,
      rpcError,
    });
    await deleteRecordFallback(params.recordId, params.checkedActivityId);
  }
}

export async function updateRecordWithOptionalImage(
  params: UpdateRecordWithImageParams
): Promise<void> {
  const updates: RecordUpdatePayload = { Comentario: params.comment, Ohms: params.ohms };
  const coordenadas: UpdateCoordenadas = { Latitud: params.latitud, Longitud: params.longitud};

  if (params.replacementFile) {
    const uploadedImage = await uploadReplacementRecordImage({
      bucket: params.bucket || params.masterBucket,
      currentImagePath: params.currentImagePath,
      replacementFile: params.replacementFile,
      masterBucket: params.masterBucket,
      fileName: params.replacementFileName,
    });

    updates.URL_Archivo = uploadedImage.publicUrl;
    updates.Ruta_Archivo = uploadedImage.path;
    updates.Nombre_Archivo = uploadedImage.fileName;

    if (params.currentImagePath) {
      await supabase.storage.from(uploadedImage.bucket).remove([params.currentImagePath]);
    }

    await updateRecordImageRelations(params.recordId, uploadedImage);
  }

  await updateRecordInfo(params.recordId, updates);
  await updateCoordenadas(params.recordId, coordenadas, params.checkedActivityId);
}

export async function getMaxImageOrder(recordId: number): Promise<number> {
  const { data, error } = await supabase
    .from("Registro_Imagenes")
    .select("Orden")
    .eq("ID_Registro", recordId)
    .order("Orden", { ascending: false })
    .limit(1);

  if (error) throw error;
  return data?.[0]?.Orden ?? 0;
}

export async function fetchSecondaryImages(recordId: number): Promise<SecondaryImageInfo[]> {
  const { data, error } = await supabase
    .from("Registro_Imagenes")
    .select("ID_RegistroImagenes, URL_Archivo, Ruta_Archivo, Orden, Es_Principal")
    .eq("ID_Registro", recordId)
    .order("Orden", { ascending: true });

  if (error) throw error;

  return ((data || []) as { ID_RegistroImagenes?: number; URL_Archivo: string; Ruta_Archivo: string; Orden: number; Es_Principal?: boolean | null }[])
    .filter((row) => row.Es_Principal !== true && (row.Orden ?? 1) > 1)
    .map((row) => ({
      id: row.ID_RegistroImagenes,
      url: row.URL_Archivo,
      path: row.Ruta_Archivo,
      orden: row.Orden,
    }));
}

export async function deleteSecondaryImages(params: {
  bucket: string;
  images: SecondaryImageInfo[];
  recordId?: number;
}): Promise<void> {
  if (!params.images || params.images.length === 0) return;

  const paths = params.images.map((img) => img.path).filter((p): p is string => Boolean(p));
  const ids = params.images.map((img) => img.id).filter((id): id is number => typeof id === "number");

  if (paths.length > 0 && params.bucket) {
    try {
      await removeBucketFiles(params.bucket, paths);
    } catch (error) {
      logger.warn("[records.repository] Error eliminando imágenes secundarias de storage", {
        bucket: params.bucket,
        paths,
        error,
      });
    }
  }

  if (ids.length > 0) {
    // 1. Intentar primero con RPC si está creada en Supabase (evita bloqueos de RLS para supervisores/especialistas)
    const { error: rpcError } = await supabase.rpc("eliminar_imagenes_secundarias", {
      p_ids: ids,
    });

    if (rpcError) {
      // 2. Si la RPC no existe o falla, ejecutar DELETE directo
      let query = supabase
        .from("Registro_Imagenes")
        .delete()
        .in("ID_RegistroImagenes", ids);

      if (params.recordId) {
        query = query.eq("ID_Registro", params.recordId);
      }

      const { data, error } = await query.select("ID_RegistroImagenes");

      if (error) {
        logger.error("[records.repository] Error al eliminar filas de Registro_Imagenes", { error });
        throw error;
      }

      if (!data || data.length === 0) {
        logger.warn(
          "[records.repository] No se eliminaron registros en Registro_Imagenes (0 filas afectadas). Posible restricción de políticas RLS.",
          { ids, recordId: params.recordId }
        );
      }
    }
  } else if (paths.length > 0 && params.recordId) {
    // Fallback si no vinieron IDs pero sí paths y recordId
    const { error } = await supabase
      .from("Registro_Imagenes")
      .delete()
      .eq("ID_Registro", params.recordId)
      .in("Ruta_Archivo", paths);

    if (error) {
      logger.warn("[records.repository] Error eliminando imágenes secundarias por ruta", { error });
    }
  }
}

export async function updateSingleSecondaryImage(params: {
  id: number;
  bucket: string;
  oldPath?: string | null;
  replacementFile: File;
  masterBucket: string;
  fileName: string;
}): Promise<UploadedRecordImage> {
  const uploaded = await uploadReplacementRecordImage({
    bucket: params.bucket,
    replacementFile: params.replacementFile,
    masterBucket: params.masterBucket,
    currentImagePath: params.oldPath,
    fileName: params.fileName,
  });

  if (params.oldPath) {
    try {
      await supabase.storage.from(uploaded.bucket).remove([params.oldPath]);
    } catch (error) {
      logger.warn("[records.repository] Error eliminando archivo viejo de storage al reemplazar", {
        oldPath: params.oldPath,
        error,
      });
    }
  }

  const { error } = await supabase
    .from("Registro_Imagenes")
    .update({
      URL_Archivo: uploaded.publicUrl,
      Ruta_Archivo: uploaded.path,
      Nombre_Archivo: uploaded.fileName,
      Bucket: uploaded.bucket,
    })
    .eq("ID_RegistroImagenes", params.id);

  if (error) throw error;

  return uploaded;
}

export async function uploadAndInsertAdditionalImages(params: {
  recordId: number;
  files: File[];
  bucket: string;
  currentImagePath?: string | null;
  masterBucket: string;
  startOrder: number;
  fileBaseName?: string;
}): Promise<void> {
  for (let i = 0; i < params.files.length; i++) {
    const file = params.files[i];
    const order = params.startOrder + i;
    const fileExt = file.name.split(".").pop() || "jpg";
    const fileName = params.fileBaseName
      ? `${params.fileBaseName}_${order}.${fileExt}`
      : `edit_${Date.now()}_${order}.${fileExt}`;

    const uploaded = await uploadReplacementRecordImage({
      bucket: params.bucket,
      replacementFile: file,
      masterBucket: params.masterBucket,
      currentImagePath: params.currentImagePath,
      fileName,
    });

    const { error } = await supabase.from("Registro_Imagenes").insert({
      ID_Registro: params.recordId,
      Orden: order,
      Nombre_Archivo: uploaded.fileName,
      URL_Archivo: uploaded.publicUrl,
      Ruta_Archivo: uploaded.path,
      Bucket: uploaded.bucket,
      Es_Principal: false,
    });

    if (error) throw error;
  }
}
