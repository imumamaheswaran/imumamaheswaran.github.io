# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Engineers searching:** developers who arrive from search or social with a concrete question about .NET, React, software architecture or AI/LLMs. They usually land on one note and read it.
- **Hiring managers, recruiters and potential clients:** people sizing up Uma as a Technical Architect and engineering manager. They skim About, Work and Toolbox to judge experience and judgement.
- **Peers and mentees:** colleagues, former teammates and community members who already know Uma and come back for new notes.
- **Uma:** the site is also a personal notebook and a place to experiment. Readers are welcome, but the notes are written for Uma first.

## Product Purpose

umamaheswaran.com is Umamaheswaran's personal site. It holds technical notes on software architecture, .NET, React and AI, kept since 2016, alongside a professional profile drawn from 15+ years of building platforms.

Uma counts the site as working when:
- readers come back, through the email list, RSS or repeat visits;
- roles, consulting or speaking invitations start from it;
- it stands as credible proof of Uma's craft and judgement when someone looks Uma up;
- it stays fun to build and keeps showing Uma's personality.

## Positioning

The site comes from one person who both draws the architecture and writes the code inside it. It covers 15+ years across five businesses (labour-market data through pricing and quoting), and Uma's Taekwondo black belt shapes how the work is described: slow, correct reps, respect for the people across from you, getting back up. The notes are practical and come from first-hand experience. They are not generic tutorials.

## Operating Context

- Readers mostly enter on an individual note at `/YYYY/MM/DD/slug/`, and fewer start from the home page. The surfaces are a notes index with category pages, About, Work, Toolbox and Bookshelf.
- Readers can follow along through Buttondown email signup (double opt-in) and the RSS feed (`/rss.xml`).
- Comments use Giscus (GitHub Discussions, GitHub sign-in required). Comments archived from the WordPress era are shown read-only.
- Uma writes posts as Markdown/MDX in `src/content/blog/` and publishes by pushing to `main`.

## Capabilities and Constraints

- **Static and free:** Astro static build, hosted on GitHub Pages and deployed by GitHub Actions. No server and no paid services; third-party embeds stay on free tiers (Buttondown, Giscus).
- **Real content only:** never invent stats, testimonials, clients or claims. Recommendations, work history and bookshelf entries are reproduced as given.
- Light and dark themes are supported (explicit site choice, falling back to the OS setting).
- Playful interactive pieces (belt-rank subscribe form, Kihap, KickBuddy, weather, sound) are part of the site's character.
- Keeping the legacy WordPress URLs and redirects was not chosen as a hard constraint. Treat any change to post URLs as an open decision for Uma, not something to change silently.

## Brand Commitments

- Name: Umamaheswaran (Uma). Social handle `imumamaheswaran` (LinkedIn, X).
- Voice: first person, plain, direct and a little wry ("Some have aged better than others."). Posts are called "notes".
- Identity: three parts, all to be visible: engineer (Technical Architect and engineering manager, working remotely from India), Taekwondo black belt, and Tamil. Mentor too.
- Tamil name: உமாமகேஸ்வரன் (this exact spelling, with the Grantha ஸ்). Mark Tamil text `lang="ta"` so it gets the Tamil face, the same way Korean Taekwondo terms are marked `lang="ko"`.
- Tamil identity is visible in two ways. First, small architectural touches on an otherwise modern, calm site (warm paper, one terracotta accent, Geist throughout, in the spirit of joshwcomeau.com): a stepped gopuram crest above page titles, a small stepped section mark, and a faint line-drawn gopuram behind the home hero, always abstract with no deity figures. The full temple world (walls, masonry, pillars) was tried and rejected as too busy (decided 2026-12-07). Second, playful moments carry it: Tamil lines in the toon's speech bubble, Tamil letters in the logo scramble, a typed "vanakkam" easter egg (alongside "kihap"), and one line on About. Copy stays Latin-only in the hero and footer.
- Place: public copy says "India" only. The home town stays private; say "Tamil" for identity, never the state or town as a location.
- Brand assets live in `public/brand/`, `public/favicon.svg` and `public/og.png`. The portrait is `src/assets/about/portrait.png`, and the illustrated figure is `src/assets/avatar.svg`.

## Evidence on Hand

- 84 notes (2016–2026) in `src/content/blog/`.
- 9 real recommendations in `src/data/recommendations.ts`.
- Work history on `src/pages/work.astro`; "How I work" principles in `src/data/how-i-work.ts`.
- 21 books in `src/data/books.ts`; tool list on the Toolbox page.
- Archived WordPress comments in `src/data/comments.json`.
- Absent, and not to be fabricated: subscriber or traffic numbers, client logos, press, talks, or certifications beyond what the pages already state.

## Product Principles

1. **The note is the product.** Most visitors arrive on one note, so a note page has to read well on its own and lead to the next one.
2. **Proof through the work.** Credibility comes from real notes, real history and real recommendations, never from claims or invented numbers.
3. **Personality with purpose.** Playful touches are welcome when they stay out of the way of reading and stay accessible.
4. **Owned and simple.** Keep it static, free and easy for one person to maintain and write in.

## Accessibility & Inclusion

WCAG 2.2 AA is a requirement. This includes honouring `prefers-reduced-motion` and giving playful and interactive elements (sound, animation, games) accessible names and a calm fallback.
