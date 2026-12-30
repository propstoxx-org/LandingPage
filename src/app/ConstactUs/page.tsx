"use client";

import emailjs from "@emailjs/browser";
import { useState, type FormEvent } from "react";
import "./page.css";

// Replace with your real details
const EMAIL = "indreshyadav9041@gmail.com";
const PHONE = "+91 7307333409 ";
const ADDRESS = "Sarjapur , Bengaluru";
const EMAILJS_SERVICE_ID = process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID;
const EMAILJS_TEMPLATE_ID = process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID;
const EMAILJS_PUBLIC_KEY = process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY;

const cards = [
  { title: "Email us", text: EMAIL, href: `mailto:${EMAIL}` },
  { title: "Call us", text: PHONE, href: `tel:${PHONE.replace(/\s/g, "")}` },
  { title: "Visit us", text: ADDRESS },
];

export default function ContactUs() {
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("");
    setError("");

    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const phone = String(data.get("phone") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();

    if (!name || !email || !message) {
      setError("Please complete the name, email, and message fields.");
      return;
    }

    if (!EMAILJS_SERVICE_ID || !EMAILJS_TEMPLATE_ID || !EMAILJS_PUBLIC_KEY) {
      setError("The contact form is not configured yet. Please contact us by email.");
      return;
    }

    try {
      setSending(true);
      await emailjs.send(
        EMAILJS_SERVICE_ID,
        EMAILJS_TEMPLATE_ID,
        {
          name,
          email,
          phone,
          message,
        },
        { publicKey: EMAILJS_PUBLIC_KEY }
      );

      form.reset();
      setStatus("Your message has been sent. We’ll be in touch soon.");
    } catch (sendError) {
      console.error("Contact form submission failed:", sendError);
      setError("We couldn’t send your message. Please try again or email us directly.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="contact">
      <header className="contact-hero">
        <p>Contact Propstoxx</p>
        <h1>Let’s talk about your next property</h1>
      </header>

      <div className="contact-cards">
        {cards.map((c, i) => (
          <div key={c.title} className="contact-card" style={{ animationDelay: `${i * 0.12}s` }}>
            <h2>{c.title}</h2>
            {c.href ? <a href={c.href}>{c.text}</a> : <span>{c.text}</span>}
          </div>
        ))}
      </div>

      <form className="contact-card contact-form" onSubmit={send}>
        <h2>Send a message</h2>
        <label>Name<input name="name" autoComplete="name" required /></label>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Phone<input name="phone" type="tel" autoComplete="tel" /></label>
        <label className="wide">Message<textarea name="message" rows={5} required /></label>
        <button type="submit" disabled={sending}>
          {sending ? "Sending..." : "Send message"}
        </button>
        {status && <p className="wide" role="status">{status}</p>}
        {error && <p className="wide" role="alert">{error}</p>}
      </form>
    </main>
  );
}