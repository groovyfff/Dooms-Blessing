# Asset Licenses

All game code, generated pixel sprites, combat effects, procedural music and procedural sound effects are original project assets.

The painted Aether Warden, its raised-shield defensive pose, demonic form, three ordinary enemies, three mini-bosses, four stage bosses and both final-boss phases under `assets/source/fantasy/` were generated specifically for this project with OpenAI's built-in image generation tool from original character prompts. They are original Fallen Gate designs rather than copies of the supplied role-reference collage. `scripts/build-painted-sheets.ts` isolates and converts those high-resolution source sheets into fifteen optimized 144-pixel runtime animation atlases.

`public/assets/fantasy/title-key-art.png` was generated specifically for this project with OpenAI's built-in image generation tool from an original-IP prompt. The supplied collage was used only as a role and mood reference; exact characters, names, labels, compositions and symbols were excluded.

`public/assets/fantasy/environments/celestial-sanctuary.webp` was generated specifically for this project with OpenAI's built-in image generation tool. It depicts an original celestial cathedral arena and contains no third-party characters, logos or franchise imagery.

The adaptive soundtrack is synthesized at runtime by the original sequencer in `src/game/audio/AudioService.ts`; it uses no sampled or third-party music.

Phaser is used under the MIT License. No remote gameplay assets, competing-platform branding, mobile-store links or copyrighted franchise assets are included.
