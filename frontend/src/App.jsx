import { lazy, Suspense } from "react";
import { Navigate, Routes, Route } from "react-router-dom";
import Layout from "./components/layout/Layout";
import Loader from "./components/ui/Loader";
import { AdminAuthProvider } from "./admin/auth/AdminAuthContext";
import AdminProtectedRoute from "./admin/auth/AdminProtectedRoute";

const Home = lazy(() => import("./pages/Home"));
const About = lazy(() => import("./pages/About"));
const Programs = lazy(() => import("./pages/Programs"));
const ProgramDetails = lazy(() => import("./pages/ProgramDetails"));
const Education = lazy(() => import("./pages/Education"));
const Healthcare = lazy(() => import("./pages/Healthcare"));
const WomenEmpowerment = lazy(() => import("./pages/WomenEmpowerment"));
const FoodRelief = lazy(() => import("./pages/FoodRelief"));
const RuralDevelopment = lazy(() => import("./pages/RuralDevelopment"));
const Gallery = lazy(() => import("./pages/Gallery"));
const Events = lazy(() => import("./pages/Events"));
const EventDetails = lazy(() => import("./pages/EventDetails"));
const OurTeam = lazy(() => import("./pages/OurTeam"));
const Donate = lazy(() => import("./pages/Donate"));
const Transparency = lazy(() => import("./pages/Transparency"));
const Contact = lazy(() => import("./pages/Contact"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const Terms = lazy(() => import("./pages/Terms"));
const NotFound = lazy(() => import("./pages/NotFound"));
const AdminLayout = lazy(() => import("./admin/AdminLayout"));
const AdminLogin = lazy(() => import("./admin/AdminLogin"));
const AdminDashboard = lazy(() => import("./admin/AdminDashboard"));
const AdminDonations = lazy(() => import("./admin/AdminDonations"));
const AdminDonors = lazy(() => import("./admin/AdminDonors"));
const AdminGallery = lazy(() => import("./admin/AdminGallery"));
const AdminContent = lazy(() => import("./admin/AdminContent"));
const AdminProfile = lazy(() => import("./admin/AdminProfile"));
const AdminCampaigns = lazy(() => import("./admin/AdminCampaigns"));
const AdminEvents = lazy(() => import("./admin/AdminEvents"));
const AdminPrograms = lazy(() => import("./admin/AdminPrograms"));
const AdminEnquiries = lazy(() => import("./admin/AdminEnquiries"));
const AdminReports = lazy(() => import("./admin/AdminReports"));
const AdminSettings = lazy(() => import("./admin/AdminSettings"));
const AdminActivityLogs = lazy(() => import("./admin/AdminActivityLogs"));
const AdminDonationDetails = lazy(() => import("./admin/AdminDonationDetails"));
const AdminDonorDetails = lazy(() => import("./admin/AdminDonorDetails"));
const AdminNotFound = lazy(() => import("./admin/AdminNotFound"));
const AdminReceipts = lazy(() => import("./admin/AdminReceipts"));
const AdminIdCards = lazy(() => import("./admin/AdminIdCards"));
const AdminAppointments = lazy(() => import("./admin/AdminAppointments"));
const AdminExpenses = lazy(() => import("./admin/AdminExpenses"));
const IdCards = lazy(() => import("./pages/IdCards"));
const Appointments = lazy(() => import("./pages/Appointments"));
const Camps = lazy(() => import("./pages/Camps"));

export default function App() {
  return (
    <AdminAuthProvider><Suspense fallback={<Loader fullScreen label="Loading page" />}>
      <Routes>
        <Route path="/admin" element={<Navigate to="/admin/login" replace />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route element={<AdminProtectedRoute />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="donations" element={<AdminDonations />} />
          <Route path="receipts" element={<AdminReceipts />} />
          <Route path="donations/:id" element={<AdminDonationDetails />} />
          <Route path="donors" element={<AdminDonors />} />
          <Route path="donors/:id" element={<AdminDonorDetails />} />
          <Route path="campaigns" element={<AdminCampaigns />} />
          <Route path="gallery" element={<AdminGallery />} />
          <Route path="id-cards" element={<AdminIdCards />} />
          <Route path="appointments" element={<AdminAppointments />} />
          <Route path="expenses" element={<AdminExpenses />} />
          <Route path="content" element={<AdminContent />} />
          <Route path="events" element={<AdminEvents />} />
          <Route path="programs" element={<AdminPrograms />} />
          <Route path="enquiries" element={<AdminEnquiries />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="profile" element={<AdminProfile />} />
          <Route path="activity-logs" element={<AdminActivityLogs />} />
          <Route path="*" element={<AdminNotFound />} />
        </Route>
        </Route>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/programs" element={<Programs />} />
          <Route path="/programs/:slug" element={<ProgramDetails />} />
          <Route path="/education" element={<Education />} />
          <Route path="/healthcare" element={<Healthcare />} />
          <Route path="/women-empowerment" element={<WomenEmpowerment />} />
          <Route path="/food-relief" element={<FoodRelief />} />
          <Route path="/rural-development" element={<RuralDevelopment />} />
          <Route path="/gallery" element={<Gallery />} />
          <Route path="/id-cards" element={<IdCards />} />
          <Route path="/appointments" element={<Appointments />} />
          <Route path="/camps" element={<Camps />} />
          <Route path="/events" element={<Events />} />
          <Route path="/events/:slug" element={<EventDetails />} />
          <Route path="/team" element={<OurTeam />} />
          <Route path="/donate" element={<Donate />} />
          <Route path="/transparency" element={<Transparency />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense></AdminAuthProvider>
  );
}
