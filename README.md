# Hosch Alef // Portfolio & Systems Showcase

> **Gameplay Programmer & Systems Architect**  
> Modular C++ & C# Architecture, Server Authority, Tactical AI & Speculative Game Design.

---

## 🚀 Architecture Overview

A single-page portfolio built with:

- **Framework**: [React 19](https://react.dev/) + [Vite](https://vitejs.dev/)
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/) with the design tokens in `src/index.css`
- **Motion**: [Motion](https://motion.dev/) (honours `prefers-reduced-motion`)
- **Icons**: [Lucide React](https://lucide.dev/) + custom SVGs
- **Linter & Formatter**: [Biome](https://biomejs.dev/)
- **Languages**: English, Português, Français (auto-detected, remembered per visitor)

---

## 📁 Repository Structure

```text
siteportifolio/
├── public/
│   ├── images/        # Real in-game screenshots
│   ├── videos/        # Gameplay recordings (+ a .webp still frame per clip)
│   └── CV/            # Résumé PDFs
│
├── src/
│   ├── components/
│   │   ├── achievements/ # Patches sewn on for visitors who poke around
│   │   ├── common/       # Logo, frames, icons, engine marker
│   │   ├── contact/      # The cellar: e-mail, Discord, socials
│   │   ├── hero/         # The living room and the name
│   │   ├── navigation/   # Navbar, scroll-spy and language switch
│   │   ├── profile/      # The study: about me, games that shaped me
│   │   ├── project-page/ # Parts of the project page
│   │   ├── projects/     # Hung pictures, shelf of game boxes, project page (modal)
│   │   └── stack/        # The workshop: skills and the projects that prove them
│   ├── play/          # One playable sketch per project, and the kit that runs them
│   ├── scene/         # Ink drawing, physics and the room engine (canvas, no libraries)
│   ├── context/ThemeContext.jsx  # Language + open project (deep links: #project-id)
│   ├── data/          # projects.js, skills.js, translations.js, strings/
│   ├── state/         # Achievements, kept in the visitor's browser
│   ├── styles/        # CSS per area
│   ├── hooks/         # Konami-code easter egg
│   └── utils/media.js # Asset URLs and YouTube / local video handling
│
└── index.html         # HTML shell with CSP, Open Graph and structured data
```

### Adding a project

Add an entry to `src/data/projects.js`. `title` is plain text, `tech` a list of names,
and every other text takes `{ pt, en, fr }`.
`id`, `title`, `type`, `tech`, `role`, `concept` and one image are required;
empty optional fields (`facts`, `myWork`, `links`) are simply not rendered.
The first image is the main one; set `cover` to use another one on the cards.
The engine mark comes from `tech` (Unreal, SDL, C++, Unity, C#). Anything else counts as
Python / Node.js: for another engine, add a family in `src/components/common/EngineMark.jsx`.
For a local video clip, put a still frame next to it with the same name
(`videos/clip.mp4` → `videos/clip.webp`), for example:

```bash
ffmpeg -ss 3 -i public/videos/clip.mp4 -frames:v 1 -vf scale=1280:-2 public/videos/clip.webp
```

Optional looks, each with a fallback: the drawing on the box (`emblems.js`) and the box itself
(`shelf.js`) in `src/scene/night/`, and the thread from a skill to the project
(`src/components/stack/proof.js`).

### Adding a playable sketch

Put the game in `src/play/sketches/<project-id>.js` and its words in `src/play/text/<project-id>.js`,
then add the id to `src/play/registry.js`. The contract is documented at the top of `src/play/kit.js`.

---

## 🛠️ Getting Started

### Prerequisites
- Node.js 20.19 or newer (22.12 or newer on Node 22), as Vite asks
- npm or pnpm

### Installation
```bash
# Clone the repository
git clone https://github.com/LOBOodst/siteportifolio.git

# Navigate to project directory
cd siteportifolio

# Install dependencies
npm install
```

### Development
```bash
# Start local dev server with Fast HMR (http://localhost:3000)
npm run dev
```

### Production Build
```bash
# Compile and bundle optimized static assets into dist/
npm run build

# Preview production build locally
npm run preview
```

### Code Quality
```bash
# Run Biome linter and formatter
npm run check
```

---

## 🛡️ Security & Hardening
- **Strict Content Security Policy (CSP)**
- **Referrer-Policy: strict-origin-when-cross-origin**
- **Zero-Trust outbound link isolation (`rel="noopener noreferrer"`)**
