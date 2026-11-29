# ▲ ALERTER — AI-Powered Lifecycle & Deadline Tracker

A zero-backend, responsive frontend web application designed to extract deadlines from screenshots or natural-language prompts and track multi-step lifecycles with automated pre-alerts and progress bars.

## ✨ Key Frontend & UX Highlights
- **Zero-Retention Client-Side BYOK:** Bring Your Own Key architecture (`Gemini` + `Groq`) stored strictly in volatile browser `sessionStorage`—auto-wiped upon tab close with zero middleman server exposure.
- **Multimodal Vision OCR & 1-Line AI Auto-Fill:** Direct browser-to-API integration (`fetch`) to parse screenshots or generate chronological action plans with official portal links.
- **Interactive Lifecycle Stepper:** Dynamic segment-level progress tracking, overdue/pre-alert pulse indicators, Web Audio API chime notifications, and dark/light theme support.
- **4 Structured Alert Cards:** Ready-to-share alert payloads (`PRE-ALERT`, `DEADLINE`, `AUTO-NEXT`, `MANUAL`) with one-click copy and JSON schema preview.

## 🛠️ Tech Stack
- **Frontend:** HTML5, CSS3 (Custom Properties, Responsive Grid/Flexbox), Vanilla JavaScript (ES6+)
- **APIs & Browser Features:** Google Gemini API, Groq API, Web Audio API, `sessionStorage` / `localStorage`

## 🚀 Run Locally
No build tools or backend servers required—simply open `index.html` in any modern browser.