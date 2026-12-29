import Link from "next/link";
import "./page.css";

const types = ["Apartments", "Villas", "Plots", "Townships"];

const areas = ["Whitefield", "Sarjapur Road", "Electronic City", "Hebbal", "Yelahanka", "Devanahalli", "Kanakapura Road", "Mysore Road"];

const services = [
  { title: "Property search", text: "Find homes and plots by locality, type and developer." },
  { title: "Project overviews", text: "See the key details of a project in one place." },
  { title: "Shortlisting help", text: "Narrow your options to the ones that fit your needs and budget." },
  { title: "Buying guidance", text: "Know what to check for site visits, home loans and booking." },
];

const values = [
  { title: "Clear information", text: "Property and developer details laid out so you can compare them easily." },
  { title: "Local focus", text: "Built around Bengaluru, its neighbourhoods and the developers building there." },
  { title: "Informed decisions", text: "We help you ask the right questions before you commit." },
];

const steps = [
  { title: "Explore", text: "Browse projects by location and developer." },
  { title: "Compare", text: "Look at status, timelines and availability side by side." },
  { title: "Verify", text: "Check project details on the Karnataka RERA portal before booking." },
];

const towers = [42, 68, 54, 92, 60, 100, 74, 48, 82, 58];

export default function AboutUs() {
  return (
    <main className="about">
      <header className="about-hero">
        <div className="about-copy">
          <p className="about-tag">About Propstoxx</p>
          <h1>Know the property <em>before</em> you buy it</h1>
          <p>Propstoxx brings Bengaluru property and developer information together, so you can choose with confidence.</p>
          <Link href="/NewLaunches" className="about-btn">Explore properties <span aria-hidden="true">→</span></Link>
        </div>
        <div className="about-skyline" aria-hidden="true">
          {towers.map((h, i) => (
            <span key={i} style={{ height: `${h}%`, animationDelay: `${0.3 + i * 0.07}s` }} />
          ))}
        </div>
      </header>

      <section>
        <h2>Our mission</h2>
        <p className="about-lead">
          Buying a home is a big decision, and the information you need is often scattered. We want to put it in one
          place, explain it plainly and help you move forward with fewer doubts.
        </p>
        <ul className="about-chips" aria-label="Property types">
          {types.map((t) => <li key={t}>{t}</li>)}
        </ul>
      </section>

      <section>
        <h2>What we do</h2>
        <div className="about-grid">
          {services.map((x) => (
            <article key={x.title} className="about-card">
              <h3>{x.title}</h3>
              <p>{x.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2>What we stand for</h2>
        <div className="about-grid">
          {values.map((v, i) => (
            <article key={v.title} className="about-card" style={{ animationDelay: `${i * 0.12}s` }}>
              <h3>{v.title}</h3>
              <p>{v.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2>How it works</h2>
        <ol className="about-grid">
          {steps.map((s, i) => (
            <li key={s.title} className="about-card" style={{ animationDelay: `${(i + 3) * 0.12}s` }}>
              <span className="about-num">{i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2>Areas to explore</h2>
        <ul className="about-chips">
          {areas.map((x) => <li key={x}>{x}</li>)}
        </ul>
      </section>
    </main>
  );
}