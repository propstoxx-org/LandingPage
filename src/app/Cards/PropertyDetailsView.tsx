"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import PropertyCard, { ImageSlider, type Property } from "./PropertyCard";
import { amenties } from "../service/PrpertyServices";
import { NearByProject } from "../service/PrpertyServices";
import NearbyPlaces from "./NearbyPlaces";
import "./PropertyDetailsView.css";
import "./PropertyAmenities.css";
type Props = {
  property: Property;
  images: string[];
  priceText: string;
  place: string;
  favouriteButton?: ReactNode;
  onBack: () => void;
  onEnquire?: (property: Property) => void;
};

const has = (v: unknown) => v !== null && v !== undefined && v !== "" && v !== 0;
// API fields can be plain values or objects such as { name: "Approved" }
const plain = (v: any): string => {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.map(plain).filter(Boolean).join(", ");
  if (typeof v === "object") return plain(v.label ?? v.name ?? v.title ?? v.value ?? v.type ?? Object.values(v));
  return String(v);
};
const text = (v: unknown) => (has(v) ? plain(v) || "Not available" : "Not available");
const webUrl = (u: unknown): u is string => typeof u === "string" && /^https?:\/\//i.test(u);
const cr = (v: unknown) => (Number(v) > 0 ? `₹${(Number(v) / 1e7).toFixed(2)} Cr` : "On request");
const sqft = (a: unknown, z: unknown) => {
  if (!has(a)) return "Not available";
  const from = Number(a).toLocaleString("en-IN");
  return Number(z) > Number(a) ? `${from} – ${Number(z).toLocaleString("en-IN")} sqft` : `${from} sqft`;
};
const map = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

// Lists every remaining API field, so new fields show up automatically
const SKIP = ["id", "name", "reraNumber", "status", "address", "description", "landAreaSqft", "totalFloors",
  "numberOfUnits", "segment", "projectType", "projectUnits", "assets", "builder", "amenities", "images",
  "price", "minPrice", "maxPrice", "rtbEnabled", "location"];
const label = (k: string) => k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
const show = (v: any) =>
  typeof v === "boolean" ? (v ? "Yes" : "No")
  : v?.lat && v?.lng ? `${v.lat}, ${v.lng}` : plain(v);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section><h2>{title}</h2>{children}</section>;
}
function Stat({ label, value }: { label: string; value: unknown }) {
  return <div className="pd-card"><small>{label}</small><b>{value === 0 ? 0 : text(value)}</b></div>;
}
type Amenity = { id?: string; name: string; icon?: string };

// "icon:pool" is a Hugeicons name; other icons are image links
function AmenityIcon({ icon }: { icon?: string }) {
  const [failed, setFailed] = useState(false);
  const name = icon?.match(/^icon:([a-z0-9-]+)$/)?.[1];
  if (name) {
    const mask = `url(https://api.iconify.design/hugeicons/${name}.svg) center / contain no-repeat`;
    return <span className="pd-amenity-icon pd-amenity-mask" style={{ mask, WebkitMask: mask }} aria-hidden="true" />;
  }
  if (webUrl(icon) && !failed) {
    return <img className="pd-amenity-icon" src={icon} alt="" loading="lazy" style={{ pointerEvents: "none" }} onError={() => setFailed(true)} />;
  }
  return <span className="pd-amenity-icon" aria-hidden="true">✓</span>;
}

