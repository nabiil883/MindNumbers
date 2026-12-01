import { env } from "cloudflare:workers";
import { verifiedOwner } from "../../../lib/identity";
import { arenaRoutes } from "../../../lib/arena-service";
export const dynamic = "force-dynamic";
const arena = arenaRoutes(() => env.DB!, verifiedOwner);
export const GET = arena.GET;
export const POST = arena.POST;
