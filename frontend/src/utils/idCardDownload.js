import { CONTACT, FOUNDATION } from "./constants";

/**
 * Resizes and compresses a user-selected image file to a clean square/portrait
 * JPEG data URL so it works reliably on Render/Neon even without Cloudinary.
 */
export function compressImageFileToDataUrl(file, { maxSize = 512, quality = 0.82 } = {}) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    if (/^https?:\/\//i.test(src) && !src.startsWith(window.location.origin)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function formatCardDate(value) {
  if (!value) return "—";
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function drawTricolorBar(ctx, y, h, W) {
  ctx.fillStyle = "#F48220";
  ctx.fillRect(0, y, W / 3, h);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(W / 3, y, W / 3, h);
  ctx.fillStyle = "#138808";
  ctx.fillRect((W / 3) * 2, y, W / 3 + 2, h);
}

function drawBarcode(ctx, value, x, y, width, height) {
  const str = String(value || "RADS-2026-0001");
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  const bars = [];
  let totalUnits = 0;
  for (let i = 0; i < 30; i += 1) {
    hash = Math.imul(hash ^ (hash >>> 13), 1274126177) >>> 0;
    const u = (hash % 3) + 1;
    const draw = i === 0 || i === 1 || i === 28 || i === 29 || ((hash >>> 4) % 2 === 0);
    bars.push({ u, draw });
    totalUnits += u + 1.5;
  }
  const unit = width / totalUnits;
  let cx = x;
  ctx.fillStyle = "#0B2545";
  for (const bar of bars) {
    if (bar.draw) {
      ctx.fillRect(cx, y, bar.u * unit, height);
    }
    cx += (bar.u + 1.5) * unit;
  }
}

function getInitials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "ID";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Renders the official RADS ID Card onto a high-resolution CR80 Canvas (1050 × 1666 px)
 * and triggers a crisp PNG download.
 */
export async function downloadIdCardPng(card, side = "front") {
  await document.fonts?.ready?.catch(() => {});

  const W = 1050;
  const H = 1666;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const fullName = String(card.fullName || "Member Name").trim();
  const phone = String(card.phone || "").trim() || "+91 XXXXX XXXXX";
  const address = String(card.address || "").trim() || "—";
  const memberType = String(card.memberType || "Volunteer").trim().toUpperCase();
  const designation = String(card.designation || "Member").trim();
  const experienceYears = String(card.experienceYears || "").trim();
  const workDetails = String(card.workDetails || "").trim();
  const joiningDate = String(card.joiningDate || "").trim();
  const bloodGroup = String(card.bloodGroup || "").trim();
  const cardNumber = String(card.cardNumber || `RADS-${new Date().getFullYear()}-0001`).trim();
  const issueDate = card.issueDate || new Date().toISOString().slice(0, 10);
  const validUntil = card.validUntil || "";

  const [logoImg, photoImg] = await Promise.all([
    loadImage("/logo.png"),
    loadImage(card.photoUrl || card.media?.secureUrl || ""),
  ]);

  // Outer card clip
  roundRect(ctx, 0, 0, W, H, 64);
  ctx.save();
  ctx.clip();

  // White base
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);

  drawTricolorBar(ctx, 0, 22, W);

  if (side === "back") {
    const grad = ctx.createLinearGradient(0, 22, W, 440);
    grad.addColorStop(0, "#0B2545");
    grad.addColorStop(0.55, "#10325C");
    grad.addColorStop(1, "#0A1F3B");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 22, W, 410);

    // Lanyard slot
    roundRect(ctx, W / 2 - 80, 56, 160, 28, 14);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 3;
    ctx.stroke();

    if (logoImg) {
      ctx.drawImage(logoImg, W / 2 - 90, 108, 180, 180);
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 36px 'Plus Jakarta Sans', Inter, sans-serif";
    ctx.fillText(FOUNDATION.name.toUpperCase(), W / 2, 344);

    ctx.fillStyle = "#FCD34D";
    ctx.font = "700 28px 'Noto Sans Devanagari', Inter, sans-serif";
    ctx.fillText(FOUNDATION.hindiTagline, W / 2, 392);

    // Registration box
    roundRect(ctx, 90, 486, W - 180, 128, 28);
    ctx.fillStyle = "#FFF7ED";
    ctx.fill();
    ctx.strokeStyle = "#FDBA74";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#C2410C";
    ctx.font = "800 24px Inter, sans-serif";
    ctx.fillText("REGISTRATION NUMBER", W / 2, 534);
    ctx.fillStyle = "#0B2545";
    ctx.font = "800 34px monospace";
    ctx.fillText(FOUNDATION.registrationNo, W / 2, 586);

    // Role & Work summary on back
    let yCursor = 668;
    if (workDetails || experienceYears || joiningDate) {
      roundRect(ctx, 90, yCursor, W - 180, 174, 24);
      ctx.fillStyle = "#ECFDF5";
      ctx.fill();
      ctx.strokeStyle = "#A7F3D0";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "#047857";
      ctx.font = "800 22px Inter, sans-serif";
      ctx.fillText("MEMBER ROLE & WORK", 122, yCursor + 40);

      ctx.fillStyle = "#0B2545";
      ctx.font = "800 28px Inter, sans-serif";
      const roleHeader = `${memberType}  •  ${designation}${experienceYears ? `  •  ${experienceYears}` : ""}`;
      ctx.fillText(roleHeader, 122, yCursor + 82);

      if (workDetails) {
        ctx.fillStyle = "#1E293B";
        ctx.font = "600 24px 'Noto Sans Devanagari', Inter, sans-serif";
        const wl = wrapText(ctx, workDetails, W - 244, 2);
        let wy = yCursor + 120;
        for (const ln of wl) {
          ctx.fillText(ln, 122, wy);
          wy += 32;
        }
      }
      yCursor += 206;
    }

    // Terms
    ctx.textAlign = "left";
    ctx.fillStyle = "#64748B";
    ctx.font = "800 26px Inter, sans-serif";
    ctx.fillText("TERMS & VERIFICATION", 96, yCursor + 24);

    const bullets = [
      "Official property of Rural Area Development Society (RADS).",
      "Non-transferable and valid only during active membership / volunteering period.",
      "If found, please return to the registered office or contact the helpline below.",
    ];
    ctx.font = "600 26px Inter, sans-serif";
    let by = yCursor + 72;
    for (const b of bullets) {
      ctx.fillStyle = "#F48220";
      ctx.beginPath();
      ctx.arc(106, by - 9, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1E293B";
      const lines = wrapText(ctx, b, W - 230, 2);
      for (const ln of lines) {
        ctx.fillText(ln, 130, by);
        by += 35;
      }
      by += 14;
    }

    // Dates box
    roundRect(ctx, 90, 1000, W - 180, 132, 26);
    ctx.fillStyle = "#F1F5F9";
    ctx.fill();
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#64748B";
    ctx.font = "700 24px Inter, sans-serif";
    ctx.fillText("ISSUED ON", 136, 1048);
    ctx.fillText("VALID THRU", W / 2 + 40, 1048);
    ctx.fillStyle = "#0B2545";
    ctx.font = "800 32px Inter, sans-serif";
    ctx.fillText(formatCardDate(issueDate), 136, 1098);
    ctx.fillText(validUntil ? formatCardDate(validUntil) : "Lifetime", W / 2 + 40, 1098);

    // Office address
    ctx.fillStyle = "#64748B";
    ctx.font = "800 25px Inter, sans-serif";
    ctx.fillText("REGISTERED OFFICE", 96, 1200);
    ctx.fillStyle = "#1E293B";
    ctx.font = "600 27px Inter, sans-serif";
    const addrLines = wrapText(ctx, CONTACT.address, W - 190, 3);
    let ay = 1244;
    for (const ln of addrLines) {
      ctx.fillText(ln, 96, ay);
      ay += 38;
    }
    ctx.fillStyle = "#0B2545";
    ctx.font = "700 28px Inter, sans-serif";
    ctx.fillText(`${CONTACT.phone}  /  ${CONTACT.secondaryPhone}`, 96, ay + 16);
    ctx.fillText(CONTACT.email, 96, ay + 58);

    // Barcode
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(90, 1432);
    ctx.lineTo(W - 90, 1432);
    ctx.stroke();

    drawBarcode(ctx, cardNumber, W / 2 - 220, 1456, 440, 70);
    ctx.textAlign = "center";
    ctx.fillStyle = "#0B2545";
    ctx.font = "800 30px monospace";
    ctx.fillText(cardNumber, W / 2, 1564);

    // Footer
    ctx.fillStyle = "#0B2545";
    ctx.fillRect(0, H - 80, W, 62);
    ctx.fillStyle = "#FCD34D";
    ctx.font = "700 28px Inter, sans-serif";
    ctx.fillText("radsfoundation.com/id-cards", W / 2, H - 39);
    drawTricolorBar(ctx, H - 18, 18, W);
  } else {
    // FRONT SIDE
    const grad = ctx.createLinearGradient(0, 22, W, 460);
    grad.addColorStop(0, "#0B2545");
    grad.addColorStop(0.5, "#113666");
    grad.addColorStop(1, "#0A1F3B");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 22, W, 470);

    // Lanyard slot
    roundRect(ctx, W / 2 - 80, 56, 160, 28, 14);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Header Logo + Title
    if (logoImg) {
      ctx.drawImage(logoImg, 130, 118, 156, 156);
    }
    ctx.textAlign = "left";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 40px 'Plus Jakarta Sans', Inter, sans-serif";
    ctx.fillText("RURAL AREA", 316, 174);
    ctx.fillText("DEVELOPMENT SOCIETY", 316, 222);

    ctx.fillStyle = "#FCD34D";
    ctx.font = "700 30px 'Noto Sans Devanagari', Inter, sans-serif";
    ctx.fillText(FOUNDATION.hindiTagline, 316, 268);

    // Reg Pill
    const regLabel = `REG: ${FOUNDATION.registrationNo}`;
    ctx.font = "700 24px Inter, sans-serif";
    const regW = ctx.measureText(regLabel).width + 64;
    roundRect(ctx, W / 2 - regW / 2, 304, regW, 48, 24);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fill();
    ctx.strokeStyle = "rgba(252,211,77,0.45)";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "#FDE68A";
    ctx.fillText(regLabel, W / 2, 336);

    // Wave divider into white body
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.moveTo(0, 444);
    ctx.bezierCurveTo(260, 520, 780, 380, W, 452);
    ctx.lineTo(W, 520);
    ctx.lineTo(0, 520);
    ctx.closePath();
    ctx.fill();

    // Photo ring + portrait
    const cx = W / 2;
    const cy = 532;
    const ringR = 166;
    const ringGrad = ctx.createLinearGradient(cx - ringR, cy + ringR, cx + ringR, cy - ringR);
    ringGrad.addColorStop(0, "#F48220");
    ringGrad.addColorStop(0.5, "#FCD34D");
    ringGrad.addColorStop(1, "#138808");

    ctx.save();
    ctx.shadowColor = "rgba(11,37,69,0.22)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.fillStyle = ringGrad;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, 152, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 142, 0, Math.PI * 2);
    ctx.clip();
    if (photoImg) {
      // Object-fit: cover centered/top
      const iw = photoImg.width;
      const ih = photoImg.height;
      const size = 284;
      const scale = Math.max(size / iw, size / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = cx - dw / 2;
      const dy = cy - size / 2 - (dh - size) * 0.15;
      ctx.drawImage(photoImg, dx, dy, dw, dh);
    } else {
      ctx.fillStyle = "#E2E8F0";
      ctx.fillRect(cx - 142, cy - 142, 284, 284);
      ctx.fillStyle = "#0B2545";
      ctx.font = "800 84px 'Plus Jakarta Sans', Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(getInitials(fullName), cx, cy + 28);
    }
    ctx.restore();

    // Member Type Pill + Experience Pill
    const badgeLabel = experienceYears ? `${memberType}  •  ${experienceYears.toUpperCase()}` : memberType;
    ctx.font = "800 24px Inter, sans-serif";
    const desW = ctx.measureText(badgeLabel).width + 72;
    roundRect(ctx, W / 2 - desW / 2, 722, desW, 50, 25);
    ctx.fillStyle = "#ECFDF5";
    ctx.fill();
    ctx.strokeStyle = "#A7F3D0";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "#047857";
    ctx.fillText(badgeLabel, W / 2, 755);

    // Full Name
    ctx.fillStyle = "#0B2545";
    const nameSize = fullName.length > 22 ? 46 : fullName.length > 16 ? 54 : 62;
    ctx.font = `800 ${nameSize}px 'Plus Jakarta Sans', 'Noto Sans Devanagari', Inter, sans-serif`;
    const nameLines = wrapText(ctx, fullName, W - 140, 1);
    let ny = 838;
    for (const ln of nameLines) {
      ctx.fillText(ln, W / 2, ny);
      ny += nameSize + 4;
    }
    // Position / Designation subtitle
    ctx.fillStyle = "#EA580C";
    ctx.font = "800 28px Inter, sans-serif";
    ctx.fillText(designation, W / 2, ny - 14);
    ny += 18;

    // Details card box
    const boxTop = Math.max(914, ny + 10);
    const boxH = 440;
    roundRect(ctx, 76, boxTop, W - 152, boxH, 36);
    ctx.fillStyle = "#F8FAFC";
    ctx.fill();
    ctx.strokeStyle = "#CBD5E1";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#64748B";
    ctx.font = "700 25px Inter, sans-serif";
    ctx.fillText("ID CARD NO", 120, boxTop + 62);
    ctx.textAlign = "right";
    ctx.fillStyle = "#0B2545";
    ctx.font = "800 34px monospace";
    ctx.fillText(cardNumber, W - 120, boxTop + 64);

    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(120, boxTop + 92);
    ctx.lineTo(W - 120, boxTop + 92);
    ctx.stroke();

    // Contact row
    ctx.textAlign = "left";
    ctx.fillStyle = "#64748B";
    ctx.font = "700 22px Inter, sans-serif";
    ctx.fillText("CONTACT NUMBER", 120, boxTop + 136);
    ctx.fillStyle = "#0F172A";
    ctx.font = "800 34px Inter, sans-serif";
    ctx.fillText(phone, 120, boxTop + 178);

    if (bloodGroup) {
      const bgText = `BLOOD: ${bloodGroup}`;
      ctx.font = "800 24px Inter, sans-serif";
      const bgW = ctx.measureText(bgText).width + 44;
      roundRect(ctx, W - 120 - bgW, boxTop + 132, bgW, 52, 16);
      ctx.fillStyle = "#FEF2F2";
      ctx.fill();
      ctx.strokeStyle = "#FECACA";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillStyle = "#B91C1C";
      ctx.fillText(bgText, W - 120 - bgW / 2, boxTop + 166);
    }

    // Address row
    ctx.textAlign = "left";
    ctx.fillStyle = "#64748B";
    ctx.font = "700 22px Inter, sans-serif";
    ctx.fillText("ADDRESS", 120, boxTop + 234);
    ctx.fillStyle = "#1E293B";
    ctx.font = "600 29px 'Noto Sans Devanagari', Inter, sans-serif";
    const addrLines = wrapText(ctx, address, W - 240, 3);
    let ay = boxTop + 276;
    for (const ln of addrLines) {
      ctx.fillText(ln, 120, ay);
      ay += 38;
    }

    if (validUntil) {
      ctx.fillStyle = "#64748B";
      ctx.font = "700 22px Inter, sans-serif";
      ctx.fillText("VALID THRU", 120, boxTop + 402);
      ctx.fillStyle = "#0B2545";
      ctx.font = "800 28px Inter, sans-serif";
      ctx.fillText(formatCardDate(validUntil), 290, boxTop + 402);
    }

    // Bottom barcode & signature
    drawBarcode(ctx, cardNumber, 96, 1418, 290, 58);
    ctx.textAlign = "left";
    ctx.fillStyle = "#047857";
    ctx.font = "800 22px Inter, sans-serif";
    ctx.fillText("VERIFIED IDENTITY", 96, 1510);

    ctx.strokeStyle = "#94A3B8";
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W - 350, 1474);
    ctx.lineTo(W - 96, 1474);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = "right";
    ctx.fillStyle = "#475569";
    ctx.font = "700 22px Inter, sans-serif";
    ctx.fillText("AUTHORIZED SIGNATORY", W - 96, 1510);

    // Footer bar
    ctx.fillStyle = "#0B2545";
    ctx.fillRect(0, H - 80, W, 62);
    ctx.textAlign = "left";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 27px Inter, sans-serif";
    ctx.fillText(CONTACT.phone, 56, H - 39);
    ctx.textAlign = "right";
    ctx.fillStyle = "#FCD34D";
    ctx.fillText("radsfoundation.com", W - 56, H - 39);
    drawTricolorBar(ctx, H - 18, 18, W);
  }

  ctx.restore();

  // Soft outer border
  roundRect(ctx, 2, 2, W - 4, H - 4, 62);
  ctx.strokeStyle = "rgba(11,37,69,0.16)";
  ctx.lineWidth = 4;
  ctx.stroke();

  const safeSlug = cardNumber.replace(/[^a-zA-Z0-9_-]+/g, "-");
  const filename = `RADS-ID-${safeSlug}-${side}.png`;
  const dataUrl = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
