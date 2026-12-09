import { describe, expect, it } from "vitest";
import {
  generateExhibitGlb,
  renderExhibitPosterSvg,
  signAssetAccessToken,
  validateGlbBuffer,
  verifyAssetAccessToken,
} from "../src/index.js";

describe("@bt3d/asset-tools", () => {
  it("generates valid binary GLB 2.0 files for all 6 3D exhibits with matching hotspot nodePaths", () => {
    const expectedNodes: Record<string, string[]> = {
      HV01: ["Mesh_Tympanum", "Mesh_Waist"],
      HV02: ["Mesh_Rim", "Mesh_Foot"],
      HV05: ["Mesh_LotusBand", "Mesh_Body"],
      HV06: ["Mesh_ReliefFront", "Mesh_ReliefBack"],
      HV09: ["Mesh_Collar", "Mesh_Panels"],
      HV10: ["Mesh_Soundbox", "Mesh_Rod"],
    };

    for (const [code, nodes] of Object.entries(expectedNodes)) {
      const buf = generateExhibitGlb(code);
      const res = validateGlbBuffer(buf, "LOW");
      expect(res.valid).toBe(true);
      expect(res.errors).toEqual([]);
      for (const node of nodes) {
        expect(res.nodeNames).toContain(node);
      }
    }
  });

  it("rejects denylisted glTF extensions, external URIs, and corrupted magic bytes", () => {
    expect(validateGlbBuffer(Buffer.from("not-a-glb")).valid).toBe(false);

    const json = JSON.stringify({
      asset: { version: "2.0" },
      extensionsUsed: ["KHR_mesh_quantization"],
      buffers: [{ uri: "https://evil.example.com/model.bin", byteLength: 10 }],
    });
    const jsonPad = Buffer.from(json + " ".repeat((4 - (json.length % 4)) % 4));
    const total = 12 + 8 + jsonPad.length;
    const buf = Buffer.alloc(total);
    buf.writeUInt32LE(0x46546c67, 0);
    buf.writeUInt32LE(2, 4);
    buf.writeUInt32LE(total, 8);
    buf.writeUInt32LE(jsonPad.length, 12);
    buf.writeUInt32LE(0x4e4f534a, 16);
    jsonPad.copy(buf, 20);

    const res = validateGlbBuffer(buf, "LOW");
    expect(res.valid).toBe(false);
    expect(res.errors).toContain("DENIED_GLTF_EXTENSION:KHR_mesh_quantization");
    expect(res.errors.some((e) => e.startsWith("EXTERNAL_BUFFER_URI"))).toBe(true);
  });

  it("signs and verifies HMAC asset tokens capped at 5 minutes and renders SVG posters", () => {
    const secret = "test-signing-secret";
    const now = 1700000000;
    const signed = signAssetAccessToken({
      assetVersionId: "av_01",
      releaseId: "rel_01",
      rendition: "LOW",
      secret,
      ttlSeconds: 9999, // capped at 300s
      nowSeconds: now,
    });
    expect(verifyAssetAccessToken(signed.token, secret, now + 299).valid).toBe(true);
    expect(verifyAssetAccessToken(signed.token, secret, now + 301).valid).toBe(false);

    const svg = renderExhibitPosterSvg({
      stableCode: "HV01",
      title: "Trống đồng minh họa",
      periodLabel: "Văn hóa Đông Sơn",
      fidelityType: "ILLUSTRATION",
      zoneCode: "K1",
    });
    expect(svg).toContain("<svg");
    expect(svg).toContain("HV01");
  });
});
