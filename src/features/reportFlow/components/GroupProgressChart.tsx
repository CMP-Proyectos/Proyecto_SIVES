import React, { useState } from "react";
import { styles } from "../../../theme/styles";
import {
  formatCompactMetricValue,
  formatMetricValue,
  type AnalyticsMetricMode,
  type GroupProgressMetric,
} from "../../../utils/recordsAnalytics";
import { normalizeText } from "../../../utils/text";

interface Props {
  groups: GroupProgressMetric[];
  overallPercentage: number;
  totalScheduled: number;
  completedCount: number;
  selectedGroup: string | null;
  onSelectGroup: (group: string | null) => void;
  isLoading?: boolean;
  mode?: AnalyticsMetricMode;
}

const SVG_SIZE = 320;
const CX = SVG_SIZE / 2;
const CY = SVG_SIZE / 2;
const R_INNER = 42;
const R_OUTER = 136;

export const computeAreaCorrectedRadius = (
  percentage: number,
  rInner = R_INNER,
  rOuter = R_OUTER
): number => {
  const fraction = Math.max(0, Math.min(1, percentage / 100));
  return Math.sqrt(rInner * rInner + fraction * (rOuter * rOuter - rInner * rInner));
};

const polarToCartesian = (cx: number, cy: number, radius: number, angleDeg: number) => {
  const angleRad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(angleRad),
    y: cy + radius * Math.sin(angleRad),
  };
};

export const describeAnnularSector = (
  cx: number,
  cy: number,
  rIn: number,
  rOut: number,
  startAngleDeg: number,
  endAngleDeg: number
): string => {
  const outerStart = polarToCartesian(cx, cy, rOut, startAngleDeg);
  const outerEnd = polarToCartesian(cx, cy, rOut, endAngleDeg);
  const innerEnd = polarToCartesian(cx, cy, rIn, endAngleDeg);
  const innerStart = polarToCartesian(cx, cy, rIn, startAngleDeg);
  const largeArcFlag = endAngleDeg - startAngleDeg > 180 ? 1 : 0;

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${rOut} ${rOut} 0 ${largeArcFlag} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${rIn} ${rIn} 0 ${largeArcFlag} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    "Z",
  ].join(" ");
};

