"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Canvas } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { Compass, Eye, Layers } from "lucide-react";
import { AiAssistantPanel } from "./AiAssistantPanel";
import { SourceDrawer, type SourceCitationTarget } from "./SourceDrawer";

export interface RoomManifest {
  id: string;
  stableCode: string;
  title: string;
  description: string;
  waypoints: Array<{
    id: string;
    code: string;
    label: string;
    position: [number, number, number];
    target: [number, number, number];
  }>;
  placements: Array<{
    id: string;
    artifactId: string;
    stableCode: string;
    slug: string;
    title: string;
    fidelityType: string;
    assetKind: string;
    transform: { position: [number, number, number] };
  }>;
}

function ProceduralRoomScene({
  room,
  activePlacementId,
  onSelectPlacement,
}: {
  room: RoomManifest;
  activePlacementId: string | null;
  onSelectPlacement: (id: string) => void;
}) {
  const zoneColor =
    room.stableCode === "K1" ? "#3b2f24" : room.stableCode === "K2" ? "#20342e" : "#242c3c";

  return (
    <group>
      {/* Procedural room floor & back wall (<= 12 draw calls per BT03!) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[20, 14]} />
        <meshStandardMaterial color="#e5dccb" roughness={0.85} />
      </mesh>
      <mesh position={[0, 2.5, -5]}>
        <boxGeometry args={[20, 5, 0.25]} />
        <meshStandardMaterial color={zoneColor} roughness={0.75} />
      </mesh>

      {/* Exhibit pedestals & interactive markers */}
      {room.placements.map((p) => {
        const [px, py, pz] = p.transform.position;
        const selected = p.id === activePlacementId;
        return (
          <group key={p.id} position={[px, 0, pz]}>
            <mesh position={[0, 0.4, 0]}>
              <boxGeometry args={[1.1, 0.8, 1.1]} />
              <meshStandardMaterial color={selected ? "#9c6b30" : "#cfc4b2"} roughness={0.6} />
            </mesh>
            <mesh position={[0, py + 0.35, 0]}>
              {p.assetKind === "MODEL_3D" ? (
                <dodecahedronGeometry args={[0.35, 0]} />
              ) : (
                <boxGeometry args={[0.6, 0.45, 0.08]} />
              )}
              <meshStandardMaterial
                color={p.assetKind === "MODEL_3D" ? "#b9843b" : "#3a5a52"}
                metalness={0.35}
                roughness={0.35}
              />
            </mesh>
            <Html position={[0, py + 0.95, 0]} center distanceFactor={8}>
              <button
                type="button"
                onClick={() => onSelectPlacement(p.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold shadow whitespace-nowrap ${
                  selected
                    ? "bg-heritage-lacquer text-white"
                    : "bg-white/95 text-heritage-ink border border-heritage-stone"
                }`}
              >
                {p.stableCode}
              </button>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

export function MuseumRoom3DClient({
  exhibitionSlug,
  exhibitionTitle,
  releaseId,
  rooms,
}: {
  exhibitionSlug: string;
  exhibitionTitle: string;
  releaseId: string;
  rooms: RoomManifest[];
}) {
  const [activeRoomCode, setActiveRoomCode] = useState(rooms[0]?.stableCode ?? "K1");
  const [mode2D, setMode2D] = useState(false);
  const [citationTarget, setCitationTarget] = useState<SourceCitationTarget | null>(null);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.stableCode === activeRoomCode) ?? rooms[0]!,
    [rooms, activeRoomCode],
  );
  const [activePlacementId, setActivePlacementId] = useState<string | null>(
    activeRoom.placements[0]?.id ?? null,
  );
  const [activeWaypointIdx, setActiveWaypointIdx] = useState(0);

  const selectedPlacement =
    activeRoom.placements.find((p) => p.id === activePlacementId) ??
    activeRoom.placements[0] ??
    null;

  const activeWp = activeRoom.waypoints[activeWaypointIdx] ?? activeRoom.waypoints[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-heritage-bronze">
            Không gian trưng bày 3D theo điểm nhìn (UI04)
          </div>
          <h1 className="text-2xl font-serif font-bold">{exhibitionTitle}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMode2D((m) => !m)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-heritage-stone bg-white px-4 py-2 text-sm font-medium min-h-[44px]"
          >
            <Eye className="h-4 w-4 text-heritage-jade" />
            <span>{mode2D ? "Mở lại Canvas 3D" : "Chế độ 2D Parity"}</span>
          </button>
          <Link
            href="/tour/hanh-trinh-di-san-6-diem"
            className="inline-flex items-center gap-1.5 rounded-xl bg-heritage-jade text-white px-4 py-2 text-sm font-medium min-h-[44px]"
          >
            <Compass className="h-4 w-4" />
            <span>Đi Tour 6 điểm</span>
          </Link>
        </div>
      </div>

      {/* Zone Switcher */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Chọn phân khu">
        {rooms.map((rm) => (
          <button
            key={rm.id}
            type="button"
            role="tab"
            aria-selected={rm.stableCode === activeRoom.stableCode}
            onClick={() => {
              setActiveRoomCode(rm.stableCode);
              setActivePlacementId(rm.placements[0]?.id ?? null);
              setActiveWaypointIdx(0);
            }}
            className={`rounded-xl px-4 py-2.5 text-sm font-medium min-h-[44px] border transition-colors ${
              rm.stableCode === activeRoom.stableCode
                ? "bg-heritage-jade text-white border-heritage-jade"
                : "bg-white text-heritage-ink border-heritage-stone hover:bg-heritage-stone/60"
            }`}
          >
            {rm.title}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          {mode2D ? (
            <div className="rounded-2xl border border-heritage-stone bg-white p-6 space-y-4">
              <div className="flex items-center gap-2 font-semibold">
                <Layers className="h-5 w-5 text-heritage-jade" />
                <span>Chế độ 2D Tương Đương — {activeRoom.title}</span>
              </div>
              <p className="text-sm text-stone-700">{activeRoom.description}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeRoom.placements.map((p) => (
                  <Link
                    key={p.id}
                    href={`/hien-vat/${p.slug}`}
                    className="rounded-xl border border-heritage-stone bg-heritage-cream/60 p-4 hover:border-heritage-jade transition-colors"
                  >
                    <div className="text-xs font-bold text-heritage-bronze">
                      {p.stableCode} · {p.fidelityType}
                    </div>
                    <div className="font-semibold mt-1">{p.title}</div>
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-[440px] rounded-2xl overflow-hidden border border-heritage-stone bg-stone-900 relative">
              <Canvas camera={{ position: activeWp?.position ?? [0, 1.6, 7.2], fov: 45 }}>
                <ambientLight intensity={0.9} />
                <directionalLight position={[5, 8, 5]} intensity={1.2} />
                <ProceduralRoomScene
                  room={activeRoom}
                  activePlacementId={selectedPlacement?.id ?? null}
                  onSelectPlacement={setActivePlacementId}
                />
                <OrbitControls
                  target={activeWp?.target ?? [0, 1.1, 0]}
                  enableDamping
                  maxPolarAngle={1.48}
                />
              </Canvas>
            </div>
          )}

          {/* Waypoint bar */}
          <div className="rounded-xl border border-heritage-stone bg-white p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-stone-600">Điểm nhìn (Waypoint):</span>
              {activeRoom.waypoints.map((wp, idx) => (
                <button
                  key={wp.id}
                  type="button"
                  onClick={() => setActiveWaypointIdx(idx)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium min-h-[38px] border ${
                    activeWaypointIdx === idx
                      ? "bg-heritage-bronze text-white border-heritage-bronze"
                      : "bg-heritage-cream border-heritage-stone"
                  }`}
                >
                  {wp.code}: {wp.label}
                </button>
              ))}
            </div>
          </div>

          {/* Room artifact quick selector */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {activeRoom.placements.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePlacementId(p.id)}
                className={`text-left rounded-xl border p-3 transition-colors min-h-[72px] ${
                  selectedPlacement?.id === p.id
                    ? "border-heritage-jade bg-heritage-jade/10"
                    : "border-heritage-stone bg-white hover:bg-heritage-cream"
                }`}
              >
                <div className="text-xs font-bold text-heritage-bronze">{p.stableCode}</div>
                <div className="text-xs font-semibold line-clamp-2 mt-0.5">{p.title}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          {selectedPlacement && (
            <div className="rounded-2xl border border-heritage-stone bg-white p-4 space-y-3">
              <div className="text-xs font-semibold uppercase text-heritage-bronze">
                Đang chọn: {selectedPlacement.stableCode} · {selectedPlacement.fidelityType}
              </div>
              <h2 className="font-semibold text-base">{selectedPlacement.title}</h2>
              <Link
                href={`/hien-vat/${selectedPlacement.slug}`}
                className="inline-flex w-full items-center justify-center rounded-xl bg-heritage-jade text-white px-4 py-2.5 text-sm font-medium min-h-[44px]"
              >
                Mở hồ sơ chi tiết & Mô hình riêng
              </Link>
            </div>
          )}

          <AiAssistantPanel
            exhibitionSlug={exhibitionSlug}
            releaseId={releaseId}
            artifactId={selectedPlacement?.artifactId}
            artifactTitle={selectedPlacement?.title ?? activeRoom.title}
            suggestedQuestions={[]}
            onSelectCitation={setCitationTarget}
          />
        </div>
      </div>

      <SourceDrawer target={citationTarget} onClose={() => setCitationTarget(null)} />
    </div>
  );
}
