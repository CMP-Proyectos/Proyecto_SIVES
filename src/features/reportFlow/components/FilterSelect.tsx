import React from "react";
import { styles } from "../../../theme/styles";

export type Option = {
  value: string;
  label: string;
};

export type FilterSelectProps = {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  placeholder: string;
  disabled?: boolean;
};

export const FilterSelect = ({
  label,
  value,
  options,
  onChange,
  placeholder,
  disabled = false,
}: FilterSelectProps) => (
  <div>
    <label style={{ ...styles.label, fontSize: "11px", marginBottom: "4px", display: "block" }}>
      {label}
    </label>
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      style={{
        ...styles.selects,
        width: "100%",
        padding: "8px 12px",
        borderRadius: "8px",
        border: "1px solid #CBD5E1",
        backgroundColor: disabled ? "#F8FAFC" : "#FFFFFF",
        color: disabled ? "#94A3B8" : "#334155",
        opacity: disabled ? 0.6 : 1,
        cursor: disabled ? "not-allowed" : "pointer",
      }}
    >
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </div>
);
