// SiteHeader.jsx — the Upstage Systems top navigation bar, the same one the upstage.systems and
// apps.upstage.systems pages use (their assets/chrome.css). Styles live in app.css under .sd-site.
// Wide windows show the links in a row; narrow ones fold them into a Menu button.
// On a phone held sideways App leaves this bar out and puts the same links in its More menu.
import { useState, useEffect, useRef } from "react";
import lockup from "./assets/logos/upstage-lockup-horizontal-on-dark.svg";

export const SITE_LINKS = [
  ["Recent", "https://upstage.systems/#recent"],
  ["Earlier", "https://upstage.systems/#earlier"],
  ["Resume", "https://upstage.systems/contact.html#resume"],
  ["Contact", "https://upstage.systems/contact.html"],
  ["Apps", "https://apps.upstage.systems/", true],
];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    const wide = () => { if (window.innerWidth >= 680) setOpen(false); };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", esc); window.addEventListener("resize", wide);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); window.removeEventListener("resize", wide); };
  }, [open]);
  const links = SITE_LINKS.map(([label, href, here]) => (
    <a key={label} href={href} aria-current={here ? "page" : undefined} onClick={() => setOpen(false)}>{label}</a>));
  return (
    <header className="sd-site" ref={ref}>
      <a className="sd-site-logo" href="https://upstage.systems/" aria-label="Upstage Systems home">
        <img src={lockup} alt="Upstage Systems" width="180" height="51" /></a>
      <nav className="sd-site-nav" aria-label="Main">{links}</nav>
      <button type="button" className="sd-site-menu" aria-expanded={open} aria-controls="sd-site-drop" onClick={() => setOpen(o => !o)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" aria-hidden="true">
          <path d={open ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} /></svg>
        <span>Menu</span>
      </button>
      {open && <nav id="sd-site-drop" className="sd-site-drop" aria-label="Main">{links}</nav>}
    </header>
  );
}
