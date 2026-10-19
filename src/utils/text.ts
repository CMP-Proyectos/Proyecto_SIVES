export const normalizeText = (value?: string | null): string =>
  (value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

export const normalizeOptionalText = (value?: string | null): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

export const sanitizeName = (name: string): string =>
  (name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .toLowerCase();

export const sortByLabel = (
  left?: string | null,
  right?: string | null
): number => {
  const safeLeft = left || "";
  const safeRight = right || "";
  return safeLeft.localeCompare(safeRight, "es", { sensitivity: "base" });
};
