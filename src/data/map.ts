// Deployments map, drawn at build time: equirectangular crop from East Africa to North-East India.
// Land: Natural Earth 10m admin-0, India point-of-view edition (region.json, built by scripts/map-region.mjs).
import region from "./region.json";

const BOX = { w0: 28, w1: 96, s: -6, n: 38 };
export const W = 1000, H = Math.round((W * (BOX.n - BOX.s)) / (BOX.w1 - BOX.w0));
const x = (lng: number) => ((lng - BOX.w0) / (BOX.w1 - BOX.w0)) * W;
const y = (lat: number) => ((BOX.n - lat) / (BOX.n - BOX.s)) * H;
export const xy = (lat: number, lng: number) => ({ x: +x(lng).toFixed(1), y: +y(lat).toFixed(1) });

// Countries with a deployment are filled.
const HI = ["India", "Kenya", "Uganda", "Nepal"];
const d = (rings: number[][][]) => rings.map((r) => "M" + r.map(([lng, lat]) => `${x(lng).toFixed(1)} ${y(lat).toFixed(1)}`).join("L") + "Z").join("");

// Hex values are @ontum/ui tokens (an <img> SVG cannot read the page's CSS variables).
// Light: indigo-050 sea, white land, sky-300 fill, indigo-100 edge. Dark: the dark surface-sunk, surface, indigo-800, border.
export function landSvg() {
  const feats = region as { name: string; rings: number[][][] }[];
  const g = (hi: boolean) => feats.filter((f) => HI.includes(f.name) === hi).map((f) => d(f.rings)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><style>`
    + `.s{fill:#e8eaf5}.l,.h{stroke:#c7c9e3;stroke-width:.8;stroke-linejoin:round}.l{fill:#fff}.h{fill:#95bbde}`
    + `@media (prefers-color-scheme:dark){.s{fill:#20244a}.l,.h{stroke:#3a3f6e}.l{fill:#242850}.h{fill:#333c85}}</style>`
    + `<rect class="s" width="${W}" height="${H}"/><path class="l" d="${g(false)}"/><path class="h" d="${g(true)}"/></svg>`;
}
