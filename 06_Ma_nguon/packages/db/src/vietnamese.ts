/**
 * Vietnamese unaccent normalization, FTS lexical matching, deterministic demo embeddings,
 * and Reciprocal Rank Fusion (RRF k=60) per BT04 [S26] & BT05 [S34].
 */

export function normalizeVietnamese(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenizeNormalized(input: string): string[] {
  const norm = normalizeVietnamese(input);
  return norm ? norm.split(" ").filter((t) => t.length >= 2) : [];
}

/**
 * Deterministic 1536-dimensional embedding vector using character/token hashing
 * so local pgvector-compatible similarity & RRF behave deterministically offline.
 */
export function buildDeterministicEmbedding(text: string, dimensions = 1536): number[] {
  const vec = new Array<number>(dimensions).fill(0);
  const tokens = tokenizeNormalized(text);
  for (const token of tokens) {
    let h1 = 2166136261;
    for (let i = 0; i < token.length; i++) {
      h1 ^= token.charCodeAt(i);
      h1 = Math.imul(h1, 16777619);
    }
    const idx = Math.abs(h1) % dimensions;
    vec[idx] = (vec[idx] ?? 0) + 1;
    // Bigram smoothing
    if (token.length >= 3) {
      for (let i = 0; i <= token.length - 3; i++) {
        const tri = token.slice(i, i + 3);
        let h2 = 2166136261;
        for (let j = 0; j < tri.length; j++) {
          h2 ^= tri.charCodeAt(j);
          h2 = Math.imul(h2, 16777619);
        }
        const idx2 = Math.abs(h2) % dimensions;
        vec[idx2] = (vec[idx2] ?? 0) + 0.5;
      }
    }
  }
  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0));
  if (norm === 0) return vec;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < len; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    dot += va * vb;
    na += va * va;
    nb += vb * vb;
  }
  if (na === 0 || nb === 0) return 0;
  return Math.max(0, Math.min(1, dot / (Math.sqrt(na) * Math.sqrt(nb))));
}

export function lexicalScore(query: string, normalizedDocText: string): number {
  const qTokens = tokenizeNormalized(query);
  if (qTokens.length === 0) return 0;
  const docSet = new Set(normalizedDocText.split(" "));
  let hits = 0;
  for (const t of qTokens) {
    if (docSet.has(t) || normalizedDocText.includes(t)) hits++;
  }
  return hits / qTokens.length;
}

/**
 * Reciprocal Rank Fusion (RRF) with k = 60 per BT05 [S34].
 */
export function computeRrfScore(
  lexicalRank: number | null,
  vectorRank: number | null,
  k = 60,
): number {
  let score = 0;
  if (lexicalRank !== null) score += 1 / (k + lexicalRank);
  if (vectorRank !== null) score += 1 / (k + vectorRank);
  return score;
}
