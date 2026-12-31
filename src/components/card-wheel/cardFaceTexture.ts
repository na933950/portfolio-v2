import { CanvasTexture, SRGBColorSpace } from "three";
import { fieldNote } from "../../data/cards";

export function createCardFaceTexture(cardId: number, cardColor: string, title?: string): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 700;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create card text canvas context");

  context.fillStyle = cardColor;
  context.fillRect(0, 0, canvas.width, canvas.height);
  if (title) {
    context.fillStyle = "#403b37";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "bold 84px Georgia, serif";
    context.fillText(title, canvas.width / 2, canvas.height / 2, canvas.width - 48);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }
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
  fieldNote.title.forEach((line, index) => context.fillText(line, 48, 196 + index * 56));

  context.font = "24px Georgia, serif";
  fieldNote.lines.forEach((line, index) => context.fillText(line, 48, 356 + index * 40));

  context.fillRect(48, 604, 416, 2);
  context.font = "500 16px Arial, sans-serif";
  context.fillText("CLICK CARD TO CLOSE", 48, 640);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
