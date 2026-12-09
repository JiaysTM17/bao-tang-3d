import { createSeedMuseumData } from "./seed-data.js";
import { MuseumStore, resolveLocalDbPath } from "./store.js";

async function main() {
  const target = resolveLocalDbPath();
  const data = createSeedMuseumData();
  const store = new MuseumStore(data, target);
  await store.persist();
  console.log(
    JSON.stringify({
      seeded: true,
      target,
      exhibitions: data.exhibitions.length,
      rooms: data.rooms.length,
      artifacts: data.artifacts.length,
      tours: data.tours.length,
      knowledgeChunks: data.knowledgeChunks.length,
      staffUsers: data.staffUsers.length,
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
