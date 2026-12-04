import { apiRequest, apiUrl } from "./apiClient";

let checkoutPromise;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (!checkoutPromise) checkoutPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js"; script.async = true;
    script.onload = resolve; script.onerror = () => reject(new Error("Secure checkout could not be loaded.")); document.head.appendChild(script);
  });
  return checkoutPromise;
}

export const donationService = {
  async startDonation({ amount, donor }) {
    const order = await apiRequest("/api/payments/create-order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amount, donor }) });
    await loadCheckout();
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (value) => { if (!settled) { settled = true; resolve(value); } };
      const checkout = new window.Razorpay({ key: order.keyId, amount: order.amount, currency: order.currency, order_id: order.orderId, name: "RADS Foundation", description: "Donation", prefill: { name: donor.name, email: donor.email, contact: donor.mobile }, notes: { purpose: "Donation" }, theme: { color: "#f97316" }, handler: async (response) => { try { const receipt = await apiRequest("/api/payments/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(response) }); finish({ status: "success", ...receipt }); } catch (error) { reject(error); } }, modal: { ondismiss: () => finish({ status: "cancelled" }) } });
      checkout.open();
    });
  },
  receiptDownloadUrl(receiptId, downloadToken) { return apiUrl(`/api/receipts/${receiptId}/download?token=${encodeURIComponent(downloadToken)}`); },
};
