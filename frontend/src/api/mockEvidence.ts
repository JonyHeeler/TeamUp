import { ApiError } from "./http";
import type { OwnProfile, ProfileInput } from "./types";

/** Replaces a profile's simulated evidence after checking retained IDs. */
export function replaceMockEvidence(
  p: OwnProfile,
  evidence: ProfileInput["evidence"],
  pictures: Map<string, Blob>,
) {
  if (evidence) {
    if (
      evidence.some((item) => "id" in item && !p.evidenceIds.includes(item.id))
    )
      throw new ApiError(
        "有一张图片证明已失效，请重新打开名片",
        { evidence: "有一张图片证明已失效，请重新打开名片" },
        "validation_error",
      );
    const entries = evidence.map((item): [string, Blob | undefined] => {
      if ("id" in item) return [item.id, undefined];
      const id = crypto.randomUUID();
      const type = item.image.startsWith("iVBOR")
        ? "image/png"
        : item.image.startsWith("/9j/")
          ? "image/jpeg"
          : "image/webp";
      const bytes = Uint8Array.from(atob(item.image), (character) =>
        character.charCodeAt(0),
      );
      return [id, new Blob([bytes], { type })];
    });
    const ids = entries.map(([id]) => id);
    if (new Set(ids).size !== ids.length)
      throw new ApiError(
        "同一张图片证明只能保留一次",
        { evidence: "同一张图片证明只能保留一次" },
        "validation_error",
      );
    for (const id of p.evidenceIds) if (!ids.includes(id)) pictures.delete(id);
    for (const [id, picture] of entries) if (picture) pictures.set(id, picture);
    p.evidenceIds = ids;
  }
}
