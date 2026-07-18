import type Phaser from "phaser";

export const COLORS = {
  ink: 0x090b2b,
  navy: 0x151949,
  cyan: 0x6effe6,
  pink: 0xeb2f88,
  yellow: 0xffde59,
  white: 0xf8f7ff,
  red: 0xff4c67,
  purple: 0x8d63ff,
};

export function comicButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  width = 270,
): Phaser.GameObjects.Container {
  const shadow = scene.add
    .rectangle(7, 8, width, 62, COLORS.ink)
    .setStrokeStyle(4, COLORS.ink);
  const bg = scene.add
    .rectangle(0, 0, width, 62, COLORS.yellow)
    .setStrokeStyle(5, COLORS.ink);
  const text = scene.add
    .text(0, 0, label, {
      fontFamily: "Impact, sans-serif",
      fontSize: "27px",
      color: "#090b2b",
      stroke: "#ffffff",
      strokeThickness: 1,
    })
    .setOrigin(0.5);
  const c = scene.add
    .container(x, y, [shadow, bg, text])
    .setSize(width, 62)
    .setInteractive({ useHandCursor: true });
  c.on("pointerover", () => c.setScale(1.05))
    .on("pointerout", () => c.setScale(1))
    .on("pointerdown", () => {
      c.setScale(0.96);
      onClick();
    });
  return c;
}

export function titleText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size = 64,
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, {
      fontFamily: "Impact, sans-serif",
      fontSize: `${size}px`,
      color: "#f8f7ff",
      stroke: "#090b2b",
      strokeThickness: Math.max(4, size / 12),
      shadow: { offsetX: 6, offsetY: 7, color: "#eb2f88", fill: true },
    })
    .setOrigin(0.5);
}

export function panel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  color = COLORS.navy,
  alpha = 0.94,
): Phaser.GameObjects.Rectangle {
  return scene.add
    .rectangle(x, y, w, h, color, alpha)
    .setStrokeStyle(5, COLORS.white);
}
