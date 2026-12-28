export type CardItem = {
  id: number;
  color: string;
  edgeColor: string;
};

const cardCount = 30;

export const cards: CardItem[] = Array.from({ length: cardCount }, (_, index) => {
  const hue = (index * 360) / cardCount;

  return {
    id: index,
    color: `hsl(${hue}, 45%, 65%)`,
    edgeColor: `hsl(${hue}, 35%, 45%)`,
  };
});
