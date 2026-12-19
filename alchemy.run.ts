import * as Alchemy from "alchemy";
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";

const DOMAIN = Config.String("PORTFOLIO_DOMAIN").pipe(Config.withDefault("nacia.ryuko.my.id"));
const ENCRYPTION_KEY = Config.Redacted("EMDASH_ENCRYPTION_KEY");
const AUTHOR_EMAILS = Config.String("CF_ACCESS_AUTHOR_EMAILS").pipe(
  Config.withDefault("syahrul4w@gmail.com,najlalaudy@gmail.com"),
  Config.map((emails) =>
    emails
      .split(",")
      .map((email) => email.trim())
      .filter(Boolean),
  ),
);

export default Alchemy.Stack(
  "najla-portfolio",
  { providers: Cloudflare.providers(), state: Cloudflare.state() },
  Effect.gen(function* () {
    const domain = yield* DOMAIN;
    const artBucket = yield* Cloudflare.R2.Bucket("PortfolioArt");
    const sessions = yield* Cloudflare.KV.Namespace("PortfolioSessions");
    const database = yield* Cloudflare.D1.Database("PortfolioDatabase", {
      migrations: "./migrations",
    });
    const authors = yield* Cloudflare.Access.Policy("PortfolioAuthors", {
      name: "Najla Portfolio authors",
      decision: "allow",
      include: (yield* AUTHOR_EMAILS).map((email) => ({ email: { email } })),
      sessionDuration: "24h",
    });

    yield* Cloudflare.Access.Application("PortfolioAdmin", {
      name: "Najla Portfolio authoring area",
      type: "self_hosted",
      domain: `${domain}/_emdash/admin`,
      policies: [authors.policyId],
      sessionDuration: "24h",
    });
    yield* Cloudflare.Access.Application("PortfolioSetup", {
      name: "Najla Portfolio setup",
      type: "self_hosted",
      domain: `${domain}/_emdash/api/setup`,
      policies: [authors.policyId],
      sessionDuration: "24h",
    });
    const worker = yield* Cloudflare.Worker("Portfolio", {
      main: "./dist/server/entry.mjs",
      assets: "./dist/client",
      compatibility: { date: "2026-10-12", flags: ["nodejs_compat"] },
      cache: { enabled: true, crossVersionCache: true },
      domain,
      workersDev: false,
      env: {
        ART_BUCKET: artBucket,
        DATABASE: database,
        SESSION: sessions,
        EMDASH_SITE_URL: `https://${domain}`,
        EMDASH_ENCRYPTION_KEY: yield* ENCRYPTION_KEY,
      },
    });

    return {
      url: worker.url,
      artBucket: artBucket.bucketName,
      database: database.databaseName,
    };
  }),
);
