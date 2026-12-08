import { fetchDeepFacebookGroupViaCrawlee } from "./scraper.js";

interface CrawlCliPayload {
  groupUrls: string[];
  maxPostsPerGroup?: number;
  storageStatePath?: string;
}

async function main() {
  const rawArg = process.argv[2];
  if (!rawArg) {
    process.stdout.write(JSON.stringify({ posts: [] }));
    process.exit(0);
  }

  const parsed = JSON.parse(rawArg) as CrawlCliPayload;
  if (!Array.isArray(parsed.groupUrls) || parsed.groupUrls.length === 0) {
    process.stdout.write(JSON.stringify({ posts: [] }));
    process.exit(0);
  }

  const posts = await fetchDeepFacebookGroupViaCrawlee({
    groupUrls: parsed.groupUrls,
    maxPostsPerGroup: parsed.maxPostsPerGroup ?? 6,
    storageStatePath: parsed.storageStatePath,
  });

  process.stdout.write(JSON.stringify({ posts }));
  process.exit(0);
}

main().catch((err) => {
  process.stderr.write(
    `[crawl-groups-cli] ${err instanceof Error ? err.message : String(err)}\n`,
  );
  process.stdout.write(JSON.stringify({ posts: [] }));
  process.exit(0);
});
