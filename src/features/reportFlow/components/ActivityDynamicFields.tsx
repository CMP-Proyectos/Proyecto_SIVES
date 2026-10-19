import React from "react";
import { styles } from "../../../theme/styles";

type Option = {
  value: string;
  label: string;
};

interface ActivityDynamicFieldsProps {
  isPatActivity: boolean;
  isEncuesta: boolean;
  isSeleccion: Option[] | null;
  value: string;
  onChange: (value: string) => void;
  onFocus?: (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => void;
}

export const ActivityDynamicFields = ({
  isPatActivity,
  isEncuesta,
  isSeleccion,
  value,
  onChange,
  onFocus,
}: ActivityDynamicFieldsProps) => {
  if (isPatActivity) {
    return (
      <div style={{ marginTop: "14px" }}>
        <label style={styles.label}>Resistividad</label>
        <input
          type="number"
          inputMode="decimal"
          step="any"
          min="0"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={onFocus}
          placeholder="Ingrese la resistividad"
          style={styles.input}
        />
      </div>
    );
  }

  if (isEncuesta) {
    return (
      <div style={{ marginTop: "14px" }}>
        <label style={styles.label}>Documento de Identidad (DNI) / Encuestado</label>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={8}
          value={value}
          onChange={(event) => {
            const valor = event.target.value.replace(/\D/g, "").slice(0, 8);
            onChange(valor);
          }}
          onFocus={onFocus}
          placeholder="Ej: 02345676 (8 dígitos)"
          style={styles.input}
        />
      </div>
    );
  }

  if (isSeleccion && Array.isArray(isSeleccion)) {
    return (
      <div style={{ marginTop: "14px" }}>
        <label style={styles.label}>Indique si tiene servidumbre</label>
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={onFocus}
          style={styles.input}
        >
          <option value="" disabled>
            Seleccione una opción
          </option>
          {isSeleccion.map((opcion) => (
            <option key={opcion.value} value={opcion.value}>
              {opcion.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return null;
};
