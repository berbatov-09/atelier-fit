"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildEllipseRing,
  rotateAndProject,
  type ProjectedPoint,
  type RotationAnglesDeg,
  type Vec3,
} from "@/lib/geometry3d";
import { playSwitchClick, playZoomIn, playZoomOut } from "@/lib/sound";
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

const MIN_ZOOM = 1;
const MAX_ZOOM = 2.8;
const ZOOM_STEP = 0.35;
const DEFAULT_ROTATION: RotationAnglesDeg = { x: -8, y: 24, z: 0 };

type DragMode = "orbit" | "pan";

interface Segment3D {
  p1: ProjectedPoint;
  p2: ProjectedPoint;
  avgZ: number;
  kind: "body" | "seam" | "drape" | "datum";
  metric?: MetricKey;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function wrapAngle(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (a === -180 && deg > 0) a = 180;
  return Math.round(a);
}

function lerp(
  val: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number
): number {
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

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState<RotationAnglesDeg>(DEFAULT_ROTATION);
  const [dragMode, setDragMode] = useState<DragMode>("orbit");
  const [isDragging, setIsDragging] = useState(false);
  const [inspectedZone, setInspectedZone] = useState<MetricKey | null>(null);
  const [autoSpin, setAutoSpin] = useState(false);

  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    panX: number;
    panY: number;
    rot: RotationAnglesDeg;
    mode: "orbit" | "roll" | "pan";
    captured: boolean;
  } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    distance: number;
    angle: number;
    midX: number;
    midY: number;
    zoom: number;
    panX: number;
    panY: number;
    rotZ: number;
  } | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const zoomRef = useRef(zoom);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  // Smooth optional turntable spin around Y axis
  useEffect(() => {
    if (!autoSpin) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      setRotation((prev) => ({
        ...prev,
        y: wrapAngle(prev.y + dt * 28),
      }));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [autoSpin]);

  // 3D proportional coordinates centered around (0, 0, 0)
  const totalPx = lerp(heightCm, 148, 202, 250, 304);
  const floorLocalY = totalPx / 2;
  const neckLocalY = -totalPx / 2 + 26;
  const shoulderLocalY = neckLocalY + 18;

  const legPx = clamp(
    lerp(inseamCm, 64, 94, 122, 168),
    totalPx * 0.41,
    totalPx * 0.56
  );
  const crotchLocalY = floorLocalY - legPx;
  const hipLocalY = crotchLocalY - 12;
  const waistLocalY = (shoulderLocalY + 42 + (crotchLocalY - 24)) / 2;
  const chestLocalY = shoulderLocalY + 26;
  const midRibLocalY = (chestLocalY + waistLocalY) / 2;
  const highHipLocalY = (waistLocalY + hipLocalY) / 2;
  const thighLocalY = crotchLocalY + legPx * 0.24;
  const kneeLocalY = crotchLocalY + legPx * 0.52;
  const ankleLocalY = floorLocalY - 6;

  const chestHalfW = lerp(chestCm, 74, 132, 24, 48);
  const chestDepth = chestHalfW * 0.64;
  const shoulderHalfW = chestHalfW + 8;
  const shoulderDepth = chestDepth * 0.86;
  const waistHalfW = lerp(waistCm, 56, 122, 16, 42);
  const waistDepth = waistHalfW * 0.68;
  const hipHalfW = lerp(hipsCm, 78, 132, 24, 46);
  const hipDepth = hipHalfW * 0.7;

  const legHipX = Math.max(12, hipHalfW * 0.48);
  const legAnkleX = Math.max(9, legHipX - 5);

  const auraPad =
    fitPreference === "slim" ? 4 : fitPreference === "relaxed" ? 13 : 8;
  const fitOffsetLabel =
    fitPreference === "slim"
      ? "-1.5 cm"
      : fitPreference === "relaxed"
        ? "+2.5 cm"
        : "0 cm";

  const clampPan = useCallback((x: number, y: number, z: number) => {
    if (z <= 1) return { x: 0, y: 0 };
    const maxOffset = ((z - 1) / z) * 145;
    return {
      x: clamp(x, -maxOffset, maxOffset),
      y: clamp(y, -maxOffset * 1.25, maxOffset * 1.25),
    };
  }, []);

  const applyZoom = useCallback(
    (nextZoomRaw: number, nextPanRaw?: { x: number; y: number }) => {
      const prevZoom = zoomRef.current;
      const nextZoom = clamp(
        Math.round(nextZoomRaw * 100) / 100,
        MIN_ZOOM,
        MAX_ZOOM
      );

      if (nextZoom > prevZoom + 0.01) {
        playZoomIn();
      } else if (nextZoom < prevZoom - 0.01) {
        playZoomOut();
      }

      setZoom(nextZoom);
      setPan((currPan) => {
        const target = nextPanRaw ?? currPan;
        return clampPan(target.x, target.y, nextZoom);
      });
      if (nextZoom <= 1.02) {
        setInspectedZone(null);
      }
    },
    [clampPan]
  );

  // Non-passive wheel zoom inside viewport
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.22 : -0.22;
      applyZoom(zoomRef.current + delta);
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", handleWheel);
    };
  }, [applyZoom]);

  const handleInspectZone = (zone: MetricKey, localY: number) => {
    if (inspectedZone === zone && zoom > 1.4) {
      setInspectedZone(null);
      applyZoom(1, { x: 0, y: 0 });
      return;
    }
    setInspectedZone(zone);
    const targetZoom = 1.95;
    const screenY = 190 + localY;
    const offsetY = (190 - screenY) * 0.65;
    applyZoom(targetZoom, { x: 0, y: offsetY });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setAutoSpin(false);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      pinchStartRef.current = {
        distance: Math.hypot(dx, dy) || 1,
        angle: (Math.atan2(dy, dx) * 180) / Math.PI,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        zoom,
        panX: pan.x,
        panY: pan.y,
        rotZ: rotation.z,
      };
      dragStartRef.current = null;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
      return;
    }

    const mode: "orbit" | "roll" | "pan" =
      e.shiftKey || (dragMode === "pan" && zoom > 1)
        ? "pan"
        : e.altKey || e.ctrlKey
          ? "roll"
          : "orbit";

    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: pan.x,
      panY: pan.y,
      rot: rotation,
      mode,
      captured: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger pinch zoom + twist Z-roll + midpoint pan
    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      const dist = Math.hypot(dx, dy) || 1;
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;

      const start = pinchStartRef.current;
      const nextZoom = start.zoom * (dist / start.distance);
      const nextPan = {
        x: start.panX + (midX - start.midX) / Math.max(1, nextZoom),
        y: start.panY + (midY - start.midY) / Math.max(1, nextZoom),
      };
      const deltaAngle = angle - start.angle;

      applyZoom(nextZoom, nextPan);
      setRotation((prev) => ({
        ...prev,
        z: wrapAngle(start.rotZ + deltaAngle),
      }));
      return;
    }

    const start = dragStartRef.current;
    if (!start) return;

    const dxPx = e.clientX - start.clientX;
    const dyPx = e.clientY - start.clientY;

    // Defer drag capture past 5px so taps on callouts still register cleanly on mobile
    if (!start.captured) {
      if (Math.hypot(dxPx, dyPx) < 5) return;
      start.captured = true;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
    }

    if (start.mode === "pan") {
      setPan(
        clampPan(start.panX + dxPx / zoom, start.panY + dyPx / zoom, zoom)
      );
      return;
    }

    if (start.mode === "roll") {
      setRotation({
        ...start.rot,
        z: wrapAngle(start.rot.z + dxPx * 0.65),
      });
      return;
    }

    // Orbit mode: horizontal drag -> Y (yaw), vertical drag -> X (pitch)
    setRotation({
      x: clamp(Math.round(start.rot.x - dyPx * 0.55), -180, 180),
      y: wrapAngle(start.rot.y + dxPx * 0.7),
      z: start.rot.z,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (pointersRef.current.size === 1) {
      const remaining = Array.from(pointersRef.current.values())[0];
      dragStartRef.current = {
        clientX: remaining.x,
        clientY: remaining.y,
        panX: pan.x,
        panY: pan.y,
        rot: rotation,
        mode: dragMode === "pan" && zoom > 1 ? "pan" : "orbit",
        captured: true,
      };
    } else {
      dragStartRef.current = null;
      setIsDragging(false);
    }

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore if pointer already released
    }
  };

  const isHighlighted = useCallback(
    (metric: MetricKey): boolean => {
      if (inspectedZone === metric) return true;
      if (activeMetric === metric) return true;
      if (inspectedZone || activeMetric) return false;
      if (category === "tops") return metric === "chest";
      return metric === "waist" || metric === "inseam";
    },
    [inspectedZone, activeMetric, category]
  );

  // Build and project full 3D mesh segments + landmarks
  const scene = useMemo(() => {
    const cx = 140;
    const cy = 190;
    const segments: Segment3D[] = [];
    const segCount = 24;

    const addRing = (
      ringCenterX: number,
      y: number,
      rx: number,
      rz: number,
      kind: Segment3D["kind"],
      metric?: MetricKey
    ) => {
      const pts3d = buildEllipseRing(ringCenterX, y, 0, rx, rz, segCount);
      const projected = pts3d.map((p) =>
        rotateAndProject(p, rotation, cx, cy)
      );
      for (let i = 0; i < projected.length; i++) {
        const p1 = projected[i];
        const p2 = projected[(i + 1) % projected.length];
        segments.push({
          p1,
          p2,
          avgZ: (p1.z + p2.z) / 2,
          kind,
          metric,
        });
      }
      return projected;
    };

    const connectRings = (
      ringA: ProjectedPoint[],
      ringB: ProjectedPoint[],
      indices: number[],
      kind: Segment3D["kind"]
    ) => {
      for (const idx of indices) {
        const p1 = ringA[idx];
        const p2 = ringB[idx];
        segments.push({
          p1,
          p2,
          avgZ: (p1.z + p2.z) / 2,
          kind,
        });
      }
    };

    // 1. Floor turntable datum ring
    addRing(0, floorLocalY, 64, 64, "datum");

    // 2. Torso & Pelvis cross-section rings
    const neckRing = addRing(0, neckLocalY, 12, 11, "body");
    const shoulderRing = addRing(
      0,
      shoulderLocalY,
      shoulderHalfW,
      shoulderDepth,
      "body"
    );
    const chestRing = addRing(
      0,
      chestLocalY,
      chestHalfW,
      chestDepth,
      "body",
      "chest"
    );
    const midRibRing = addRing(
      0,
      midRibLocalY,
      (chestHalfW + waistHalfW) * 0.5,
      (chestDepth + waistDepth) * 0.5,
      "body"
    );
    const waistRing = addRing(
      0,
      waistLocalY,
      waistHalfW,
      waistDepth,
      "body",
      "waist"
    );
    const highHipRing = addRing(
      0,
      highHipLocalY,
      (waistHalfW + hipHalfW) * 0.52,
      (waistDepth + hipDepth) * 0.52,
      "body"
    );
    const hipRing = addRing(0, hipLocalY, hipHalfW, hipDepth, "body", "hips");

    // Vertical ribs along torso (front, back, sides, and 4 princess/dart seams)
    const torsoSeamIndices = [0, 3, 6, 9, 12, 15, 18, 21];
    connectRings(neckRing, shoulderRing, [0, 6, 12, 18], "seam");
    connectRings(shoulderRing, chestRing, torsoSeamIndices, "seam");
    connectRings(chestRing, midRibRing, torsoSeamIndices, "seam");
    connectRings(midRibRing, waistRing, torsoSeamIndices, "seam");
    connectRings(waistRing, highHipRing, torsoSeamIndices, "seam");
    connectRings(highHipRing, hipRing, torsoSeamIndices, "seam");

    // 3. Left & Right Leg rings
    const thighR = Math.max(9.5, hipHalfW * 0.34);
    const kneeR = Math.max(7.5, thighR * 0.72);
    const ankleR = Math.max(5.8, thighR * 0.52);

    [-1, 1].forEach((side) => {
      const xTop = side * legHipX;
      const xKnee = side * ((legHipX + legAnkleX) * 0.5);
      const xAnkle = side * legAnkleX;

      const thighRing = addRing(xTop, thighLocalY, thighR, thighR * 0.92, "body");
      const kneeRing = addRing(xKnee, kneeLocalY, kneeR, kneeR * 0.92, "body");
      const ankleRing = addRing(
        xAnkle,
        ankleLocalY,
        ankleR,
        ankleR * 0.95,
        "body"
      );

      connectRings(thighRing, kneeRing, [0, 6, 12, 18], "seam");
      connectRings(kneeRing, ankleRing, [0, 6, 12, 18], "seam");
    });

    // 4. 3D Garment Fit-Drape Outer Wireframe (Tops or Bottoms)
    if (category === "tops") {
      const dShoulder = addRing(
        0,
        shoulderLocalY - 2,
        shoulderHalfW + auraPad * 0.6,
        shoulderDepth + auraPad * 0.5,
        "drape"
      );
      const dChest = addRing(
        0,
        chestLocalY,
        chestHalfW + auraPad,
        chestDepth + auraPad * 0.85,
        "drape"
      );
      const dWaist = addRing(
        0,
        waistLocalY,
        waistHalfW + auraPad,
        waistDepth + auraPad * 0.85,
        "drape"
      );
      const dHem = addRing(
        0,
        hipLocalY + 6,
        hipHalfW + auraPad * 0.85,
        hipDepth + auraPad * 0.75,
        "drape"
      );
      connectRings(dShoulder, dChest, [0, 6, 12, 18], "drape");
      connectRings(dChest, dWaist, [0, 6, 12, 18], "drape");
      connectRings(dWaist, dHem, [0, 6, 12, 18], "drape");
    } else {
      const dWaist = addRing(
        0,
        waistLocalY + 2,
        waistHalfW + auraPad * 0.85,
        waistDepth + auraPad * 0.75,
        "drape"
      );
      const dHip = addRing(
        0,
        hipLocalY,
        hipHalfW + auraPad,
        hipDepth + auraPad * 0.85,
        "drape"
      );
      connectRings(dWaist, dHip, [0, 6, 12, 18], "drape");

      [-1, 1].forEach((side) => {
        const legPad = auraPad * 0.7;
        const dThigh = addRing(
          side * legHipX,
          thighLocalY,
          thighR + legPad,
          thighR * 0.92 + legPad,
          "drape"
        );
        const dAnkle = addRing(
          side * legAnkleX,
          ankleLocalY,
          ankleR + legPad * 0.85,
          ankleR * 0.95 + legPad * 0.85,
          "drape"
        );
        connectRings(dThigh, dAnkle, [0, 6, 12, 18], "drape");
      });
    }

    // Sort painter's order back-to-front
    segments.sort((a, b) => a.avgZ - b.avgZ);

    // Project 3D anchor points for callout badges
    const chestAnchor = rotateAndProject(
      { x: chestHalfW, y: chestLocalY, z: 0 },
      rotation,
      cx,
      cy
    );
    const waistAnchor = rotateAndProject(
      { x: waistHalfW, y: waistLocalY, z: 0 },
      rotation,
      cx,
      cy
    );
    const hipAnchor = rotateAndProject(
      { x: hipHalfW, y: hipLocalY, z: 0 },
      rotation,
      cx,
      cy
    );
    const heightTop = rotateAndProject(
      { x: -58, y: neckLocalY - 18, z: 0 },
      rotation,
      cx,
      cy
    );
    const heightBottom = rotateAndProject(
      { x: -58, y: floorLocalY, z: 0 },
      rotation,
      cx,
      cy
    );
    const inseamTop = rotateAndProject(
      { x: 4, y: crotchLocalY, z: 0 },
      rotation,
      cx,
      cy
    );
    const inseamBottom = rotateAndProject(
      { x: 4, y: floorLocalY, z: 0 },
      rotation,
      cx,
      cy
    );

    // 3D Axis Triad Gizmo in top-left corner (32, 34)
    const gizmoCenter = { x: 32, y: 34 };
    const gizmoAxisLen = 15;
    const projectGizmo = (v: Vec3) =>
      rotateAndProject(v, rotation, gizmoCenter.x, gizmoCenter.y, 1000);

    const gizmoOrigin = projectGizmo({ x: 0, y: 0, z: 0 });
    const gizmoX = projectGizmo({ x: gizmoAxisLen, y: 0, z: 0 });
    const gizmoY = projectGizmo({ x: 0, y: -gizmoAxisLen, z: 0 });
    const gizmoZ = projectGizmo({ x: 0, y: 0, z: gizmoAxisLen });

    return {
      segments,
      chestAnchor,
      waistAnchor,
      hipAnchor,
      heightTop,
      heightBottom,
      inseamTop,
      inseamBottom,
      gizmoOrigin,
      gizmoX,
      gizmoY,
      gizmoZ,
    };
  }, [
    rotation,
    category,
    auraPad,
    neckLocalY,
    shoulderLocalY,
    chestLocalY,
    midRibLocalY,
    waistLocalY,
    highHipLocalY,
    hipLocalY,
    crotchLocalY,
    thighLocalY,
    kneeLocalY,
    ankleLocalY,
    floorLocalY,
    shoulderHalfW,
    shoulderDepth,
    chestHalfW,
    chestDepth,
    waistHalfW,
    waistDepth,
    hipHalfW,
    hipDepth,
    legHipX,
    legAnkleX,
  ]);

  const chestWaistDrop = Math.round((chestCm - waistCm) * 10) / 10;
  const waistHipRatio = hipsCm > 0 ? (waistCm / hipsCm).toFixed(2) : "—";

  const vbWidth = 280 / zoom;
  const vbHeight = 380 / zoom;
  const vbX = 140 - vbWidth / 2 - pan.x;
  const vbY = 190 - vbHeight / 2 - pan.y;

  const handleAxisSlider = (axis: keyof RotationAnglesDeg, value: number) => {
    setAutoSpin(false);
    setRotation((prev) => ({ ...prev, [axis]: value }));
  };

  const applyViewPreset = (preset: RotationAnglesDeg) => {
    playSwitchClick();
    setAutoSpin(false);
    setRotation(preset);
  };

  return (
    <section className="flex h-full flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 sm:p-6">
      {/* Blank-title Header with Zoom, Orbit/Pan & Auto-Spin Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--accent)]">
            {fitPreference} drape ({fitOffsetLabel})
          </span>
          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              setAutoSpin((s) => !s);
            }}
            aria-pressed={autoSpin}
            className={`min-h-[32px] border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
              autoSpin
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                : "border-[var(--border-hairline)] bg-[var(--bg-sheet)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            {autoSpin ? "Spinning" : "Auto-spin"}
          </button>
          {zoom > 1.05 && (
            <button
              type="button"
              onClick={() => {
                playSwitchClick();
                setDragMode((m) => (m === "orbit" ? "pan" : "orbit"));
              }}
              className="min-h-[32px] border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-primary)]"
              title="Toggle drag behavior when zoomed"
            >
              Drag: {dragMode === "orbit" ? "Rotate" : "Pan"}
            </button>
          )}
        </div>

        {/* Zoom Toolbar */}
        <div
          role="group"
          aria-label="Inspect and zoom controls"
          className="inline-flex items-center border border-[var(--border-hairline)] bg-[var(--bg-sheet)]"
        >
          <button
            type="button"
            onClick={() => applyZoom(zoom - ZOOM_STEP)}
            disabled={zoom <= MIN_ZOOM}
            title="Zoom out"
            className="min-h-[34px] min-w-[34px] px-2.5 py-1 font-mono text-sm text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-muted)] disabled:opacity-35"
          >
            −
          </button>
          <span className="border-x border-[var(--border-hairline)] px-2.5 py-1 font-mono text-[11px] text-[var(--ink-secondary)]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => applyZoom(zoom + ZOOM_STEP)}
            disabled={zoom >= MAX_ZOOM}
            title="Zoom in"
            className="min-h-[34px] min-w-[34px] px-2.5 py-1 font-mono text-sm text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-muted)] disabled:opacity-35"
          >
            +
          </button>
          {(zoom > 1 ||
            rotation.x !== DEFAULT_ROTATION.x ||
            rotation.y !== DEFAULT_ROTATION.y ||
            rotation.z !== DEFAULT_ROTATION.z) && (
            <button
              type="button"
              onClick={() => {
                setInspectedZone(null);
                setAutoSpin(false);
                setDragMode("orbit");
                setRotation(DEFAULT_ROTATION);
                applyZoom(1, { x: 0, y: 0 });
              }}
              className="min-h-[34px] border-l border-[var(--border-hairline)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--accent)] transition-colors hover:bg-[var(--bg-muted)]"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Quick Zone Focus & Camera Angle Presets */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: "chest", label: "Chest", y: chestLocalY },
              { key: "waist", label: "Waist", y: waistLocalY },
              { key: "hips", label: "Hips", y: hipLocalY },
              { key: "inseam", label: "Inseam", y: kneeLocalY },
            ] as const
          ).map((zone) => {
            const active = inspectedZone === zone.key;
            return (
              <button
                key={zone.key}
                type="button"
                onClick={() => handleInspectZone(zone.key, zone.y)}
                className={`min-h-[30px] border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-sheet)] text-[var(--ink-secondary)] hover:border-[var(--ink-primary)]/40 hover:text-[var(--ink-primary)]"
                }`}
              >
                {zone.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { label: "Front", rot: { x: 0, y: 0, z: 0 } },
              { label: "Side", rot: { x: 0, y: 90, z: 0 } },
              { label: "Back", rot: { x: 0, y: 180, z: 0 } },
              { label: "Top", rot: { x: 85, y: 0, z: 0 } },
            ] as const
          ).map((view) => (
            <button
              key={view.label}
              type="button"
              onClick={() => applyViewPreset(view.rot)}
              className="min-h-[30px] border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2 py-1 font-mono text-[10px] text-[var(--ink-secondary)] transition-colors hover:border-[var(--ink-primary)]/40 hover:text-[var(--ink-primary)]"
            >
              {view.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive 3D Viewport */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={() => {
          if (zoom > 1.2) {
            setInspectedZone(null);
            applyZoom(1, { x: 0, y: 0 });
          } else {
            applyZoom(1.85);
          }
        }}
        className={`relative my-3 flex h-[300px] w-full touch-none select-none items-center justify-center overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-sheet)]/45 sm:h-[330px] ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        <svg
          viewBox={`${vbX} ${vbY} ${vbWidth} ${vbHeight}`}
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full"
          role="img"
          aria-label="Rotatable 3D tailoring proportion model"
        >
          {/* Projected 3D Wireframe Segments (Depth-Sorted) */}
          {scene.segments.map((seg, idx) => {
            const frontFacing = seg.avgZ >= 0;
            const highlighted = seg.metric ? isHighlighted(seg.metric) : false;

            let stroke = "var(--skeleton-bone)";
            let strokeWidth = 1.05;
            let opacity = frontFacing ? 0.88 : 0.28;
            let dashArray: string | undefined;

            if (seg.kind === "datum") {
              stroke = "var(--border-hairline)";
              strokeWidth = 0.9;
              opacity = 0.7;
              dashArray = "3 3";
            } else if (seg.kind === "seam") {
              stroke = "var(--skeleton-bone)";
              strokeWidth = 0.9;
              opacity = frontFacing ? 0.65 : 0.2;
            } else if (seg.kind === "drape") {
              stroke = "var(--accent)";
              strokeWidth = 1.15;
              opacity = frontFacing ? 0.9 : 0.35;
              dashArray = "3 2.5";
            } else if (highlighted) {
              stroke = "var(--accent)";
              strokeWidth = 1.8;
              opacity = frontFacing ? 1 : 0.45;
            }

            return (
              <line
                key={idx}
                x1={seg.p1.x}
                y1={seg.p1.y}
                x2={seg.p2.x}
                y2={seg.p2.y}
                stroke={stroke}
                strokeWidth={strokeWidth / Math.sqrt(zoom)}
                strokeOpacity={opacity}
                strokeDasharray={dashArray}
                strokeLinecap="round"
              />
            );
          })}

          {/* Height Datum Line */}
          <g opacity={isHighlighted("height") ? 1 : 0.75}>
            <line
              x1={scene.heightTop.x}
              y1={scene.heightTop.y}
              x2={scene.heightBottom.x}
              y2={scene.heightBottom.y}
              stroke={
                isHighlighted("height")
                  ? "var(--accent)"
                  : "var(--skeleton-guide)"
              }
              strokeWidth={1 / Math.sqrt(zoom)}
            />
            <text
              x={scene.heightTop.x - 5}
              y={(scene.heightTop.y + scene.heightBottom.y) / 2}
              textAnchor="end"
              fontFamily="monospace"
              fontSize={8.5 / Math.sqrt(zoom)}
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

          {/* Inseam 3D Anchor Line */}
          <g
            opacity={isHighlighted("inseam") ? 1 : 0.8}
            className="cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              handleInspectZone("inseam", kneeLocalY);
            }}
          >
            <line
              x1={scene.inseamTop.x}
              y1={scene.inseamTop.y}
              x2={scene.inseamBottom.x}
              y2={scene.inseamBottom.y}
              stroke={
                isHighlighted("inseam")
                  ? "var(--accent)"
                  : "var(--skeleton-guide)"
              }
              strokeWidth={1.2 / Math.sqrt(zoom)}
              strokeDasharray="2 2"
            />
            <text
              x={(scene.inseamTop.x + scene.inseamBottom.x) / 2 + 5}
              y={(scene.inseamTop.y + scene.inseamBottom.y) / 2}
              fontFamily="monospace"
              fontSize={8.5 / Math.sqrt(zoom)}
              fontWeight={isHighlighted("inseam") ? "700" : "400"}
              fill={
                isHighlighted("inseam")
                  ? "var(--accent)"
                  : "var(--ink-secondary)"
              }
            >
              IN{" "}
              {measurementsCm.inseam
                ? formatMeasurement(measurementsCm.inseam, unit)
                : "—"}
            </text>
          </g>

          {/* Floating 3D Measurement Callouts (Chest, Waist, Hips) */}
          {(
            [
              {
                key: "chest" as const,
                tag: "CH",
                anchor: scene.chestAnchor,
                val: measurementsCm.chest,
                localY: chestLocalY,
              },
              {
                key: "waist" as const,
                tag: "WA",
                anchor: scene.waistAnchor,
                val: measurementsCm.waist,
                localY: waistLocalY,
              },
              {
                key: "hips" as const,
                tag: "HP",
                anchor: scene.hipAnchor,
                val: measurementsCm.hips,
                localY: hipLocalY,
              },
            ] as const
          ).map((item) => {
            const active = isHighlighted(item.key);
            return (
              <g
                key={item.key}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  handleInspectZone(item.key, item.localY);
                }}
              >
                <circle
                  cx={item.anchor.x}
                  cy={item.anchor.y}
                  r={(active ? 3.2 : 2.3) / Math.sqrt(zoom)}
                  fill={active ? "var(--accent)" : "var(--skeleton-guide)"}
                />
                <text
                  x={item.anchor.x + 6 / Math.sqrt(zoom)}
                  y={item.anchor.y + 3 / Math.sqrt(zoom)}
                  fontFamily="monospace"
                  fontSize={8.5 / Math.sqrt(zoom)}
                  fontWeight={active ? "700" : "400"}
                  fill={active ? "var(--accent)" : "var(--ink-secondary)"}
                >
                  {item.tag} {item.val ? formatMeasurement(item.val, unit) : "—"}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Live 3D Axis Triad Overlay (Fixed in Screen Corner) */}
        <svg
          viewBox="0 0 64 64"
          className="pointer-events-none absolute left-1.5 top-1.5 h-14 w-14"
          aria-hidden="true"
        >
          <line
            x1={scene.gizmoOrigin.x}
            y1={scene.gizmoOrigin.y}
            x2={scene.gizmoX.x}
            y2={scene.gizmoX.y}
            stroke="var(--ink-primary)"
            strokeWidth="1.4"
          />
          <text
            x={scene.gizmoX.x + (scene.gizmoX.x >= scene.gizmoOrigin.x ? 3 : -7)}
            y={scene.gizmoX.y + 3}
            fontFamily="monospace"
            fontSize="7.5"
            fill="var(--ink-primary)"
          >
            X
          </text>

          <line
            x1={scene.gizmoOrigin.x}
            y1={scene.gizmoOrigin.y}
            x2={scene.gizmoY.x}
            y2={scene.gizmoY.y}
            stroke="var(--accent)"
            strokeWidth="1.5"
          />
          <text
            x={scene.gizmoY.x - 2}
            y={scene.gizmoY.y + (scene.gizmoY.y <= scene.gizmoOrigin.y ? -3 : 8)}
            fontFamily="monospace"
            fontSize="7.5"
            fontWeight="700"
            fill="var(--accent)"
          >
            Y
          </text>

          <line
            x1={scene.gizmoOrigin.x}
            y1={scene.gizmoOrigin.y}
            x2={scene.gizmoZ.x}
            y2={scene.gizmoZ.y}
            stroke="var(--ink-secondary)"
            strokeWidth="1.2"
            strokeDasharray="2 1.5"
          />
          <text
            x={scene.gizmoZ.x + (scene.gizmoZ.x >= scene.gizmoOrigin.x ? 3 : -7)}
            y={scene.gizmoZ.y + 3}
            fontFamily="monospace"
            fontSize="7.5"
            fill="var(--ink-secondary)"
          >
            Z
          </text>
        </svg>

        {/* Zoomed-In Inspection Telemetry */}
        {zoom > 1.15 && (
          <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--bg-card)]/92 px-2.5 py-1.5 font-mono text-[10px] text-[var(--ink-primary)] backdrop-blur-xs">
            <span>
              Drop (Chest−Waist):{" "}
              <strong className="text-[var(--accent)]">
                {chestWaistDrop > 0 ? `+${chestWaistDrop}` : chestWaistDrop} cm
              </strong>
            </span>
            <span>
              Waist/Hip:{" "}
              <strong className="text-[var(--accent)]">{waistHipRatio}</strong>
            </span>
          </div>
        )}
      </div>

      {/* Explicit 3-Axis Rotation Sliders (X Pitch, Y Yaw, Z Roll) */}
      <div className="grid grid-cols-1 gap-3.5 border-t border-[var(--border-subtle)] pt-3.5 sm:grid-cols-3 sm:gap-3">
        {(
          [
            { axis: "x", label: "X Pitch", min: -180, max: 180 },
            { axis: "y", label: "Y Yaw", min: -180, max: 180 },
            { axis: "z", label: "Z Roll", min: -180, max: 180 },
          ] as const
        ).map((item) => (
          <div key={item.axis} className="space-y-1.5">
            <div className="flex items-center justify-between font-mono text-[11px] sm:text-[10px]">
              <span className="uppercase tracking-wider text-[var(--ink-secondary)]">
                {item.label}
              </span>
              <span className="text-[var(--ink-primary)]">
                {rotation[item.axis]}°
              </span>
            </div>
            <input
              type="range"
              min={item.min}
              max={item.max}
              value={rotation[item.axis]}
              aria-label={`${item.label} rotation`}
              onChange={(e) =>
                handleAxisSlider(item.axis, Number(e.target.value))
              }
              className="axis-slider w-full"
            />
          </div>
        ))}
      </div>

      {/* Compact Key Footer */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
        <span>
          Primary:{" "}
          <strong className="font-medium text-[var(--accent)]">
            {category === "tops" ? "Chest" : "Waist + Inseam"}
          </strong>
        </span>
        <span>Drag to rotate · Pinch or scroll to zoom</span>
      </div>
    </section>
  );
}
