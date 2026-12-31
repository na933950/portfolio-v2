# Portfolio V2

A client-side React and Three.js portfolio prototype. Vite serves the app and builds the static site; React Three Fiber renders the card wheel and GSAP drives its animation and interactions.

## Development

Use a Node.js version supported by Vite 8, then run:

```sh
npm ci
npm run dev
npm run typecheck
npm run build
npm run preview
```

The build output is in `dist/`. There is no backend or automated test suite yet.

## Project structure

- `src/App.tsx` chooses the animated or still view. The still view is the default for reduced-motion preferences and is available from the view control; it also supplies readable content for screen readers.
- `src/data/cards.ts` owns card data and supported hover and selection cues. Poster images need descriptive `posterAlt` text.
- `src/components/ThreeCardWheel.tsx` owns the canvas; `card-wheel/ThreeScene.tsx` assembles the scene.
- `card-wheel/CardMesh.tsx`, `cardGeometry.ts`, and `cardFaceTexture.ts` build and animate cards. `useThreeCardWheelInteractions.ts` manages input and scene transitions.
- `PosterTexture.tsx`, `PosterProjector.tsx`, and `roomCyclorama.ts` provide the poster and room rendering.

The projector currently uses the first poster with a projector cue; only one projector image is supported at a time. The other cards and their text are placeholders. When changing card copy or poster data, update both the canvas texture and the still view as appropriate.

## Verification

Check both views, keyboard access to the view control, reduced-motion behavior, card dragging, hover, selection and closing in a WebGL-capable browser. Test the still view at narrow widths and without WebGL. Profile the animated scene on mobile hardware before relying on it in production.
