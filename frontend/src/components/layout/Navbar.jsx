import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Menu, ChevronDown } from "lucide-react";
import AnnouncementBar from "./AnnouncementBar";
import MobileDrawer from "./MobileDrawer";
import Logo from "../common/Logo";
import Button from "../ui/Button";
import Container from "../ui/Container";
import { mainNavLinks } from "../../data/navigation";
import { useDonationModal } from "../../context/DonationModalContext";

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);
  const navRef = useRef(null);
  const { openDonationModal } = useDonationModal();
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
    setOpenDropdown(null);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (navRef.current && !navRef.current.contains(event.target)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpenDropdown(null);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const isDark = !scrolled;

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <AnnouncementBar />
      <div
        className={`transition-all duration-300 ${
          scrolled
            ? "border-b border-navy-100/80 bg-white/95 shadow-soft backdrop-blur-md"
            : "bg-navy-900/90 backdrop-blur-sm"
        }`}
      >
        <Container>
          <nav
            ref={navRef}
            className="flex h-16 items-center justify-between gap-3 sm:h-[72px] lg:gap-4"
            aria-label="Main navigation"
          >
            <Logo light={isDark} />

            <ul className="hidden items-center gap-0.5 lg:flex xl:gap-1.5">
              {mainNavLinks.map((link) => {
                const isOpen = openDropdown === link.label;
                return link.children ? (
                  <li key={link.label} className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => setOpenDropdown((prev) => (prev === link.label ? null : link.label))}
                      aria-expanded={isOpen}
                      aria-haspopup="true"
                      className={`flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13.5px] font-semibold transition-colors xl:px-3 xl:text-sm ${
                        isOpen
                          ? "text-orange-500"
                          : isDark
                          ? "text-white/90 hover:text-orange-300"
                          : "text-navy-700 hover:text-orange-600"
                      }`}
                    >
                      {link.label}
                      <ChevronDown
                        size={14}
                        className={`shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
                      />
                    </button>
                    {isOpen && (
                      <div className="absolute left-0 top-full mt-2 w-60 overflow-hidden rounded-xl border border-navy-100 bg-white py-2 shadow-lifted">
                        {link.children.map((child) => (
                          <NavLink
                            key={child.path}
                            to={child.path}
                            className={({ isActive }) =>
                              `block whitespace-nowrap px-4 py-2.5 text-sm font-medium transition-colors ${
                                isActive
                                  ? "bg-orange-50 text-orange-600"
                                  : "text-navy-700 hover:bg-navy-50 hover:text-navy-900"
                              }`
                            }
                          >
                            {child.label}
                          </NavLink>
                        ))}
                      </div>
                    )}
                  </li>
                ) : (
                  <li key={link.path} className="shrink-0">
                    <NavLink
                      to={link.path}
                      end={link.path === "/"}
                      className={({ isActive }) =>
                        `block whitespace-nowrap rounded-lg px-2.5 py-2 text-[13.5px] font-semibold transition-colors xl:px-3 xl:text-sm ${
                          isActive
                            ? "text-orange-500"
                            : isDark
                            ? "text-white/90 hover:text-orange-300"
                            : "text-navy-700 hover:text-orange-600"
                        }`
                      }
                    >
                      {link.label}
                    </NavLink>
                  </li>
                );
              })}
            </ul>

            <div className="flex shrink-0 items-center gap-2">
              <div className="hidden sm:block">
                <Button
                  size="sm"
                  onClick={openDonationModal}
                  className="whitespace-nowrap px-4 py-2.5 text-sm font-bold xl:px-5"
                >
                  Donate Now
                </Button>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open menu"
                className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors lg:hidden ${
                  isDark
                    ? "text-white hover:bg-white/10"
                    : "text-navy-800 hover:bg-navy-100"
                }`}
              >
                <Menu size={24} />
              </button>
            </div>
          </nav>
        </Container>
      </div>

      <MobileDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </header>
  );
}
