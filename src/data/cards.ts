export type SceneEffect = {
  type: "poster-projector";
  intensity?: number;
  color?: string;
  dustOpacity?: number;
  dustSpeed?: number;
};

export const fieldNote = {
  title: ["A MOMENT", "TO NOTICE"],
  lines: ["Take a breath.", "Look a little closer.", "See what stands out."],
};

export type SceneCue = {
  lighting?: {
    color?: string;
    keyColor?: string;
    keyIntensity?: number;
    fillColor?: string;
    groundColor?: string;
    fillIntensity?: number;
    /** Three.js PointLight intensity in candela. */
    intensity?: number;
    /** Transition duration in seconds. */
    duration?: number;
  };
  background?: {
    color?: string;
  };
  effects?: SceneEffect[];
  cardScale?: number;
};

export type CardSceneConfig = {
  hover?: SceneCue;
  select?: SceneCue;
};

export type CardItem = {
  id: number;
  color: string;
  edgeColor: string;
  poster?: string;
  posterAlt?: string;
  title?: string;
  href?: string;
  scene?: CardSceneConfig;
};

const cardCount = 14;

export const cards: CardItem[] = Array.from({ length: cardCount }, (_, index) => {
  const hue = (index * 360) / cardCount;

  return {
    id: index,
    color: `hsl(${hue}, 45%, 65%)`,
    edgeColor: `hsl(${hue}, 35%, 45%)`,
    ...(index === 1 ? { title: "TRAVEL", href: "/travel" } : {}),
    ...(index === 0
      ? {
          poster: new URL("../assets/posters/rap-poster-test.jpg", import.meta.url)
            .href,
          posterAlt: "Illustrated 2Pac rap poster with a boombox, records and a car",
          scene: {
            hover: {
              lighting: {
                color: "#b86f3b",
                intensity: 76,
                keyColor: "#f0a756",
                keyIntensity: 400,
                fillColor: "#72a69b",
                groundColor: "#3d332e",
                fillIntensity: 0.5,
              },
              cardScale: 1.18,
              background: { color: "#b68b6d" },
              effects: [
                {
                  type: "poster-projector",
                  intensity: 850,
                  dustOpacity: 0.1,
                  dustSpeed: 0.05,
                },
              ],
            },
            select: {
              lighting: {
                color: "#d1843f",
                intensity: 90,
                duration: 0.8,
                keyColor: "#ffc06d",
                keyIntensity: 360,
                fillColor: "#5b9c9b",
                groundColor: "#302b2a",
                fillIntensity: 0.55,
              },
              background: { color: "#916a52" },
              effects: [
                {
                  type: "poster-projector",
                  intensity: 1100,
                  dustOpacity: 0.16,
                  dustSpeed: 0.08,
                },
              ],
            },
          },
        }
      : {}),
  };
});
