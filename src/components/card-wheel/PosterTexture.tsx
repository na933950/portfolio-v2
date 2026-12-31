import { useEffect } from "react";
import { useLoader } from "@react-three/fiber";
import {
  ClampToEdgeWrapping,
  SRGBColorSpace,
  TextureLoader,
  type CanvasTexture,
  type MeshStandardMaterial,
} from "three";
import { cardHeight, cardWidth } from "./constants";

export function PosterTexture({
  url,
  frontMaterial,
  backMaterial,
  edgeMaterial,
  defaultFrontTexture,
  defaultBackColor,
  defaultEdgeColor,
}: {
  url: string;
  frontMaterial: MeshStandardMaterial;
  backMaterial: MeshStandardMaterial;
  edgeMaterial: MeshStandardMaterial;
  defaultFrontTexture: CanvasTexture;
  defaultBackColor: string;
  defaultEdgeColor: string;
}) {
  const texture = useLoader(TextureLoader, url);

  useEffect(() => {
    const imageWidth = texture.image.width;
    const imageHeight = texture.image.height;
    if (!imageWidth || !imageHeight) {
      throw new Error(`Poster image has invalid dimensions: ${url}`);
    }

    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = ClampToEdgeWrapping;
    texture.wrapT = ClampToEdgeWrapping;

    const imageAspect = imageWidth / imageHeight;
    const cardAspect = cardWidth / cardHeight;
    if (imageAspect > cardAspect) {
      const visibleWidth = cardAspect / imageAspect;
      texture.repeat.set(visibleWidth, 1);
      texture.offset.set((1 - visibleWidth) / 2, 0);
    } else {
      const visibleHeight = imageAspect / cardAspect;
      texture.repeat.set(1, visibleHeight);
      texture.offset.set(0, (1 - visibleHeight) / 2);
    }
    texture.needsUpdate = true;

    const backTexture = texture.clone();
    backTexture.repeat.x = -texture.repeat.x;
    backTexture.offset.x = texture.offset.x + texture.repeat.x;
    backTexture.needsUpdate = true;

    frontMaterial.map = texture;
    backMaterial.map = backTexture;
    backMaterial.color.set("#ffffff");

    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = 1;
    sampleCanvas.height = 1;
    const context = sampleCanvas.getContext("2d");
    if (!context) throw new Error("Unable to sample poster edge color");
    context.drawImage(texture.image, 0, 0, 1, 1);
    const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
    edgeMaterial.color.setStyle(`rgb(${red} ${green} ${blue})`);

    frontMaterial.needsUpdate = true;
    backMaterial.needsUpdate = true;

    return () => {
      frontMaterial.map = defaultFrontTexture;
      backMaterial.map = null;
      backMaterial.color.set(defaultBackColor);
      edgeMaterial.color.set(defaultEdgeColor);
      frontMaterial.needsUpdate = true;
      backMaterial.needsUpdate = true;
      backTexture.dispose();
    };
  }, [
    backMaterial,
    defaultEdgeColor,
    defaultBackColor,
    defaultFrontTexture,
    edgeMaterial,
    frontMaterial,
    texture,
    url,
  ]);

  return null;
}