export const GroupProgressChart = ({
  groups,
  overallPercentage,
  totalScheduled,
  completedCount,
  selectedGroup,
  onSelectGroup,
  isLoading = false,
  mode = "activities",
}: Props) => {
  const [hoveredGroup, setHoveredGroup] = useState<string | null>(null);
  const isBudgetMode = mode === "budget";

  const normalizedSelected = selectedGroup ? normalizeText(selectedGroup) : null;
  const normalizedHovered = hoveredGroup ? normalizeText(hoveredGroup) : null;

  const activeGroupName = normalizedHovered ?? normalizedSelected;
  const activeGroupMetric = activeGroupName
    ? groups.find((grp) => normalizeText(grp.group) === activeGroupName) ?? null
    : null;

  const activePct = activeGroupMetric ? activeGroupMetric.percentage : overallPercentage;
  const activeCompleted = activeGroupMetric ? activeGroupMetric.completed : completedCount;
  const activeTotal = activeGroupMetric ? activeGroupMetric.total : totalScheduled;

  const formatHubPercentage = (pct: number) =>
    pct > 0 && pct < 10 ? `${pct.toFixed(1)}%` : `${pct.toFixed(0)}%`;

  const centerTitle = formatHubPercentage(activePct);

  const centerSubtitle = isBudgetMode
    ? formatCompactMetricValue(activeCompleted, "budget")
    : `${Math.round(activeCompleted)}/${Math.round(activeTotal)}`;

  const centerCaption = activeGroupMetric
    ? activeGroupMetric.group
    : isBudgetMode
      ? "Avance financiero total"
      : "Avance total";

  const formatSliceTooltip = (grp: GroupProgressMetric) =>
    isBudgetMode
      ? `${grp.group}: ${formatMetricValue(grp.completed, "budget")} / ${formatMetricValue(grp.total, "budget")} (${grp.percentage.toFixed(1)}%)`
      : `${grp.group}: ${Math.round(grp.completed)} / ${Math.round(grp.total)} completadas (${grp.percentage.toFixed(1)}%)`;

  const formatLegendStats = (grp: GroupProgressMetric) =>
    isBudgetMode
      ? `${formatCompactMetricValue(grp.completed, "budget")} / ${formatCompactMetricValue(grp.total, "budget")} (${grp.percentage.toFixed(1)}%)`
      : `${Math.round(grp.completed)}/${Math.round(grp.total)} (${grp.percentage.toFixed(0)}%)`;

  const referencePercentages = [25, 50, 75, 100];
  const sliceCount = groups.length;
  const sliceAngle = sliceCount > 0 ? 360 / sliceCount : 0;
  const gapDeg = sliceCount > 8 ? 1.2 : sliceCount > 1 ? 1.5 : 0;

  return (
    <div
      style={{
        ...styles.card,
        maxHeight: "none",
        overflow: "visible",
        padding: "16px",
        marginBottom: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "8px",
          flexWrap: "wrap",
          marginBottom: "12px",
        }}
      >
        <h3 style={{ ...styles.subheading, margin: 0, fontSize: "15px", fontWeight: "700" }}>
          Avance por Grupo
        </h3>
        {selectedGroup && (
          <button
            type="button"
            onClick={() => onSelectGroup(null)}
            style={{
              backgroundColor: "#EFF6FF",
              color: "#004080",
              border: "1px solid #BFDBFE",
              borderRadius: "999px",
              padding: "4px 10px",
              fontSize: "11px",
              fontWeight: "700",
              cursor: "pointer",
            }}
          >
            Mostrar todos
          </button>
        )}
      </div>

      {isLoading ? (
        <div style={{ padding: "40px 16px", textAlign: "center", color: "#64748B", fontSize: "13px" }}>
          Cargando gráfico...
        </div>
      ) : sliceCount === 0 ? (
        <div style={{ padding: "40px 16px", textAlign: "center", color: "#64748B", fontStyle: "italic", fontSize: "13px" }}>
          Sin actividades programadas para este alcance.
        </div>
      ) : (
        <>
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", width: "100%" }}>
            <svg
              viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
              style={{ width: "100%", maxWidth: "300px", height: "auto", overflow: "visible" }}
              role="img"
              aria-label="Diagrama circular de avance por grupo de actividad"
            >
              {/* Anillos concéntricos de referencia corregidos por área */}
              {referencePercentages.map((pct) => {
                const ringR = computeAreaCorrectedRadius(pct);
                return (
                  <circle
                    key={pct}
                    cx={CX}
                    cy={CY}
                    r={ringR}
                    fill="none"
                    stroke="#CBD5E1"
                    strokeWidth={pct === 100 ? 1 : 0.75}
                    strokeDasharray={pct === 100 ? undefined : "3 3"}
                    opacity={0.7}
                  />
                );
              })}

              {/* Porciones */}
              {sliceCount === 1 ? (
                (() => {
                  const grp = groups[0];
                  const isSelected = normalizedSelected === normalizeText(grp.group);
                  const isHovered = normalizedHovered === normalizeText(grp.group);
                  const rFill = computeAreaCorrectedRadius(grp.percentage);
                  const bgRingR = (R_INNER + R_OUTER) / 2;
                  const bgRingWidth = R_OUTER - R_INNER;
                  const fillRingR = (R_INNER + rFill) / 2;
                  const fillRingWidth = Math.max(0, rFill - R_INNER);

                  return (
                    <g
                      key={grp.group}
                      role="button"
                      tabIndex={0}
                      style={{ cursor: "pointer", outline: "none" }}
                      onMouseEnter={() => setHoveredGroup(grp.group)}
                      onMouseLeave={() => setHoveredGroup(null)}
                      onClick={() => onSelectGroup(isSelected ? null : grp.group)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectGroup(isSelected ? null : grp.group);
                        }
                      }}
                    >
                      <title>{formatSliceTooltip(grp)}</title>
                      <circle
                        cx={CX}
                        cy={CY}
                        r={bgRingR}
                        fill="none"
                        stroke={grp.color}
                        strokeWidth={bgRingWidth}
                        opacity={isHovered || isSelected ? 0.22 : 0.13}
                      />
                      {fillRingWidth > 0 && (
                        <circle
                          cx={CX}
                          cy={CY}
                          r={fillRingR}
                          fill="none"
                          stroke={grp.color}
                          strokeWidth={fillRingWidth}
                          opacity={isHovered || isSelected ? 1 : 0.9}
                        />
                      )}
                    </g>
                  );
                })()
              ) : (
                groups.map((grp, idx) => {
                  const startAngle = idx * sliceAngle + gapDeg / 2;
                  const endAngle = (idx + 1) * sliceAngle - gapDeg / 2;
                  const isSelected = normalizedSelected === normalizeText(grp.group);
                  const isHovered = normalizedHovered === normalizeText(grp.group);
                  const isDimmed = Boolean(normalizedSelected && !isSelected);
                  const rFill = computeAreaCorrectedRadius(grp.percentage);

                  const bgPath = describeAnnularSector(
                    CX,
                    CY,
                    R_INNER,
                    R_OUTER,
                    startAngle,
                    endAngle
                  );
                  const fillPath =
                    grp.percentage > 0 && rFill > R_INNER
                      ? describeAnnularSector(CX, CY, R_INNER, rFill, startAngle, endAngle)
                      : null;

                  return (
                    <g
                      key={grp.group}
                      role="button"
                      tabIndex={0}
                      style={{
                        cursor: "pointer",
                        opacity: isDimmed ? 0.45 : 1,
                        transition: "opacity 0.18s ease",
                        outline: "none",
                      }}
                      onMouseEnter={() => setHoveredGroup(grp.group)}
                      onMouseLeave={() => setHoveredGroup(null)}
                      onClick={() => onSelectGroup(isSelected ? null : grp.group)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectGroup(isSelected ? null : grp.group);
                        }
                      }}
                    >
                      <title>{formatSliceTooltip(grp)}</title>
                      <path
                        d={bgPath}
                        fill={grp.color}
                        fillOpacity={isHovered || isSelected ? 0.22 : 0.13}
                        stroke={isSelected ? grp.color : "#FFFFFF"}
                        strokeWidth={isSelected ? 1.6 : 1}
                      />
                      {fillPath && (
                        <path
                          d={fillPath}
                          fill={grp.color}
                          fillOpacity={isHovered || isSelected ? 1 : 0.9}
                        />
                      )}
                    </g>
                  );
                })
              )}

              {/* Círculo central */}
              <circle cx={CX} cy={CY} r={R_INNER - 2} fill="#FFFFFF" stroke="#E2E8F0" strokeWidth={1} />
              <text
                x={CX}
                y={CY - 4}
                textAnchor="middle"
                style={{ fontSize: "18px", fontWeight: "800", fill: "#0F172A" }}
              >
                {centerTitle}
              </text>
              <text
                x={CX}
                y={CY + 14}
                textAnchor="middle"
                style={{ fontSize: "11px", fontWeight: "600", fill: "#64748B" }}
              >
                {centerSubtitle}
              </text>
            </svg>
          </div>

          <div
            style={{
              textAlign: "center",
              fontSize: "12px",
              fontWeight: "700",
              color: "#334155",
              marginTop: "2px",
              marginBottom: "12px",
              minHeight: "18px",
            }}
          >
            <div>
              {centerCaption}
              {activeGroupMetric ? ` · ${activeGroupMetric.percentage.toFixed(1)}%` : ""}
            </div>
            {isBudgetMode && (
              <div style={{ fontSize: "11px", fontWeight: "600", color: "#64748B", marginTop: "2px" }}>
                {formatMetricValue(activeCompleted, "budget")} / {formatMetricValue(activeTotal, "budget")}
              </div>
            )}
          </div>

          {/* Leyenda interactiva con mini-barras de progreso */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {groups.map((grp) => {
              const isSelected = normalizedSelected === normalizeText(grp.group);
              const isDimmed = Boolean(normalizedSelected && !isSelected);

              return (
                <button
                  key={grp.group}
                  type="button"
                  onMouseEnter={() => setHoveredGroup(grp.group)}
                  onMouseLeave={() => setHoveredGroup(null)}
                  onClick={() => onSelectGroup(isSelected ? null : grp.group)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "8px 10px",
                    borderRadius: "10px",
                    border: isSelected ? `1.5px solid ${grp.color}` : "1px solid #E2E8F0",
                    backgroundColor: isSelected ? "#F8FAFC" : "#FFFFFF",
                    cursor: "pointer",
                    opacity: isDimmed ? 0.55 : 1,
                    transition: "all 0.15s ease",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "8px",
                      marginBottom: "5px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                      <span
                        style={{
                          width: "10px",
                          height: "10px",
                          borderRadius: "3px",
                          backgroundColor: grp.color,
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          fontSize: "12px",
                          fontWeight: "700",
                          color: "#1E293B",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {grp.group}
                      </span>
                    </div>

                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: "700",
                        color: "#475569",
                        flexShrink: 0,
                      }}
                      title={formatSliceTooltip(grp)}
                    >
                      {formatLegendStats(grp)}
                    </span>
                  </div>

                  <div
                    style={{
                      width: "100%",
                      height: "5px",
                      backgroundColor: "#E2E8F0",
                      borderRadius: "999px",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.max(0, Math.min(100, grp.percentage))}%`,
                        height: "100%",
                        backgroundColor: grp.color,
                        borderRadius: "999px",
                        transition: "width 0.25s ease",
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
