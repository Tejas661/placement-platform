// Shared look for the Career roadmap and Code review pages (same theme as the Resume analyzer).
export const gxCss = `
@import url('https://fonts.googleapis.com/css2?family=Sora:wght@500;700&family=Inter:wght@400;500;600&display=swap');
.gx{--paper:#F5F3EE;--card:#fff;--ink:#1A1F1C;--muted:#6B7280;--line:#E6E2D9;--brand:#1F6F5C;--soft:#E3F0EB;--bad:#B4372E;--warn:#8A5A0B;--gold:#B9770E;
  min-height:100vh;text-align:left;background:var(--paper);color:var(--ink);font-family:Inter,sans-serif;padding:32px 20px 90px}
.gx *{box-sizing:border-box}
.gx-wrap{max-width:980px;margin:0 auto}
.gx-crumbs{display:flex;gap:8px;font-size:14px;color:var(--muted)}
.gx-crumbs a{color:var(--brand);text-decoration:none;font-weight:600}
.gx-eyebrow{margin:28px 0 4px;color:var(--brand);font:600 12px Inter;letter-spacing:.12em;text-transform:uppercase}
.gx h1{margin:0 0 8px;font:700 32px Sora,sans-serif}
.gx h2{margin:0 0 12px;font:600 17px Sora,sans-serif}
.gx h3{margin:18px 0 8px;font:600 14px Inter,sans-serif}
.gx-sub,.gx-muted{color:var(--muted)}
.gx-sub{margin:0 0 22px}
.gx-muted{font-size:13px}
.gx-card{padding:22px;border-radius:16px;background:var(--card);border:1px solid var(--line);margin-top:16px}
.gx-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}
.gx-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.gx-between{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.gx-label{display:block;margin:16px 0 6px;font-size:13px;font-weight:600}
.gx-input,.gx select,.gx textarea{width:100%;padding:11px 13px;border-radius:12px;border:1px solid var(--line);background:#fff;color:var(--ink);font:15px Inter,sans-serif}
.gx textarea{resize:vertical}.gx textarea.code{font:13px/1.5 ui-monospace,Menlo,Consolas,monospace;min-height:260px;tab-size:4}
.gx-input:focus,.gx select:focus,.gx textarea:focus{outline:2px solid var(--brand);border-color:transparent}
.gx-btn{padding:12px 20px;border:none;border-radius:12px;cursor:pointer;font:600 15px Inter,sans-serif;color:#fff;background:var(--brand)}
.gx-btn:hover:not(:disabled){filter:brightness(1.1)}.gx-btn:disabled{opacity:.6;cursor:wait}
.gx-btn.ghost{background:#fff;color:var(--brand);border:1px solid var(--line)}
.gx-btn.wide{width:100%;margin-top:20px;padding:15px}
.gx-btn:focus-visible,.gx-chipbtn:focus-visible,.gx-tab:focus-visible{outline:2px solid #3FA386;outline-offset:3px}
.gx-chipbtn{padding:8px 15px;border-radius:99px;border:1px solid var(--line);background:#fff;color:var(--ink);cursor:pointer;font:500 14px Inter}
.gx-chipbtn.on{background:var(--brand);border-color:var(--brand);color:#fff}
.gx-tabs{display:flex;gap:6px;border-bottom:1px solid var(--line);margin-top:18px;flex-wrap:wrap}
.gx-tab{padding:10px 16px;border:none;background:none;cursor:pointer;font:600 14px Inter;color:var(--muted);border-bottom:2px solid transparent}
.gx-tab.on{color:var(--brand);border-color:var(--brand)}
.gx-chip{display:inline-block;padding:5px 12px;border-radius:99px;font-size:13px;font-weight:500;margin:0 6px 6px 0}
.gx-chip.good{background:var(--soft);color:var(--brand)}.gx-chip.bad{background:#FBE4E1;color:var(--bad)}
.gx-chip.warn{background:#FDF1D8;color:var(--warn)}.gx-chip.plain{background:#EFEDE6;color:var(--ink)}
.gx-pill{display:inline-block;padding:2px 9px;border-radius:99px;font:700 11px Inter;text-transform:uppercase;letter-spacing:.05em}
.gx-pill.high,.gx-pill.hard{background:#FBE4E1;color:var(--bad)}.gx-pill.medium{background:#FDF1D8;color:var(--warn)}
.gx-pill.low,.gx-pill.easy{background:var(--soft);color:var(--brand)}
.gx-bar{height:8px;border-radius:8px;background:var(--line);overflow:hidden}
.gx-bar i{display:block;height:100%;background:var(--brand);transition:width .6s}
.gx-err{margin-top:16px;padding:13px 16px;border-radius:12px;background:#FBE4E1;color:var(--bad)}
.gx-note{margin-top:14px;padding:12px 16px;border-radius:12px;background:#FDF1D8;color:var(--warn);font-size:14px}
.gx-quote{margin:8px 0;padding:10px 14px;border-left:3px solid var(--brand);background:#FBFAF7;border-radius:0 10px 10px 0;font-size:14px}
.gx ul,.gx ol{margin:0;padding-left:20px;line-height:1.75;font-size:14px}
.gx-stat b{display:block;font:700 26px Sora,sans-serif;color:var(--brand)}.gx-stat span{font-size:12px;color:var(--muted)}
.gx-task{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-bottom:1px solid var(--line)}
.gx-task:last-child{border-bottom:none}
.gx-task input{margin-top:4px;width:18px;height:18px;accent-color:var(--brand);cursor:pointer}
.gx-task.done .t{text-decoration:line-through;color:var(--muted)}
.gx-task .t{font-weight:500;font-size:15px}.gx-task .d{font-size:13px;color:var(--muted);margin-top:2px}
.gx-day{margin:18px 0 2px;font:700 12px Inter;letter-spacing:.08em;text-transform:uppercase;color:var(--brand)}
.gx-week{padding:8px 14px;border-radius:12px;border:1px solid var(--line);background:#fff;cursor:pointer;font:600 13px Inter;text-align:center;min-width:64px}
.gx-week small{display:block;font:500 11px Inter;color:var(--muted)}
.gx-week.on{border-color:var(--brand);box-shadow:0 0 0 2px var(--soft)}
.gx-week.complete{background:var(--soft);border-color:var(--brand)}.gx-week.behind{border-color:#E8B4AE;background:#FDF3F1}
.gx-code{font:12.5px/1.5 ui-monospace,Menlo,Consolas,monospace;background:#F3F1EA;padding:2px 6px;border-radius:6px}
`;

export const scoreColor = (n) => (n >= 75 ? "#1F8A5B" : n >= 50 ? "#B9770E" : "#B4372E");
