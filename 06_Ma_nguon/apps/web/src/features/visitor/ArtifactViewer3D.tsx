"use client";

import React, { Component, Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Box, Eye, RotateCcw } from "lucide-react";

export interface ViewerHotspot {
  id: string;
  nodePath: string;
  localPosition: [number, number, number];
  label: { title: string; text: string };
}

class WebGLErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function LoadedGlbModel({
  url,
  hotspots,
  activeHotspotId,
  onSelectHotspot,
}: {
  url: string;
  hotspots: ViewerHotspot[];
  activeHotspotId: string | null;
  onSelectHotspot: (id: string) => void;
}) {
  const [scene, setScene] = useState<THREE.Group | null>(null);

  useEffect(() => {
    let mounted = true;
    const loader = new GLTFLoader();
    loader.load(
      url,
      (gltf) => {
        if (mounted) setScene(gltf.scene);
      },
      undefined,
      () => {
        if (mounted) setScene(null);
      },
    );
    return () => {
      mounted = false;
    };
  }, [url]);

  return (
    <group>
      {/* Procedural museum pedestal */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <cylinderGeometry args={[0.75, 0.85, 0.1, 24]} />
        <meshStandardMaterial color="#d8cfc0" roughness={0.7} />
      </mesh>
      {scene ? (
        <primitive object={scene} />
      ) : (
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[0.6, 0.6, 0.6]} />
          <meshStandardMaterial color="#9c6b30" metalness={0.4} roughness={0.4} />
        </mesh>
      )}
      {hotspots.map((hs, idx) => {
        const active = hs.id === activeHotspotId;
        return (
          <Html key={hs.id} position={hs.localPosition} center distanceFactor={5}>
            <button
              type="button"
              onClick={() => onSelectHotspot(hs.id)}
              aria-label={`Hotspot ${idx + 1}: ${hs.label.title}`}
              className={`h-7 w-7 rounded-full text-xs font-bold shadow border-2 transition-transform ${
                active
                  ? "bg-heritage-lacquer text-white border-white scale-110"
                  : "bg-heritage-jade text-white border-heritage-cream hover:scale-105"
              }`}
            >
              {idx + 1}
            </button>
          </Html>
        );
      })}
    </group>
  );
}

