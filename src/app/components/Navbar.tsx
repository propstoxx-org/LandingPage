"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { getPublicAssetPath } from "../lib/publicAssetPath";
import {
  AUTH_CHANGE_EVENT,
  AUTH_SESSION_EXPIRED_EVENT,
  notifyAuthChanged,
} from "../lib/authEvents";
import { clearAuthToken } from "../lib/authStorage";
import LoginModal from "./LoginModal";
import "./Navbar.css";
/* -------------------- External stores (auth + scroll) -------------------- */

function subscribeToAuthChanges(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(AUTH_CHANGE_EVENT, callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(AUTH_CHANGE_EVENT, callback);
  };
}

function getAuthSnapshot() {
  return Boolean(window.localStorage.getItem("token"));
}

function getServerAuthSnapshot() {
  return false;
}

function subscribeToScroll(callback: () => void) {
  window.addEventListener("scroll", callback, { passive: true });
  return () => window.removeEventListener("scroll", callback);
}

function getScrollSnapshot() {
  return window.scrollY > 4;
}

function getServerScrollSnapshot() {
  return false;
}

/* -------------------- Data -------------------- */

const NAV_LINKS = [
  { name: "Featured Projects", path: "/FeaturedProjects" },
  { name: "New Launches", path: "/NewLaunches" },
  { name: "How it's different", path: "/Different" },
  { name: "A clearer view", path: "/View" },
  { name: "About Us", path: "/AboutUs" },
  { name: "Constact Us", path: "ConstactUs" },
];

const DESKTOP_QUERY = "(min-width: 961px)";

/* -------------------- Icons -------------------- */

function ShieldIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg className="nav-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

/* -------------------- Component -------------------- */

const Navbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const isLoggedIn = useSyncExternalStore(
    subscribeToAuthChanges,
    getAuthSnapshot,
    getServerAuthSnapshot
  );

  const scrolled = useSyncExternalStore(
    subscribeToScroll,
    getScrollSnapshot,
    getServerScrollSnapshot
  );

  useEffect(() => {
    const handleSessionExpired = () => {
      clearAuthToken();
      notifyAuthChanged();
      setMenuOpen(false);
      setShowLogin(true);
    };

    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () =>
      window.removeEventListener(
        AUTH_SESSION_EXPIRED_EVENT,
        handleSessionExpired
      );
  }, []);

  /* Mobile menu: lock page scroll, close on Escape or when resized to desktop */
  useEffect(() => {
    if (!menuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    const media = window.matchMedia(DESKTOP_QUERY);
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMenuOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    media.addEventListener("change", onChange);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      media.removeEventListener("change", onChange);
    };
  }, [menuOpen]);

  const handleLogout = () => {
    clearAuthToken();
    notifyAuthChanged();
    setMenuOpen(false);
    router.push("/");
  };

  const handleAuthClick = () => {
    if (isLoggedIn) {
      handleLogout();
    } else {
      setMenuOpen(false);
      setShowLogin(true);
    }
  };

  const isActive = (path: string) =>
    pathname === path || pathname.startsWith(`${path}/`);

  return (
    <>
      {/* Main navbar */}
      <nav
        className={`navbar ${scrolled ? "is-scrolled" : ""}`}
        aria-label="Main"
      >
        <div className="navbar-inner">
          <Link href="/" className="logo" onClick={() => setMenuOpen(false)}>
            <span className="logo-mark">
              <Image
                src={getPublicAssetPath("/images/Propstoxx.png")}
                alt="Propstoxx Advisors"
                width={500}
                height={500}
              
                priority
              />
            </span>
            
          </Link>

          {/* Links (desktop row / mobile drawer) */}
          <div
            id="primary-menu"
            className={`nav-links ${menuOpen ? "active" : ""}`}
          >
            <ul>
              {NAV_LINKS.map((link) => (
                <li key={link.path}>
                  <Link
                    href={link.path}
                    className={isActive(link.path) ? "active-link" : ""}
                    aria-current={isActive(link.path) ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                  >
                    {link.name}
                    <ChevronRight />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Actions */}
          <div className="nav-actions">
            <Link href="/propertySearch" className="btn btn-outline get-app-btn">
              Get App
            </Link>

            <button
              className={`btn auth-btn ${isLoggedIn ? "btn-ghost" : "btn-primary"}`}
              type="button"
              onClick={handleAuthClick}
            >
              {isLoggedIn ? "Logout" : "Login"}
            </button>

            <button
              className={`menu-btn ${menuOpen ? "open" : ""}`}
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="primary-menu"
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>
      </nav>

      {/* Dim page behind the mobile menu */}
      <div
        className={`nav-backdrop ${menuOpen ? "show" : ""}`}
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
      />

      <LoginModal
        isOpen={showLogin}
        onClose={() => setShowLogin(false)}
        onLoginSuccess={() => {
          notifyAuthChanged();
          setShowLogin(false);
          setMenuOpen(false);
          router.push("/");
        }}
      />
    </>
  );
};

export default Navbar;