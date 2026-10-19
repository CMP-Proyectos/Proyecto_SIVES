export const triggerBrowserDownload = (
  blob: Blob,
  filename: string
): void => {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.style.display = "none";
  anchor.href = url;
  anchor.download = filename || "descarga";
  document.body.appendChild(anchor);
  anchor.click();

  setTimeout(() => {
    window.URL.revokeObjectURL(url);
    document.body.removeChild(anchor);
  }, 1000);
};

export const downloadRemoteFile = async (
  fileUrl: string,
  fileName: string
): Promise<void> => {
  if (!fileUrl) {
    throw new Error("El archivo no tiene una URL válida.");
  }

  try {
    const response = await fetch(fileUrl);
    if (!response.ok) {
      throw new Error(`HTTP error ${response.status}`);
    }
    const blob = await response.blob();
    triggerBrowserDownload(blob, fileName || "archivo_descargado");
  } catch (err) {
    console.warn("[download] Falló fetch directo, abriendo en nueva pestaña:", err);
    if (typeof window !== "undefined") {
      window.open(fileUrl, "_blank");
    }
  }
};
