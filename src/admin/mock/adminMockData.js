/**
 * FRONTEND PROTOTYPE DATA ONLY.
 * Nothing in this file is fetched from a server or represents a verified
 * donation. Replace this module with authorised API calls in the backend phase.
 */
export const demoAdmin = {
  name: "RADS Administrator",
  email: "admin.demo@radsfoundation.org",
  role: "Demo administrator",
  initials: "RA",
};

export const dashboardMetrics = [
  { label: "Total donations", value: "₹2,48,500", detail: "Prototype total", tone: "orange" },
  { label: "Total donors", value: "186", detail: "Demo donor records", tone: "navy" },
  { label: "Successful", value: "142", detail: "Demo payment status", tone: "green" },
  { label: "Pending", value: "12", detail: "Demo payment status", tone: "amber" },
];

export const monthlyDonationOverview = [
  { month: "Jun", amount: 32 },
  { month: "Jul", amount: 44 },
  { month: "Aug", amount: 38 },
  { month: "Sep", amount: 57 },
  { month: "Oct", amount: 49 },
  { month: "Nov", amount: 68 },
];

export const demoDonations = [
  { id: "demo_pay_001", donor: "Aarav Mehta", email: "aarav@example.test", mobile: "+91 98765 10001", amount: 5000, date: "26 Nov 2026", status: "Successful", transactionId: "demo_rzp_Q3K8A1" },
  { id: "demo_pay_002", donor: "Priya Shah", email: "priya@example.test", mobile: "+91 98765 10002", amount: 2500, date: "25 Nov 2026", status: "Pending", transactionId: "demo_rzp_Q3K8A2" },
  { id: "demo_pay_003", donor: "Kabir Singh", email: "kabir@example.test", mobile: "+91 98765 10003", amount: 1000, date: "24 Nov 2026", status: "Successful", transactionId: "demo_rzp_Q3K8A3" },
  { id: "demo_pay_004", donor: "Ananya Rao", email: "ananya@example.test", mobile: "+91 98765 10004", amount: 750, date: "23 Nov 2026", status: "Failed", transactionId: "demo_rzp_Q3K8A4" },
  { id: "demo_pay_005", donor: "Rohan Kulkarni", email: "rohan@example.test", mobile: "+91 98765 10005", amount: 10000, date: "22 Nov 2026", status: "Successful", transactionId: "demo_rzp_Q3K8A5" },
  { id: "demo_pay_006", donor: "Meera Nair", email: "meera@example.test", mobile: "+91 98765 10006", amount: 1500, date: "21 Nov 2026", status: "Pending", transactionId: "demo_rzp_Q3K8A6" },
];

export const demoDonors = [
  { id: "donor_001", name: "Aarav Mehta", email: "aarav@example.test", mobile: "+91 98765 10001", donations: 3, total: 12500, lastDonation: "26 Nov 2026" },
  { id: "donor_002", name: "Priya Shah", email: "priya@example.test", mobile: "+91 98765 10002", donations: 2, total: 5500, lastDonation: "25 Nov 2026" },
  { id: "donor_003", name: "Kabir Singh", email: "kabir@example.test", mobile: "+91 98765 10003", donations: 1, total: 1000, lastDonation: "24 Nov 2026" },
  { id: "donor_004", name: "Ananya Rao", email: "ananya@example.test", mobile: "+91 98765 10004", donations: 1, total: 750, lastDonation: "23 Nov 2026" },
  { id: "donor_005", name: "Rohan Kulkarni", email: "rohan@example.test", mobile: "+91 98765 10005", donations: 4, total: 24000, lastDonation: "22 Nov 2026" },
];

export const demoGalleryItems = [
  { id: "gallery_001", title: "Education support drive", description: "Demo gallery item — replace with real programme image.", theme: "education" },
  { id: "gallery_002", title: "Community health camp", description: "Demo gallery item — replace with real programme image.", theme: "healthcare" },
  { id: "gallery_003", title: "Food relief distribution", description: "Demo gallery item — replace with real programme image.", theme: "food" },
  { id: "gallery_004", title: "Women’s skill workshop", description: "Demo gallery item — replace with real programme image.", theme: "women" },
];

export const demoContentSections = [
  { id: "home", label: "Homepage", title: "Empower Rural Lives, Through Hope & Support", description: "We are dedicated to helping underprivileged families through education, healthcare, food distribution, women empowerment, and community development programs across rural areas." },
  { id: "about", label: "About Us", title: "Working alongside rural communities since day one", description: "We exist to close the gap between underprivileged rural families and the essential resources they deserve." },
  { id: "mission", label: "Mission & Vision", title: "Build stronger, self-reliant rural communities", description: "Our mission is to create long-term opportunities through education, health, livelihood support and community participation." },
  { id: "contact", label: "Contact details", title: "Community Trust Building, Kolhapur", description: "Demo contact copy only. This will become editable from a secure backend in a later phase." },
];
