
"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import Link from "next/link";
import { getPublicAssetPath } from "../lib/publicAssetPath";
import "./Footer.css";

export default function Footer() {
  const year = useSyncExternalStore(
    () => () => {},
    () => new Date().getFullYear(),
    () => 0
  );

  const router = useRouter();

  const handleOrder = () => {
    router.push("/NewLaunches");
  };

  return (
    <footer className="footer">

      <div className="footer-container">

        {/* Brand Section */}
        <div className="footer-brand">

          <Link href="/" className="logo-mark">
            <Image
              src={getPublicAssetPath("/images/Propstoxx.png")}
              alt="Propstoxx Advisors"
              width={500}
              height={500}
              priority
              className="footer-logo-image"
            />
          </Link>

          <p>
            Discover properties with clarity and confidence.
            Propstoxx helps you explore smarter real estate
            opportunities and make better property decisions.
          </p>

          <button
            className="footer-cta"
            onClick={handleOrder}
          >
            Explore Properties
            <span>↗</span>
          </button>

        </div>

        {/* Explore Links */}
        <div className="footer-column">
          <h3>Explore</h3>

          <Link href="/propertySearch">All Properties</Link>
          <Link href="/propertySearch">Buy Property</Link>
          <Link href="/NewLaunches">New Launches</Link>
          <Link href="/Projects">Projects</Link>
        </div>

        {/* Discover Links */}
        <div className="footer-column">
          <h3>Discover</h3>

          <Link href="/Different">How it&apos;s different</Link>
          <Link href="/View">A clearer view</Link>
          <Link href="/ContactUs">Contact Us</Link>
        </div>

      </div>

      {/* Footer Bottom */}
      <div className="footer-bottom">

        <p>
          © {year || ""} Propstoxx. All rights reserved.
        </p>

        <p className="footer-made">
          Designed for smarter property decisions.
        </p>

      </div>

    </footer>
  );
}
