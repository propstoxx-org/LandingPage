"use client";
import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { getPublicAssetPath } from "../lib/publicAssetPath";
import "./Footer.css";

const columns = [
  {
    title: "Explore",
    links: [
      { label: "All Properties", href: "/propertySearch" },
      { label: "Buy Property", href: "/propertySearch" },
      { label: "New Launches", href: "/NewLaunches" },
      { label: "Projects", href: "/Projects" },
    ],
  },
  {
    title: "Discover",
    links: [
      { label: "How it’s different", href: "/Different" },
      { label: "A clearer view", href: "/View" },
      { label: "Contact Us", href: "/ContactUs" },
    ],
  },
];

export default function Footer() {
  const year = useSyncExternalStore(
    () => () => {},
    () => new Date().getFullYear(),
    () => 0
  );

  return (
    <footer className="footer">
      <div className="footer-container">
        <div className="footer-brand">
          <Link href="/" className="footer-logo">
            <Image
              src={getPublicAssetPath("/images/Propstoxx.png")}
              alt="Propstoxx Advisors"
              width={800}
              height={800}
              className="footer-logo-image"
            />
          </Link>

          <p>
            Discover properties with clarity and confidence. Propstoxx helps
            you explore smarter real estate opportunities and make better
            property decisions.
          </p>

          <Link href="/NewLaunches" className="footer-cta">
            Explore Properties <span aria-hidden="true">↗</span>
          </Link>
        </div>

        {columns.map(({ title, links }) => (
          <nav key={title} className="footer-column" aria-label={title}>
            <h3>{title}</h3>
            <ul>
              {links.map(({ label, href }) => (
                <li key={label}>
                  <Link href={href}>{label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="footer-bottom">
        <p>© {year || ""} Propstoxx. All rights reserved.</p>
        <p>Designed for smarter property decisions.</p>
      </div>
    </footer>
  );
}