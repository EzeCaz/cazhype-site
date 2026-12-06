// Shared dark-theme CSS for the public blog pages (/blog and /blog/[slug]).
// Kept in one place so both pages stay visually in sync.

export const BLOG_THEME_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700&display=swap');

.blog-root{
  --ink:#16121A;
  --ink-2:#1E1822;
  --ink-3:#241D29;
  --turquoise:#4FF0F3;
  --magenta:#FF01F8;
  --blue:#3677EB;
  --blush:#F8C3D0;
  --lavender:#E2B4F2;
  --line:rgba(255,255,255,.10);
  --line-2:rgba(255,255,255,.14);
  --grad:linear-gradient(120deg,#3677EB 0%,#4FF0F3 48%,#FF01F8 100%);
  background:var(--ink);
  color:#fff;
  min-height:100vh;
  font-family:'Inter',system-ui,sans-serif;
  -webkit-font-smoothing:antialiased;
}
.blog-root *{box-sizing:border-box;margin:0;padding:0}
.blog-root a{color:inherit;text-decoration:none}
.blog-root img{max-width:100%;display:block}
.blog-wrap{max-width:1240px;margin:0 auto;padding:0 24px}
.blog-display{font-family:'Space Grotesk',sans-serif;font-weight:700;letter-spacing:-.02em;line-height:1.05}
.blog-mono{font-family:'JetBrains Mono',monospace;letter-spacing:-.01em}
.blog-grad-text{
  background:linear-gradient(100deg,var(--turquoise),var(--blue) 35%,var(--magenta));
  -webkit-background-clip:text;background-clip:text;color:transparent;
}
.blog-eyebrow{
  font-family:'JetBrains Mono',monospace;font-size:12px;letter-spacing:.18em;text-transform:uppercase;
  color:var(--turquoise);font-weight:700;display:inline-flex;align-items:center;gap:8px;
}
.blog-eyebrow::before{content:"";width:22px;height:2px;background:var(--turquoise);display:inline-block}

/* Header */
.blog-header{
  position:sticky;top:0;z-index:30;
  background:rgba(22,18,26,.85);
  backdrop-filter:blur(18px) saturate(140%);
  -webkit-backdrop-filter:blur(18px) saturate(140%);
  border-bottom:1px solid var(--line);
}
.blog-header-inner{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:14px 0}
.blog-logo-mask{
  display:block;width:168px;height:46px;
  background:linear-gradient(135deg,#3677EB 0%,#4FF0F3 28%,#FF01F8 56%,#3677EB 100%);
  background-size:300% 300%;
  -webkit-mask:url('/assets/cazhype-logo.png') no-repeat center / contain;
  mask:url('/assets/cazhype-logo.png') no-repeat center / contain;
  animation:blogLogoShift 8s ease-in-out infinite;
}
@keyframes blogLogoShift{
  0%,100%{background-position:0% 50%}
  50%{background-position:100% 50%}
}
.blog-back-link{
  display:inline-flex;align-items:center;gap:8px;
  font-family:'JetBrains Mono',monospace;font-size:12px;letter-spacing:.08em;text-transform:uppercase;
  color:rgba(255,255,255,.7);padding:9px 16px;border-radius:60px;border:1px solid var(--line-2);
  transition:.25s;
}
.blog-back-link:hover{color:#fff;border-color:var(--turquoise);background:rgba(79,240,243,.06)}

/* Hero (listing) */
.blog-hero{padding:80px 0 50px;text-align:center;position:relative;overflow:hidden}
.blog-hero::before{
  content:"";position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(800px 500px at 50% -10%,rgba(54,119,235,.18),transparent 60%),radial-gradient(600px 500px at 20% 80%,rgba(255,1,248,.10),transparent 60%);
}
.blog-hero-inner{position:relative;z-index:2}
.blog-hero h1{font-size:clamp(44px,7vw,86px);margin:18px 0 16px;line-height:1}
.blog-hero p{font-size:clamp(16px,1.6vw,19px);color:rgba(255,255,255,.65);max-width:680px;margin:0 auto}

/* Grid (listing) */
.blog-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:26px;padding:30px 0 100px}
@media(max-width:1024px){.blog-grid{grid-template-columns:repeat(2,1fr)}}
@media(max-width:640px){.blog-grid{grid-template-columns:1fr}}

.blog-card{
  display:flex;flex-direction:column;
  background:var(--ink-2);
  border:1px solid var(--line);
  border-radius:22px;
  overflow:hidden;
  transition:.35s cubic-bezier(.2,.8,.2,1);
}
.blog-card:hover{
  transform:translateY(-6px);
  border-color:rgba(255,1,248,.35);
  box-shadow:0 26px 50px -26px rgba(255,1,248,.4);
}
.blog-card-cover{
  position:relative;aspect-ratio:16/9;overflow:hidden;background:var(--ink-3);
}
.blog-card-cover img,.blog-card-cover video{
  width:100%;height:100%;object-fit:cover;display:block;transition:transform .5s cubic-bezier(.2,.8,.2,1);
}
.blog-card:hover .blog-card-cover img{transform:scale(1.05)}
.blog-card-type{
  display:inline-flex;align-self:flex-start;
  font-family:'JetBrains Mono',monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;
  color:#fff;padding:5px 10px;border-radius:30px;
  background:rgba(22,18,26,.65);backdrop-filter:blur(8px);
  border:1px solid rgba(255,255,255,.18);
}
.blog-card-body{padding:24px 22px 26px;display:flex;flex-direction:column;gap:12px;flex:1}
.blog-card-title{font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:22px;line-height:1.15;color:#fff}
.blog-card-excerpt{font-size:14px;color:rgba(255,255,255,.62);line-height:1.55;flex:1}
.blog-card-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.blog-card-tag{
  font-family:'JetBrains Mono',monospace;font-size:10px;letter-spacing:.04em;
  color:var(--turquoise);padding:3px 9px;border-radius:30px;
  background:rgba(79,240,243,.08);border:1px solid rgba(79,240,243,.18);
}
.blog-card-meta{
  display:flex;align-items:center;justify-content:space-between;gap:10px;
  margin-top:8px;padding-top:14px;border-top:1px solid var(--line);
  font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:.04em;color:rgba(255,255,255,.5);
}
.blog-card-meta .author{color:var(--blush)}

/* Empty state */
.blog-empty{padding:80px 0;text-align:center;color:rgba(255,255,255,.5)}

/* Footer */
.blog-footer{
  border-top:1px solid var(--line);padding:30px 0;text-align:center;
  font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:.08em;color:rgba(255,255,255,.4);
}

/* ---------- Post detail ---------- */
.post-hero{padding:60px 0 30px;position:relative;overflow:hidden}
.post-hero::before{
  content:"";position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(800px 500px at 50% -20%,rgba(54,119,235,.20),transparent 60%);
}
.post-hero-inner{position:relative;z-index:2;max-width:860px;margin:0 auto;text-align:center}
.post-tags-row{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:18px}
.post-tags-row .blog-card-tag{font-size:11px;padding:5px 12px}
.post-title{font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:clamp(34px,5vw,56px);line-height:1.05;margin:18px 0}
.post-meta{display:flex;align-items:center;justify-content:center;gap:18px;flex-wrap:wrap;font-family:'JetBrains Mono',monospace;font-size:13px;color:rgba(255,255,255,.55)}
.post-meta .author{color:var(--blush)}
.post-meta .sep{color:var(--magenta)}

.post-cover{max-width:1040px;margin:30px auto 50px;border-radius:24px;overflow:hidden;border:1px solid var(--line);box-shadow:0 40px 90px -40px rgba(0,0,0,.6)}
.post-cover img,.post-cover video{width:100%;display:block}

.post-body{max-width:760px;margin:0 auto;font-size:18px;line-height:1.75;color:rgba(255,255,255,.85)}
.post-body p{margin-bottom:1.4em;white-space:pre-wrap}
.post-body p:last-child{margin-bottom:0}

.post-cta{max-width:760px;margin:60px auto 0;padding:34px 36px;border-radius:24px;background:linear-gradient(120deg,rgba(54,119,235,.18),rgba(255,1,248,.10));border:1px solid rgba(255,255,255,.14);text-align:center}
.post-cta p{font-size:18px;color:rgba(255,255,255,.92);margin-bottom:20px;font-family:'Space Grotesk',sans-serif;font-weight:600}
.post-cta a{display:inline-flex;align-items:center;gap:10px;font-family:'Space Grotesk',sans-serif;font-weight:600;font-size:15px;padding:15px 28px;border-radius:60px;background:linear-gradient(120deg,var(--blue),var(--magenta));color:#fff;transition:.25s}
.post-cta a:hover{transform:translateY(-3px);box-shadow:0 22px 44px -12px rgba(255,1,248,.5)}

.post-nav{max-width:1040px;margin:60px auto 40px;display:grid;grid-template-columns:1fr 1fr;gap:18px}
@media(max-width:640px){.post-nav{grid-template-columns:1fr}}
.post-nav a{
  display:flex;flex-direction:column;gap:6px;padding:22px 24px;border-radius:18px;border:1px solid var(--line);background:var(--ink-2);transition:.25s;
}
.post-nav a:hover{border-color:var(--turquoise);background:rgba(79,240,243,.04)}
.post-nav .nav-label{font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--turquoise)}
.post-nav .nav-title{font-family:'Space Grotesk',sans-serif;font-weight:600;font-size:15px;color:#fff}
.post-nav a.next{text-align:right}
.post-nav a.empty{opacity:.35;pointer-events:none}
`;
