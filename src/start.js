import { createStart } from "@tanstack/react-start";
import { sessionMiddleware } from "@/lib/session.server";

// sessionMiddleware hands every server function context.getSessionUser(), a
// lazy reader of our own signed cookie — see lib/session.server.js. No more
// Base44 request/function middleware, no more error-capture.
export const startInstance = createStart(() => ({
  functionMiddleware: [sessionMiddleware],
}));
