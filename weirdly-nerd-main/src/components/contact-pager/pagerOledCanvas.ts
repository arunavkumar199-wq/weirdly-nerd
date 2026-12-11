import { PAGER_CONTACT_CONFIG, type ScreenPhase } from "./pager-config";

export const OLED_W = 880;
export const OLED_H = 600;

const BOOT_SPRITES = [
  { x: 48, y: 56, w: 40, h: 32, bg: "#67e8f9", rot: -0.24 },
  { x: 122, y: 118, w: 34, h: 44, bg: "#bef264", rot: 0.36 },
  { x: 214, y: 42, w: 48, h: 30, bg: "#fde047", rot: -0.14 },
  { x: 304, y: 138, w: 38, h: 38, bg: "#fb923c", rot: 0.54 },
  { x: 424, y: 60, w: 50, h: 30, bg: "#f472b6", rot: -0.32 },
  { x: 536, y: 122, w: 34, h: 48, bg: "#60a5fa", rot: 0.2 },
  { x: 652, y: 48, w: 42, h: 34, bg: "#a7f3d0", rot: -0.45 },
  { x: 748, y: 148, w: 44, h: 32, bg: "#f9a8d4", rot: 0.28 },
  { x: 146, y: 278, w: 38, h: 32, bg: "#93c5fd", rot: 0.34 },
  { x: 356, y: 302, w: 44, h: 34, bg: "#fcd34d", rot: -0.26 },
  { x: 572, y: 266, w: 42, h: 38, bg: "#c4b5fd", rot: 0.48 },
  { x: 710, y: 336, w: 36, h: 42, bg: "#fdba74", rot: -0.38 },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/**
 * Renders the active pager OLED screen phase onto a crisp 880x600 2D canvas
 * consumed directly by the Three.js screen mesh CanvasTexture.
 */
export function drawPagerOledScreen(
  ctx: CanvasRenderingContext2D,
  options: {
    phase: ScreenPhase;
    timeSec: number;
    phaseAgeSec: number;
    cableConnected: boolean;
    brightness: number;
  }
): void {
  const { phase, timeSec, phaseAgeSec, cableConnected, brightness } = options;

  const grad = ctx.createRadialGradient(
    OLED_W * 0.5,
    OLED_H * 0.42,
    40,
    OLED_W * 0.5,
    OLED_H * 0.5,
    OLED_W * 0.72
  );
  grad.addColorStop(0, "#191e29");
  grad.addColorStop(1, "#090b10");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, OLED_W, OLED_H);

  if (phase === "particles") {
    for (let i = 0; i < BOOT_SPRITES.length; i++) {
      const sp = BOOT_SPRITES[i];
      const delay = i * 0.045;
      const t = Math.max(0, Math.min(1, (phaseAgeSec - delay) / 0.45));
      const ease = 1 - Math.pow(1 - t, 3);
      if (ease <= 0) continue;

      ctx.save();
      ctx.globalAlpha = 0.92 * ease;
      ctx.translate(
        sp.x + sp.w * 0.5,
        sp.y + sp.h * 0.5 + (1 - ease) * 32 + Math.sin(timeSec * 3 + i) * 5
      );
      ctx.rotate(sp.rot + Math.sin(timeSec * 2 + i) * 0.08);
      ctx.scale(0.35 + 0.65 * ease, 0.35 + 0.65 * ease);
      ctx.fillStyle = sp.bg;
      drawRoundedRect(ctx, -sp.w * 0.5, -sp.h * 0.5, sp.w, sp.h, 7);
      ctx.fill();
      ctx.restore();
    }
  } else if (phase === "scanline") {
    ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
    for (let y = 0; y < OLED_H; y += 8) {
      ctx.fillRect(0, y, OLED_W, 2);
    }
    const beams = [0.22, 0.5, 0.78];
    beams.forEach((frac, idx) => {
      const cy = OLED_H * frac + Math.sin(timeSec * 8 + idx * 1.6) * 26;
      const beamGrad = ctx.createLinearGradient(0, 0, OLED_W, 0);
      beamGrad.addColorStop(0, "#22d3ee");
      beamGrad.addColorStop(0.33, "#a855f7");
      beamGrad.addColorStop(0.67, "#facc15");
      beamGrad.addColorStop(1, "#fb7185");
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, cy - 6, OLED_W, idx === 1 ? 14 : 9);
    });
  } else if (phase === "orb") {
    const pulse = 1 + Math.sin(timeSec * 9) * 0.14;
    ctx.save();
    ctx.translate(OLED_W * 0.5, OLED_H * 0.45);
    ctx.save();
    ctx.rotate(timeSec * 1.5);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.46)";
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.scale(pulse, pulse);
    ctx.rotate(Math.sin(timeSec * 4.5) * 0.22);
    const orbG = ctx.createLinearGradient(-34, -34, 34, 34);
    orbG.addColorStop(0, "#67e8f9");
    orbG.addColorStop(0.5, "#fde047");
    orbG.addColorStop(1, "#ff4a1c");
    ctx.fillStyle = orbG;
    ctx.shadowColor = "rgba(103, 232, 249, 0.65)";
    ctx.shadowBlur = 28;
    drawRoundedRect(ctx, -34, -34, 68, 68, 12);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
    ctx.font = "700 26px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.fillText("LINK SYNC...", OLED_W * 0.5, OLED_H * 0.72);
  } else if (phase === "logo") {
    const shift = (timeSec * 180) % 440;
    const txtG = ctx.createLinearGradient(
      OLED_W * 0.25 + shift * 0.4,
      0,
      OLED_W * 0.75 + shift * 0.4,
      0
    );
    txtG.addColorStop(0, "#67e8f9");
    txtG.addColorStop(0.33, "#fde047");
    txtG.addColorStop(0.66, "#fb7185");
    txtG.addColorStop(1, "#67e8f9");

    ctx.fillStyle = txtG;
    ctx.font = "400 132px Zeyada, cursive";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Play More", OLED_W * 0.5, OLED_H * 0.46);

    ctx.fillStyle = "#a7f3d0";
    ctx.font = "700 22px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("USB-C LINKED · LOADING CONTACTS", OLED_W * 0.5, OLED_H * 0.68);
  } else if (phase === "contact") {
    const alphaIn = Math.min(1, phaseAgeSec / 0.35);
    ctx.save();
    ctx.globalAlpha = alphaIn * Math.max(0.55, Math.min(1, brightness));

    // Top online status pill + name header
    ctx.fillStyle = "rgba(52, 211, 153, 0.16)";
    drawRoundedRect(ctx, 42, 36, 206, 44, 22);
    ctx.fill();
    ctx.fillStyle = "#34d399";
    ctx.beginPath();
    ctx.arc(68, 58, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#6ee7b7";
    ctx.font = "700 20px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(cableConnected ? "ONLINE" : "READY", 88, 59);

    ctx.fillStyle = "rgba(248, 250, 252, 0.55)";
    ctx.textAlign = "right";
    ctx.font = "600 20px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("CONTACT CARD", OLED_W - 44, 59);

    // Owner name
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = "400 76px Zeyada, cursive";
    ctx.fillText(PAGER_CONTACT_CONFIG.name, 46, 152);

    // Mail ID card (upper clickable half)
    ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
    ctx.strokeStyle = "rgba(255, 74, 28, 0.65)";
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, 44, 222, OLED_W - 88, 126, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ff8559";
    ctx.font = "700 18px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("MAIL ID · TAP TO EMAIL", 70, 258);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 30px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(PAGER_CONTACT_CONFIG.email, 70, 306);

    // Phone number card (lower clickable half)
    ctx.fillStyle = "rgba(255, 74, 28, 0.22)";
    ctx.strokeStyle = "#ff4a1c";
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, 44, 376, OLED_W - 88, 134, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffd3c2";
    ctx.font = "700 18px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("PHONE NUMBER · TAP TO CALL", 70, 412);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 44px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(PAGER_CONTACT_CONFIG.phoneDisplay, 70, 466);

    ctx.restore();
  }

  // Subtle diagonal glass glare across OLED
  const glare = ctx.createLinearGradient(0, 0, OLED_W * 0.72, OLED_H * 0.78);
  glare.addColorStop(0, "rgba(255, 255, 255, 0.14)");
  glare.addColorStop(0.45, "rgba(255, 255, 255, 0.03)");
  glare.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = glare;
  ctx.fillRect(0, 0, OLED_W, OLED_H);
}
