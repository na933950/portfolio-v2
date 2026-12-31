export const wheelRotationDuration = 30;
export const wheelDragRadiansPerPixel = 0.003;
export const maxWindAngularVelocity = 3;
export const cardHoverDelay = 0;
export const hoverIdleDelay = 0;
export const hoverStopDuration = 0;
export const selectionTransitionDuration = 0.85;
export const selectionStopDuration = 0.35;
export const cardWidth = 1.32;
export const paperBumpScale = 2;
export const cardHeight = cardWidth * (4/3);
export const roomSkyColor = "#8fb4d9";
export const roomGroundColor = "#dfb678";
export const roomSpotColor = "#ffd2c4";
export const roomBackdropColor = "#d3cdcd";
export const roomKeyIntensity = 480;
export const roomFillIntensity = 0.6;
export const roomAmbientIntensity = 0.3;

export type CursorFlexState = {
  cardId: number | null;
  x: number;
  y: number;
  amount: number;
  directionX: number;
  directionY: number;
  wakeAmount: number;
  highlightAmount: number;
};

export type CursorFlexSetters = {
  x: (value: number) => void;
  y: (value: number) => void;
  amount: (value: number) => void;
  directionX: (value: number) => void;
  directionY: (value: number) => void;
  wakeAmount: (value: number) => void;
  highlightAmount: (value: number) => void;
};
