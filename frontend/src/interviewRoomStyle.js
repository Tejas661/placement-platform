const AVATAR_CSS = `
.av{width:100%;height:100%;display:block}
.av-head{transform-origin:200px 330px;animation:av-sway 6s ease-in-out infinite}
.av.talking .av-head{animation:av-talk 1.3s ease-in-out infinite}
.av.listening .av-head{animation:av-nod 3.2s ease-in-out infinite}
.av-lid{transform-box:fill-box;transform-origin:50% 0;transform:scaleY(0);animation:av-blink 4.6s infinite}
.av-lid.r{animation-delay:.02s}
.av-brows{transition:transform .3s}
.av.thinking .av-brows{transform:translateY(-4px)}
.av-breathe{transform-origin:200px 470px;animation:av-breathe 4.8s ease-in-out infinite}
@keyframes av-sway{0%,100%{transform:rotate(-.9deg)}50%{transform:rotate(.9deg)}}
@keyframes av-talk{0%,100%{transform:rotate(-.6deg) translateY(0)}35%{transform:rotate(.7deg) translateY(1.6px)}70%{transform:rotate(-.3deg) translateY(-.6px)}}
@keyframes av-nod{0%,100%{transform:rotate(0) translateY(0)}45%{transform:rotate(0) translateY(2.6px)}60%{transform:translateY(0)}}
@keyframes av-blink{0%,92%,100%{transform:scaleY(0)}95%{transform:scaleY(1)}}
@keyframes av-breathe{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.012)}}
@media (prefers-reduced-motion:reduce){.av-head,.av-lid,.av-breathe{animation:none}}
`;

