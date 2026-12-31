"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import "./BuilderProfile.css";
import PropertiesLoading from "../components/PropertiesLoading" ;
const label = (k: string) => k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
const show = (v: unknown) => (Array.isArray(v) ? v.join(", ") : String(v ?? ""));

export default function BuilderProfile() {
  const [b, setBuilder] = useState<Record<string, any> | null | undefined>(undefined);
  useEffect(() => {
    try {
      setBuilder(JSON.parse(sessionStorage.getItem("builderProfile") || "null"));
    } catch {
      setBuilder(null);
    }
  }, []);

  if (b === undefined) return <main className="bp"> <PropertiesLoading count={15} /> </main>;

  const fields = Object.entries(b ?? {}).filter(
    ([k, v]) => !["id", "name", "description", "createdAt", "updatedAt" ,"email","phone","status"].includes(k) && show(v) !== ""
  );

  return (
    <main className="bp">
      
      <Link href="/PropertyDetailsView" className="button">← Back</Link>
      {!b ? (
        <p>Open a property and click View Profile to see its builder.</p>
      ) : (
        <>
          <h1>{b.name}</h1>
          <div className="bp-grid">
            {fields.map(([k, v]) => (
              <div className="bp-card" key={k}><small>{label(k)}</small><b>{show(v)}</b></div>
            ))}
          </div>
          {b.description && <div className="bp-card"><small>About builder</small>{b.description}</div>}
          <div className="bp-actions">
          
          </div>
        </>
      )}
    </main>
  );
}