export default function PropertyDetailsView({
  property: p, images, priceText, place, favouriteButton, onBack,
}: Props) {
  const [zoom, setZoom] = useState("");
  const more = Object.entries(p).filter(([k, v]) => !SKIP.includes(k) && show(v));
  const b = p.builder;
  const units: any[] = Array.isArray(p.projectUnits) ? p.projectUnits : [];
  const [fetched, setFetched] = useState<{ id: string; list: Amenity[] }>();
  const id = String(p.id ?? "");
  useEffect(() => {
    if (!id) return;
    let active = true;
    amenties(id)
      .then((data) => {
        if (active && Array.isArray(data?.amenities)) setFetched({ id, list: data.amenities });
      })
      .catch((err) => console.error("Amenities error:", err));
    return () => { active = false; };
  }, [id]);
  // nearby projects: within 10 km of this project's location
  const latitude = Number(p.location?.lat);
  const longitude = Number(p.location?.lng);
  const [nearby, setNearby] = useState<{ id: string; list: any[] }>();
  useEffect(() => {
    if (!latitude || !longitude) return;
    let active = true;
    NearByProject({ latitude, longitude, radius: 10000 }) // metres
      .then((res) => {
        const list = [
          res, res?.items, res?.data, res?.projects, res?.results,
          res?.data?.items, res?.data?.projects, res?.data?.results, res?.data?.data,
        ].find(Array.isArray) ?? [];
        if (active) setNearby({ id, list: list.filter((x: any) => String(x?.id ?? x?._id ?? "") !== id) });
      })
      .catch((err) => console.error("Nearby projects error:", err));
    return () => { active = false; };
  }, [id, latitude, longitude]);
  const nearbyList = nearby?.id === id ? nearby.list : [];
  const amenities: any[] = fetched?.id === id ? fetched.list : Array.isArray(p.amenities) ? p.amenities : [];
  const assets: any[] = Array.isArray(p.assets) ? p.assets : [];
  // every image except floor plans goes into the slider
  const slides = Array.from(new Set([
    ...images,
    ...assets.filter((a) => a?.type !== "floorPlan").map((a) => a.url).filter(webUrl),
  ]));
  // floor plans: match each one to its unit; unmatched ones are listed separately
  const plans: string[] = assets.filter((a) => a?.type === "floorPlan").map((a) => a.url).filter(webUrl);
  const unitImages = units.map((u) => {
    const own = [u.floorPlanUrl, u.floorPlan?.url, u.imageUrl, u.image?.url, u.image].filter(webUrl);
    const matched = assets
      .filter((a) => (a?.unitId && a.unitId === u.id) || (a?.unitType && a.unitType === u.unitType))
      .map((a) => a.url)
      .filter(webUrl);
    return Array.from(new Set([...own, ...matched]));
  });
  const otherPlans = plans.filter((url) => !unitImages.some((list) => list.includes(url)));
  const coords = p.location?.lat && p.location?.lng ? `${p.location.lat},${p.location.lng}` : "";
  const address = plain(p.address) || place;

  return (
    <div className="pd-shell">
      <div className="pd-topbar pc2-details-topbar">
        <button type="button" className="pd-btn" onClick={onBack} aria-label="Back">←</button>
        <div className="pd-heading ">
          <h1 >{p.name || "Untitled Property"}</h1>
        </div>
        <div className="pd-fav">{favouriteButton}</div>
      </div>

      <div
        className="pd"
        onClick={(e) => {
          const el = e.target;
          // nearby cards handle their own image clicks
          if (el instanceof HTMLImageElement && !el.closest(".pd-nearby")) setZoom(el.currentSrc || el.src);
        }}
      >
        <ImageSlider images={slides} alt={p.name || "Property"} className="pd-slider" />

        {has(p.reraNumber) && (
          <div><span className="pd-chip pd-green">✓ RERA {plain(p.status)} · {plain(p.reraNumber)}</span></div>
        )}

        <div className="pd-card pd-box">
        {b && (
          <Section title="Project by">
            <div className="pd-card pd-between">
              <div><b>{text(b.name)}</b></div>
              <Link
                href="/BuilderProfile"
                className="pd-btn"
                onClick={() => {
                  sessionStorage.setItem("builderProfile", JSON.stringify(b));
                  sessionStorage.setItem(
                    "propertyDetailsView",
                    JSON.stringify({ property: p, images, priceText, place })
                  );
                  sessionStorage.setItem(
                    "builderProfileReturnPath",
                    `${window.location.pathname}${window.location.search}`
                  );
                }}
              >
                View Profile →
              </Link>
            </div>
          </Section>
        )}

        <Section title="Overview">
          <div className="pd-row pd-wrap">
            <Stat label="Name" value={p.name} />
            <Stat label="Project Type" value={p.projectType || p.type} />
            <Stat label="Price" value={priceText} />
            <Stat label="Land area" value={p.landAreaSqft ? `${(Number(p.landAreaSqft) / 43560).toFixed(2)} Acre` : null} />
            <Stat label="Status" value={p.status} />
            <Stat label="City" value={p.city} />
          </div>
        </Section>

        <Section title="Details of project">
          <div className="pd-row">
            <Stat label="Land area" value={p.landAreaSqft ? `${(p.landAreaSqft / 43560).toFixed(2)} Acres` : null} />
            <Stat label="Total floors" value={p.totalFloors} />
            <Stat label="Total units" value={p.numberOfUnits} />
            <Stat label="Segment" value={p.segment} />
            <Stat label="Type" value={p.projectType} />
          </div>
        </Section>

        {address && (
          <Section title="Address">
            <div className="pd-card pd-between">
              <span>{address}</span>
              <a className="pd-btn" href={map(coords || address)} target="_blank" rel="noopener noreferrer">View on Map</a>
              <iframe className="pd-map" title="Project location" loading="lazy"
                src={`https://maps.google.com/maps?q=${encodeURIComponent(coords || address)}&z=15&output=embed`} />
            </div>
          </Section>
        )}

        {p.description && <Section title="About the project"><div className="pd-card">{plain(p.description)}</div></Section>}

        {(units.length > 0 || otherPlans.length > 0) && (
          <Section title="Units">
            <div className="pd-row">
              {units.map((u, i) => (
                <div className="pd-card pd-unit" key={`${u.unitType}-${i}`}>
                  {unitImages[i].map((url) => (
                    <button type="button" className="pd-plan" key={url} aria-label={`Open ${plain(u.unitType)} image`}
                      onClick={() => setZoom(url)}>
                      <img src={url} alt={`${plain(u.unitType)} floor plan`} />
                    </button>
                  ))}
                  <div>
                    <b>{plain(u.unitType)}</b>
                    <div className="pd-price">{cr(u.minPrice)} – {cr(u.maxPrice)}</div>
                    Super built-up: {sqft(u.buildUpAreaSqft, u.buildUpAreaMaxSqft)}<br />
                    Carpet: {sqft(u.carpetAreaSqft, u.carpetAreaMaxSqft)}
                    
                  </div>
                </div>
              ))}
            </div>
          </Section>
        )}

        <Section title="Amenities">
          {amenities.length ? (
            <ul className="pd-amenities">
              {amenities.map((a, i) => (
                <li className="pd-amenity" key={a?.id ?? i}>
                  <AmenityIcon icon={a?.icon} />
                  <span>{plain(a?.name ?? a)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="pd-card">Amenity details are not available yet.</div>
          )}
        </Section>

        {more.length > 0 && (
          <Section title="More information">
            <div className="pd-row pd-wrap">
              {more.map(([k, v]) => <Stat key={k} label={label(k)} value={show(v)} />)}
            </div>
          </Section>
        )}

        <NearbyPlaces latitude={latitude} longitude={longitude} />

        {nearbyList.length > 0 && (
          <section className="pd-nearby">
            <h2>Nearby Projects </h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(350px, 100%), 1fr))", gap: 16 }}>
                {nearbyList.map((project, i) => (
                  <PropertyCard key={String(project.id ?? project._id ?? i)} property={project} />
                ))}
              </div>
          </section>
        )}
        </div>
      </div>

      {zoom && (
        <dialog
          className="pd-zoom"
          ref={(d) => { if (d && !d.open) d.showModal(); }}
          onClose={() => setZoom("")}
          onClick={(e) => e.currentTarget.close()}
          aria-label="Image viewer"
        >
          <button type="button" className="pd-btn" aria-label="Close">✕</button>
          <img src={zoom} alt={p.name || "Property"} />
        </dialog>
      )}
    </div>
  );
}