declare namespace Cloudflare {
  interface Env {
    ART_BUCKET: R2Bucket;
    DATABASE: D1Database;
    CF_ACCESS_AUDIENCE?: string;
    PORTFOLIO_IMPORT_KEY?: string;
  }
}
