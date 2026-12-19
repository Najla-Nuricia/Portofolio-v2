import { defineMiddleware } from "astro:middleware";
import adminTheme from "./styles/emdash.css?url";

export const onRequest = defineMiddleware(async ({ url }, next) => {
  let response = await next();
  const html = response.headers.get("content-type")?.startsWith("text/html");
  if (html || response.status >= 400) {
    response = new Response(response.body, response);
    response.headers.set("Cache-Control", "no-store");
  }
  if (!html || !/^\/_emdash\/admin(?:\/|$)/.test(url.pathname)) {
    return response;
  }

  return new HTMLRewriter()
    .on("head", {
      element(head) {
        head.append(`<link rel="stylesheet" href="${adminTheme}">`, { html: true });
      },
    })
    .transform(response);
});
