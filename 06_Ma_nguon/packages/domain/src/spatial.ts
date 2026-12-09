import type { ScaleStatus } from "@bt3d/contracts";

export type Vec3 = [number, number, number];

export interface RoomBounds {
  min: Vec3;
  max: Vec3;
}

export function isFiniteVec3(v: readonly number[]): v is Vec3 {
  return v.length === 3 && v.every((n) => Number.isFinite(n));
}

export function validateRoomBounds(bounds: RoomBounds): boolean {
  if (!isFiniteVec3(bounds.min) || !isFiniteVec3(bounds.max)) return false;
  return (
    bounds.min[0] < bounds.max[0] &&
    bounds.min[1] < bounds.max[1] &&
    bounds.min[2] < bounds.max[2]
  );
}

export function isPointInsideBounds(point: Vec3, bounds: RoomBounds): boolean {
  if (!isFiniteVec3(point) || !validateRoomBounds(bounds)) return false;
  return (
    point[0] >= bounds.min[0] &&
    point[0] <= bounds.max[0] &&
    point[1] >= bounds.min[1] &&
    point[1] <= bounds.max[1] &&
    point[2] >= bounds.min[2] &&
    point[2] <= bounds.max[2]
  );
}

/**
 * CameraPreset XOR invariant per BT04 / ADR20:
 * Must belong to either a RoomRevision OR an AssetVersion, never both and never neither.
 */
export function validateCameraPresetParent(
  roomRevisionId: string | null | undefined,
  assetVersionId: string | null | undefined,
): boolean {
  const hasRoom = Boolean(roomRevisionId);
  const hasAsset = Boolean(assetVersionId);
  return hasRoom !== hasAsset;
}

/**
 * Real-world metric ruler tool is disabled when asset scaleStatus is ILLUSTRATIVE (BR35).
 */
export function canShowMetricDimensions(
  scaleStatus: ScaleStatus,
  dimensionsVerified: boolean,
): boolean {
  return scaleStatus === "VERIFIED_METRIC" && dimensionsVerified;
}
