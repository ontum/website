import type { APIRoute } from "astro";
import { landSvg } from "../data/map";

// Land layer of the deployments map (src/components/DeployMap.astro), one cached file for every page.
export const GET: APIRoute = () => new Response(landSvg(), { headers: { "content-type": "image/svg+xml" } });
