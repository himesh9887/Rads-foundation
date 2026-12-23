import { AlertTriangle, CheckCircle2, Download, FileDown, Info, MessageCircle, Smartphone } from "lucide-react";
import { PAYMENT_STATUS } from "../../utils/payment";
import { donationService } from "../../services/donationService";
import { downloadReceiptSlipPng } from "../../utils/receiptSlipDownload";

const STATUS_CONTENT = {
  [PAYMENT_STATUS.APP_OPENED]: {
    icon: Smartphone,
    tone: "border-orange-200 bg-orange-50 text-orange-800",
    title: "Payment process initiated",
    message:
      "Your UPI app should have opened to complete the payment. Final confirmation of your donation requires payment verification.",
  },
  [PAYMENT_STATUS.FALLBACK_NO_APP]: {
    icon: Info,
    tone: "border-navy-200 bg-navy-50 text-navy-800",
    title: "Couldn't open a UPI app automatically",
    message:
      "This can happen on desktop browsers or devices without a UPI app installed. Please open this page on a mobile device.",
  },
  [PAYMENT_STATUS.ERROR]: {
    icon: AlertTriangle,
    tone: "border-red-200 bg-red-50 text-red-800",
    title: "Something went wrong",
    message: "We couldn't start the payment process. Please try again.",
  },
  [PAYMENT_STATUS.INVALID]: {
    icon: AlertTriangle,
    tone: "border-red-200 bg-red-50 text-red-800",
    title: "Please check the highlighted fields",
    message: "Fix the errors above before continuing to payment.",
  },
  [PAYMENT_STATUS.SUCCESS]: {
    icon: CheckCircle2,
    tone: "border-emerald-300 bg-emerald-50 text-emerald-900",
    title: "Payment successful — Receipt ready!",
    message: "Your donation has been verified. Download your official slip or PDF receipt below.",
  },
  [PAYMENT_STATUS.CANCELLED]: {
    icon: Info,
    tone: "border-navy-200 bg-navy-50 text-navy-800",
    title: "Payment cancelled",
    message: "No payment was completed.",
  },
};

export default function DonationStatusBanner({ status, receipt }) {
  const content = STATUS_CONTENT[status];
  if (!content) return null;

  const Icon = content.icon;
  const pdfUrl =
    status === PAYMENT_STATUS.SUCCESS && receipt?.receiptId
      ? donationService.receiptDownloadUrl(receipt.receiptId, receipt.downloadToken)
      : "";
  const fullPdfUrl =
    pdfUrl && pdfUrl.startsWith("/") ? `${window.location.origin}${pdfUrl}` : pdfUrl;
  const amountDisplay = receipt?.amount
    ? `INR ${(Number(receipt.amount) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
    : "";
  const whatsappText = receipt?.receiptNumber
    ? `Thank you for donating to RADS Foundation!\nReceipt No: ${receipt.receiptNumber}\nAmount: ${amountDisplay}\nPayment ID: ${receipt.paymentId || "-"}\nDownload PDF: ${fullPdfUrl}`
    : "";

  return (
    <div role="status" className={`rounded-2xl border-2 p-4 sm:p-5 ${content.tone}`}>
      <div className="flex gap-3">
        <Icon size={21} className="mt-0.5 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold">{content.title}</p>
          <p className="mt-0.5 text-sm leading-relaxed">{content.message}</p>
        </div>
      </div>

      {status === PAYMENT_STATUS.SUCCESS && receipt?.receiptId && (
        <div className="mt-4 space-y-3 border-t border-emerald-200 pt-4">
          <div className="grid gap-1.5 rounded-xl bg-white/80 p-3 text-xs text-navy-800 sm:grid-cols-2">
            <p><strong>Receipt No:</strong> <span className="font-mono">{receipt.receiptNumber}</span></p>
            <p><strong>Amount:</strong> {amountDisplay}</p>
            <p><strong>Payment ID:</strong> <span className="font-mono">{receipt.paymentId}</span></p>
            {receipt.donorName && <p><strong>Donor:</strong> {receipt.donorName}</p>}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadReceiptSlipPng(receipt)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
            >
              <Download size={14} /> Download Slip (PNG)
            </button>
            <a
              href={pdfUrl}
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-navy-800"
            >
              <FileDown size={14} /> Download PDF Receipt
            </a>
            <a
              href={`https://wa.me/${receipt.donorMobile ? `91${String(receipt.donorMobile).replace(/\D/g, "").slice(-10)}` : ""}?text=${encodeURIComponent(whatsappText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400 bg-white px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <MessageCircle size={14} /> Send on WhatsApp
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
