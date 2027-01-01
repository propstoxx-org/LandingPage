"use client";

import { useEffect, useState } from "react";
import "./NearbyPlaces.css";

// [subcategory, OpenStreetMap tag, values]
const GROUPS: [string, [string, string, string[]][]][] = [
  ["Education & Learning", [
    ["Schools", "amenity", ["school", "kindergarten"]],
    ["Colleges and universities", "amenity", ["college", "university"]],
    ["Coaching and tuition", "amenity", ["prep_school"]],
    ["Libraries", "amenity", ["library"]],
  ]],
  ["Healthcare & Wellness", [
    ["Hospitals", "amenity", ["hospital"]],
    ["Clinics and labs", "amenity", ["clinic", "doctors"]],
    ["Pharmacies", "amenity", ["pharmacy"]],
    ["Gyms", "leisure", ["fitness_centre"]],
  ]],
  ["Shopping & Retail", [
    ["Shopping malls", "shop", ["mall"]],
    ["Markets", "amenity", ["marketplace"]],
    ["Clothing stores", "shop", ["clothes"]],
    ["Electronics and furniture", "shop", ["electronics", "furniture"]],
  ]],
  ["Daily Essentials", [
    ["Supermarkets and grocery", "shop", ["supermarket", "convenience"]],
    ["Banks and ATMs", "amenity", ["bank", "atm"]],
    ["Fuel and EV charging", "amenity", ["fuel", "charging_station"]],
    ["Restaurants and cafés", "amenity", ["restaurant", "cafe"]],
  ]],
];

const RADIUS = 3000; // metres

type Place = { tags: Record<string, string>; name: string; km: number };

const distance = (a: number, b: number, c: number, d: number) => {
  const r = Math.PI / 180;
  const h = Math.sin(((c - a) * r) / 2) ** 2 +
    Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

export default function NearbyPlaces({ latitude, longitude }: { latitude: number; longitude: number }) {
  const key = `${latitude},${longitude}`;
  const [result, setResult] = useState<{ key: string; places: Place[]; failed?: boolean }>();

  const [tab, setTab] = useState(0);

  useEffect(() => {
    if (!latitude || !longitude) return;
    const controller = new AbortController();
    const filters = ["amenity", "shop", "leisure"].map((tag) => {
      const values = GROUPS.flatMap(([, subs]) => subs.filter((s) => s[1] === tag).flatMap((s) => s[2]));
      return `nwr(around:${RADIUS},${latitude},${longitude})["${tag}"~"^(${values.join("|")})$"]["name"];`;
    }).join("");
    const query = `[out:json][timeout:25];(${filters});out center tags;`;

    fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Nearby places failed (${res.status})`);
        return res.json();
      })
      .then((data) => {
        const places = (data.elements ?? [])
          .map((e: any) => ({
            tags: e.tags,
            name: e.tags.name,
            km: distance(latitude, longitude, e.lat ?? e.center?.lat, e.lon ?? e.center?.lon),
          }))
          .sort((a: Place, b: Place) => a.km - b.km);
        setResult({ key: `${latitude},${longitude}`, places });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.error("Nearby places error:", err);
        setResult({ key: `${latitude},${longitude}`, places: [], failed: true });
      });

    return () => controller.abort();
  }, [latitude, longitude]);

  if (!latitude || !longitude) return null;
  const current = result?.key === key ? result : undefined;
  const found = GROUPS[tab][1]
    .map(([label, tag, values]) => ({
      label,
      list: (current?.places ?? []).filter((x) => values.includes(x.tags[tag])).slice(0, 5),
    }))
    .filter((s) => s.list.length);

  return (
    <section>
      <h2>Nearby places</h2>

      <div className="np-tabs">
        {GROUPS.map(([title], i) => (
          <button type="button" className="np-tab" key={title} aria-pressed={i === tab} onClick={() => setTab(i)}>
            <span>{title}</span>
          </button>
        ))}
      </div>

      {!current ? (
        <div className="np-note" role="status">Loading nearby places...</div>
      ) : current.failed ? (
        <div className="np-note">Unable to load nearby places right now.</div>
      ) : found.length === 0 ? (
        <div className="np-note">Nothing found within {RADIUS / 1000} km.</div>
      ) : (
        <div className="np-grid">
          {found.map((s) => (
            <div className="np-card" key={s.label}>
              <h3>{s.label}</h3>
              <ul>
                {s.list.map((x, i) => (
                  <li key={i}>
                    <span>{x.name}</span>
                    <span className="np-km">{x.km.toFixed(1)} km</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <p className="np-credit">Data © OpenStreetMap contributors. Distances are straight-line.</p>
    </section>
  );
}