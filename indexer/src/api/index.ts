import { db } from "ponder:api";
import schema from "ponder:schema";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { client, graphql } from "ponder";

const app = new Hono();

// The frontend is served from a different origin (Vite dev server / Vercel)
app.use("*", cors());

// SQL-over-HTTP for @ponder/client, plus GraphQL (auto-generated from ponder.schema.ts)
app.use("/sql/*", client({ db, schema }));
app.use("/", graphql({ db, schema }));
app.use("/graphql", graphql({ db, schema }));

export default app;
