import { CONTACT, FOUNDATION } from "./constants";

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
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

/**
 * Draws an official RADS Donation Receipt / Payment Slip PNG (1080 × 1380 px)
 * and downloads it instantly right after payment verification.
 */
export async function downloadReceiptSlipPng(receipt) {
  await document.fonts?.ready?.catch(() => {});
  const W = 1080;
  const H = 1380;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const logo = await loadImage("/logo.png");
  const amountInr = (Number(receipt.amount || 0) / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const dateStr = receipt.createdAt
    ? new Date(receipt.createdAt).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : new Date().toLocaleString("en-IN");

  // Outer card
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);

  // Tricolor top ribbon
  ctx.fillStyle = "#F48220";
  ctx.fillRect(0, 0, W / 3, 20);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(W / 3, 0, W / 3, 20);
  ctx.fillStyle = "#138808";
  ctx.fillRect((W / 3) * 2, 0, W / 3 + 2, 20);

  // Navy header
  const grad = ctx.createLinearGradient(0, 20, W, 320);
  grad.addColorStop(0, "#0B2545");
  grad.addColorStop(1, "#123A6B");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 20, W, 270);

  if (logo) ctx.drawImage(logo, 76, 62, 166, 166);
  ctx.textAlign = "left";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 40px 'Plus Jakarta Sans', Inter, sans-serif";
  ctx.fillText(FOUNDATION.name.toUpperCase(), 272, 118);
  ctx.fillStyle = "#FCD34D";
  ctx.font = "700 28px 'Noto Sans Devanagari', Inter, sans-serif";
  ctx.fillText(FOUNDATION.hindiTagline, 272, 162);
  ctx.fillStyle = "#CBD5E1";
  ctx.font = "700 22px Inter, sans-serif";
  ctx.fillText(`REG: ${FOUNDATION.registrationNo}`, 272, 204);

  // Title banner
  roundRect(ctx, 76, 326, W - 152, 92, 22);
  ctx.fillStyle = "#ECFDF5";
  ctx.fill();
  ctx.strokeStyle = "#A7F3D0";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#047857";
  ctx.font = "800 32px 'Plus Jakarta Sans', Inter, sans-serif";
  ctx.fillText("OFFICIAL DONATION RECEIPT / PAYMENT SLIP", W / 2, 384);

  // Amount highlight box
  roundRect(ctx, 76, 456, W - 152, 172, 28);
  ctx.fillStyle = "#FFF7ED";
  ctx.fill();
  ctx.strokeStyle = "#FDBA74";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#C2410C";
  ctx.font = "700 24px Inter, sans-serif";
  ctx.fillText("AMOUNT RECEIVED", W / 2, 512);
  ctx.fillStyle = "#0B2545";
  ctx.font = "800 66px 'Plus Jakarta Sans', Inter, sans-serif";
  ctx.fillText(`INR ${amountInr}`, W / 2, 592);

  // Rows
  const rows = [
    ["Receipt Number", receipt.receiptNumber || "—"],
    ["Payment Status", String(receipt.paymentStatus || "CAPTURED").toUpperCase()],
    ["Donor Name", receipt.donorName || "Supporter"],
    ["Mobile Number", receipt.donorMobile || "Not provided"],
    ["Email Address", receipt.donorEmail || "Not provided"],
    ["Payment Method", String(receipt.paymentMethod || "Online").toUpperCase()],
    ["Payment ID", receipt.paymentId || "—"],
    ["Order ID", receipt.orderId || "—"],
    ["Purpose", receipt.purpose || "Donation"],
    ["Date & Time", dateStr],
  ];

  let y = 696;
  ctx.textAlign = "left";
  for (const [label, value] of rows) {
    ctx.fillStyle = "#64748B";
    ctx.font = "700 24px Inter, sans-serif";
    ctx.fillText(label, 96, y);
    ctx.textAlign = "right";
    ctx.fillStyle = "#0F172A";
    ctx.font = "800 25px Inter, sans-serif";
    ctx.fillText(String(value).slice(0, 40), W - 96, y);
    ctx.textAlign = "left";
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(96, y + 18);
    ctx.lineTo(W - 96, y + 18);
    ctx.stroke();
    y += 54;
  }

  // Thank you note
  ctx.textAlign = "center";
  ctx.fillStyle = "#0B2545";
  ctx.font = "700 24px Inter, sans-serif";
  ctx.fillText("Thank you for supporting rural communities across India.", W / 2, 1252);
  ctx.fillStyle = "#64748B";
  ctx.font = "600 19px Inter, sans-serif";
  ctx.fillText("System-generated verified payment receipt. No physical signature required.", W / 2, 1288);

  // Footer
  ctx.fillStyle = "#0B2545";
  ctx.fillRect(0, H - 62, W, 44);
  ctx.fillStyle = "#FCD34D";
  ctx.font = "700 21px Inter, sans-serif";
  ctx.fillText(`${CONTACT.phone}  •  ${CONTACT.email}  •  radsfoundation.com`, W / 2, H - 33);

  ctx.fillStyle = "#F48220";
  ctx.fillRect(0, H - 18, W / 3, 18);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(W / 3, H - 18, W / 3, 18);
  ctx.fillStyle = "#138808";
  ctx.fillRect((W / 3) * 2, H - 18, W / 3 + 2, 18);

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `RADS-Receipt-${receipt.receiptNumber || "slip"}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
