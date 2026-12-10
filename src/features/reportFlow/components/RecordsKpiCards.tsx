import React from "react";
import { styles } from "../../../theme/styles";
import {
  formatMetricValue,
  type AnalyticsMetricMode,
  type RecordsDashboardSummary,
} from "../../../utils/recordsAnalytics";

interface Props {
  summary: RecordsDashboardSummary;
  scopeLabel: string;
  isLoading?: boolean;
  onModeChange?: (mode: AnalyticsMetricMode) => void;
}

const kpiCardStyle: React.CSSProperties = {
  backgroundColor: "#F8FAFC",
  border: "1px solid #E2E8F0",
  borderRadius: "14px",
  padding: "14px",
  display: "flex",
  flexDirection: "column",
  gap: "6px",
  minWidth: 0,
};

const kpiTitleStyle: React.CSSProperties = {
  fontSize: "11px",
  fontWeight: "700",
  color: "#64748B",
  textTransform: "uppercase",
  letterSpacing: "0.04em",
};

const kpiValueStyle: React.CSSProperties = {
  fontSize: "20px",
  fontWeight: "800",
  color: "#0F172A",
  lineHeight: "1.15",
  wordBreak: "break-word",
};

const kpiSubtitleStyle: React.CSSProperties = {
  fontSize: "11px",
  color: "#64748B",
  fontWeight: "500",
};

export const RecordsKpiCards = ({
  summary,
  scopeLabel,
  isLoading = false,
  onModeChange,
}: Props) => {
  const clampedPct = Math.max(0, Math.min(100, summary.overallPercentage));
  const progressColor = clampedPct >= 100 ? "#10B981" : "#003366";
  const isBudgetMode = summary.mode === "budget";

  return (
    <div
      style={{
        ...styles.card,
        maxHeight: "none",
        overflow: "visible",
        padding: "16px",
        marginBottom: "16px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "10px",
          flexWrap: "wrap",
          marginBottom: "14px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", minWidth: 0 }}>
          <h3 style={{ ...styles.subheading, margin: 0, fontSize: "15px", fontWeight: "700" }}>
            Resumen de Avance
          </h3>
          <span
            style={{
              fontSize: "11px",
              fontWeight: "700",
              color: "#003366",
              backgroundColor: "#EFF6FF",
              border: "1px solid #BFDBFE",
              borderRadius: "999px",
              padding: "4px 10px",
              maxWidth: "100%",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
            title={scopeLabel}
          >
            {scopeLabel}
          </span>
        </div>

        {onModeChange && (
          <div
            role="group"
            aria-label="Modo de avance"
            style={{
              display: "inline-flex",
              alignItems: "center",
              backgroundColor: "#F1F5F9",
              border: "1px solid #CBD5E1",
              borderRadius: "999px",
              padding: "2px",
              gap: "2px",
            }}
          >
            <button
              type="button"
              aria-pressed={isBudgetMode}
              onClick={() => onModeChange("budget")}
              style={{
                border: "none",
                borderRadius: "999px",
                padding: "4px 10px",
                fontSize: "11px",
                fontWeight: "700",
                cursor: "pointer",
                backgroundColor: isBudgetMode ? "#003366" : "transparent",
                color: isBudgetMode ? "#FFFFFF" : "#475569",
                transition: "all 0.15s ease",
              }}
            >
              Financiero (S/)
            </button>
            <button
              type="button"
              aria-pressed={!isBudgetMode}
              onClick={() => onModeChange("activities")}
              style={{
                border: "none",
                borderRadius: "999px",
                padding: "4px 10px",
                fontSize: "11px",
                fontWeight: "700",
                cursor: "pointer",
                backgroundColor: !isBudgetMode ? "#003366" : "transparent",
                color: !isBudgetMode ? "#FFFFFF" : "#475569",
                transition: "all 0.15s ease",
              }}
            >
              Físico
            </button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div style={{ padding: "18px 0", textAlign: "center", color: "#64748B", fontSize: "13px" }}>
          Calculando indicadores...
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))",
            gap: "10px",
          }}
        >
          {/* 1. Avance General */}
          <div style={kpiCardStyle}>
            <span style={kpiTitleStyle}>
              {isBudgetMode ? "Avance Financiero" : "Avance General"}
            </span>
            <span style={{ ...kpiValueStyle, color: progressColor }}>
              {summary.overallPercentage.toFixed(1)}%
            </span>
            <div
              style={{
                width: "100%",
                height: "6px",
                backgroundColor: "#E2E8F0",
                borderRadius: "999px",
                overflow: "hidden",
                marginTop: "2px",
              }}
            >
              <div
                style={{
                  width: `${clampedPct}%`,
                  height: "100%",
                  backgroundColor: progressColor,
                  borderRadius: "999px",
                  transition: "width 0.25s ease",
                }}
              />
            </div>
          </div>

          {/* 2. Completadas */}
          <div style={kpiCardStyle}>
            <span style={kpiTitleStyle}>{isBudgetMode ? "Ejecutado" : "Completadas"}</span>
            {isBudgetMode ? (
              <>
                <span style={{ ...kpiValueStyle, fontSize: "16px" }}>
                  {formatMetricValue(summary.completedCount, "budget")}
                </span>
                <span style={kpiSubtitleStyle}>
                  de {formatMetricValue(summary.totalScheduled, "budget")}
                </span>
              </>
            ) : (
              <>
                <span style={kpiValueStyle}>
                  {formatMetricValue(summary.completedCount, "activities")}
                  <span style={{ fontSize: "13px", fontWeight: "600", color: "#64748B" }}>
                    {" "}
                    / {formatMetricValue(summary.totalScheduled, "activities")}
                  </span>
                </span>
                <span style={kpiSubtitleStyle}>{summary.unitLabel} ejecutadas</span>
              </>
            )}
          </div>

          {/* 3. Pendientes */}
          <div style={kpiCardStyle}>
            <span style={kpiTitleStyle}>{isBudgetMode ? "Saldo Pendiente" : "Pendientes"}</span>
            <span
              style={{
                ...kpiValueStyle,
                fontSize: isBudgetMode ? "16px" : "20px",
                color: summary.pendingCount > 0 ? "#D97706" : "#10B981",
              }}
            >
              {formatMetricValue(summary.pendingCount, summary.mode)}
            </span>
            <span style={kpiSubtitleStyle}>por ejecutar</span>
          </div>

          {/* 4. Calidad (Sup / Esp) */}
          <div style={kpiCardStyle}>
            <span style={kpiTitleStyle}>Calidad (Sup / Esp)</span>
            <span style={{ ...kpiValueStyle, color: "#0284C7" }}>
              {summary.verifiedEitherCount}
            </span>
            <span style={kpiSubtitleStyle}>
              Sup: {summary.verifiedSupervisorCount} · Esp: {summary.verifiedSpecialistCount}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