export function ArtifactViewer3D({
  assetVersionId,
  releaseId,
  title,
  posterUrl,
  has3D,
  scaleStatus,
  canMeasureMetric,
  hotspots,
  selectedHotspotId,
  onSelectHotspot,
}: {
  assetVersionId: string | null;
  releaseId: string;
  title: string;
  posterUrl: string | null;
  has3D: boolean;
  scaleStatus: string;
  canMeasureMetric: boolean;
  hotspots: ViewerHotspot[];
  selectedHotspotId: string | null;
  onSelectHotspot: (id: string) => void;
}) {
  const [mode2D, setMode2D] = useState(!has3D);
  const [quality, setQuality] = useState<"LOW" | "HIGH">("LOW");
  const [glbUrl, setGlbUrl] = useState<string | null>(null);
  const controlsRef = useRef<{ reset: () => void } | null>(null);

  useEffect(() => {
    if (!has3D || !assetVersionId || mode2D) return;
    let active = true;
    fetch(`/api/v1/assets/${assetVersionId}/access`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ releaseId, rendition: quality }),
    })
      .then((r) => r.json())
      .then((json: { data?: { signedUrl?: string } }) => {
        if (active && json.data?.signedUrl) setGlbUrl(json.data.signedUrl);
      })
      .catch(() => {
        if (active) setMode2D(true);
      });
    return () => {
      active = false;
    };
  }, [assetVersionId, releaseId, quality, has3D, mode2D]);

  const activeHotspot = hotspots.find((h) => h.id === selectedHotspotId) ?? hotspots[0] ?? null;

  const fallback2D = (
    <div className="relative flex flex-col items-center justify-center rounded-2xl border border-heritage-stone bg-stone-900 text-heritage-cream p-6 min-h-[340px]">
      {posterUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={posterUrl} alt={title} className="max-h-72 rounded-xl object-contain" />
      ) : (
        <div className="text-center space-y-2">
          <Box className="h-10 w-10 mx-auto text-heritage-bronze" />
          <p className="font-semibold">{title}</p>
        </div>
      )}
      <p className="mt-3 text-xs text-stone-300">
        Chế độ hiển thị 2D tương đương (WCAG 2.2 AA — Không phụ thuộc WebGL)
      </p>
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {has3D && (
            <button
              type="button"
              onClick={() => setMode2D((m) => !m)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-heritage-stone bg-white px-3 py-2 text-xs font-medium hover:bg-heritage-stone/60 min-h-[44px]"
            >
              <Eye className="h-4 w-4 text-heritage-jade" />
              <span>{mode2D ? "Chuyển sang 3D tương tác" : "Chuyển sang chế độ 2D"}</span>
            </button>
          )}
          {has3D && !mode2D && (
            <>
              <button
                type="button"
                onClick={() => setQuality((q) => (q === "LOW" ? "HIGH" : "LOW"))}
                className="rounded-lg border border-heritage-stone bg-white px-3 py-2 text-xs font-medium hover:bg-heritage-stone/60 min-h-[44px]"
              >
                Chất lượng: {quality === "LOW" ? "LOW (≤ 3 MB)" : "HIGH (≤ 8 MB)"}
              </button>
              <button
                type="button"
                onClick={() => controlsRef.current?.reset()}
                className="inline-flex items-center gap-1 rounded-lg border border-heritage-stone bg-white px-3 py-2 text-xs font-medium hover:bg-heritage-stone/60 min-h-[44px]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại góc nhìn</span>
              </button>
            </>
          )}
        </div>
        <span className="text-xs rounded-full bg-heritage-stone px-3 py-1 font-medium">
          {canMeasureMetric
            ? `Đo tỷ lệ: ${scaleStatus}`
            : "Tỷ lệ minh họa (tắt thước đo thật)"}
        </span>
      </div>

      {mode2D || !glbUrl ? (
        fallback2D
      ) : (
        <div className="h-[380px] w-full rounded-2xl overflow-hidden border border-heritage-stone bg-stone-900">
          <WebGLErrorBoundary fallback={fallback2D}>
            <Canvas camera={{ position: [1.6, 1.35, 2.2], fov: 42 }}>
              <ambientLight intensity={0.85} />
              <directionalLight position={[4, 6, 4]} intensity={1.3} />
              <directionalLight position={[-4, 3, -3]} intensity={0.5} />
              <Suspense fallback={null}>
                <LoadedGlbModel
                  url={glbUrl}
                  hotspots={hotspots}
                  activeHotspotId={selectedHotspotId}
                  onSelectHotspot={onSelectHotspot}
                />
              </Suspense>
              <OrbitControls
                ref={controlsRef as never}
                enableDamping
                minDistance={1.0}
                maxDistance={5.5}
              />
            </Canvas>
          </WebGLErrorBoundary>
        </div>
      )}

      {hotspots.length > 0 && (
        <div className="rounded-xl border border-heritage-stone bg-white p-3.5 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-stone-600">
            Điểm nhấn Hotspot ({hotspots.length}) — Điều khiển được bằng bàn phím
          </div>
          <div className="flex flex-wrap gap-2">
            {hotspots.map((hs, idx) => (
              <button
                key={hs.id}
                type="button"
                onClick={() => onSelectHotspot(hs.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium min-h-[40px] border transition-colors ${
                  activeHotspot?.id === hs.id
                    ? "bg-heritage-jade text-white border-heritage-jade"
                    : "bg-heritage-cream text-heritage-ink border-heritage-stone hover:bg-heritage-stone"
                }`}
              >
                {idx + 1}. {hs.label.title}
              </button>
            ))}
          </div>
          {activeHotspot && (
            <p className="text-sm text-stone-700 pt-1">
              <strong className="text-heritage-ink">{activeHotspot.label.title}:</strong>{" "}
              {activeHotspot.label.text} <span className="text-xs text-stone-500">({activeHotspot.nodePath})</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
