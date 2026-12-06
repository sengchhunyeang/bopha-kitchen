// Vercel serverless entry: every /api/* and /uploads/* request is routed here
// (see vercel.json). The static React site is served from dist/.
import { createApp } from "../server/app.js";

export default createApp();
