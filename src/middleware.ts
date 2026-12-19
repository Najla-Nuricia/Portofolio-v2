import { defineMiddleware } from "astro:middleware";
import adminTheme from "./styles/emdash.css?url";

export const onRequest = defineMiddleware(async ({ url }, next) => {
  const response = await next();
  if (
    !/^\/_emdash\/admin(?:\/|$)/.test(url.pathname) ||
    !response.headers.get("content-type")?.startsWith("text/html")
  ) {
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
