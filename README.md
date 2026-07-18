<div align="center">
  <h1>⚔️ Doom's Blessing</h1>
  <p><strong>A dark-fantasy action roguelike built with Phaser 3, TypeScript, and Vite.</strong></p>
  <p><i>Fight through authored arenas, survive infernal corruption, and discover your true power.</i></p>
</div>

---

## 🎮 Play Flow
Descend into the darkness:
**Main Menu** ➔ **Play** ➔ **7 Chambers** ➔ **Stage Boss** ➔ **Choose 1 of 3 Blessings** ➔ **Next Stage**

*Note:* Stages 1–9 draw from four stage bosses. Stage 10 always culminates in an epic encounter with **The Hollow Saint**, followed by its true form: **The Null Apostate**.
Mini-bosses may appear in chambers 2–6 (10% base chance, +4% per stage). The physical gate only opens once *every* enemy in the chamber is defeated.

## 🕹️ Controls & Mechanics

| Action | PC Controls | Touch / Mobile |
| :--- | :--- | :--- |
| **Movement** | `WASD` / `Arrow Keys` | Virtual Joystick |
| **Sword Attack** | `Left Mouse Button` | `Attack` Button |
| **Shield / Block** | Hold `Right Mouse Button` | `Block` Button |
| **Bat Dodge** | `Shift` (Invulnerable, 5s CD) | `Bat` Button |
| **Demon Cleave** | `E` (Large AoE, 3s stun, 14s CD) | `E` Button |
| **Abyssal Form** | `Q` (Activates after 100s charge) | `Q` Button |
| **Pause** | `Escape` | `Pause` Menu |

### 🩸 Combat Details
- Exact damage numbers are shown above targets.
- **Critical Hits:** Every strike has a 7% chance to deal **1.75× damage** (indicated by a large gold `CRIT` and impact burst).
- **Abyssal Form (Q):** Lasts 20 seconds; activating it *fully restores health*.
- **Shield:** Holding Block displays the active energy ward and puts the hero into a raised-shield stance until released or broken.

## 💾 Save System
Your progress matters:
- **Checkpoints** are written *only* after defeating a stage boss and choosing a blessing.
- You can safely leave and continue from the latest stage.
- **Permadeath:** Any combat death immediately erases the checkpoint. The next descent will begin at Stage 1.
- *Storage uses guarded `localStorage` with an in-memory fallback.*

## 🛠️ Build & Release

To prepare a production build:

```bash
npm run assets:generate
npm run assets:painted
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
npm run validate:crazygames
npm run package:crazygames
```

📦 **Final Archive:** `release/fallen-gate-heavens-ruin-crazygames.zip` (with `index.html` at the ZIP root).
*(Runtime assets are located under `public/assets/fantasy/`)*
