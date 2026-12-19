import * as Alchemy from "alchemy";
import * as Output from "alchemy/Output";
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";

const DOMAIN = Config.String("PORTFOLIO_DOMAIN").pipe(Config.withDefault("nacia.ryuko.my.id"));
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
    const encryptionKey = yield* Alchemy.makeRandom("EmDashEncryptionKey", { bytes: 32 });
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
      cache: { enabled: false, crossVersionCache: false },
      domain,
      workersDev: false,
      env: {
        ART_BUCKET: artBucket,
        DATABASE: database,
        SESSION: sessions,
        PORTFOLIO_IMPORT_KEY: yield* Config.Redacted("PORTFOLIO_IMPORT_KEY").pipe(
          Config.withDefault(Redacted.make("")),
        ),
        EMDASH_SITE_URL: `https://${domain}`,
        EMDASH_ENCRYPTION_KEY: Output.map(encryptionKey, (hex) => {
          const key = Uint8Array.fromHex(Redacted.value(hex)).toBase64({
            alphabet: "base64url",
            omitPadding: true,
          });
          return Redacted.make(`emdash_enc_v1_${key}`);
        }),
      },
    });

    return {
      url: worker.url,
      artBucket: artBucket.bucketName,
      database: database.databaseName,
    };
  }),
);
