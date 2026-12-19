declare namespace Cloudflare {
  interface Env {
    ART_BUCKET: R2Bucket;
    DATABASE: D1Database;
    PORTFOLIO_IMPORT_KEY?: string;
  }
}
