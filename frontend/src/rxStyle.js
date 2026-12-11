// Look shared by the recruiter AI windows (same colours as the recruiter dashboard).
export const rxCss = `
.rx-back{position:fixed;inset:0;background:rgba(23,34,53,.55);z-index:1000;display:flex;align-items:flex-start;justify-content:center;padding:28px 14px;overflow-y:auto}
.rx{width:100%;max-width:860px;background:#f5f7fb;color:#172235;border-radius:18px;padding:24px;font-family:'DM Sans',Arial,sans-serif;text-align:left;box-shadow:0 30px 70px rgba(0,0,0,.35)}
.rx *{box-sizing:border-box}
.rx-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}
.rx h2{margin:0;font-size:22px;color:#172235}.rx h3{margin:16px 0 8px;font-size:14px;color:#172235}
.rx-sub{margin:4px 0 0;color:#778397;font-size:14px;line-height:1.5}
.rx-x{border:none;background:#e8edf3;border-radius:10px;width:34px;height:34px;cursor:pointer;color:#172235;font-size:16px}
.rx-card{background:#fff;border:1px solid #e8edf3;border-radius:14px;padding:16px;margin-top:12px}
.rx-note{margin-top:12px;padding:11px 14px;border-radius:12px;background:#edf2ff;color:#3459d1;font-size:13px;line-height:1.5}
.rx-err{margin-top:12px;padding:11px 14px;border-radius:12px;background:#fde8e5;color:#b4372e;font-size:14px}
.rx-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.rx-btn{padding:8px 14px;border-radius:10px;border:1px solid #d7deea;background:#fff;color:#172235;cursor:pointer;font:600 13px 'DM Sans',Arial,sans-serif}
.rx-btn:hover:not(:disabled){border-color:#3459d1;color:#3459d1}.rx-btn:disabled{opacity:.5;cursor:wait}
.rx-btn.blue{background:#3459d1;border-color:#3459d1;color:#fff}.rx-btn.blue:hover:not(:disabled){background:#2a49b0;color:#fff}
.rx-chip{display:inline-block;padding:3px 10px;border-radius:99px;font-size:12px;font-weight:600;margin:0 6px 6px 0}
.rx-chip.good{background:#e0f3ea;color:#1f8a5b}.rx-chip.bad{background:#fde8e5;color:#b4372e}.rx-chip.plain{background:#edf0f5;color:#52607a}
.rx-cand{display:grid;grid-template-columns:44px 1fr auto;gap:14px;align-items:start}
.rx-rank{width:44px;height:44px;border-radius:12px;background:#edf2ff;color:#3459d1;display:grid;place-items:center;font:800 16px 'Manrope',Arial,sans-serif}
.rx-score{text-align:center;min-width:64px}.rx-score b{display:block;font:800 26px 'Manrope',Arial,sans-serif;line-height:1}.rx-score small{color:#778397;font-size:11px}
.rx-flag{margin:6px 0 0;color:#8a5a0b;font-size:13px;background:#fdf1d8;border-radius:8px;padding:6px 10px}
.rx-sum{margin:8px 0 4px;font-size:14px;line-height:1.5}.rx-ver{margin:0;font-size:13px;color:#52607a}
.rx-q{margin:10px 0;padding-left:12px;border-left:3px solid #3459d1;font-size:14px;line-height:1.5}.rx-q small{display:block;color:#778397}
.rx textarea,.rx input[type=text],.rx select{width:100%;padding:10px 12px;border-radius:10px;border:1px solid #d7deea;background:#fff;font:14px 'DM Sans',Arial,sans-serif;color:#172235}
.rx textarea{resize:vertical;line-height:1.55}
.rx-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;margin-top:14px}
.rx-stat{background:#fff;border:1px solid #e8edf3;border-radius:14px;padding:14px}.rx-stat b{display:block;font:800 26px 'Manrope',Arial,sans-serif;color:#3459d1}.rx-stat span{font-size:12px;color:#778397}
.rx-bar{height:8px;border-radius:8px;background:#e8edf3;overflow:hidden;margin-top:5px}.rx-bar i{display:block;height:100%;background:#3459d1}
.rx-adv{margin:8px 0;padding:10px 14px;border-radius:12px;background:#fff;border:1px solid #e8edf3;font-size:14px;line-height:1.5}
@media(max-width:600px){.rx-cand{grid-template-columns:1fr}.rx{padding:16px}}
`;