export const roomCss = AVATAR_CSS + `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&display=swap');
.air{--bg:#0D1410;--card:rgba(255,255,255,.045);--line:rgba(160,200,180,.18);--text:#EEF3EF;--muted:#93A79C;--brand:#3FA386;--gold:#E3B341;--bad:#E0704F;
  min-height:100vh;background:radial-gradient(1200px 600px at 20% -10%,#17332B 0%,var(--bg) 60%);color:var(--text);font-family:'Space Grotesk',Arial,sans-serif;padding:64px 18px 60px;text-align:left}
.air *{box-sizing:border-box}
.air-wrap{max-width:1080px;margin:0 auto}
.air-top{display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:18px}
.air-badge{padding:6px 14px;border-radius:99px;background:rgba(63,163,134,.18);border:1px solid rgba(63,163,134,.5);font-size:13px;font-weight:700}
.air-prog{flex:1;min-width:160px}
.air-prog small{color:var(--muted);font-size:12px}
.air-bar{height:6px;border-radius:6px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:5px}
.air-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--brand),var(--gold));transition:width .5s}
.air-timer{font-variant-numeric:tabular-nums;color:var(--muted);font-size:14px}
.air-grid{display:grid;grid-template-columns:minmax(260px,380px) 1fr;gap:20px;align-items:start}
@media (max-width:820px){.air-grid{grid-template-columns:1fr}.air-avatar{max-width:340px;margin:0 auto}}
.air-avatar{border-radius:22px;overflow:hidden;border:1px solid var(--line);aspect-ratio:400/480;position:relative;box-shadow:0 20px 50px rgba(0,0,0,.45)}
.air-avatar.talking{border-color:var(--brand);box-shadow:0 0 0 3px rgba(63,163,134,.28),0 20px 50px rgba(0,0,0,.45);animation:air-glow 1.6s ease-in-out infinite}
@keyframes air-glow{50%{box-shadow:0 0 0 7px rgba(63,163,134,.12),0 20px 50px rgba(0,0,0,.45)}}
.air-status{margin:12px 2px 0;display:flex;align-items:center;gap:9px;font-size:14px;color:var(--muted);min-height:24px}
.air-dot{width:9px;height:9px;border-radius:50%;background:var(--muted)}
.air-dot.on{background:var(--brand);animation:air-pulse 1.1s infinite}.air-dot.rec{background:var(--bad);animation:air-pulse .9s infinite}
@keyframes air-pulse{50%{transform:scale(1.5);opacity:.55}}
.air-ctrl{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;align-items:center}
.air-ctrl select{max-width:100%;padding:8px 10px;border-radius:10px;background:#122019;color:var(--text);border:1px solid var(--line);font:13px inherit}
.air-card{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:24px}
.air-react{margin:0 0 14px;color:var(--muted);font-style:italic;font-size:15px;line-height:1.5;min-height:22px}
.air-qno{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--gold);margin:0 0 8px;font-weight:700}
.air-q{font-size:clamp(20px,2.6vw,27px);line-height:1.4;font-weight:500;margin:0;min-height:76px}
.air-caret{display:inline-block;width:2px;height:1em;background:var(--brand);margin-left:2px;vertical-align:-2px;animation:air-blink 1s steps(1) infinite}
@keyframes air-blink{50%{opacity:0}}
.air-ans{margin-top:20px;border-top:1px solid var(--line);padding-top:18px}
.air textarea{width:100%;min-height:150px;resize:vertical;padding:14px 16px;border-radius:14px;border:1px solid var(--line);background:rgba(0,0,0,.28);color:var(--text);font:16px/1.55 'Space Grotesk',Arial,sans-serif}
.air textarea:focus{outline:2px solid var(--brand);border-color:transparent}.air textarea:disabled{opacity:.55}
.mi-btn,.air-btn{display:inline-flex;align-items:center;gap:9px;font:500 15px 'Space Grotesk',Arial,sans-serif;color:var(--text);cursor:pointer;padding:12px 20px;border-radius:99px;border:1px solid var(--line);background:rgba(255,255,255,.06);transition:.2s}
.mi-btn:hover:not(:disabled),.air-btn:hover:not(:disabled){background:rgba(255,255,255,.13);border-color:rgba(160,200,180,.45)}
.mi-btn:disabled,.air-btn:disabled{opacity:.4;cursor:not-allowed}
.mi-btn.primary,.air-btn.primary{background:var(--brand);border-color:var(--brand);color:#06130E;font-weight:700}
.mi-btn.primary:hover:not(:disabled),.air-btn.primary:hover:not(:disabled){background:#4DB89A}
.air-btn.small{padding:8px 14px;font-size:13px}
.air-btn.rec{background:rgba(224,112,79,.2);border-color:var(--bad)}
.air-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:12px}
.air-hint{font-size:13px;color:var(--muted);margin:8px 0 0}
.air-err{margin-top:12px;padding:12px 14px;border-radius:12px;background:rgba(224,112,79,.14);border:1px solid rgba(224,112,79,.5);color:#ffb9a6;font-size:14px}
.air details{margin-top:18px;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px 18px}
.air summary{cursor:pointer;font-weight:600}
.air-qa{margin:12px 0;padding-left:12px;border-left:3px solid var(--brand)}
.air-qa b{display:block;margin-bottom:4px}.air-qa p{margin:0;color:var(--muted);font-size:14px;line-height:1.5}
.air-score{display:inline-block;margin-left:8px;padding:2px 10px;border-radius:99px;font-size:12px;font-weight:700;background:rgba(63,163,134,.2)}
.air-big{font-size:64px;font-weight:700;line-height:1}.air-big small{font-size:22px;color:var(--muted)}
.air-check{display:flex;gap:8px;align-items:center;font-size:13px;color:var(--muted);cursor:pointer}
.air-check input{accent-color:var(--brand);width:16px;height:16px}
/* setup */
.ais{max-width:900px;margin:0 auto}
.ais h1{font-size:34px;margin:6px 0 8px}.ais h2{font-size:18px;margin:26px 0 12px}
.ais-sub{color:var(--muted);margin:0 0 24px;line-height:1.6}
.ais-rounds{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px}
.ais-round{text-align:left;padding:26px;border-radius:22px;border:1px solid var(--line);background:var(--card);color:var(--text);cursor:pointer;font-family:inherit;transition:.2s}
.ais-round:hover{border-color:var(--brand);transform:translateY(-3px);background:rgba(63,163,134,.1)}
.ais-round .ic{font-size:40px;display:block;margin-bottom:12px}.ais-round b{font-size:21px;display:block;margin-bottom:6px}
.ais-round span.d{color:var(--muted);line-height:1.55;font-size:14px}
.ais-chips{display:flex;gap:10px;flex-wrap:wrap}
.ais-chip{padding:10px 18px;border-radius:99px;border:1px solid var(--line);background:rgba(255,255,255,.05);color:var(--text);cursor:pointer;font:500 14px 'Space Grotesk',Arial,sans-serif}
.ais-chip.on{background:var(--brand);border-color:var(--brand);color:#06130E;font-weight:700}
.ais select{width:100%;max-width:440px;padding:12px 14px;border-radius:12px;background:#122019;color:var(--text);border:1px solid var(--line);font:15px inherit}
.ais-back{background:none;border:none;color:var(--brand);cursor:pointer;font:600 14px inherit;padding:0;margin-bottom:10px}
.ais-link{background:none;border:none;color:var(--muted);text-decoration:underline;cursor:pointer;font:13px inherit;margin-top:28px}
`;
