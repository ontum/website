// Colour/font palettes shared by every video.
// classic = the first navy/amber cut. light/dark = Ontum brand: tokens from docs/Ontum Brand Showcase.html,
// dark variant from the Kul whitepaper (labs/localbox/app/plans/Kul-Whitepaper-v4-web.html).
const BRAND_PASTELS = ["#96d1ce", "#ffda3f", "#95bbde", "#ecb1b5", "#9e9be8", "#e2cda2"]; // mint, yellow, sky, pink, lavender, sand

export const THEMES = {
  dark: {
    font: "IBM Plex Sans", heavy: 700, logo: "ontum-on-dark.png",
    css: { bg: "#14172c", ink: "#eef0fa", hi: "#ffda3f", kicker: "#ffda3f", dot: "#ffda3f", scrim: "20,23,44",
           ctaBg: "#ffda3f", ctaInk: "#293171", ctaGlow: "rgba(255,218,63,.3)", shadow: "0 6px 40px rgba(0,0,0,.55)" },
    bg: 0x14172c, floor: 0x1c2044, floorMetal: 0.2, hemi: [0xb7c1ee, 0x14172c, 0.6], key: 2.4, rim: [0x8b9be0, 1.4], env: 0.35,
    bloom: [0.7, 0.92], box: 0x293171, plate: 0x4256a2, led: 0xffda3f, bezel: 0x0f1124, stand: 0x242a5c,
    device: 0x242a5c, keys: 0x14172c, ring: 0x96d1ce, packets: [0x96d1ce, 0xffda3f], up: 0xffda3f,
    cloud: 0xb7c1ee, cloudGlow: [0x9e9be8, 0.03],
    ui: { bg: "#1c2044", bar: "#242a5c", card: "#272d63", track: "#363d7a", text: "#eef0fa", sub: "#b7bbdb", dot: "#ffda3f",
          lid: "#e8eaf5", subjects: BRAND_PASTELS },
    room: { wall: 0x242a5c, desk: 0x3a4170, chair: 0x4256a2, cabinet: 0x242a5c, teacher: 0xffda3f },
  },
  light: {
    font: "IBM Plex Sans", heavy: 700, logo: "ontum-on-light.png",
    css: { bg: "#f5f4f4", ink: "#1a1d3a", hi: "#4256a2", kicker: "#4256a2", dot: "#4256a2", scrim: "245,244,244",
           ctaBg: "#ffda3f", ctaInk: "#293171", ctaGlow: "rgba(41,49,113,.18)", shadow: "none" },
    bg: 0xf5f4f4, floor: 0xe8eaf5, floorMetal: 0, hemi: [0xffffff, 0xdcdfe9, 0.8], key: 1.6, rim: [0xe8eaf5, 0.6], env: 0.45,
    bloom: [0.12, 1.6], box: 0x293171, plate: 0x4256a2, led: 0xffda3f, bezel: 0x1a1d3a, stand: 0x4a4f6e,
    device: 0xdcdfe9, keys: 0xb7bdd6, ring: 0x4256a2, packets: [0x4256a2, 0xd97384], up: 0xd97384,
    cloud: 0x95bbde, cloudGlow: [0x4256a2, 0.05], // brand sky blue, so the cloud reads against the paper background
    ui: { bg: "#ffffff", bar: "#e8eaf5", card: "#f5f4f4", track: "#dcdfe9", text: "#1a1d3a", sub: "#4a4f6e", dot: "#4256a2",
          lid: "#e8eaf5", subjects: BRAND_PASTELS },
    room: { wall: 0xeef0f7, desk: 0xe2cda2, chair: 0x4256a2, cabinet: 0xdcdfe9, teacher: 0x4256a2 },
  },
};
