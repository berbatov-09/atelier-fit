"use client";

import type {
  Category,
  DisplayUnit,
  FitPreference,
  Gender,
  MetricKey,
  UserMeasurementsCm,
} from "@/lib/types";
import { formatMeasurement } from "@/lib/units";

interface BodySkeletonPreviewProps {
  gender: Gender;
  category: Category;
  fitPreference: FitPreference;
  unit: DisplayUnit;
  measurementsCm: UserMeasurementsCm;
  activeMetric: MetricKey | null;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function lerp(val: number, inMin: number, inMax: number, outMin: number, outMax: number): number {
  const t = clamp((val - inMin) / (inMax - inMin), 0, 1);
  return outMin + t * (outMax - outMin);
}

export function BodySkeletonPreview({
  gender,
  category,
  fitPreference,
  unit,
  measurementsCm,
  activeMetric,
}: BodySkeletonPreviewProps) {
  const fallback =
    gender === "women"
      ? { height: 166, chest: 90, waist: 72, hips: 97, inseam: 76 }
      : gender === "unisex"
        ? { height: 173, chest: 94, waist: 78, hips: 97, inseam: 78 }
        : { height: 178, chest: 98, waist: 83, hips: 98, inseam: 80 };

  const heightCm = measurementsCm.height ?? fallback.height;
  const chestCm = measurementsCm.chest ?? fallback.chest;
  const waistCm = measurementsCm.waist ?? fallback.waist;
  const hipsCm = measurementsCm.hips ?? fallback.hips;
  const inseamCm = measurementsCm.inseam ?? fallback.inseam;

  const cx = 140;
  const floorY = 356;

  // Height controls total stature (head top Y to floor Y)
  const totalPx = lerp(heightCm, 148, 202, 272, 326);
  const headTopY = floorY - totalPx;
  const headRadiusY = 17;
  const headRadiusX = 13;
  const skullCenterY = headTopY + headRadiusY;
  const chinY = skullCenterY + headRadiusY;
  const shoulderY = chinY + 18;

  // Inseam controls leg length from floor up to crotch/pelvis base
  const legPx = clamp(
    lerp(inseamCm, 64, 94, 126, 174),
    totalPx * 0.41,
    totalPx * 0.56
  );
  const crotchY = floorY - legPx;
  const pelvisTopY = crotchY - 26;
  const waistY = (shoulderY + 46 + pelvisTopY) / 2;
  const chestY = shoulderY + 28;
  const kneeY = crotchY + legPx * 0.52;
  const ankleY = floorY - 8;

  // Widths derived directly from measurements
  const ribHalfW = lerp(chestCm, 74, 132, 23, 47);
  const shoulderHalfW = ribHalfW + 10;
  const waistHalfW = lerp(waistCm, 56, 122, 16, 42);
  const hipHalfW = lerp(hipsCm, 78, 132, 24, 46);

  // Fit aura offset (Slim tightens silhouette, Relaxed adds drape)
  const auraPad =
    fitPreference === "slim" ? 4 : fitPreference === "relaxed" ? 13 : 8;

  const ribLevels = [0.0, 0.25, 0.5, 0.75, 1.0].map((t) => {
    const y = shoulderY + 14 + t * 40;
    const curveFactor = Math.sin(0.35 + t * 2.1);
    const w = ribHalfW * (0.72 + 0.3 * curveFactor);
    return { y, w };
  });

  const isHighlighted = (metric: MetricKey): boolean => {
    if (activeMetric === metric) return true;
    if (activeMetric) return false;
    if (category === "tops") return metric === "chest";
    return metric === "waist" || metric === "inseam";
  };

  const spineTicks = Array.from({ length: 10 }, (_, i) => {
    const t = i / 9;
    return chinY + 8 + t * (pelvisTopY + 8 - (chinY + 8));
  });

  const armElbowY = shoulderY + (waistY - shoulderY) * 0.96;
  const armWristY = crotchY + 6;
  const armOutX = shoulderHalfW + 10;

  const legHipX = Math.max(12, hipHalfW * 0.48);
  const legKneeX = Math.max(10, legHipX - 3);
  const legAnkleX = Math.max(9, legKneeX - 2);

  // Tailoring garment drape outline (focuses on Tops or Bottoms)
  const torsoSilhouette = `
    M ${cx - shoulderHalfW - auraPad * 0.5} ${shoulderY - 2}
    L ${cx + shoulderHalfW + auraPad * 0.5} ${shoulderY - 2}
    Q ${cx + ribHalfW + auraPad + 3} ${chestY + 12} ${cx + waistHalfW + auraPad} ${waistY}
    Q ${cx + hipHalfW + auraPad} ${pelvisTopY + 14} ${cx + hipHalfW + auraPad * 0.6} ${crouchSafe(crotchY)}
    L ${cx - hipHalfW - auraPad * 0.6} ${crouchSafe(crotchY)}
    Q ${cx - hipHalfW - auraPad} ${pelvisTopY + 14} ${cx - waistHalfW - auraPad} ${waistY}
    Q ${cx - ribHalfW - auraPad - 3} ${chestY + 12} ${cx - shoulderHalfW - auraPad * 0.5} ${shoulderY - 2}
    Z
  `;

  const bottomSilhouette = `
    M ${cx - waistHalfW - auraPad * 0.8} ${waistY + 4}
    L ${cx + waistHalfW + auraPad * 0.8} ${waistY + 4}
    Q ${cx + hipHalfW + auraPad} ${pelvisTopY + 14} ${cx + hipHalfW + auraPad * 0.9} ${crotchY + 4}
    L ${cx + legAnkleX + 12 + auraPad * 0.5} ${ankleY}
    L ${cx + 5} ${ankleY}
    L ${cx} ${crotchY + 6}
    L ${cx - 5} ${ankleY}
    L ${cx - legAnkleX - 12 - auraPad * 0.5} ${ankleY}
    L ${cx - hipHalfW - auraPad * 0.9} ${crotchY + 4}
    Q ${cx - hipHalfW - auraPad} ${pelvisTopY + 14} ${cx - waistHalfW - auraPad * 0.8} ${waistY + 4}
    Z
  `;

  return (
    <section className="flex h-full flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3.5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--ink-secondary)]">
            Live Proportion Frame
          </p>
          <h3 className="mt-0.5 font-serif text-xl font-normal tracking-tight text-[var(--ink-primary)]">
            Anatomical Model
          </h3>
        </div>
        <span className="border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--accent)]">
          {fitPreference} drape
        </span>
      </div>

      {/* SVG Skeleton Canvas */}
      <div className="relative my-3 flex flex-1 items-center justify-center">
        <svg
          viewBox="0 0 280 380"
          className="h-[310px] w-full max-w-[290px] sm:h-[340px]"
          role="img"
          aria-label="Dynamic body proportion skeleton model"
        >
          {/* Subtle Architectural Grid Lines */}
          <line
            x1={cx}
            y1={16}
            x2={cx}
            y2={floorY + 8}
            stroke="var(--border-subtle)"
            strokeWidth="1"
            strokeDasharray="2 4"
          />
          <line
            x1={26}
            y1={floorY}
            x2={254}
            y2={floorY}
            stroke="var(--border-hairline)"
            strokeWidth="1"
          />

          {/* Fit Silhouette Drape Overlay */}
          <path
            d={category === "tops" ? torsoSilhouette : bottomSilhouette}
            fill="var(--accent-soft)"
            stroke="var(--accent)"
            strokeWidth="1"
            strokeDasharray="4 3"
            className="transition-all duration-200"
          />

          {/* Skull & Jaw */}
          <ellipse
            cx={cx}
            cy={skullCenterY}
            rx={headRadiusX}
            ry={headRadiusY}
            fill="var(--bg-card)"
            stroke="var(--skeleton-bone)"
            strokeWidth="1.5"
          />
          {/* Orbital & Nasal detail for skeleton look */}
          <circle
            cx={cx - 4.5}
            cy={skullCenterY - 1}
            r="2.2"
            fill="none"
            stroke="var(--skeleton-bone)"
            strokeWidth="1"
          />
          <circle
            cx={cx + 4.5}
            cy={skullCenterY - 1}
            r="2.2"
            fill="none"
            stroke="var(--skeleton-bone)"
            strokeWidth="1"
          />
          <line
            x1={cx - 5}
            y1={chinY - 4}
            x2={cx + 5}
            y2={chinY - 4}
            stroke="var(--skeleton-bone)"
            strokeWidth="1"
          />

          {/* Spine & Vertebrae */}
          <line
            x1={cx}
            y1={chinY}
            x2={cx}
            y2={pelvisTopY + 18}
            stroke="var(--skeleton-bone)"
            strokeWidth="2"
          />
          {spineTicks.map((ty, idx) => (
            <line
              key={idx}
              x1={cx - 3.5}
              y1={ty}
              x2={cx + 3.5}
              y2={ty}
              stroke="var(--skeleton-bone)"
              strokeWidth="1.1"
            />
          ))}

          {/* Clavicles */}
          <path
            d={`M ${cx} ${shoulderY + 4} Q ${cx - shoulderHalfW * 0.5} ${shoulderY - 4} ${cx - shoulderHalfW} ${shoulderY + 2}`}
            fill="none"
            stroke="var(--skeleton-bone)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d={`M ${cx} ${shoulderY + 4} Q ${cx + shoulderHalfW * 0.5} ${shoulderY - 4} ${cx + shoulderHalfW} ${shoulderY + 2}`}
            fill="none"
            stroke="var(--skeleton-bone)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Sternum */}
          <line
            x1={cx}
            y1={shoulderY + 4}
            x2={cx}
            y2={shoulderY + 44}
            stroke="var(--skeleton-bone)"
            strokeWidth="2.4"
          />

          {/* Anatomical Ribcage Arcs (scale with Chest) */}
          {ribLevels.map((rib, idx) => (
            <g key={idx}>
              <path
                d={`M ${cx - 2} ${rib.y - 2} Q ${cx - rib.w * 0.85} ${rib.y - 4} ${cx - rib.w} ${rib.y + 4} Q ${cx - rib.w * 0.72} ${rib.y + 10} ${cx - 4} ${rib.y + 7}`}
                fill="none"
                stroke="var(--skeleton-bone)"
                strokeWidth="1.25"
              />
              <path
                d={`M ${cx + 2} ${rib.y - 2} Q ${cx + rib.w * 0.85} ${rib.y - 4} ${cx + rib.w} ${rib.y + 4} Q ${cx + rib.w * 0.72} ${rib.y + 10} ${cx + 4} ${rib.y + 7}`}
                fill="none"
                stroke="var(--skeleton-bone)"
                strokeWidth="1.25"
              />
            </g>
          ))}

          {/* Pelvis / Iliac Basin (scales with Hips & shifts with Inseam) */}
          <path
            d={`
              M ${cx - hipHalfW} ${pelvisTopY + 8}
              Q ${cx - hipHalfW * 0.65} ${pelvisTopY - 4} ${cx} ${pelvisTopY + 6}
              Q ${cx + hipHalfW * 0.65} ${pelvisTopY - 4} ${cx + hipHalfW} ${pelvisTopY + 8}
              L ${cx + legHipX + 5} ${crotchY - 2}
              Q ${cx} ${crotchY + 4} ${cx - legHipX - 5} ${crotchY - 2}
              Z
            `}
            fill="var(--bg-card)"
            fillOpacity="0.5"
            stroke="var(--skeleton-bone)"
            strokeWidth="1.5"
          />

          {/* Arms (Humerus + Radius/Ulna + Joints) */}
          {[-1, 1].map((side) => {
            const sx = cx + side * shoulderHalfW;
            const ex = cx + side * armOutX;
            const wx = cx + side * (armOutX + 4);
            return (
              <g key={side}>
                <line
                  x1={sx}
                  y1={shoulderY + 2}
                  x2={ex}
                  y2={armElbowY}
                  stroke="var(--skeleton-bone)"
                  strokeWidth="1.6"
                />
                <line
                  x1={ex}
                  y1={armElbowY}
                  x2={wx}
                  y2={armWristY}
                  stroke="var(--skeleton-bone)"
                  strokeWidth="1.4"
                />
                <circle
                  cx={sx}
                  cy={shoulderY + 2}
                  r="3"
                  fill="var(--bg-card)"
                  stroke="var(--skeleton-joint)"
                  strokeWidth="1.5"
                />
                <circle
                  cx={ex}
                  cy={armElbowY}
                  r="2.4"
                  fill="var(--bg-card)"
                  stroke="var(--skeleton-bone)"
                  strokeWidth="1.2"
                />
                <circle
                  cx={wx}
                  cy={armWristY}
                  r="2"
                  fill="var(--skeleton-bone)"
                />
              </g>
            );
          })}

          {/* Legs (Femur + Knee + Tibia + Ankle) */}
          {[-1, 1].map((side) => {
            const hx = cx + side * legHipX;
            const kx = cx + side * legKneeX;
            const ax = cx + side * legAnkleX;
            return (
              <g key={side}>
                <line
                  x1={hx}
                  y1={crotchY - 4}
                  x2={kx}
                  y2={kneeY}
                  stroke="var(--skeleton-bone)"
                  strokeWidth="1.9"
                />
                <line
                  x1={kx}
                  y1={kneeY}
                  x2={ax}
                  y2={ankleY}
                  stroke="var(--skeleton-bone)"
                  strokeWidth="1.6"
                />
                {/* Foot base */}
                <line
                  x1={ax}
                  y1={ankleY}
                  x2={ax + side * 8}
                  y2={floorY - 1}
                  stroke="var(--skeleton-bone)"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                {/* Hip Socket Joint */}
                <circle
                  cx={hx}
                  cy={crotchY - 4}
                  r="3.2"
                  fill="var(--bg-card)"
                  stroke="var(--skeleton-joint)"
                  strokeWidth="1.5"
                />
                {/* Patella / Knee Joint */}
                <circle
                  cx={kx}
                  cy={kneeY}
                  r="2.6"
                  fill="var(--bg-card)"
                  stroke="var(--skeleton-bone)"
                  strokeWidth="1.3"
                />
                {/* Ankle Joint */}
                <circle
                  cx={ax}
                  cy={ankleY}
                  r="2"
                  fill="var(--skeleton-bone)"
                />
              </g>
            );
          })}

          {/* ========================================== */}
          {/* DYNAMIC TAILORING MEASUREMENT CALLOUTS     */}
          {/* ========================================== */}

          {/* Height Ruler (Left Vertical) */}
          <g
            opacity={isHighlighted("height") ? 1 : 0.65}
            className="transition-opacity"
          >
            <line
              x1={26}
              y1={headTopY}
              x2={26}
              y2={floorY}
              stroke={
                isHighlighted("height")
                  ? "var(--accent)"
                  : "var(--skeleton-guide)"
              }
              strokeWidth={isHighlighted("height") ? "1.4" : "1"}
            />
            <line
              x1={22}
              y1={headTopY}
              x2={34}
              y2={headTopY}
              stroke={
                isHighlighted("height")
                  ? "var(--accent)"
                  : "var(--skeleton-guide)"
              }
              strokeWidth="1"
            />
            <line
              x1={22}
              y1={floorY}
              x2={34}
              y2={floorY}
              stroke={
                isHighlighted("height")
                  ? "var(--accent)"
                  : "var(--skeleton-guide)"
              }
              strokeWidth="1"
            />
            <text
              x={20}
              y={(headTopY + floorY) / 2}
              textAnchor="middle"
              transform={`rotate(-90 20 ${(headTopY + floorY) / 2})`}
              fontFamily="monospace"
              fontSize="9.5"
              fill={
                isHighlighted("height")
                  ? "var(--accent)"
                  : "var(--ink-secondary)"
              }
            >
              HT{" "}
              {measurementsCm.height
                ? formatMeasurement(measurementsCm.height, unit)
                : "—"}
            </text>
          </g>

          {/* Chest Measurement Line */}
          <g opacity={isHighlighted("chest") ? 1 : 0.7}>
            <line
              x1={cx - ribHalfW - 6}
              y1={chestY}
              x2={224}
              y2={chestY}
              stroke={
                isHighlighted("chest")
                  ? "var(--accent)"
                  : "var(--skeleton-guide)"
              }
              strokeWidth={isHighlighted("chest") ? "1.4" : "1"}
              strokeDasharray="3 2"
            />
            <circle
              cx={cx + ribHalfW}
              cy={chestY}
              r="2.5"
              fill={
                isHighlighted("chest")
                  ? "var(--accent)"
                  : "var(--skeleton-guide)"
              }
            />
            <text
              x={228}
              y={chestY + 3}
              fontFamily="monospace"
              fontSize="9.5"
              fontWeight={isHighlighted("chest") ? "700" : "400"}
              fill={
                isHighlighted("chest")
                  ? "var(--accent)"
                  : "var(--ink-secondary)"
              }
            >
              {measurementsCm.chest
                ? formatMeasurement(measurementsCm.chest, unit)
                : "—"}
            </text>
          </g>

          {/* Waist Measurement Line */}
          <g opacity={isHighlighted("waist") ? 1 : 0.7}>
            <line
              x1={cx - waistHalfW - 4}
              y1={waistY}
              x2={224}
              y2={waistY}
              stroke={
                isHighlighted("waist")
                  ? "var(--accent)"
                  : "var(--skeleton-guide)"
              }
              strokeWidth={isHighlighted("waist") ? "1.4" : "1"}
              strokeDasharray="3 2"
            />
            <circle
              cx={cx + waistHalfW}
              cy={waistY}
              r="2.5"
              fill={
                isHighlighted("waist")
                  ? "var(--accent)"
                  : "var(--skeleton-guide)"
              }
            />
            <text
              x={228}
              y={waistY + 3}
              fontFamily="monospace"
              fontSize="9.5"
              fontWeight={isHighlighted("waist") ? "700" : "400"}
              fill={
                isHighlighted("waist")
                  ? "var(--accent)"
                  : "var(--ink-secondary)"
              }
            >
              {measurementsCm.waist
                ? formatMeasurement(measurementsCm.waist, unit)
                : "—"}
            </text>
          </g>

          {/* Hips Measurement Line */}
          <g opacity={isHighlighted("hips") ? 1 : 0.7}>
            <line
              x1={cx - hipHalfW - 4}
              y1={pelvisTopY + 14}
              x2={224}
              y2={pelvisTopY + 14}
              stroke={
                isHighlighted("hips")
                  ? "var(--accent)"
                  : "var(--skeleton-guide)"
              }
              strokeWidth={isHighlighted("hips") ? "1.4" : "1"}
              strokeDasharray="3 2"
            />
            <circle
              cx={cx + hipHalfW}
              cy={pelvisTopY + 14}
              r="2.5"
              fill={
                isHighlighted("hips")
                  ? "var(--accent)"
                  : "var(--skeleton-guide)"
              }
            />
            <text
              x={228}
              y={pelvisTopY + 17}
              fontFamily="monospace"
              fontSize="9.5"
              fontWeight={isHighlighted("hips") ? "700" : "400"}
              fill={
                isHighlighted("hips")
                  ? "var(--accent)"
                  : "var(--ink-secondary)"
              }
            >
              {measurementsCm.hips
                ? formatMeasurement(measurementsCm.hips, unit)
                : "—"}
            </text>
          </g>

          {/* Inseam Ruler (Inner Right Leg) */}
          <g opacity={isHighlighted("inseam") ? 1 : 0.7}>
            <line
              x1={cx + 2}
              y1={crotchY + 4}
              x2={cx + 2}
              y2={floorY - 2}
              stroke={
                isHighlighted("inseam")
                  ? "var(--accent)"
                  : "var(--skeleton-guide)"
              }
              strokeWidth={isHighlighted("inseam") ? "1.5" : "1"}
            />
            <text
              x={cx + 34}
              y={kneeY + 16}
              fontFamily="monospace"
              fontSize="9.5"
              fontWeight={isHighlighted("inseam") ? "700" : "400"}
              fill={
                isHighlighted("inseam")
                  ? "var(--accent)"
                  : "var(--ink-secondary)"
              }
            >
              INS{" "}
              {measurementsCm.inseam
                ? formatMeasurement(measurementsCm.inseam, unit)
                : "—"}
            </text>
          </g>
        </svg>
      </div>

      {/* Compact Key Footer */}
      <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
        <span>
          Primary:{" "}
          <strong className="font-medium text-[var(--accent)]">
            {category === "tops" ? "Chest" : "Waist + Inseam"}
          </strong>
        </span>
        <span>Live scale</span>
      </div>
    </section>
  );
}

function crouchSafe(y: number): number {
  return Math.max(80, y);
}
