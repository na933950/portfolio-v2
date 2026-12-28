import { CanvasTexture, SRGBColorSpace } from "three";

export function createCardFaceTexture(cardId: number, cardColor: string): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 700;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create card text canvas context");

  context.fillStyle = cardColor;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.translate(canvas.width / 2, canvas.height / 2);
  context.scale(0.88, 0.88);
  context.translate(-canvas.width / 2, -canvas.height / 2);
  context.fillStyle = "#403b37";
  context.textAlign = "left";
  context.font = "500 18px Arial, sans-serif";
  context.fillText(
    `FIELD NOTE  /  ${String(cardId + 1).padStart(2, "0")}`,
    48,
    68,
  );
  context.fillRect(48, 94, 416, 2);

  context.font = "bold 46px Georgia, serif";
  context.fillText("A MOMENT", 48, 196);
  context.fillText("TO NOTICE", 48, 252);

  context.font = "24px Georgia, serif";
  context.fillText("Take a breath.", 48, 356);
  context.fillText("Look a little closer.", 48, 396);
  context.fillText("See what stands out.", 48, 436);

  context.fillRect(48, 604, 416, 2);
  context.font = "500 16px Arial, sans-serif";
  context.fillText("CLICK CARD TO CLOSE", 48, 640);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
