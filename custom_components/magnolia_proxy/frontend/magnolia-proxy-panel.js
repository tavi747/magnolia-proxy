// Magnolia Proxy sidebar panel: master/detail inspector.
// Design source: dev/redesign/b-master-detail (standalone simulator sharing this logic).

// Model label given to every device created from the panel.
const DEVICE_MODEL = "Magnolia Virtual Device";

const PANEL_CSS = `
:host{
  display:block; height:100vh; height:100dvh;
  --bg:var(--primary-background-color,#fafafa); --surface:var(--card-background-color,#fff);
  --text:var(--primary-text-color,#212121); --text2:var(--secondary-text-color,#727272);
  --line:var(--divider-color,#e0e0e0); --accent:var(--primary-color,#03a9f4);
  --mp-on-accent:var(--text-primary-color,#fff);
  --mp-danger:var(--error-color,#db4437); --mp-ok:var(--success-color,#43a047); --mp-warn:var(--warning-color,#ffa726);
  --mp-ok-text:color-mix(in srgb,var(--mp-ok) 65%,var(--text));
  --mp-warn-text:color-mix(in srgb,var(--mp-warn) 55%,var(--text));
  --mp-soft:color-mix(in srgb,var(--accent) 10%,transparent);
  --mp-soft2:color-mix(in srgb,var(--accent) 18%,transparent);
  --mp-field:color-mix(in srgb,var(--text) 5%,var(--surface));
  --mp-shadow:0 10px 40px rgba(0,0,0,.35);
  --mono:ui-monospace,"SF Mono",SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;
  --sans:var(--paper-font-body1_-_font-family,Roboto),system-ui,-apple-system,"Segoe UI",Arial,sans-serif;
  --ease:cubic-bezier(.2,.8,.2,1);
  --sl:env(safe-area-inset-left,0px); --sr:env(safe-area-inset-right,0px); --sb:env(safe-area-inset-bottom,0px);
}
[hidden]{display:none!important}
#wrap{position:relative;height:100%;background:var(--bg);color:var(--text);font:16px/1.45 var(--sans);-webkit-font-smoothing:antialiased;overflow:hidden;-webkit-text-size-adjust:100%}
.app{display:grid;grid-template-rows:minmax(0,1fr);height:100%}
*{box-sizing:border-box}
button,input,select{font:inherit;color:inherit}
button{cursor:pointer;-webkit-tap-highlight-color:transparent}
:focus{outline:none}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:6px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.mono{font-family:var(--mono)}
.i{width:20px;height:20px;flex:none}
/* ---------- Buttons / fields ---------- */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 16px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--text);font-weight:600;font-size:15px;text-decoration:none;white-space:nowrap}
.btn:hover{background:var(--mp-soft)}
.btn.primary{background:var(--accent);border-color:var(--accent);color:var(--mp-on-accent)}
.btn.primary:hover{filter:brightness(1.08)}
.btn.tonal{background:var(--mp-soft2);border-color:transparent;color:var(--accent)}
.btn.danger{color:var(--mp-danger);border-color:transparent;background:transparent}
.btn.danger.solid{background:var(--mp-danger);color:var(--surface);border-color:var(--mp-danger)}
.btn.ghost{border-color:transparent;background:transparent}
.btn[disabled],.btn[aria-disabled="true"]{opacity:.5;cursor:not-allowed;filter:none}
.btn[aria-pressed="true"]{background:var(--mp-warn);border-color:var(--mp-warn);color:#1a1200}
.iconbtn{display:inline-grid;place-items:center;width:44px;height:44px;border-radius:12px;border:0;background:transparent;color:var(--text)}
.iconbtn:hover{background:var(--mp-soft)}
label.l,.fl{display:block;font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--text2);margin:0 0 6px}
.field{margin:0 0 16px}
.in{width:100%;min-height:48px;padding:10px 14px;border-radius:12px;border:1px solid var(--line);background:var(--mp-field);color:var(--text);font-size:16px}
.in:focus-visible{outline:2px solid var(--accent);outline-offset:1px;border-color:var(--accent)}
select.in{appearance:none;-webkit-appearance:none;padding-right:40px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238a97a6' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 12px center;background-size:20px}
.hint{font-size:13px;color:var(--text2);margin:6px 0 0}
.rc .rd.sq{border-radius:6px}
.rc .rd.sq::after{border-radius:3px}
.hint .bad{color:var(--mp-danger);font-weight:600}
.in.mono{font-family:var(--mono);font-size:15px}
.rpc{margin:6px 0 0}
.rpc .rc{margin:0 0 6px;padding:10px 12px}
.rpc .rs .mono{font-family:var(--mono);font-size:12.5px;overflow-wrap:anywhere}
.combo{position:relative}
.sug{position:absolute;z-index:20;left:0;right:0;top:calc(100% + 4px);margin:0;padding:4px;list-style:none;max-height:min(280px,45vh);overflow-y:auto;overscroll-behavior:contain;background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:var(--mp-shadow)}
.sug li{display:grid;grid-template-columns:1fr auto;column-gap:10px;padding:8px 10px;border-radius:8px;cursor:pointer;min-height:44px;align-content:center}
.sug li:hover{background:var(--mp-soft)}
.sug li[aria-selected="true"]{background:var(--mp-soft2)}
.sug .sn{font-weight:600;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sug .ss{font-size:13px;color:var(--text2);white-space:nowrap}
.sug .se{grid-column:1/-1;font:13px var(--mono);color:var(--text2);overflow-wrap:anywhere}
fieldset{border:0;margin:0 0 16px;padding:0;min-width:0}
legend{padding:0}

/* radio cards */
.rc{position:relative;display:flex;gap:12px;align-items:flex-start;padding:12px 14px;margin:0 0 8px;border:1px solid var(--line);border-radius:12px;background:var(--mp-field);min-height:48px;cursor:pointer}
.rc input{position:absolute;opacity:0;inset:0;margin:0;cursor:pointer}
.rc .rd{flex:none;width:20px;height:20px;border-radius:50%;border:2px solid var(--text2);margin-top:2px;display:grid;place-items:center}
.rc .rd::after{content:"";width:10px;height:10px;border-radius:50%;background:var(--accent);transform:scale(0);transition:transform .15s var(--ease)}
.rc:has(input:checked){border-color:var(--accent);background:var(--mp-soft)}
.rc:has(input:checked) .rd{border-color:var(--accent)}
.rc:has(input:checked) .rd::after{transform:scale(1)}
.rc:has(input:focus-visible){outline:2px solid var(--accent);outline-offset:2px}
.rc:has(input:disabled){opacity:.55;cursor:not-allowed}
.rc .rt{display:block;font-weight:600;font-size:15px}
.rc .rs{display:block;font-size:13px;color:var(--text2);margin-top:2px;overflow-wrap:anywhere}
.rc.sub{margin-left:0}
.nest{margin:4px 0 10px 12px;padding-left:12px;border-left:2px solid var(--line)}

/* ---------- Stage / screens ---------- */
.stage{position:relative;overflow:hidden;min-height:0}
.screen{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;background:var(--bg);transition:transform .34s var(--ease),visibility 0s linear 0s}
/* Header, search, footer and bottom bar never scroll; only .scroll does. */
.screen > *:not(.scroll){flex:none}
.scroll{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
#railScreen{transform:none}
#detailScreen{transform:translateX(100%);visibility:hidden;transition:transform .34s var(--ease),visibility 0s linear .34s;box-shadow:-12px 0 30px rgba(0,0,0,.12)}
.stage[data-screen="detail"] #railScreen{transform:translateX(-22%)}
.stage[data-screen="detail"] #detailScreen{transform:none;visibility:visible;transition:transform .34s var(--ease),visibility 0s}

/* ---------- Rail ---------- */
.rhead{padding:14px calc(16px + var(--sr)) 8px calc(16px + var(--sl))}
.brand{display:flex;align-items:center;gap:10px;margin:0 0 12px}
.mark{width:32px;height:32px;border-radius:10px;background:var(--accent);color:var(--mp-on-accent);display:grid;place-items:center}
.mark .i{width:18px;height:18px}
.brand h1{margin:0;font-size:20px;line-height:1.2;letter-spacing:-.02em;font-weight:700}
.brand small{display:block;margin-top:2px;color:var(--text2);font-size:12.5px;font-weight:500;letter-spacing:0}
.search{position:relative}
.search .i{position:absolute;left:13px;top:15px;width:18px;height:18px;color:var(--text2);pointer-events:none}
.search input{padding-left:42px;padding-right:44px}
.rps{position:sticky;top:-8px;z-index:2;margin:-8px 0 6px;padding:8px 0;background:var(--surface)}
.rps input{padding-right:14px}
.rps .i{top:23px}
.rpg{margin:0 0 14px}
.rpg-h{display:flex;align-items:center;gap:6px;width:100%;min-height:32px;margin:0;padding:4px 0;border:0;background:none;font:inherit;color:inherit;letter-spacing:inherit;text-transform:inherit;text-align:left;cursor:pointer;border-radius:6px}
.rpg-h:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.rpg-h .chev{width:16px;height:16px;flex:none;transform:rotate(90deg);transition:transform .2s var(--ease)}
.rpg-h[aria-expanded="false"] .chev{transform:none}
.rpg-h .n{margin-left:4px}
.rpg-h .sel{margin-left:auto;font-weight:500;letter-spacing:0;text-transform:none;color:var(--accent);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.rpg legend{width:100%}
.rpg.closed{margin-bottom:6px}
.sgrp{margin:0 0 14px}
.sgrp .rows{margin:0}
.sg-hd{margin:0;font-size:13px;font-weight:600;color:var(--text2)}
.sg-h{gap:8px;min-height:38px;padding:4px 2px 6px}
.sg-h .dot{width:8px;height:8px;box-shadow:none}
.sg-h .sgname{color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:0 1 auto}
.sg-h .sgsub{font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:0 10 auto}
.sg-h .n{flex:none;margin-left:auto;font-weight:500;opacity:.75}
.sg-h[aria-disabled="true"]{cursor:default}
.sg-h[aria-disabled="true"] .chev{opacity:.35}
.rpg.closed legend{margin-bottom:0}
.row[draggable="true"]{cursor:grab}
.seg{margin-left:auto;display:inline-flex;padding:3px;border-radius:99px;border:1px solid var(--line);background:var(--surface)}
.seg button{min-height:30px;padding:0 12px;border:0;border-radius:99px;background:transparent;color:var(--text2);font:inherit;font-size:13px;font-weight:600}
.seg button[aria-pressed="true"]{background:var(--mp-soft2);color:var(--accent)}
.seg button:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.sechead{flex-wrap:wrap}
.sechead .seg + .filterchip{margin-left:0}
.ordhint{margin:-2px 2px 8px}
.rline{display:flex;align-items:stretch}
.rline .rmain{flex:1;min-width:0}
.ord{flex:none;display:flex;flex-direction:column;justify-content:center;padding:0 6px 0 0}
.ord button{display:grid;place-items:center;width:40px;height:32px;border:0;border-radius:10px;background:transparent;color:var(--text2)}
.ord button:hover{background:var(--mp-soft);color:var(--text)}
.ord button[aria-disabled="true"]{opacity:.3;cursor:default;background:transparent}
.ord .i{width:18px;height:18px}
.row.main{background:color-mix(in srgb,var(--accent) 7%,var(--surface));box-shadow:inset 4px 0 0 var(--accent)}
.row.main[data-open="true"]{background:var(--mp-soft2)}
.mainbadge{flex:none;align-self:center;padding:1px 8px;border-radius:99px;background:var(--accent);color:var(--text-primary-color,#fff);font-size:11.5px;font-weight:700;letter-spacing:.02em}
.rnameline{display:flex;align-items:center;gap:8px;min-width:0}
.row.ins-before{box-shadow:inset 0 3px 0 var(--accent)}
.row.ins-after{box-shadow:inset 0 -3px 0 var(--accent)}
.row.main.ins-before{box-shadow:inset 4px 0 0 var(--accent),inset 0 3px 0 var(--accent)}
.row.main.ins-after{box-shadow:inset 4px 0 0 var(--accent),inset 0 -3px 0 var(--accent)}
.row.dragging{opacity:.45}
.dnd .dev[data-drop]{outline:2px dashed transparent;outline-offset:-2px}
.dnd .dev.drop{outline-color:var(--accent);background:var(--mp-soft2)}
.addrow .count{margin-left:auto}
.addrow + .addrow{margin-top:10px}
.dndhint{display:none;text-align:center;margin:10px 0 0}
@media (hover:hover) and (pointer:fine){[data-wide="1"] .dndhint{display:block}}
.rpw{margin:0 0 16px;padding:12px 14px;border-radius:12px;border:1px solid color-mix(in srgb,var(--mp-warn) 55%,transparent);background:color-mix(in srgb,var(--mp-warn) 10%,transparent)}
.rpw p{margin:4px 0 8px;font-size:13px;color:var(--text2)}
.refs{list-style:none;margin:4px 0 0;padding:0}
.refs li{padding:6px 0;border-top:1px solid var(--line);font-size:14px}
.refs li:first-child{border-top:0}
.refs a{color:var(--accent);font-weight:600;text-decoration:none}
.refs a:hover{text-decoration:underline}
.refs .rk{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--text2);margin-right:4px}
.refs .rs{font-size:12.5px;color:var(--text2);margin-top:2px}
.fl .n{margin-left:8px;font-weight:600;letter-spacing:0;opacity:.75}
.search kbd{position:absolute;right:12px;top:13px;font:12px/1 var(--mono);color:var(--text2);border:1px solid var(--line);border-radius:6px;padding:4px 7px;background:var(--surface);pointer-events:none;display:none}
@media (hover:hover) and (pointer:fine){.search kbd{display:block}}
.sect{margin:14px calc(16px + var(--sr)) 6px calc(16px + var(--sl));font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--text2)}
.devlist{list-style:none;margin:0 calc(10px + var(--sr)) 0 calc(10px + var(--sl));padding:0}
.area{margin:10px calc(16px + var(--sr)) 2px calc(24px + var(--sl));font-size:12.5px;font-weight:600;color:var(--text2);display:flex;align-items:center;gap:6px}
.area .n{font-weight:500;opacity:.75}
.area{margin-top:6px;margin-left:calc(16px + var(--sl))}
.areah{display:flex;align-items:center;gap:6px;width:100%;min-height:36px;padding:4px 6px;border:0;border-radius:8px;background:none;font:inherit;color:inherit;text-align:left}
@media (hover:hover){.areah:hover{background:var(--mp-soft)}}
.areah .chev{width:16px;height:16px;flex:none;transform:rotate(90deg);transition:transform .2s var(--ease)}
.areah[aria-expanded="false"] .chev{transform:none}
.areah[aria-disabled="true"]{cursor:default}
.areah[aria-disabled="true"] .chev{opacity:.35}
.areah .sel{margin-left:auto;font-weight:500;color:var(--accent);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.rarea{margin:16px 2px 6px;font-size:12.5px;font-weight:600;color:var(--text2);display:flex;align-items:center;gap:6px}
.rarea .n{font-weight:500;opacity:.75}
.dev{position:relative;display:flex;align-items:center;gap:12px;width:100%;min-height:60px;padding:8px 12px 8px 14px;border:0;border-radius:14px;background:transparent;text-align:left;margin-bottom:2px}
.dev:hover{background:var(--mp-soft)}
.dev[aria-current="true"]{background:var(--mp-soft2)}
.dev[aria-current="true"]::before{content:"";position:absolute;left:0;top:14px;bottom:14px;width:3px;border-radius:3px;background:var(--accent)}
.dot{width:10px;height:10px;border-radius:50%;flex:none;background:var(--text2);box-shadow:0 0 0 3px var(--mp-soft)}
.dot.st-ok{background:var(--mp-ok)} .dot.st-warn{background:var(--mp-warn)} .dot.st-empty{background:transparent;border:2px solid var(--text2);box-shadow:none}
.dtxt{flex:1;min-width:0;display:flex;flex-direction:column}
.dname{font-weight:600;font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsub{font-size:13px;color:var(--text2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.count{flex:none;min-width:26px;text-align:center;padding:2px 8px;border-radius:99px;background:var(--mp-soft);font-size:13px;font-weight:600;font-variant-numeric:tabular-nums;color:var(--text2)}
.dev .chev{color:var(--text2);width:18px;height:18px}
.dev mark,.rname mark{background:var(--mp-soft2);color:inherit;border-radius:3px}
.rfoot{padding:10px calc(16px + var(--sr)) calc(12px + var(--sb)) calc(16px + var(--sl));border-top:1px solid var(--line);background:var(--bg)}
.rfoot{display:flex;gap:8px}
.rfoot .grow{flex:1}
.rfoot .iconbtn{flex:none;width:48px;height:48px;border-radius:12px;border:1px solid var(--line)}
.rfoot .iconbtn.tonal{background:var(--mp-soft2);border-color:transparent;color:var(--accent)}
.rfoot .iconbtn.tonal:hover{filter:brightness(1.12)}
.rfoot .iconbtn:disabled{opacity:.4}
.hl{margin:0;padding:0 0 0 18px;font-size:14px;overflow-wrap:anywhere}
.hl li{margin:0 0 4px}
.bk{margin:0 0 18px}
.bk .btn{width:100%}
.bk-sum{list-style:none;margin:0 0 14px;padding:0}
.bk-sum li{padding:8px 0;border-bottom:1px solid var(--line);font-size:14px}
.bk-sum li:last-child{border-bottom:0}
.bk-sum .who{display:block;color:var(--text2);font-size:13px;overflow-wrap:anywhere}
.bk-sum .del{color:var(--mp-danger);font-weight:600}
.bk-sum .warn{color:var(--mp-warn-text);font-weight:600}
.none{margin:24px 20px;text-align:center;color:var(--text2);font-size:14px}

/* ---------- Detail ---------- */
.dhead{padding:8px calc(12px + var(--sr)) 10px calc(8px + var(--sl));border-bottom:1px solid var(--line);background:var(--surface)}
.dtop{display:flex;align-items:center;gap:4px;min-height:44px}
.dtop .back{margin-right:2px}
.dtitle{flex:1;min-width:0;padding-left:4px}
.dtitle h2{margin:0;font-size:22px;line-height:1.15;font-weight:700;letter-spacing:-.02em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dtitle h2:focus{outline:none}
.dtitle p{margin:2px 0 0;font-size:13.5px;color:var(--text2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dact{display:flex;gap:8px;padding:8px 0 0 8px;flex-wrap:wrap}
.dact .btn{min-height:44px;padding:0 14px;font-size:14.5px}
.dwrap{max-width:760px;margin:0 auto;padding:16px calc(14px + var(--sr)) 24px calc(14px + var(--sl))}
.banner{position:sticky;top:8px;z-index:5;display:flex;gap:10px;align-items:flex-start;margin:0 0 14px;padding:12px 8px 12px 14px;border-radius:14px;background:var(--surface);border:1px solid var(--mp-danger);border-left-width:5px;box-shadow:0 6px 20px rgba(0,0,0,.12);color:var(--text)}
.banner .i{color:var(--mp-danger);margin-top:2px}
.banner div{flex:1;min-width:0;font-size:14.5px;overflow-wrap:anywhere}
.banner strong{display:block}
.sechead{display:flex;align-items:center;gap:10px;margin:4px 2px 8px;min-height:32px}
.sechead h3{margin:0;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--text2)}
.sechead .count{background:var(--mp-soft2);color:var(--accent)}
.chip{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:99px;font-size:13px;font-weight:600;background:var(--mp-soft);color:var(--text2);font-variant-numeric:tabular-nums;white-space:nowrap;max-width:46vw;overflow:hidden;text-overflow:ellipsis}
.chip[data-st="on"],.chip[data-st="home"],.chip[data-st="open"],.chip[data-st="opening"],.chip[data-st="closing"]{background:rgba(46,139,87,.16);color:var(--mp-ok-text)}
.chip[data-st="unavailable"],.chip[data-st="unknown"]{background:rgba(201,138,11,.18);color:var(--mp-warn-text)}
button.chip{border:0;min-height:36px}
.rows{list-style:none;margin:0 0 14px;padding:0;background:var(--surface);border:1px solid var(--line);border-radius:18px;overflow:hidden}
.row+.row{border-top:1px solid var(--line)}
.rmain{display:flex;align-items:center;gap:12px;width:100%;min-height:68px;padding:10px 14px;background:transparent;border:0;text-align:left}
.rmain:hover{background:var(--mp-soft)}
.rmain:focus-visible{outline-offset:-3px;border-radius:0}
.ico{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--mp-soft2);color:var(--accent)}
.ico.energy{background:rgba(201,138,11,.18);color:var(--mp-warn-text)}
.rtxt{flex:1;min-width:0;display:flex;flex-direction:column}
.rname{font-weight:600;font-size:16.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rsub{font:12.5px/1.35 var(--mono);color:var(--text2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rmain .chev{width:18px;height:18px;color:var(--text2);transition:transform .2s var(--ease)}
.row[data-open="true"] .rmain .chev{transform:rotate(90deg)}
.row[data-open="true"]{background:var(--mp-soft)}
.panel{padding:4px 16px 18px}
.panel.fresh{animation:drop .26s var(--ease)}
@keyframes drop{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
.eid{display:flex;align-items:center;gap:2px;width:100%;min-height:48px;padding:1px 4px 1px 0;border-radius:12px;border:1px dashed var(--line);background:var(--surface);font:13.5px/1.35 var(--mono);text-align:left;overflow-wrap:anywhere}
.eid input{flex:1;min-width:0;min-height:44px;padding:8px 12px;border:0;border-radius:11px;outline:0;background:transparent;color:var(--text);font:15px/1.35 var(--mono)}
.eid .iconbtn{flex:none}
.eid .iconbtn:disabled{opacity:.4}
.eid .i{color:var(--accent);width:18px;height:18px}
.eid:hover{border-color:var(--accent)}
.eid:focus-within:has(input:focus){border-style:solid;border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.eid .pre{flex:none;max-width:50%;padding-left:12px;color:var(--text2);font-size:15px;cursor:text}
.eid .pre + input{padding-left:0}
.eid:has([aria-invalid="true"]){border-color:var(--mp-danger)}
.ndid{margin:-2px 0 12px 12px;padding-left:12px;border-left:2px solid var(--line)}
.ndid .hint:empty{display:none}
.eid.copied{border-style:solid;border-color:var(--mp-ok)}
.acts{display:flex;gap:10px;flex-wrap:wrap;margin-top:6px}
.acts .grow{flex:1}
.acts .btn{min-height:48px}
.addrow{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:56px;border-radius:16px;border:2px dashed var(--line);background:transparent;color:var(--accent);font-weight:600;font-size:15.5px}
.addrow:hover{border-color:var(--accent);background:var(--mp-soft)}
.composer{background:var(--surface);border:1px solid var(--accent);border-radius:18px;padding:16px;animation:drop .26s var(--ease);box-shadow:0 0 0 4px var(--mp-soft)}
.composer h3{margin:0 0 14px;font-size:17px;letter-spacing:-.01em}
.composer h3 small{display:block;font-size:13px;font-weight:500;color:var(--text2);letter-spacing:0;margin-top:2px}
.preview{margin:0 0 16px;padding:12px 14px;border-radius:12px;background:var(--mp-soft);border-left:4px solid var(--accent)}
.preview .fl{margin-bottom:4px}
.preview .pe{font:14px/1.4 var(--mono);overflow-wrap:anywhere;font-weight:600}
.preview .pe.ph{color:var(--text2);font-weight:400}
.preview p{margin:6px 0 0;font-size:14px;overflow-wrap:anywhere}
.preview p.warn{color:var(--mp-warn-text)}
.empty{text-align:center;padding:28px 18px;color:var(--text2)}
.empty .ill{width:64px;height:64px;margin:0 auto 12px;border-radius:20px;background:var(--mp-soft2);color:var(--accent);display:grid;place-items:center}
.empty .ill .i{width:30px;height:30px}
.empty h3{margin:0 0 4px;color:var(--text);font-size:18px}
.empty p{margin:0 0 14px;font-size:14.5px}
.filterchip .i{width:14px;height:14px}
.filterchip{margin-left:auto;display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 12px;border-radius:99px;border:1px solid var(--line);background:var(--surface);font-size:13px}
.bottombar{display:none}
.skel{height:68px;margin:0 0 1px;background:linear-gradient(90deg,var(--mp-soft) 25%,var(--mp-soft2) 50%,var(--mp-soft) 75%);background-size:200% 100%;animation:shim 1.3s linear infinite;border-radius:14px;margin-bottom:8px}
@keyframes shim{to{background-position:-200% 0}}
.empty-detail{display:none}

/* ---------- Sheet ---------- */
.scrim{position:fixed;inset:0;z-index:100;background:rgba(10,16,24,.5);animation:fade .2s}
.sheet{position:fixed;z-index:101;left:0;right:0;bottom:0;max-height:92vh;max-height:92dvh;display:flex;flex-direction:column;background:var(--surface);color:var(--text);border-radius:24px 24px 0 0;box-shadow:var(--mp-shadow);animation:up .32s var(--ease)}
.sheet:focus{outline:none}
.grab{width:40px;height:5px;border-radius:3px;background:var(--line);margin:8px auto 0;flex:none}
.sheet h2{margin:0;padding:12px calc(20px + var(--sr)) 6px calc(20px + var(--sl));font-size:20px;letter-spacing:-.02em}
.sbody{flex:1;min-height:0;overflow-y:auto;padding:8px calc(20px + var(--sr)) 12px calc(20px + var(--sl));overscroll-behavior:contain}
.sbody p{margin:0 0 14px}
.sfoot{display:flex;gap:10px;padding:12px calc(20px + var(--sr)) calc(14px + var(--sb)) calc(20px + var(--sl));border-top:1px solid var(--line);flex:none}
.sfoot .btn{flex:1;min-height:50px}
.serr{margin:0 0 14px;padding:10px 12px;border-radius:12px;border:1px solid var(--mp-danger);font-size:14px}
@keyframes up{from{transform:translateY(100%)}to{transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
.rp{list-style:none;margin:0;padding:0}
.rp>li{padding:12px 0;border-top:1px solid var(--line)}
.rp>li:first-child{border-top:0;padding-top:0}
.rp .top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:2px}
.rp .top strong{font-size:16px}
.chips{display:flex;flex-wrap:wrap;gap:8px;padding:10px;border-radius:14px;background:var(--mp-soft);min-height:60px;align-items:center}
.chip{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 6px 0 10px;border-radius:99px;background:var(--surface);border:1px solid var(--line);font-weight:600;font-size:14.5px;cursor:grab;user-select:none}
.chip:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.chip .grip{color:var(--text2);display:inline-grid}
.chip.fixed{padding-right:14px}
.chip .x{display:inline-grid;place-items:center;width:28px;height:28px;border:0;border-radius:99px;background:transparent;color:var(--text2)}
.chip .x:hover{background:var(--mp-soft2);color:var(--text)}
.chip.dragging{opacity:.4}
.chip.ins-l{box-shadow:-3px 0 0 var(--accent)} .chip.ins-r{box-shadow:3px 0 0 var(--accent)}
.chip.add{cursor:pointer;background:transparent;border-style:dashed;color:var(--accent);padding:0 14px 0 10px;font:inherit;font-weight:600;font-size:14.5px}
.fmtadd{margin-top:8px;border:1px solid var(--line);border-radius:14px;padding:10px;background:var(--surface)}
.fmtadd ul{list-style:none;margin:8px 0 0;padding:0}
.fmtadd li button{display:block;width:100%;text-align:left;min-height:44px;padding:0 12px;border:0;border-radius:10px;background:transparent;color:var(--text);font:inherit;font-size:15px}
.fmtadd li button:hover,.fmtadd li button:focus-visible{background:var(--mp-soft2)}
.rsbox{margin-top:18px;padding-top:16px;border-top:1px solid var(--line)}
.rsbox .btn{margin-top:10px}
.rslist{list-style:none;margin:10px 0 0;padding:0;max-height:240px;overflow:auto;border:1px solid var(--line);border-radius:12px}
.rslist li{padding:8px 12px;border-top:1px solid var(--line);font-size:13.5px;overflow-wrap:anywhere}
.rslist li:first-child{border-top:0}
.rslist .mono{font-family:var(--mono)} .rslist .old{color:var(--text2);text-decoration:line-through}
.rswarn{margin-top:10px;padding:10px 12px;border-radius:12px;border:1px solid color-mix(in srgb,var(--mp-warn) 55%,transparent);background:color-mix(in srgb,var(--mp-warn) 10%,transparent);font-size:14px}
.fmtprev{margin-top:14px;padding:12px 14px;border-radius:12px;border:1px solid var(--line)}
.fmtprev .pe{font-family:var(--mono);font-size:15px;overflow-wrap:anywhere;margin-top:4px}
.tag{display:inline-block;font-size:12px;font-weight:600;padding:2px 8px;border-radius:99px;background:var(--mp-soft2);color:var(--accent)}
.tag.warn{background:rgba(201,138,11,.2);color:var(--mp-warn-text)}
.tag.ok{background:rgba(46,139,87,.16);color:var(--mp-ok-text)}
.rp .cur{font:12.5px var(--mono);color:var(--text2);margin:0 0 8px;overflow-wrap:anywhere}

/* ---------- Toast ---------- */
.toast{position:fixed;z-index:200;left:50%;transform:translateX(-50%);bottom:calc(84px + var(--sb));max-width:calc(100vw - 32px);padding:11px 18px;border-radius:99px;background:var(--text);color:var(--bg);font-size:14.5px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,.3);animation:fade .2s;pointer-events:none}
.busybar{position:absolute;left:0;right:0;top:0;height:3px;z-index:70;background:var(--accent);transform-origin:left;animation:busy 1s ease-in-out infinite;display:none}
.app[data-busy="1"] .busybar{display:block}
@keyframes busy{0%{transform:scaleX(0)}60%{transform:scaleX(.8)}100%{transform:scaleX(1);opacity:.2}}
.app[data-busy="1"] .dwrap{opacity:.75;pointer-events:none}
.brand .iconbtn{margin-left:-8px}
/* Phone / narrow panel */
#wrap[data-wide="0"] .bottombar{display:block;padding:10px calc(14px + var(--sr)) calc(12px + var(--sb)) calc(14px + var(--sl));border-top:1px solid var(--line);background:var(--surface)}
#wrap[data-wide="0"] .bottombar:empty{display:none}
#wrap[data-wide="0"] .bottombar .btn{width:100%;min-height:52px;font-size:16px}
#wrap[data-wide="0"] .toast{bottom:calc(88px + var(--sb))}
@media (max-width:420px){
  .dwrap{padding-left:calc(10px + var(--sl));padding-right:calc(10px + var(--sr))}
  .dtitle h2{font-size:20px}
}
/* Wide panel: split view */
#wrap[data-wide="1"] .stage{display:grid;grid-template-columns:minmax(290px,340px) minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
#wrap[data-wide="1"] .screen{min-height:0;position:relative;inset:auto;overflow:hidden;transform:none!important;visibility:visible!important;box-shadow:none!important}
#wrap[data-wide="1"] #railScreen{border-right:1px solid var(--line);background:var(--bg)}
/* Collapsible rail (wide only); the choice is remembered per browser. */
.brand .setbtn{margin:0 -8px 0 auto;color:var(--text2)}
#wrap[data-wide="1"] .brand .setbtn{margin-right:0}
.brand .railbtn{margin-left:0}
.railbtn{color:var(--text2)}
.railopen{display:none;margin:0 4px 0 -8px;color:var(--text2)}
#wrap[data-wide="0"] .railbtn{display:none}
#wrap[data-wide="1"] .stage{transition:grid-template-columns .25s var(--ease)}
#wrap[data-wide="1"][data-rail="0"] .stage{grid-template-columns:0 minmax(0,1fr)}
#wrap[data-wide="1"][data-rail="0"] #railScreen{visibility:hidden!important;border-right:0}
#wrap[data-wide="1"][data-rail="0"] .railopen{display:inline-grid}
#wrap[data-rail="0"] .dndhint{display:none!important}
#wrap[data-wide="1"] #detailScreen{background:var(--bg)}
#wrap[data-wide="1"] .back{display:none}
#wrap[data-wide="1"] .dtop{padding-left:12px}
#wrap[data-wide="1"] .dhead{padding:18px 28px 16px;display:flex;align-items:flex-start;gap:16px;justify-content:space-between;background:transparent;border-bottom:1px solid var(--line)}
#wrap[data-wide="1"] .dtop{flex:1;min-width:0;padding-left:0}
#wrap[data-wide="1"] .dact{padding:0;flex:none}
#wrap[data-wide="1"] .dtitle h2{font-size:28px}
#wrap[data-wide="1"] .dwrap{padding:22px 28px 40px;margin:0}
#wrap[data-wide="1"] .sheet{left:50%;right:auto;top:50%;bottom:auto;width:min(560px,calc(100vw - 48px));max-height:86vh;border-radius:22px;transform:translate(-50%,-50%);animation:pop .22s var(--ease)}
#wrap[data-wide="1"] .grab{display:none}
#wrap[data-wide="1"] .sheet h2{padding-top:22px}
#wrap[data-wide="1"] .toast{bottom:28px}
#wrap[data-wide="1"] .rmain{min-height:64px}
@keyframes pop{from{opacity:0;transform:translate(-50%,-48%) scale(.97)}to{opacity:1;transform:translate(-50%,-50%)}}
@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;transition-delay:0s!important}
}`;

const PANEL_HTML = `
<div id="wrap" data-wide="0">
<div class="app" id="app" data-busy="0">
  <div class="busybar" aria-hidden="true"></div>
  <main class="stage" id="stage" data-screen="list">
    <section class="screen" id="railScreen" aria-label="Virtual devices">
      <div class="rhead">
        <div class="brand">
          <button class="iconbtn" id="menuBtn" data-act="menu" aria-label="Open sidebar" hidden><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
          <div class="mark"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h10M7 12h10M7 17h6"/><circle cx="18" cy="17" r="1.6"/></svg></div>
          <h1>Magnolia Proxy<small>Virtual devices &amp; proxies</small></h1>
          <button class="iconbtn setbtn" data-act="set-open" aria-label="Settings" title="Settings"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button>
          <button class="iconbtn railbtn" data-act="rail-toggle" aria-label="Collapse device list" title="Collapse device list ([)" aria-expanded="true" aria-controls="railScreen"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15.5 10l-2 2 2 2"/></svg></button>
        </div>
        <div class="search">
          <svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>
          <label class="sr" for="q">Search devices and proxies</label>
          <input class="in" id="q" type="search" data-bind="q" placeholder="Search devices &amp; proxies" autocomplete="off" enterkeyhint="search">
          <kbd aria-hidden="true">/</kbd>
        </div>
      </div>
      <div class="scroll" id="rscroll"><div id="railList"></div></div>
      <div class="rfoot">
        <button class="iconbtn tonal" data-act="new-device" aria-label="New device" title="New device"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="13" height="16" rx="2.5"/><path d="M7 8h5M7 12h3M19 14v7M15.5 17.5h7"/></svg></button>
        <button class="iconbtn tonal" data-act="new-proxy" aria-label="New proxy" title="New proxy"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h13M4 11h13M4 16h7M18 14v7M14.5 17.5h7"/></svg></button>
        <span class="grow" aria-hidden="true"></span>
        <button class="iconbtn" id="hideAllBtn" data-act="hide-open" aria-label="Hide all source entities" title="Hide all source entities"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4 9.5 6a13 13 0 0 1-2.6 3.4M6.6 7.6C4.5 9 3 11 2.5 12c1 2 4.5 6 9.5 6 1.6 0 3-.4 4.3-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg></button>
        <button class="iconbtn" data-act="bk-open" aria-label="Backup and restore" title="Backup &amp; restore"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16v4H4zM5 11v8h14v-8M10 15h4"/></svg></button></div>
    </section>
    <section class="screen" id="detailScreen" aria-label="Device detail">
      <header class="dhead" id="dhead"></header>
      <div class="scroll" id="dscroll"><div class="dwrap" id="dbody"></div></div>
      <div class="bottombar" id="dbar"></div>
    </section>
  </main>
</div>
<div id="sheetRoot"></div>
<div id="toastRoot" role="status" aria-live="polite"></div>
</div>
`;

function mount(host, root) {
"use strict";
/* ---------- helpers ---------- */
const $ = (s, r=root) => r.querySelector(s);
const wrap = $("#wrap");
const isWide = () => wrap.dataset.wide === "1";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const slug = s => String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"");
const api = (m,p,b) => host._hass.callApi(m,p,b);
const plural = (n,w) => `${n} ${w}${n===1?"":"s"}`;
const fmtNum = n => { const x = Number(n); return Number.isFinite(x) ? String(+x.toFixed(3)) : String(n); };
const ago = t => { const s = Math.max(0, Date.now()/1000 - t); if (s < 90) return "just now"; if (s < 5400) return Math.round(s/60)+" min ago"; if (s < 129600) return Math.round(s/3600)+" h ago"; return Math.round(s/86400)+" days ago"; };
const errMsg = e => (e && e.body && e.body.message) || (e && e.message) || "Something went wrong";
const svg = (p, c="") => `<svg class="i ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const P = {
  light:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  switch:'<rect x="3" y="8" width="18" height="8" rx="4"/><circle cx="16" cy="12" r="2"/>',
  fan:'<circle cx="12" cy="12" r="1.5"/><path d="M12 10.5C12 6 14 3 17 4c2 .8 1 4-5 6.5zM13.5 12c4.5 0 7.5 2 6.5 5-.8 2-4 1-6.5-5zM12 13.5c0 4.5-2 7.5-5 6.5-2-.8-1-4 5-6.5zM10.5 12C6 12 3 10 4 7c.8-2 4-1 6.5 5z"/>',
  sensor:'<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/>',
  binary_sensor:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>',
  cover:'<path d="M4 4h16M5 4v16M19 4v16M5 8h14M5 12h14M5 16h14"/>',
  lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  siren:'<path d="M7 18v-6a5 5 0 0 1 10 0v6M5 21h14v-3H5zM12 3v1M4.2 6.2l.7.7M19.8 6.2l-.7.7"/>',
  valve:'<path d="M3 9v6M21 9v6M3 12h6M15 12h6M9 9l6 6V9l-6 6zM12 12V6M9 6h6"/>',
  notify:'<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>',
  device_tracker:'<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  calc:'<path d="M17 5H7l6 7-6 7h10"/>',
  energy:'<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  rail:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M13.5 10l2 2-2 2"/>',
  chev:'<path d="M9 6l6 6-6 6"/>', up:'<path d="M6 15l6-6 6 6"/>', down:'<path d="M6 9l6 6 6-6"/>', back:'<path d="M15 6l-6 6 6 6"/>', plus:'<path d="M12 5v14M5 12h14"/>',
  copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
  revert:'<path d="M4.5 12a8 8 0 1 1 2.6 5.9"/><path d="M1.5 9.5l3 3.2 3.2-3"/>',
  trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  swap:'<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  x:'<path d="M6 6l12 12M18 6L6 18"/>', alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
  download:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  backup:'<path d="M4 7h16v4H4zM5 11v8h14v-8M10 15h4"/>',
  inbox:'<path d="M4 13l2-8h12l2 8M4 13v6h16v-6M4 13h5l1 2h4l1-2h5"/>', check:'<path d="M5 12l5 5 9-10"/>',
};
const domIcon = p => p.is_energy ? "energy" : p.domain;

/* ---------- state ---------- */
// Collapsed source-device groups ("virtualDeviceId|realDeviceId"), remembered per browser.
const FOLD_KEY = "magnolia_proxy.folded_source_devices";
// How a virtual device's page lists its proxies: "grouped" by source device, or
// "manual" in the saved order (the top proxy is the device's main entity).
const VIEW_KEY = "magnolia_proxy.device_view";
function loadView(){ try { return localStorage.getItem(VIEW_KEY) === "manual" ? "manual" : "grouped"; } catch (_) { return "grouped"; } }
function saveView(){ try { localStorage.setItem(VIEW_KEY, S.view); } catch (_) { /* storage unavailable */ } }
// Whether the device list (rail) is shown in the wide split view, remembered per browser.
const RAIL_KEY = "magnolia_proxy.rail_collapsed";
function loadRail(){ try { return localStorage.getItem(RAIL_KEY) !== "1"; } catch (_) { return true; } }
function saveRail(){ try { localStorage.setItem(RAIL_KEY, S.rail ? "0" : "1"); } catch (_) { /* storage unavailable */ } }
// Collapsed area headings in the device list (area name, "" for "No area"), remembered per browser.
const AREA_FOLD_KEY = "magnolia_proxy.folded_areas";
function loadAreasFolded(){ try { return new Set(JSON.parse(localStorage.getItem(AREA_FOLD_KEY) || "[]")); } catch (_) { return new Set(); } }
function saveAreasFolded(){ try { localStorage.setItem(AREA_FOLD_KEY, JSON.stringify([...S.areasFolded])); } catch (_) { /* storage unavailable */ } }
function loadFolded(){ try { return new Set(JSON.parse(localStorage.getItem(FOLD_KEY) || "[]")); } catch (_) { return new Set(); } }
const S = {
  data:null, loading:true, loadErr:null, sel:null, screen:"list", expanded:null, q:"", error:null, busy:false,
  edit:{}, fresh:null,
  comp:{open:false,name:"",nameTouched:false,source:"",srcText:"",takeover:false,eid:"",eidTouched:false,pid:"",pidTouched:false,ren:"",renTouched:false,mode:"zero",hist:"",histItems:null,histUnit:null,histLoading:false,histErr:null},
  calc:{ open:false },
  sheet:null, fail:false, sig:"", simOpen:false,
  folded:loadFolded(), view:loadView(), rail:loadRail(), areasFolded:loadAreasFolded(),
};
function saveFolded(){ try { localStorage.setItem(FOLD_KEY, JSON.stringify([...S.folded])); } catch (_) { /* storage unavailable */ } }
const srcMap = () => { const m = {}; (S.data?.source_entities||[]).forEach(s => m[s.entity_id]=s); return m; };
function group(){
  if (!S.data || !S.sel) return null;
  if (S.sel === "unassigned") return { id:"unassigned", name:"Unassigned", model:"Proxies without a device", proxies:S.data.unassigned_proxies, calculations:S.data.unassigned_calculations || [], un:true };
  return S.data.devices.find(d => d.id === S.sel) || null;
}
// Source entity ID → the real (non-Magnolia) device it belongs to.
function srcDevMap(){ const m = {}; (S.data?.real_devices||[]).forEach(r => (r.entities||[]).forEach(e => { m[e.entity_id] = r; })); return m; }

/* ---------- entity ID format (Settings) ---------- */
// The parts a new proxy's entity ID is built from, like Home Assistant's own
// "Entity ID format for new entities". naming.py builds the same IDs: keep in step.
const ID_PARTS = [["entity","Entity"],["area","Area"],["device","Device"],["floor","Floor"],["parent_device","Parent device"]];
const DEFAULT_ID_FORMAT = ["entity","device"];
const partLabel = k => (ID_PARTS.find(p => p[0] === k) || [k, k])[1];
const idFormat = () => S.data?.settings?.entity_id_format || DEFAULT_ID_FORMAT;
// An area's name and its floor's name ("" when none).
function areaParts(areaId){
  const a = (S.data?.areas || []).find(x => x.id === areaId);
  const f = a && a.floor_id ? (S.data.floors || []).find(x => x.id === a.floor_id) : null;
  return { area:a ? a.name : "", floor:f ? f.name : "" };
}
// Leave out a part another part already contains: name "Desk Lamp" on the device
// "Livingroom Desk Lamp" gives livingroom_desk_lamp. Of two equal parts the first stays.
function dropRepeated(parts){
  const tok = parts.map(p => p.split("_"));
  const has = (o, i) => { for (let k = 0; k + i.length <= o.length; k++) if (i.every((t, n) => o[k + n] === t)) return true; return false; };
  return parts.filter((_, i) => !tok.some((o, j) => j !== i && has(o, tok[i]) && (o.length > tok[i].length || j < i)));
}
// The object ID (after the dot): the format's parts that have a value, joined.
// A first token equal to the domain is dropped: switch.switch_desk -> switch.desk.
function fmtObjId(domain, vals, fmt = idFormat()){
  let o = dropRepeated(fmt.map(k => slug(vals[k] || "")).filter(Boolean)).join("_");
  if (o.startsWith(domain + "_")) o = o.slice(domain.length + 1);
  return o || domain;
}
// The Entity part's text: a name that is just the source's ID written as one (e.g.
// "pz_shl_07" for switch.pz_shl_07, not "Kettle" for switch.kettle) says nothing, so it is left out, unless no other part has a value.
function entityPart(name, sourceId, vals, fmt = idFormat()){
  const obj = (sourceId || "").split(".")[1] || "";
  const t = String(name).trim();
  if (!obj || t !== obj || !/[_\d]/.test(t)) return name;
  return fmt.some(k => k !== "entity" && slug(vals[k] || "")) ? "" : name;
}
// domain.obj, or with _2, _3, ... added while taken.
function freeId(domain, obj, taken){ let id = `${domain}.${obj}`; for (let n = 2; taken.has(id); n++) id = `${domain}.${obj}_${n}`; return id; }
// Group proxies by their source entity's device, sorted by name; sources on no
// device (or missing) come last. Returns [{ id, dev, proxies }]; id is "" for none.
function bySrcDevice(proxies){
  const dm = srcDevMap(), m = new Map();
  proxies.forEach(p => { const r = dm[p.source_entity], k = r ? r.id : ""; if (!m.has(k)) m.set(k, { id:k, dev:r || null, proxies:[] }); m.get(k).proxies.push(p); });
  return [...m.values()].sort((a, b) => !a.dev - !b.dev || (a.dev && b.dev ? a.dev.name.localeCompare(b.dev.name) : 0));
}
// Proxied sources Home Assistant still shows that can be hidden (registry entities).
function unhiddenSources(){
  const m = srcMap();
  return [...new Set(allProxies().map(p => p.source_entity))].filter(e => m[e] && m[e].renamable && !m[e].hidden).sort();
}
function allProxies(){ return S.data ? [...S.data.devices.flatMap(d=>d.proxies), ...S.data.unassigned_proxies] : []; }
function allCalcs(){ return S.data ? [...S.data.devices.flatMap(d => d.calculations || []), ...(S.data.unassigned_calculations || [])] : []; }
function findProxy(id){ return allProxies().find(p => p.id === id); }
function status(proxies){
  if (!proxies.length) return "empty";
  return proxies.some(p => p.live_state === "unavailable" || (p.live_state === "unknown" && p.domain !== "notify")) ? "warn" : "ok";
}
const statusLabel = s => ({ok:"All sources available",warn:"A source is unavailable",empty:"No proxies"}[s]);
function liveText(p){
  const st = p.live_state;
  // A notify entity's state is when it last sent a message; "unknown" means none yet.
  if (p.domain === "notify" && st !== "unavailable") { const t = Date.parse(st); return Number.isFinite(t) ? "sent " + ago(t/1000) : "ready"; }
  if (p.domain === "sensor") return p.is_energy ? `${fmtNum(st)}${p.unit_of_measurement?" "+p.unit_of_measurement:""}` : `${st}${p.unit_of_measurement?" "+p.unit_of_measurement:""}`;
  return st;
}
const liveSt = p => p.domain==="notify" && p.live_state!=="unavailable" ? "idle" : p.domain==="sensor" ? (["unavailable","unknown"].includes(p.live_state)?p.live_state:"num") : p.live_state;
function matches(p, q){ q=q.toLowerCase(); return p.name.toLowerCase().includes(q) || (p.entity_id||"").toLowerCase().includes(q) || (p.source_entity||"").toLowerCase().includes(q); }
function hl(text, q){
  if (!q) return esc(text);
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return esc(text);
  return esc(text.slice(0,i)) + "<mark>" + esc(text.slice(i,i+q.length)) + "</mark>" + esc(text.slice(i+q.length));
}

/* ---------- focus preservation across renders ---------- */
function fidOf(el){
  if (!el || !el.dataset) return null; const d = el.dataset;
  if (d.bind) return "b:"+d.bind+"|"+(d.id||"")+(el.type==="radio"?"|"+el.value:"");
  if (d.act) return "a:"+d.act+"|"+(d.id||"")+"|"+(d.copy||d.dir||"");
  return el.id ? "i:"+el.id : null;
}
function focusByFid(fid, sel){
  if (!fid) return false;
  for (const el of root.querySelectorAll("[data-bind],[data-act],[id]")) {
    if (fidOf(el) === fid && !el.disabled && !el.closest("[inert]")) {
      el.focus({preventScroll:true});
      if (sel && el.setSelectionRange && /^(text|search)$/.test(el.type||"")) { try { el.setSelectionRange(sel[0], sel[1]); } catch(_){} }
      return true;
    }
  }
  return false;
}
function keepFocus(fn){
  const a = root.activeElement; const fid = fidOf(a);
  const sel = a && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null;
  fn();
  if (fid && root.activeElement !== a) focusByFid(fid, sel);
}

/* ---------- rendering ---------- */
function render(){
  keepFocus(() => { renderRail(); renderDetail(); renderSheet(); applyScreen(); });
  const hb = $("#hideAllBtn"); if (hb) hb.disabled = !S.data || S.busy || !unhiddenSources().length;
  const np = $('[data-act="new-proxy"]'); if (np) np.disabled = !S.data || !!S.loadErr;
  $("#app").dataset.busy = S.busy ? "1" : "0";
}

// Group items by their area name, sorted, with those without an area last.
// Returns [[areaName, items], ...]; areaName is "" for no area.
function byArea(items){
  const m = new Map();
  items.forEach(x => { const a = x.area || ""; if (!m.has(a)) m.set(a, []); m.get(a).push(x); });
  return [...m.entries()].sort(([a], [b]) => (a === "") - (b === "") || a.localeCompare(b));
}
// Area options for a <select>, with "No area" first.
function areaOptions(sel){
  return `<option value="">No area</option>` + (S.data.areas || []).map(a =>
    `<option value="${esc(a.id)}" ${a.id === sel ? "selected" : ""}>${esc(a.name)}</option>`).join("");
}
function renderRail(){
  const el = $("#railList");
  if (S.loading) { el.innerHTML = `<div style="padding:16px 14px">${'<div class="skel"></div>'.repeat(3)}</div>`; return; }
  if (S.loadErr) { el.innerHTML = `<div class="none">Could not load devices.<br>${esc(S.loadErr)}<br><br><button class="btn" data-act="retry">Retry</button></div>`; return; }
  const q = S.q.trim();
  const devs = S.data.devices.filter(d => !q || d.name.toLowerCase().includes(q.toLowerCase()) || (d.model||"").toLowerCase().includes(q.toLowerCase()) || (d.area||"").toLowerCase().includes(q.toLowerCase()) || [...d.proxies, ...(d.calculations || [])].some(p => matches(p,q)));
  const un = S.data.unassigned_proxies;
  const showUn = !q || [...un, ...(S.data.unassigned_calculations || [])].some(p => matches(p,q)) || "unassigned".includes(q.toLowerCase());
  const item = (id, name, sub, n, st, extra="") => `<li><button class="dev" data-act="select" data-id="${esc(id)}" data-drop="${esc(id)}" ${S.sel===id?'aria-current="true"':""}>
      <span class="dot st-${st}" role="img" aria-label="${esc(statusLabel(st))}"></span>
      <span class="dtxt"><span class="dname">${hl(name,q)}</span><span class="dsub">${esc(sub)}${extra}</span></span>
      <span class="count" aria-label="${plural(n,"proxy").replace("proxys","proxies")}">${n}</span>${svg(P.chev,"chev")}</button></li>`;
  let h = `<h2 class="sect">Virtual devices</h2>`;
  if (!devs.length) h += `<div class="none">${q ? "No devices match &ldquo;"+esc(q)+"&rdquo;" : "No virtual devices yet."}</div>`;
  else {
    // Grouped by the devices' Home Assistant area; no headings when none has one.
    const groups = byArea(devs), titled = groups.some(([a]) => a);
    // Area headings fold their device list (remembered per browser); a search shows every area.
    h += groups.map(([a, ds], gi) => {
      const key = a || "", lid = "area-" + gi, open = !titled || !!q || !S.areasFolded.has(key);
      const cur = !open && ds.find(d => d.id === S.sel);
      const head = titled ? `<h3 class="area"><button class="areah" data-act="rail-area" data-id="${esc(key)}" aria-expanded="${open}" aria-controls="${lid}"` +
        (q ? ` aria-disabled="true" title="Clear the search to collapse"` : "") + `>${svg(P.chev,"chev")}${a ? esc(a) : "No area"}<span class="n">${ds.length}</span>` +
        (cur ? `<span class="sel">${esc(cur.name)}</span>` : "") + `</button></h3>` : "";
      if (!open) return head;
      return head + `<ul class="devlist" id="${lid}" role="list" aria-label="${titled ? esc(a || "No area") : "Virtual devices"}">` + ds.map(d => {
        const m = q ? [...d.proxies, ...(d.calculations || [])].filter(p => matches(p,q)).length : 0;
        return item(d.id, d.name, d.model || "Virtual Device", d.proxies.length, status(d.proxies), m ? " · "+m+" match"+(m>1?"es":"") : "");
      }).join("") + `</ul>`;
    }).join("");
  }
  if (showUn) h += `<h2 class="sect">Unassigned</h2><ul class="devlist" role="list" aria-label="Unassigned proxies">` +
      item("unassigned","Unassigned proxies","Not part of any device",un.length,status(un)) + `</ul>`;
  h += `<div style="height:12px"></div>`;
  el.innerHTML = h;
}

function renderDetail(){
  const head = $("#dhead"), body = $("#dbody"), bar = $("#dbar");
  const backBtn = `<button class="iconbtn back" data-act="back" aria-label="Back to devices">${svg(P.back)}</button>`
    + `<button class="iconbtn railopen" data-act="rail-toggle" aria-label="Show device list" title="Show device list ([)" aria-expanded="false" aria-controls="railScreen">${svg(P.rail)}</button>`;
  if (S.loading) { head.innerHTML = `<div class="dtop">${backBtn}<div class="dtitle"><h2>Loading…</h2></div></div>`; body.innerHTML = '<div class="skel"></div>'.repeat(4); bar.innerHTML=""; return; }
  if (S.loadErr) { head.innerHTML = `<div class="dtop">${backBtn}<div class="dtitle"><h2>Unavailable</h2></div></div>`; body.innerHTML = `<div class="empty"><div class="ill">${svg(P.alert)}</div><h3>Can&rsquo;t reach Magnolia Proxy</h3><p>${esc(S.loadErr)}</p><button class="btn primary" data-act="retry">Try again</button></div>`; bar.innerHTML=""; return; }
  const g = group();
  if (!g) {
    head.innerHTML = `<div class="dtop">${backBtn}<div class="dtitle"><h2>Magnolia Proxy</h2></div></div>`;
    body.innerHTML = `<div class="empty"><div class="ill">${svg(P.inbox)}</div><h3>No virtual devices yet</h3><p>A virtual device groups proxy entities, so you can swap the real hardware behind them later.</p><button class="btn primary" data-act="new-device">Create your first device</button></div>`;
    bar.innerHTML = ""; return;
  }
  const n = g.proxies.length;
  head.innerHTML = `<div class="dtop">${backBtn}<div class="dtitle"><h2 id="dtitle" tabindex="-1">${esc(g.name)}</h2>
      <p>${g.un ? "" : `${esc(g.area || "No area")} · `}${esc(g.model || "Virtual Device")} · ${n===1?"1 proxy":n+" proxies"}${g.un ? "" : ` · <span class="tag ${g.added_to_ha ? "ok" : "warn"}">${g.added_to_ha ? "Added to HA" : "Discovered / pending"}</span>`}</p></div></div>
    ${g.un ? "" : `<div class="dact">
      ${g.added_to_ha ? "" : `<button class="btn" data-act="discover" title="Re-send Home Assistant discovery">Notify discovery</button>`}
      <button class="btn tonal" data-act="replace" ${n?"":"disabled"}>${svg(P.swap)}Replace device</button>
      <button class="btn" data-act="rename-device">Rename</button>
      <button class="btn danger" data-act="del-device">${svg(P.trash)}Delete</button></div>`}`;

  const q = S.q.trim();
  const devMatch = q && g.name.toLowerCase().includes(q.toLowerCase());
  const list = (q && !devMatch) ? g.proxies.filter(p => matches(p,q)) : g.proxies;
  let h = "";
  if (S.error) h += `<div class="banner" role="alert">${svg(P.alert)}<div><strong>That didn&rsquo;t work</strong>${esc(S.error)}</div><button class="iconbtn" data-act="dismiss" aria-label="Dismiss error">${svg(P.x)}</button></div>`;
  const manual = !g.un && S.view === "manual";
  const seg = g.un || !n ? "" : `<div class="seg" role="group" aria-label="Proxy order">` +
    [["grouped","Grouped"],["manual","Manual"]].map(([v, t]) => `<button data-act="view" data-id="${v}" aria-pressed="${S.view===v}">${t}</button>`).join("") + `</div>`;
  h += `<div class="sechead"><h3>Proxies</h3><span class="count">${n}</span>${seg}${list.length!==n?`<button class="filterchip" data-act="clear-q">Showing ${list.length} of ${n} ${svg(P.x)}</button>`:""}</div>`;
  if (manual && n) h += `<p class="hint ordhint">The top proxy is the device&rsquo;s main entity.${q ? " Clear the search to reorder." : n > 1 ? " Use the arrows or drag to reorder." : ""}</p>`;
  if (!n) h += `<div class="empty"><div class="ill">${svg(P.inbox)}</div><h3>${g.un?"No unassigned proxies":"No proxies yet"}</h3><p>${g.un?"Proxies created without a device appear here.":"Add a proxy to mirror a light, switch, fan or sensor."}</p></div>`;
  else if (!list.length) h += `<div class="empty"><p>No proxy here matches &ldquo;${esc(q)}&rdquo;.</p></div>`;
  else if (g.un && list.some(p => p.area)) {
    // Unassigned proxies have no device, so they're grouped by their own area.
    h += byArea(list).map(([a, ps]) => `<h4 class="rarea">${a ? esc(a) : "No area"}<span class="n">${ps.length}</span></h4>` +
      `<ul class="rows" role="list" aria-label="${esc(a || "No area")}">${ps.map(rowHtml).join("")}</ul>`).join("");
  }
  else if (g.un) h += `<ul class="rows" role="list">${list.map(rowHtml).join("")}</ul>`;
  else if (manual) h += `<ul class="rows" role="list" aria-label="Proxies in order">${list.map(p => rowHtml(p, { g, reorder:!q })).join("")}</ul>`;
  else h += bySrcDevice(list).map((sg, i) => srcGroupHtml(g, sg, i, q)).join("");
  const nUn = S.data.unassigned_proxies.length;
  h += calcGroupHtml(g, q, devMatch);
  h += S.comp.open ? composerHtml(g) : S.calc.open && !S.calc.id ? calcFormHtml(g) : `<button class="addrow" data-act="comp-open">${svg(P.plus)}Add proxy</button>` +
    (!g.un && n ? `<button class="addrow" data-act="calc-open">${svg(P.calc)}Add calculation</button>` : "") +
    (!g.un && nUn ? `<button class="addrow" data-act="attach-open">${svg(P.inbox)}Add unassigned proxies<span class="count">${nUn}</span></button>` : "");
  if (n && !S.comp.open && !S.calc.open) h += `<p class="hint dndhint">Tip: drag a proxy onto a device in the sidebar to move it there${manual && !q && n > 1 ? ", or up and down the list to reorder it" : ""}.</p>`;
  body.innerHTML = h;
  S.fresh = null;
  bar.innerHTML = S.comp.open || S.calc.open ? "" : `<button class="btn primary" data-act="comp-open">${svg(P.plus)}Add proxy</button>`;
}

// The new device's Home Assistant area (changed later on its device page in HA).
function areaField(s){
  return `<div class="field"><label class="l" for="nd-area">Area</label><select class="in" id="nd-area" data-bind="nd.area">${areaOptions(s.area)}</select>
    <p class="hint">You can change it later on the device&rsquo;s page in Home Assistant.</p></div>`;
}
function radio(name, value, checked, title, desc, bind, id, extra=""){
  return `<label class="rc"><input type="radio" name="${esc(name)}" value="${esc(value)}" ${checked?"checked":""} data-bind="${bind}" ${id?`data-id="${esc(id)}"`:""} ${extra}>
    <span class="rd"></span><span><span class="rt">${title}</span>${desc?`<span class="rs">${desc}</span>`:""}</span></label>`;
}

// Text input with a suggestion list for an entity ID. `options` are source entities;
// typing an ID (or choosing a suggestion) is validated by the caller.
const SUG = {};               // input id -> candidate entities
let sugIdx = -1;              // highlighted suggestion in the open list
function entityInput({ id, bind, bindId, value, options, placeholder, disabled }){
  SUG[id] = options;
  return `<div class="combo"><input class="in mono" type="text" id="${esc(id)}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sg-${esc(id)}" data-bind="${bind}" ${bindId?`data-id="${esc(bindId)}"`:""} data-sug="${esc(id)}" value="${esc(value)}" placeholder="${esc(placeholder||"domain.entity_id")}" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done" ${disabled?"disabled":""}>
    <ul class="sug" id="sg-${esc(id)}" role="listbox" hidden></ul></div>`;
}
// Rank options against the typed text: every word must appear in the ID or the name.
function sugMatches(id, text){
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const out = [];
  for (const s of SUG[id] || []) {
    const eid = s.entity_id, name = (s.name || "").toLowerCase(), obj = eid.split(".")[1] || "";
    if (!words.every(w => eid.includes(w) || name.includes(w))) continue;
    const w = words[0] || "";
    const score = !w ? 3 : eid.startsWith(w) || obj.startsWith(w) ? 0 : name.startsWith(w) ? 1 : 2;
    out.push([score, s]);
  }
  out.sort((a, b) => a[0] - b[0] || a[1].entity_id.localeCompare(b[1].entity_id));
  return out.slice(0, 50).map(x => x[1]);
}
function sugOpen(input){
  const id = input?.dataset?.sug, ul = id && root.getElementById("sg-" + id); if (!ul) return;
  const text = input.value, list = sugMatches(id, text);
  // Hide when the text is exactly the only match: nothing left to suggest.
  if (!list.length || (list.length === 1 && list[0].entity_id === text.trim().toLowerCase())) return sugClose(input);
  if (sugIdx >= list.length) sugIdx = list.length - 1;
  ul.innerHTML = list.map((s, i) => {
    const st = s.state != null && s.state !== "" ? `${s.state}${s.unit_of_measurement ? " " + s.unit_of_measurement : ""}` : "";
    return `<li role="option" id="sg-${esc(id)}-${i}" data-pick="${esc(s.entity_id)}" aria-selected="${i===sugIdx}">
      <span class="sn">${esc(s.name || s.entity_id)}</span>${st?`<span class="ss">${esc(st)}</span>`:""}<span class="se">${esc(s.entity_id)}</span></li>`;
  }).join("");
  // Open below the field's hint so the hint stays readable.
  const hint = input.closest(".combo")?.nextElementSibling;
  const below = hint && hint.classList.contains("hint") && hint.offsetHeight ? Math.max(0, hint.getBoundingClientRect().bottom - input.getBoundingClientRect().bottom) : 0;
  ul.style.top = `calc(100% + ${below + 4}px)`;
  ul.hidden = false;
  input.setAttribute("aria-expanded", "true");
  if (sugIdx >= 0) { input.setAttribute("aria-activedescendant", `sg-${id}-${sugIdx}`); ul.children[sugIdx]?.scrollIntoView({ block:"nearest" }); }
  else input.removeAttribute("aria-activedescendant");
}
function sugClose(input){
  sugIdx = -1;
  const id = input?.dataset?.sug, ul = id && root.getElementById("sg-" + id);
  if (ul) { ul.hidden = true; ul.innerHTML = ""; }
  if (input) { input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); }
}
function sugPick(input, value){
  const id = input.dataset.sug;
  input.value = value; sugClose(input);
  input.dispatchEvent(new Event("input", { bubbles:true }));   // may re-render the field
  const el = root.getElementById(id); if (el) { el.focus(); el.setSelectionRange(value.length, value.length); sugClose(el); }
}
// Factor from a source's unit into the proxy's unit, or undefined if it can't be converted (Wh into kWh: 0.001; none only fits none).
const unitFactor = (p, s) => (p.unit_factors || { [p.unit||""]: 1 })[(s && s.unit_of_measurement) || ""];
// A source's reading in the proxy's unit, the way the proxy will count it.
const inProxyUnit = (p, s) => { const f = unitFactor(p, s), x = Number(s?.state); return f !== undefined && Number.isFinite(x) ? x * f : s?.state; };
// Entities a proxy may point at: same domain, same or convertible unit (none matches none) and (for energy) energy sensors, plus its current source.
function compatOpts(p){
  return S.data.source_entities.filter(s => s.entity_id===p.source_entity || (s.domain===p.domain && unitFactor(p, s) !== undefined && (!p.is_energy || s.is_energy)));
}
function editHint(p, d, opts){
  if (d.invalid) return `<span class="bad">No compatible ${esc(p.domain)} entity with this ID.</span>`;
  const cur = srcMap()[d.source];
  return `${cur ? `<b>${esc(cur.name)}</b> · ` : ""}Locked to <b>${esc(p.domain)}</b>${p.unit?` · unit <b>${esc(p.unit)}</b>`:""}${cur && p.unit && cur.unit_of_measurement && cur.unit_of_measurement!==p.unit?` (converted from ${esc(cur.unit_of_measurement)})`:""}${p.is_energy?" · energy sensors only":""}.${opts.length<2?" No other compatible entity exists.":""}`;
}
function compHint(){
  const c = S.comp, src = srcMap()[c.source];
  if (src) return `<b>${esc(src.name)}</b> · the proxy&rsquo;s type is locked to the source&rsquo;s type.`;
  if (c.srcText.trim()) return `<span class="bad">No entity with this ID.</span>`;
  return "Type an entity ID, or pick a suggestion. The proxy&rsquo;s type is locked to the source&rsquo;s type.";
}

// One source device's proxies under a header that collapses them. While searching,
// or while one of its proxies is open for editing, the group stays open.
function srcGroupHtml(g, sg, i, q){
  const key = g.id + "|" + sg.id;
  const pinned = !!q || sg.proxies.some(p => p.id === S.expanded);
  const open = pinned || !S.folded.has(key);
  const name = sg.dev ? sg.dev.name : "No device";
  const sub = sg.dev ? [sg.dev.manufacturer, sg.dev.model].filter(Boolean).join(" · ") : "Source isn’t on a device";
  const st = status(sg.proxies), lid = "sg-" + i;
  return `<div class="sgrp"><h4 class="sg-hd"><button class="rpg-h sg-h" data-act="src-toggle" data-id="${esc(key)}" aria-expanded="${open}" aria-controls="${lid}"` +
      (pinned ? ` aria-disabled="true" title="${q ? "Clear the search to collapse" : "Close the open proxy to collapse"}"` : "") + `>` +
      `${svg(P.chev,"chev")}<span class="dot st-${st}" role="img" aria-label="${esc(statusLabel(st))}"></span><span class="sgname">${esc(name)}</span>` +
      (sub ? `<span class="sgsub">· ${esc(sub)}</span>` : "") + `<span class="n">${plural(sg.proxies.length,"proxy").replace("proxys","proxies")}</span></button></h4>` +
    (open ? `<ul class="rows" id="${lid}" role="list" aria-label="${esc(name)}">${sg.proxies.map(rowHtml).join("")}</ul>` : "") + `</div>`;
}
// In the manual view (opts.g is the device), the device's first proxy is its main
// entity, and opts.reorder adds the move up / down buttons.
const newEdit = p => ({ name:p.name, eid:null, source:p.source_entity, srcText:p.source_entity, invalid:false, mode:"continue" });
// The proxy's new entity ID while editing; "" when it isn't changed (d.eid is null until edited).
const editEid = (p, d) => { const t = d.eid === null ? "" : d.eid.trim().toLowerCase(); return t === p.entity_id ? "" : t; };
function eidError(p, d){
  if (d.eid === null) return "";
  const t = d.eid.trim().toLowerCase();
  if (t === p.entity_id) return "";
  if (!(VALID_EID.test(t) && t.split(".")[0] === p.domain)) return `Use a valid ${p.domain}.object_id.`;
  return usedIds().has(t) ? "Already in use." : "";
}
function eidHint(p, d){
  if (!p.entity_id) return "Add the device to Home Assistant first to get an entity ID.";
  const k = eidError(p, d);
  if (k) return `<span class="bad">${esc(k)}</span>`;
  return editEid(p, d) ? `Saving renames <b>${esc(p.entity_id)}</b>. Update dashboards and automations that use the old ID.` : "";
}
function updateEid(p, d){
  const er = eidError(p, d), hn = root.getElementById("eh-" + p.id), f = root.getElementById("ei-" + p.id), b = root.querySelector('[data-act="save"]');
  if (hn) hn.innerHTML = eidHint(p, d);
  if (f) f.setAttribute("aria-invalid", String(!!er));
  if (b) b.disabled = S.busy || d.invalid || !!er;
}
function rowHtml(p, opts = {}){
  const open = S.expanded === p.id;
  const q = S.q.trim();
  const g = opts.g, i = g ? g.proxies.findIndex(x => x.id === p.id) : -1, main = !!g && i === 0;
  const arrow = (dir, off) => `<button data-act="order" data-id="${esc(p.id)}" data-dir="${dir}" aria-label="Move ${esc(p.name)} ${dir}"${off ? ` aria-disabled="true"` : ""}>${svg(P[dir])}</button>`;
  let h = `<li class="row${main?" main":""}" data-open="${open}" ${g?`data-ord="${esc(p.id)}"`:""} ${open?"":`draggable="true" data-drag="${esc(p.id)}"`}>` +
    `${opts.reorder && !open ? `<div class="rline">` : ""}<button class="rmain" data-act="toggle" data-id="${esc(p.id)}" aria-expanded="${open}" aria-controls="pn-${esc(p.id)}">
    <span class="ico ${p.is_energy?"energy":""}">${svg(P[domIcon(p)]||P.sensor)}</span>
    <span class="rtxt"><span class="rnameline"><span class="rname">${hl(p.name,q)}</span>${main?`<span class="mainbadge">Main</span>`:""}</span><span class="rsub">${esc(p.entity_id)}</span></span>
    <span class="chip" data-live="${esc(p.id)}" data-st="${esc(liveSt(p))}">${esc(liveText(p))}</span>${svg(P.chev,"chev")}</button>` +
    (opts.reorder && !open ? `<div class="ord">${arrow("up", i <= 0)}${arrow("down", i >= g.proxies.length - 1)}</div></div>` : "");
  if (open) {
    const d = S.edit[p.id] || (S.edit[p.id] = newEdit(p));
    const sm = srcMap();
    const opts = compatOpts(p);
    const changed = d.source !== p.source_entity;
    const newSrc = sm[d.source];
    h += `<div class="panel ${S.fresh===p.id?"fresh":""}" id="pn-${esc(p.id)}">
      <div class="field"><label class="l" for="ei-${esc(p.id)}">Entity ID</label>
        <div class="eid"><input type="text" id="ei-${esc(p.id)}" data-bind="edit.eid" data-id="${esc(p.id)}" value="${esc(d.eid ?? p.entity_id)}" aria-describedby="eh-${esc(p.id)}" aria-invalid="${!!eidError(p, d)}" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" ${p.entity_id?"":"disabled"}>
          <button class="iconbtn" data-act="eid-default" data-id="${esc(p.id)}" title="Revert to the default entity ID" aria-label="Revert to the default entity ID" ${p.entity_id&&!S.busy?"":"disabled"}>${svg(P.revert)}</button>
          <button class="iconbtn" data-act="eid-copy" data-id="${esc(p.id)}" title="Copy entity ID" aria-label="Copy entity ID" ${p.entity_id?"":"disabled"}>${svg(P.copy)}</button></div>
        <p class="hint" id="eh-${esc(p.id)}" aria-live="polite">${eidHint(p, d)}</p></div>
      <div class="field"><label class="l" for="nm-${esc(p.id)}">Name</label><input class="in" id="nm-${esc(p.id)}" data-bind="edit.name" data-id="${esc(p.id)}" value="${esc(d.name)}" autocomplete="off" enterkeyhint="done"></div>
      <div class="field"><label class="l" for="sc-${esc(p.id)}">Source entity</label>
        ${entityInput({ id:"sc-"+p.id, bind:"edit.source", bindId:p.id, value:d.srcText ?? d.source, options:opts })}
        <p class="hint" id="sh-${esc(p.id)}">${editHint(p, d, opts)}</p></div>`;
    if (p.is_energy && changed) {
      const reading = newSrc ? fmtNum(inProxyUnit(p, newSrc)) : "?"; const u = p.unit||"";
      h += `<fieldset><legend class="fl">What happens to the total?</legend>
        ${radio("em-"+p.id,"continue",d.mode==="continue","Continue the running total",`Keeps ${esc(fmtNum(p.live_state))} ${esc(u)} and adds the new source&rsquo;s increase from now.`,"edit.mode",p.id)}
        ${radio("em-"+p.id,"zero",d.mode==="zero","Restart at 0",`Total resets; counts from the swap onward.`,"edit.mode",p.id)}
        ${radio("em-"+p.id,"source",d.mode==="source","Start at the new source&rsquo;s reading",`Total becomes ${esc(reading)} ${esc(u)}.`,"edit.mode",p.id)}</fieldset>`;
    }
    h += `<div class="acts"><button class="btn primary grow" data-act="save" data-id="${esc(p.id)}" ${S.busy||d.invalid||eidError(p, d)?"disabled":""}>${S.busy?"Saving…":"Save changes"}</button>
      <button class="btn ghost" data-act="collapse">Cancel</button>
      <button class="btn ghost" data-act="move-open" data-id="${esc(p.id)}">Move to…</button>
      <button class="btn danger" data-act="del-proxy" data-id="${esc(p.id)}">${svg(P.trash)}Delete</button></div></div>`;
  }
  return h + "</li>";
}

/* ---------- calculations ---------- */
const CALC_OPS = { mean:["Average", "The arithmetic mean of the chosen entities."], sum:["Sum", "The chosen entities added together."] };
// Proxies with an equal calc_kind can be calculated together ("temperature", "battery|%").
const kindName = k => String(k || "").split("|")[0].replace(/_/g, " ");
const numState = p => { const x = parseFloat(p?.live_state); return Number.isFinite(x) ? x : null; };
// Calculations that use a proxy.
const calcsUsing = id => allCalcs().filter(c => c.inputs.includes(id));
// What the form offers: the device's proxies that share their kind with another
// one, or, when changing a calculation, those of its kind and its own inputs.
function calcOptions(g){
  const c = S.calc, cur = c.id && allCalcs().find(x => x.id === c.id);
  let ps = g.proxies.filter(p => p.calc_kind);
  if (cur) ps = [...ps.filter(p => p.calc_kind === cur.calc_kind), ...cur.inputs.map(findProxy).filter(p => p && !g.proxies.includes(p))];
  else { const n = {}; ps.forEach(p => { n[p.calc_kind] = (n[p.calc_kind] || 0) + 1; }); ps = ps.filter(p => n[p.calc_kind] > 1); }
  return ps.sort((a, b) => a.calc_kind.localeCompare(b.calc_kind) || a.name.localeCompare(b.name));
}
function calcInfo(g){
  const c = S.calc, cur = c.id && allCalcs().find(x => x.id === c.id);
  const inputs = c.inputs.map(findProxy).filter(Boolean), first = inputs[0];
  const kind = cur ? cur.calc_kind : first ? first.calc_kind : "";
  const locked = !!cur && cur.is_energy;
  const sug = kind ? `${CALC_OPS[c.op][0]} ${kindName(kind)}` : "";
  const name = c.nameTouched ? c.name : sug;
  const ap = g.un ? {} : areaParts(g.area_id);
  const defEid = cur ? cur.entity_id : freeId("sensor", fmtObjId("sensor", { entity:name.trim() || "name", device:g.un ? "" : g.name, area:ap.area, floor:ap.floor }), usedIds());
  const eid = c.eidTouched ? c.eid.trim().toLowerCase() : defEid || "";
  const eidErr = !c.eidTouched || eid === cur?.entity_id ? "" : !(VALID_EID.test(eid) && eid.startsWith("sensor.")) ? "Use a valid sensor.object_id." : usedIds().has(eid) ? "Already in use." : "";
  // A calculation whose inputs were deleted can still be renamed.
  const same = !!cur && JSON.stringify(c.inputs) === JSON.stringify(cur.inputs.filter(findProxy));
  const enough = locked || same || inputs.length > 1;
  return { cur, inputs, kind, locked, name, defEid, eid, eidErr, enough, ready:!!name.trim() && !eidErr && enough };
}
function calcPreviewHtml(g, info){
  const c = S.calc, out = t => `<div class="fl">Preview</div>` + (info.eid && info.enough ? `<div class="pe">${esc(info.eid)}</div>` : `<div class="pe ph">sensor.name_device</div>`) + `<p>${t}</p>`;
  if (!info.enough) return out(info.inputs.length ? "Tick at least one more entity of the same kind." : "Tick two or more entities of the same kind.");
  if (info.locked) return out(`Now ${esc(liveText(info.cur))}.`);
  const first = info.inputs[0], unit = info.cur ? info.cur.unit : first.unit, u = unit ? " " + unit : "";
  const vals = [];
  for (const p of info.inputs) {
    const v = numState(p); if (v === null) continue;
    const f = (p.unit || "") === (unit || "") ? 1 : 1 / ((p.unit_factors || {})[unit || ""] || NaN);
    if (!Number.isFinite(f)) return out("The entities are converted to the same unit first.");
    vals.push(v * f);
  }
  const gone = info.inputs.length - vals.length, note = gone && vals.length ? ` ${gone === 1 ? "One is" : gone + " are"} unavailable now.` : "";
  if (!vals.length) return out("None of these entities has a reading now, so the result is unavailable.");
  if (gone && first.is_energy) return out(`An unavailable counter counts with its last total.`);
  const sum = vals.reduce((a, b) => a + b, 0), list = vals.map(fmtNum).join(" + ");
  return out(esc(c.op === "mean" ? `(${list}) ÷ ${vals.length} = ${fmtNum(sum / vals.length)}${u}.` : `${list} = ${fmtNum(sum)}${u}.`) + note);
}
const calcEidHint = info => info.eidErr ? `<span class="bad">${esc(info.eidErr)}</span>` : info.cur ? (info.eid !== info.cur.entity_id ? `Saving renames <b>${esc(info.cur.entity_id)}</b>. Update dashboards and automations that use the old ID.` : "") : "Suggested from the entity ID format. Edit it to choose your own.";
function calcFormHtml(g){
  const c = S.calc, info = calcInfo(g), opts = calcOptions(g), edit = !!info.cur;
  let h = `<section class="composer" id="calc-form" aria-labelledby="cc-t"><h3 id="cc-t">${edit ? "Change calculation" : "New calculation"}<small>in ${esc(g.name)}</small></h3>`;
  if (!edit && !opts.length) return h + `<p>This device needs at least two proxies of the same kind, such as two temperatures. Text sensors, and counters other than energy, can&rsquo;t be calculated.</p>
    <div class="acts"><button class="btn ghost" data-act="calc-close">Close</button></div></section>`;
  if (info.locked) h += `<p class="hint" style="margin:0 0 16px">The operation and entities of an energy calculation can&rsquo;t change: its total would jump, and Home Assistant would record that as consumption. Add a new calculation instead.</p>`;
  h += `<fieldset><legend class="fl">Calculate</legend>` + Object.entries(CALC_OPS).map(([k, [t, d]]) => radio("cc-op", k, c.op === k, t, d, "calc.op", "", info.locked ? "disabled" : "")).join("") + `</fieldset>
    <fieldset class="rpc"><legend class="fl">Entities<span class="n">${plural(info.inputs.length, "chosen").replace("chosens", "chosen")}</span></legend>` +
    opts.map(p => { const other = !!info.kind && p.calc_kind !== info.kind;
      return `<label class="rc"><input type="checkbox" data-bind="calc.input" data-id="${esc(p.id)}" value="${esc(p.id)}" ${c.inputs.includes(p.id) ? "checked" : ""} ${other || info.locked ? "disabled" : ""}><span class="rd sq"></span>
        <span><span class="rt">${esc(p.name)} <span class="tag">${esc(kindName(p.calc_kind))}</span></span><span class="rs"><span class="mono">${esc(p.entity_id)}</span> · ${esc(liveText(p))}</span></span></label>`; }).join("") +
    `<p class="hint">${edit ? "Only entities of the same kind can be added." : "Only entities of the same kind can be combined."} An unavailable entity is left out${info.kind.startsWith("energy") ? ", but an energy counter keeps counting with its last total" : ""}.</p></fieldset>
    <div class="field" style="margin-top:14px"><label class="l" for="cc-name">Name</label><input class="in" id="cc-name" data-bind="calc.name" value="${esc(info.name)}" autocomplete="off" placeholder="e.g. Average humidity" enterkeyhint="next"></div>
    <div class="field"><label class="l" for="cc-eid">Entity ID</label><input class="in mono" id="cc-eid" data-bind="calc.eid" value="${esc(c.eidTouched ? c.eid : info.enough ? info.defEid : "")}" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="sensor.name_device" aria-describedby="cc-eid-hint"><p class="hint" id="cc-eid-hint" aria-live="polite">${calcEidHint(info)}</p></div>
    <div class="preview" id="cc-prev" aria-live="polite">${calcPreviewHtml(g, info)}</div>
    <div class="acts"><button class="btn primary grow" id="cc-go" data-act="calc-save" ${info.ready && !S.busy ? "" : "disabled"}>${S.busy ? "Saving…" : edit ? "Save changes" : "Create calculation"}</button><button class="btn ghost" data-act="calc-close">Cancel</button>` +
    (edit ? `<button class="btn danger" data-act="del-calc" data-id="${esc(c.id)}">${svg(P.trash)}Delete</button>` : "") + `</div></section>`;
  return h;
}
function updateCalc(){
  const g = group(); if (!g || !S.calc.open) return;
  const c = S.calc, info = calcInfo(g), pv = $("#cc-prev"), go = $("#cc-go"), f = $("#cc-eid"), hn = $("#cc-eid-hint");
  const html = calcPreviewHtml(g, info); if (pv && pv.innerHTML !== html) pv.innerHTML = html;
  if (go) go.disabled = !info.ready || S.busy;
  if (f && !c.eidTouched && info.enough && root.activeElement !== f) f.value = info.defEid;
  if (hn) hn.innerHTML = calcEidHint(info);
}
function calcGroupHtml(g, q, devMatch){
  const all = g.calculations || [], list = q && !devMatch ? all.filter(c => matches(c, q)) : all;
  if (!list.length) return "";
  return `<div class="sechead"><h3>Calculated</h3><span class="count">${all.length}</span></div><ul class="rows" role="list" aria-label="Calculated">` + list.map(c => {
    const open = S.calc.open && S.calc.id === c.id, n = c.inputs.length;
    const names = c.inputs.map(i => findProxy(i)?.name || "deleted proxy").join(", ");
    return `<li class="row" data-open="${open}"><button class="rmain" data-act="calc-edit" data-id="${esc(c.id)}" aria-expanded="${open}">
      <span class="ico ${c.is_energy ? "energy" : ""}">${svg(P.calc)}</span>
      <span class="rtxt"><span class="rname">${hl(c.name, q)}</span><span class="rsub">${esc(c.entity_id || "")}</span><span class="rsub" title="${esc(names)}">${esc(CALC_OPS[c.operation][0])} of ${n ? esc(names) : "nothing: its proxies were deleted"}</span></span>
      <span class="chip" data-live="${esc(c.id)}" data-st="${esc(liveSt(c))}">${esc(liveText(c))}</span>${svg(P.chev, "chev")}</button>${open ? `<div class="panel">${calcFormHtml(g)}</div>` : ""}</li>`;
  }).join("") + `</ul>`;
}
const calcNames = cs => cs.map(c => `<b>${esc(c.name)}</b>`).join(", ");
// Said before a proxy that calculations use is deleted.
function calcWarnHtml(id){
  const cs = calcsUsing(id); if (!cs.length) return "";
  return `<div class="rswarn" role="note" style="margin:0 0 14px">Used by ${cs.length === 1 ? "the calculation" : "the calculations"} ${calcNames(cs)}. ${cs[0].is_energy ? "The total so far stays in the result, but nothing more is counted for this proxy." : `${cs.length === 1 ? "It continues" : "They continue"} with the entities that remain.`}</div>`;
}

/* ---------- composer ---------- */
const VALID_EID = /^(?!.+__)(?!_)[\da-z_]+(?<!_)\.(?!_)[\da-z_]+(?<!_)$/;
// Entity IDs a new proxy can't take: sources, proxies and every other existing
// entity (or notify action) in the proxy domains, as the server reports them.
const usedIds = () => new Set([...S.data.source_entities.map(s => s.entity_id), ...allProxies().map(p => p.entity_id), ...allCalcs().map(c => c.entity_id), ...(S.data.taken_entity_ids || [])]);
// Taking over the source's ID is moot when a seamless history entity already supplies the ID.
function seamlessHist(){
  const c = S.comp; return c.mode === "history" ? (c.histItems||[]).find(h => h.entity_id === c.hist && h.seamless) : null;
}
function takeoverOn(){ return S.comp.takeover && !!srcMap()[S.comp.source] && !seamlessHist(); }
// Fill name / IDs from the source until the user edits them.
function syncTakeover(){
  const c = S.comp, src = srcMap()[c.source]; if (!c.takeover) return;
  if (!src) { if (!c.nameTouched) c.name = ""; if (!c.eidTouched) c.eid = ""; if (!c.renTouched) c.ren = ""; return; }
  if (!c.nameTouched) c.name = src.name;
  if (!c.eidTouched) c.eid = src.entity_id;
  if (!c.renTouched) c.ren = src.entity_id + "_source";
}
function idChecks(src){
  const c = S.comp, used = usedIds(), out = { eid:"", ren:"" };
  const eid = c.eid.trim().toLowerCase(), ren = c.ren.trim().toLowerCase();
  const fmt = v => VALID_EID.test(v) && v.split(".")[0] === src.domain;
  if (ren) {
    if (!fmt(ren)) out.ren = `Use a valid ${src.domain}.object_id.`;
    else if (ren === src.entity_id) out.ren = "Must differ from the source's current ID.";
    else if (used.has(ren)) out.ren = "Already in use.";
  }
  if (!fmt(eid)) out.eid = `Use a valid ${src.domain}.object_id.`;
  else if (used.has(eid) && !(ren && !out.ren && eid === src.entity_id))
    out.eid = eid === src.entity_id ? "That is the source's ID. Give the source a new ID below to free it." : "Already in use.";
  return out;
}
// The proxy's own entity ID when it doesn't take over the source's: suggested
// from its name and device until edited.
function pidCheck(src){
  const c = S.comp, pid = c.pid.trim().toLowerCase();
  if (!c.pidTouched) return "";
  if (!(VALID_EID.test(pid) && pid.split(".")[0] === src.domain)) return `Use a valid ${src.domain}.object_id.`;
  if (usedIds().has(pid)) return "Already in use.";
  return "";
}
const pidHint = src => { const k = pidCheck(src); return k ? `<span class="bad">${esc(k)}</span>` : S.comp.pidTouched ? "The proxy gets this entity ID. Clear it to use the suggestion." : `Suggested from the entity ID format (${esc(idFormat().map(partLabel).join(", "))}). Edit it to choose your own.`; };
function idHints(src){
  const k = idChecks(src), bad = t => `<span class="bad">${esc(t)}</span>`;
  return {
    eid: k.eid ? bad(k.eid) : "The proxy takes this entity ID.",
    ren: k.ren ? bad(k.ren) : (S.comp.ren.trim() ? "The source is renamed to this ID, so the proxy can take its place." : "Empty keeps the source's ID unchanged."),
  };
}
function compInfo(g){
  const c = S.comp, sm = srcMap(), src = sm[c.source];
  const devName = g.un ? null : g.name;
  const info = { src, ready:false, eid:null, text:"", warn:false, hist:null };
  if (!src) { info.text = "Pick a source entity to see what will be created."; return info; }
  const u = src.unit_of_measurement || "";
  let hist = null;
  if (src.is_energy && c.mode === "history") hist = (c.histItems||[]).find(h => h.entity_id === c.hist) || null;
  info.hist = hist;
  info.takeover = takeoverOn();
  const ap = g.un ? {} : areaParts(g.area_id);
  const pv = { device:devName, area:ap.area, floor:ap.floor, parent_device:srcDevMap()[src.entity_id]?.parent_device };
  info.defEid = freeId(src.domain, fmtObjId(src.domain, { ...pv, entity:entityPart(c.name.trim() || "name", src.entity_id, pv) }), usedIds());
  info.ownId = !(hist && hist.seamless) && !info.takeover;
  info.eid = (hist && hist.seamless) ? hist.entity_id : info.takeover ? (c.eid.trim().toLowerCase() || `${src.domain}.…`) : c.pidTouched ? c.pid.trim().toLowerCase() : info.defEid;
  const name = !!c.name.trim();
  if (!src.is_energy) info.text = `Mirrors ${src.entity_id} (${src.state}${u?" "+u:""}). Changes follow the source.`;
  else if (c.mode === "zero") info.text = `Counter starts at 0 ${u} and counts the increase of ${src.entity_id} from now.`;
  else if (c.mode === "source") info.text = `Counter starts at ${fmtNum(src.state)} ${u}, the current reading of ${src.entity_id}.`;
  else if (!hist) { info.text = c.histLoading ? "Loading recorded history…" : "Choose a recorded entity to continue."; info.warn = true; }
  else info.text = `Counter starts at ${fmtNum(hist.last_value)} ${u}` + (hist.seamless ? ` and takes over ${hist.entity_id}, keeping its history unbroken.` : ` — copied from ${hist.entity_id}'s last total. The new entity gets its own ID.`);
  if (info.takeover) {
    const k = idChecks(src), ren = c.ren.trim().toLowerCase();
    if (ren && !k.ren) info.text += ` The source is renamed to ${ren}.`;
    info.idErr = !!(k.eid || k.ren);
  } else if (info.ownId) info.idErr = !!pidCheck(src);
  info.ready = name && !info.idErr && (!src.is_energy || c.mode !== "history" || !!hist);
  return info;
}
function previewHtml(info){
  return `<div class="fl">Preview</div>` +
    (info.eid ? `<div class="pe">${esc(info.eid)}</div>` : `<div class="pe ph">domain.name_device</div>`) +
    `<p class="${info.warn?"warn":""}">${esc(info.text)}</p>`;
}
function composerHtml(g){
  const c = S.comp, info = compInfo(g), src = info.src, u = src?.unit_of_measurement || "";
  const sel = entityInput({ id:"cp-src", bind:"comp.source", value:c.srcText, options:S.data.source_entities });
  let h = `<section class="composer" aria-labelledby="cp-t"><h3 id="cp-t">New proxy<small>in ${esc(g.name)}</small></h3>
    <div class="field"><label class="l" for="cp-name">Name</label><input class="in" id="cp-name" data-bind="comp.name" value="${esc(c.name)}" autocomplete="off" placeholder="e.g. Desk Lamp" enterkeyhint="next"></div>
    <div class="field"><label class="l" for="cp-src">Mirror this entity</label>${sel}<p class="hint" id="cp-src-hint">${compHint()}</p></div>`;
  if (src) {
    if (seamlessHist()) h += `<p class="hint" style="margin:0 0 16px">This proxy takes over the recorded entity&rsquo;s ID, so the source keeps its own.</p>`;
    else {
      h += `<label class="rc"><input type="checkbox" data-bind="comp.takeover" ${c.takeover?"checked":""}><span class="rd sq"></span><span><span class="rt">Take over the source&rsquo;s name and ID</span><span class="rs">The proxy gets the source&rsquo;s name and entity ID, so dashboards and automations that use it keep working. The source is renamed with a suffix.</span></span></label>`;
      if (c.takeover) {
        const ih = idHints(src);
        h += `<div class="nest"><div class="field"><label class="l" for="cp-eid">Proxy entity ID</label><input class="in mono" id="cp-eid" data-bind="comp.eid" value="${esc(c.eid)}" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${esc(src.entity_id)}"><p class="hint" id="cp-eid-hint">${ih.eid}</p></div>
          <div class="field"><label class="l" for="cp-ren">Source entity ID after rename</label><input class="in mono" id="cp-ren" data-bind="comp.ren" value="${esc(c.ren)}" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${esc(src.entity_id)}_source"><p class="hint" id="cp-ren-hint">${ih.ren}</p></div></div>`;
      } else {
        h += `<div class="field"><label class="l" for="cp-pid">Entity ID</label><input class="in mono" id="cp-pid" data-bind="comp.pid" value="${esc(c.pidTouched ? c.pid : info.defEid)}" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${esc(info.defEid)}"><p class="hint" id="cp-pid-hint">${pidHint(src)}</p></div>`;
      }
    }
    if (src.renamable && !src.hidden) h += `<label class="rc"><input type="checkbox" data-bind="comp.hide" ${c.hide?"checked":""}><span class="rd sq"></span><span><span class="rt">Hide the source entity</span><span class="rs">Home Assistant stops showing the source in dashboards and pickers; the proxy keeps mirroring it.</span></span></label>`;
  }
  if (src && src.is_energy) {
    h += `<fieldset><legend class="fl">Where does the counter start?</legend>
      ${radio("cp-mode","zero",c.mode==="zero","From zero","Count only what the source consumes from now on.","comp.mode")}
      ${radio("cp-mode","source",c.mode==="source","At the source&rsquo;s current reading",`${esc(fmtNum(src.state))} ${esc(u)} right now.`,"comp.mode")}
      ${radio("cp-mode","history",c.mode==="history","Continue a recorded history",c.histLoading?"Looking through the recorder…":(c.histItems&&!c.histItems.length?`No recorded ${esc(u)} entities found.`:"Pick an old meter and carry its total over."),"comp.mode","", (c.histItems&&!c.histItems.length)?"disabled":"")}`;
    if (c.mode === "history" && c.histItems && c.histItems.length) {
      h += `<div class="nest" role="group" aria-label="Recorded entities">` + c.histItems.map(x =>
        radio("cp-hist", x.entity_id, c.hist===x.entity_id, `<span class="mono" style="font-size:14px;overflow-wrap:anywhere">${esc(x.entity_id)}</span>`,
          `${esc(x.name)} · last ${esc(fmtNum(x.last_value))} ${esc(x.unit)} · ${esc(ago(x.last_time))}<br>${x.seamless?'<span class="tag ok">Takes over entity ID</span>':'<span class="tag">'+(x.exists?"Entity still exists":"No longer recorded")+' · copies total</span>'}`, "comp.hist")).join("") + `</div>`;
    }
    if (c.histErr) h += `<p class="hint" style="color:var(--mp-danger)">${esc(c.histErr)}</p>`;
    h += `</fieldset>`;
  }
  h += `<div class="preview" id="cp-prev" aria-live="polite">${previewHtml(info)}</div>
    <div class="acts"><button class="btn primary grow" id="cp-go" data-act="comp-create" ${info.ready&&!S.busy?"":"disabled"}>${S.busy?"Creating…":"Create proxy"}</button><button class="btn ghost" data-act="comp-close">Cancel</button></div></section>`;
  return h;
}
function updateComp(){
  const g = group(); if (!g || !S.comp.open) return;
  const info = compInfo(g);
  const pv = $("#cp-prev"); if (pv) pv.innerHTML = previewHtml(info);
  const go = $("#cp-go"); if (go) go.disabled = !(info.ready && !S.busy);
  if (info.takeover && info.src) { const ih = idHints(info.src), a = $("#cp-eid-hint"), b = $("#cp-ren-hint"); if (a) a.innerHTML = ih.eid; if (b) b.innerHTML = ih.ren; }
  if (info.ownId && info.src) {
    const f = $("#cp-pid"), hn = $("#cp-pid-hint");
    // Leave a field the user is clearing empty; the placeholder shows the suggestion.
    if (f) { if (!S.comp.pidTouched && f.value !== info.defEid && root.activeElement !== f) f.value = info.defEid; f.placeholder = info.defEid; }
    if (hn) hn.innerHTML = pidHint(info.src);
  }
}
async function loadHist(){
  const c = S.comp, src = srcMap()[c.source];
  if (!src || !src.is_energy) return;
  const unit = src.unit_of_measurement;
  if (c.histUnit === unit && c.histItems) return;
  c.histUnit = unit; c.histItems = null; c.histErr = null; c.histLoading = true;
  try {
    const r = await api("GET", "magnolia_proxy/energy_history?unit=" + encodeURIComponent(unit));
    if (c.histUnit !== unit) return;
    c.histItems = r.items || []; if (r.recorder === false) c.histErr = "The recorder is not available, so no history can be continued.";
  } catch (e) { if (c.histUnit === unit) { c.histItems = []; c.histErr = errMsg(e); } }
  c.histLoading = false;
  if (c.open) { keepFocus(renderDetail); }
}

/* ---------- sheets ---------- */
// The source can take a deleted proxy's ID only if it is a registry entity of the same domain.
function delRenameOk(p){
  const src = srcMap()[p.source_entity];
  return !!(src && src.renamable && p.entity_id && p.entity_id.split(".")[0] === src.domain);
}
function openSheet(s){ S.sheet = Object.assign({fresh:true, opener:fidOf(root.activeElement), error:null}, s); render(); }
function closeSheet(){
  if (!S.sheet) return; const o = S.sheet.opener; S.sheet = null; render(); if (o) focusByFid(o);
}
// Real devices matching the replace search: every word must appear in the device's
// name, area, manufacturer, model, or one of its entities' names or IDs.
function rpMatches(q){
  const words = (q||"").trim().toLowerCase().split(/\s+/).filter(Boolean);
  return (S.data.real_devices || []).filter(r => {
    if (!words.length) return true;
    const hay = [r.name, r.area, r.manufacturer, r.model, r.parent || "", ...(r.entities||[]).flatMap(e => [e.name, e.entity_id])].join(" ").toLowerCase();
    return words.every(w => hay.includes(w));
  });
}
// The replace sheet's device list, grouped by area (devices without one last).
// A real device's entities for "Proxy an existing device": own name (without the
// device name), state, and whether it is energy, diagnostic or already proxied.
function ndEntities(real){
  const sm = srcMap(), used = new Set(allProxies().map(p => p.source_entity));
  return (real.entities || []).map(e => {
    const full = sm[e.entity_id]?.name || e.name || e.entity_id, dn = real.name.toLowerCase();
    let label = full.toLowerCase().startsWith(dn + " ") ? full.slice(real.name.length + 1) : full.toLowerCase() === dn ? "" : full;
    label = label.trim() || e.domain.replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
    const st = sm[e.entity_id];
    return { ...e, label, energy: !!st?.is_energy, proxied: used.has(e.entity_id),
      state: st && st.state != null ? `${st.state}${st.unit_of_measurement ? " " + st.unit_of_measurement : ""}` : "" };
  });
}
// The proxies' entity IDs when they don't take over their sources': the domain is
// fixed, the rest is suggested from the name and device until edited. s.ids holds
// the edited parts by source ID; an emptied one uses the suggestion again.
// Returns { source ID: { id, sug, err } } for the ticked entities.
function ndIds(s, real){
  const picked = ndEntities(real).filter(e => s.ents.includes(e.entity_id)), used = usedIds(), out = {}, count = {};
  const vals = { device:s.takeName ? real.name : s.vname, ...areaParts(s.area), parent_device:real.parent_device };
  const typed = e => (s.ids[e.entity_id] || "").trim().toLowerCase();
  picked.forEach(e => { if (typed(e)) { const id = `${e.domain}.${typed(e)}`; count[id] = (count[id] || 0) + 1; } });
  const taken = new Set([...used, ...Object.keys(count)]);
  for (const e of picked) {
    const sug = freeId(e.domain, fmtObjId(e.domain, { ...vals, entity:entityPart(e.label, e.entity_id, vals) }), taken);
    const t = typed(e), id = t ? `${e.domain}.${t}` : sug;
    if (!t) taken.add(sug);
    out[e.entity_id] = { id, sug:sug.slice(e.domain.length + 1), err: !t ? "" : !VALID_EID.test(id) ? "Use only a-z, 0-9 and single underscores between them." : used.has(id) ? "Already in use." : count[id] > 1 ? "Used for two proxies." : "" };
  }
  return out;
}
// The virtual device's suggested name when it doesn't take over the real one's:
// "<name> Proxy", numbered if any device already has it.
function ndNameSug(real){
  const used = new Set([...(S.data.real_devices || []), ...S.data.devices].map(d => d.name.trim().toLowerCase()));
  const base = `${real.name} Proxy`; let name = base;
  for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base} ${n}`;
  return name;
}
const ndNameErr = (s, real) => s.takeName ? "" : !s.vname.trim() ? "Enter a name."
  : s.vname.trim().toLowerCase() === real.name.trim().toLowerCase() ? "The real device has this name. Choose another, or take over its name." : "";
const ndNameHint = (s, real) => { const err = ndNameErr(s, real); return err ? `<span class="bad">${esc(err)}</span>` : ""; };
const ndReady = (s, ids, real) => !!s.ents.length && !ndNameErr(s, real) && (s.takeIds || !Object.values(ids).some(x => x.err));
function ndIdHtml(s, e, x, i){
  return `<div class="ndid"><div class="eid"><label class="pre" for="nd-id-${i}">${esc(e.domain)}.</label><input type="text" id="nd-id-${i}" data-bind="nd.id" data-id="${esc(e.entity_id)}" value="${esc(s.ids[e.entity_id] ?? x.sug)}" placeholder="${esc(x.sug)}" aria-label="Entity ID of the ${esc(e.label)} proxy, after ${esc(e.domain)}." aria-describedby="nd-idh-${i}" aria-invalid="${!!x.err}" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="done"></div>
    <p class="hint" id="nd-idh-${i}" aria-live="polite">${x.err ? `<span class="bad">${esc(x.err)}</span>` : ""}</p></div>`;
}
// Refresh suggestions, errors and the Create button without re-rendering the form.
function updateNdIds(){
  const s = S.sheet, real = (S.data.real_devices || []).find(r => r.id === s.target); if (!real) return;
  const ids = ndIds(s, real);
  root.querySelectorAll('[data-bind="nd.id"]').forEach(f => {
    const x = ids[f.dataset.id]; if (!x) return;
    f.placeholder = x.sug; f.setAttribute("aria-invalid", String(!!x.err));
    if (s.ids[f.dataset.id] === undefined) f.value = x.sug;
    const h = root.getElementById(f.getAttribute("aria-describedby")); if (h) h.innerHTML = x.err ? `<span class="bad">${esc(x.err)}</span>` : "";
  });
  const b = $('[data-act="do-new-device"]'); if (b) b.disabled = S.busy || !ndReady(s, ids, real);
  const nh = root.getElementById("nd-vnh"); if (nh) { nh.innerHTML = ndNameHint(s, real); root.getElementById("nd-vname").setAttribute("aria-invalid", String(!!ndNameErr(s, real))); }
}
// Replace device: the source device picked in the first step, as its bySrcDevice group.
// That step (and s.source) exists only when the proxies follow more than one device.
const NO_DEV = "none";       // s.source for sources on no device
const srcName = sg => sg.dev ? sg.dev.name : "No device";
const rpSource = s => s.source ? bySrcDevice(group().proxies).find(sg => (sg.id || NO_DEV) === s.source) : undefined;
function rpListHtml(s){ return devListHtml(s, "rp.target", "rp-target"); }
// Real devices grouped by area with the sheet's search applied (s.q, s.target).
// Each area's header collapses its group (s.closed holds the collapsed areas);
// a collapsed group that holds the selected device names it in the header.
function devListHtml(s, bind, name){
  const q = (s.q||"").trim(), list = rpMatches(q);
  if (!list.length) return `<div class="none">No device matches &ldquo;${esc(q)}&rdquo;.</div>`;
  const groups = new Map();
  list.forEach(r => { const a = r.area || ""; if (!groups.has(a)) groups.set(a, []); groups.get(a).push(r); });
  const areas = [...groups.keys()].sort((a, b) => (a === "") - (b === "") || a.localeCompare(b));
  const hw = q.split(/\s+/)[0] || "";
  const closed = s.closed || {};
  return areas.map(a => {
    const devs = groups.get(a).sort((x, y) => x.name.localeCompare(y.name)), open = !closed[a];
    const sel = !open && devs.find(r => r.id === s.target);
    return `<fieldset class="rpg${open ? "" : " closed"}"><legend class="fl"><button type="button" class="rpg-h" data-act="area-toggle" data-id="${esc(name + "|" + a)}" data-area="${esc(a)}" aria-expanded="${open}">` +
      `${svg(P.chev,"chev")}<span>${a ? esc(a) : "No area"}</span><span class="n">${devs.length}</span>` +
      (sel ? `<span class="sel">${esc(sel.name)}</span>` : "") + `</button></legend>` +
      (open ? devs.map(r => radio(name, r.id, s.target===r.id, hl(r.name, hw),
        `${esc(r.parent ? `Part of ${r.parent}` : [r.manufacturer, r.model].filter(Boolean).join(" · "))} · ${plural((r.entities||[]).length,"entity").replace("entitys","entities")}`, bind)).join("") : "") +
      `</fieldset>`;
  }).join("");
}
// On/off proxies come back from a replace with the new source's state, without an
// on→off change that automations could react to. Offer to set the new source to
// the old state (ticked when the old state is known), or to turn it on when the
// old device no longer reports a state.
const MATCHABLE = new Set(["switch","light","fan"]);
function matchOffer(it, pick, sm){
  if (!pick || pick === it.current_source_entity || !MATCHABLE.has(it.locked_domain)) return null;
  const was = sm[it.current_source_entity]?.state, now = sm[pick]?.state, known = v => v === "on" || v === "off";
  if (!known(now)) return null;
  if (known(was)) return was === now ? null : { want: was, dflt: true,
    title: `Turn the new source ${was} to match`,
    desc: `It was <b>${was}</b> before the replace; <span class="mono">${esc(pick)}</span> is <b>${now}</b>. Automations waiting for a change to ${now} won&rsquo;t see one.` };
  return now === "on" ? null : { want: "on", dflt: false,
    title: "Turn the new source on after replacing",
    desc: `The old source doesn&rsquo;t report a state; <span class="mono">${esc(pick)}</span> is <b>off</b>.` };
}
// A proxy with nothing to follow on the new device can be disabled, hidden or
// deleted. Its old source is never renamed: dashboards show the proxy, not it.
const ASIDE = {
  disable: ["Disable the proxy", "It stays set up on the old source, but Home Assistant stops updating it. You can turn it back on later."],
  hide: ["Hide the proxy", "It keeps working on the old source, but isn&rsquo;t shown on auto-generated dashboards."],
  delete: ["Delete the proxy", "It&rsquo;s removed for good. The old source isn&rsquo;t touched."],
};
// Proxy id -> "disable" | "hide" | "delete" for the unmatched proxies set aside.
function asideWanted(s){
  const out = {};
  s.items.forEach(it => { const a = s.aside[it.proxy_id]; if (it.conflict_reason === "no_matching_entity" && ASIDE[a]) out[it.proxy_id] = a; });
  return out;
}
// After a replace: each proxy's state before/after and the automations to check.
function refHtml(r, why){
  // A script's "off" only means it isn't running; an automation's means disabled.
  const off = r.state === "off" && r.kind !== "script" ? ' <span class="tag warn">Disabled</span>' : r.state === "unavailable" ? ' <span class="tag warn">Unavailable</span>' : "";
  const name = r.edit_path ? `<a href="${esc(r.edit_path)}" data-act="nav" data-path="${esc(r.edit_path)}">${esc(r.name)}</a>` : esc(r.name);
  return `<li><span class="rk">${r.kind === "script" ? "Script" : "Automation"}</span> ${name}${off}${why ? `<div class="rs">${esc(why)}</div>` : ""}</li>`;
}
function reportHtml(rep){
  const ps = rep.proxies || [], old = rep.old_device || [];
  let h = "";
  if (old.length) h += `<div class="rpw"><strong>Still uses the old device</strong><p>A replace doesn&rsquo;t change these. They refer to the old device or its entities directly; point them at the proxy instead.</p><ul class="refs">${old.map(r => refHtml(r, (r.reasons||[]).join(" · "))).join("")}</ul></div>`;
  const rm = rep.set_aside || [];
  const DONE = { disable:"Disabled", hide:"Hidden", delete:"Deleted" };
  if (rm.length) h += `<ul class="rp">` + rm.map(r => {
    const users = r.used_by || [];
    let st = `<div class="cur">${esc(r.entity_id || "")}</div><p class="hint">${r.action === "delete" ? "Proxy deleted; its old source keeps its ID." : r.action === "disable" ? "Proxy disabled. Turn it back on in its entity settings." : "Proxy hidden. It still works."}</p>`;
    if (users.length) st += `<div class="fl" style="margin-top:10px">Still use it</div><ul class="refs">${users.map(u => refHtml(u, (u.reasons||[]).join(" · "))).join("")}</ul>`;
    return `<li><div class="top"><strong>${esc(r.name)}</strong>${users.length ? '<span class="tag warn">Check</span>' : `<span class="tag">${DONE[r.action] || ""}</span>`}</div>${st}</li>`;
  }).join("") + `</ul>`;
  h += `<ul class="rp">` + ps.map(p => {
    const onOff = v => v === "on" || v === "off", changed = onOff(p.before) && onOff(p.after) && p.before !== p.after;
    let st = `<div class="cur">${esc(p.entity_id || "")}</div>`;
    if ((p.before || p.after) && !(changed && !p.match)) st += `<p class="hint">State: ${esc(p.before || "?")} &rarr; <b>${esc(p.after || "?")}</b></p>`;
    if (p.match) st += p.matched ? `<p class="hint">Turned the new source <b>${esc(p.match)}</b> to match.</p>` : `<p class="hint"><span class="bad">Couldn&rsquo;t turn the new source ${esc(p.match)}.</span> Check the device.</p>`;
    else if (changed) st += `<p class="hint" style="color:var(--mp-warn-text)">Was <b>${esc(p.before)}</b>, now <b>${esc(p.after)}</b>. Automations waiting for a change won&rsquo;t see one.</p>`;
    const users = p.used_by || [];
    st += users.length ? `<div class="fl" style="margin-top:10px">Used by</div><ul class="refs">${users.map(r => refHtml(r)).join("")}</ul>` : `<p class="hint">No automations or scripts use this proxy.</p>`;
    return `<li><div class="top"><strong>${esc(p.name)}</strong>${(changed && !p.matched) || p.matched === false ? '<span class="tag warn">Check</span>' : '<span class="tag ok">OK</span>'}</div>${st}</li>`;
  }).join("") + `</ul>`;
  return h;
}
// Desired on/off per proxy to send with the replace.
function matchWanted(s){
  const sm = srcMap(), out = {};
  s.items.forEach(it => { const pick = s.picks[it.proxy_id], mt = matchOffer(it, pick, sm);
    if (mt && (s.match[it.proxy_id] ?? mt.dflt)) out[it.proxy_id] = mt.want; });
  return out;
}
/* ---------- moving proxies between devices ---------- */
// Move proxies to a virtual device, or to "unassigned". Keeps entity IDs.
async function moveProxies(ids, target){
  const dest = target === "unassigned" ? null : target;
  const name = dest ? (S.data.devices.find(d => d.id === dest)?.name || "device") : "Unassigned";
  const ok = await act(async () => { for (const id of ids) await api("PATCH", "magnolia_proxy/proxies/" + id, { virtual_device_id: dest }); },
    `Moved ${ids.length === 1 ? (findProxy(ids[0])?.name || "proxy") : plural(ids.length, "proxy").replace("proxys","proxies")} to ${name}`, !!S.sheet);
  if (ok && S.sheet) closeSheet();
  return ok;
}
/* ---------- ordering a device's proxies (manual view) ---------- */
// Save a device's proxy order; the first proxy becomes its main entity. The list
// is reordered right away and reloaded from Home Assistant after the save.
async function saveOrder(g, ids){
  if (S.busy) return false;
  const was = g.proxies[0]?.id, byId = Object.fromEntries(g.proxies.map(p => [p.id, p]));
  g.proxies = ids.map(id => byId[id]); S.sig = structSig(S.data);
  const main = ids[0] !== was ? byId[ids[0]] : null;
  return act(() => api("PATCH", "magnolia_proxy/devices/" + g.id, { proxy_order: ids }),
    main ? `${main.name} is now the main entity` : null);
}
const proxyGroupId = p => S.data.devices.find(d => d.proxies.some(x => x.id === p.id))?.id || "unassigned";
// Unassigned proxies matching the attach sheet's search.
function attachMatches(q){
  const words = (q||"").trim().toLowerCase().split(/\s+/).filter(Boolean);
  return S.data.unassigned_proxies.filter(p => words.every(w => [p.name, p.entity_id, p.source_entity, p.domain].join(" ").toLowerCase().includes(w)));
}
function attachListHtml(s){
  const list = attachMatches(s.q);
  if (!list.length) return `<div class="none">${s.q.trim() ? `No unassigned proxy matches &ldquo;${esc(s.q.trim())}&rdquo;.` : "No unassigned proxies."}</div>`;
  return list.map(p => `<label class="rc"><input type="checkbox" data-bind="at.pick" value="${esc(p.id)}" ${s.picked.includes(p.id)?"checked":""}><span class="rd sq"></span>
    <span><span class="rt">${esc(p.name)} <span class="tag">${esc(p.domain)}</span></span><span class="rs"><span class="mono">${esc(p.entity_id)}</span> · ${esc(liveText(p))}</span></span></label>`).join("");
}
function attachFoot(s){
  const n = s.picked.length;
  return `<button class="btn" data-act="sheet-close">Cancel</button><button class="btn primary" data-act="do-attach" ${(!n||S.busy)?"disabled":""}>${S.busy?"Adding…":n?`Add ${plural(n,"proxy").replace("proxys","proxies")}`:"Add proxies"}</button>`;
}
// Backup & restore: export downloads a JSON file; import previews it (dry run)
// in the chosen mode before anything changes.
const BK_MODES = {
  merge: ["Add what&rsquo;s missing", "Adds the backup&rsquo;s devices and proxies that aren&rsquo;t here. Nothing here is changed or deleted."],
  replace: ["Replace everything", "Makes Magnolia Proxy match the backup: updates the devices and proxies in both, adds the missing ones and <b>deletes those not in the backup</b>."],
};
function bkNames(items){
  const names = items.map(x => x.name), max = 6;
  return esc(names.slice(0, max).join(", ")) + (names.length > max ? ` and ${names.length - max} more` : "");
}
function bkLine(n, text, items, cls=""){
  return n ? `<li><span class="${cls}">${text}</span><span class="who">${bkNames(items)}</span></li>` : "";
}
function bkPlural(n, w){ return plural(n, w).replace("proxys", "proxies"); }
function bkChanges(r){
  if (!r) return 0;
  return ["add","update","remove"].reduce((a, k) => a + r.devices[k].length + r.proxies[k].length + r.calculations[k].length, 0);
}
function backupSheet(s, busy){
  if (!s.preview) {
    const body = `<section class="bk"><h3 class="fl">Export</h3>
        <p>Download a JSON file with your virtual devices, proxies and calculations, including each proxy&rsquo;s entity ID, icon and energy total.</p>
        <button class="btn" data-act="bk-export" ${busy?"disabled":""}>${svg(P.download)}${busy && s.exporting ? "Exporting…" : "Download backup"}</button></section>
      <section class="bk"><h3 class="fl">Restore</h3>
        <p>Choose a backup file. You&rsquo;ll see what it changes before anything is imported.</p>
        <input type="file" id="bk-file" class="sr" accept=".json,application/json" data-bind="bk.file" tabindex="-1" aria-hidden="true">
        <button class="btn" data-act="bk-pick" ${(busy||s.loading)?"disabled":""}>${s.loading ? "Reading…" : "Choose backup file…"}</button></section>
      <p class="hint">Home Assistant&rsquo;s own backups (Settings &rarr; System &rarr; Backups) include Magnolia Proxy too.</p>`;
    return { title:"Backup & restore", body, foot:`<button class="btn primary grow" data-act="sheet-close">Done</button>` };
  }
  const r = s.preview, d = r.devices, p = r.proxies, c = r.calculations, n = bkChanges(r);
  const created = s.data && s.data.created ? new Date(s.data.created) : null;
  let body = `<p><b>${esc(s.fileName)}</b>${created && !isNaN(created) ? `<br><span class="hint">Made ${esc(created.toLocaleString())}</span>` : ""}</p>
    <fieldset${s.loading ? " disabled" : ""}><legend class="fl">How to import</legend>` +
    Object.entries(BK_MODES).map(([v, [t, desc]]) => radio("bk-mode", v, s.mode === v, t, desc, "bk.mode")).join("") + `</fieldset>`;
  body += `<h3 class="fl">What changes</h3><ul class="bk-sum">` +
    bkLine(d.add.length, `Add ${plural(d.add.length, "device")}`, d.add) +
    bkLine(p.add.length, `Add ${bkPlural(p.add.length, "proxy")}`, p.add) +
    bkLine(c.add.length, `Add ${plural(c.add.length, "calculation")}`, c.add) +
    bkLine(d.update.length, `Update ${plural(d.update.length, "device")}`, d.update) +
    bkLine(p.update.length, `Update ${bkPlural(p.update.length, "proxy")}`, p.update) +
    bkLine(c.update.length, `Update ${plural(c.update.length, "calculation")}`, c.update) +
    bkLine(d.remove.length, `Delete ${plural(d.remove.length, "device")}`, d.remove, "del") +
    bkLine(p.remove.length, `Delete ${bkPlural(p.remove.length, "proxy")}`, p.remove, "del") +
    bkLine(c.remove.length, `Delete ${plural(c.remove.length, "calculation")}`, c.remove, "del") +
    bkLine(d.keep.length + p.keep.length + c.keep.length, `Already here, left as they are: ${[d.keep.length ? plural(d.keep.length, "device") : "", p.keep.length ? bkPlural(p.keep.length, "proxy") : "", c.keep.length ? plural(c.keep.length, "calculation") : ""].filter(Boolean).join(", ")}`, [...d.keep, ...p.keep, ...c.keep]) +
    (n ? "" : `<li>Nothing to import: everything in the backup is already here.</li>`) + `</ul>`;
  const warns = [];
  if (r.missing_sources.length) warns.push(`<li><span class="warn">${bkPlural(r.missing_sources.length, "proxy")} use${r.missing_sources.length===1?"s":""} a source that isn&rsquo;t here</span><span class="who">They stay unavailable until it appears: ${esc(r.missing_sources.slice(0, 6).map(x => x.source_entity).join(", "))}${r.missing_sources.length > 6 ? " and more" : ""}</span></li>`);
  if (r.id_conflicts.length) warns.push(`<li><span class="warn">${plural(r.id_conflicts.length, "entity ID")} already in use</span><span class="who">Those proxies get another ID: ${esc(r.id_conflicts.slice(0, 6).map(x => x.entity_id).join(", "))}${r.id_conflicts.length > 6 ? " and more" : ""}</span></li>`);
  if (r.skipped.length) warns.push(`<li><span class="warn">${bkPlural(r.skipped.length, "proxy")} can&rsquo;t be imported</span><span class="who">${esc(r.skipped.slice(0, 6).map(x => `${x.name}: ${x.reason}`).join("; "))}</span></li>`);
  if (warns.length) body += `<h3 class="fl">Check first</h3><ul class="bk-sum">${warns.join("")}</ul>`;
  if (p.add.length) body += `<p class="hint">Added energy proxies continue the backup&rsquo;s totals. Existing ones keep their current totals.</p>`;
  const del = d.remove.length + p.remove.length + c.remove.length;
  const foot = `<button class="btn" data-act="bk-back" ${busy?"disabled":""}>Back</button>` +
    `<button class="btn ${del ? "danger solid" : "primary"}" data-act="bk-import" ${(busy||s.loading||!n)?"disabled":""}>${busy ? "Importing…" : !n ? "Nothing to import" : del ? `Import and delete ${del}` : "Import"}</button>`;
  return { title:"Restore backup", body, foot };
}
async function bkPreview(){
  const s = S.sheet; if (!s || s.type !== "backup" || !s.data) return;
  s.loading = true; s.error = null; render();
  try {
    const r = await api("POST", "magnolia_proxy/import", { backup:s.data, mode:s.mode, dry_run:true });
    if (S.sheet !== s) return;
    s.preview = r;
  } catch (e) {
    if (S.sheet !== s) return;
    s.error = errMsg(e); s.preview = null; s.data = null;
  }
  s.loading = false; render();
}
/* ---------- settings sheet ---------- */
// Example values for the format preview.
const FMT_SAMPLE = { entity:"Light", area:"Living room", device:"Floor lamp", floor:"Ground floor", parent_device:"Power strip" };
const GRIP = '<path d="M5 9h14M5 15h14"/>';
function fmtChipsHtml(s){
  const left = ID_PARTS.filter(([k]) => !s.fmt.includes(k));
  const chips = s.fmt.map((k, i) => `<span class="chip${k === "entity" ? " fixed" : ""}" role="listitem" tabindex="0" draggable="true" data-chip="${k}" aria-label="${esc(partLabel(k))}, part ${i + 1} of ${s.fmt.length}" title="Drag, or press &larr; &rarr; to move${k === "entity" ? "" : ", Delete to remove"}">
      <span class="grip">${svg(GRIP)}</span>${esc(partLabel(k))}${k === "entity" ? "" : `<button class="x" data-act="fmt-rm" data-part="${k}" tabindex="-1" aria-label="Remove ${esc(partLabel(k))}" title="Remove">${svg(P.x)}</button>`}</span>`).join("");
  const add = left.length ? `<button class="chip add" data-act="fmt-add-open" aria-expanded="${!!s.adding}" aria-controls="fmt-add">${svg(P.plus)}Add</button>` : "";
  const q = (s.q || "").trim().toLowerCase(), opts = left.filter(([, l]) => l.toLowerCase().includes(q));
  const menu = s.adding && left.length ? `<div class="fmtadd" id="fmt-add"><div class="search"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg><input class="in" type="search" id="fmt-q" data-bind="fmt.q" value="${esc(s.q || "")}" placeholder="Search part" aria-label="Search part" autocomplete="off"></div>
      <ul id="fmt-opts">${opts.length ? opts.map(([k, l]) => `<li><button data-act="fmt-add" data-part="${k}">${esc(l)}</button></li>`).join("") : `<li class="hint" style="padding:8px 12px">No part matches.</li>`}</ul></div>` : "";
  return `<div class="chips" role="list" aria-label="Entity ID format">${chips}${add}</div>${menu}`;
}
function fmtPrevHtml(s){
  const ex = freeId("light", fmtObjId("light", FMT_SAMPLE, s.fmt), new Set());
  return `<div class="fl">Example</div><div class="pe">${esc(ex)}</div>
    <p class="hint">A proxy named <b>${esc(FMT_SAMPLE.entity)}</b> of the device <b>${esc(FMT_SAMPLE.device)}</b> in <b>${esc(FMT_SAMPLE.area)}</b> (${esc(FMT_SAMPLE.floor)}), mirroring a socket of a <b>${esc(FMT_SAMPLE.parent_device)}</b>.</p>`;
}
const fmtChanged = s => s.fmt.join() !== idFormat().join();
// Rename every proxy to the saved format: the renames are listed and confirmed first.
function resetIdsHtml(s){
  const r = s.reset, unsaved = fmtChanged(s);
  const intro = `<div class="fl">Rename all proxies</div><p class="hint" style="margin:4px 0 0">Gives every existing proxy the entity ID the saved format gives it. You see the renames before anything changes.</p>`;
  const btn = `<button class="btn" data-act="rs-ask" ${unsaved || S.busy || r?.busy ? "disabled" : ""}>${svg(P.revert)}Rename all proxies&hellip;</button>${unsaved ? `<p class="hint">Save the format first.</p>` : ""}`;
  if (!r) return intro + btn;
  if (r.busy) return intro + `<p class="hint" aria-live="polite">${r.apply ? "Renaming&hellip;" : "Checking the proxies&hellip;"}</p>`;
  if (r.done !== undefined) return intro + `<p class="hint" role="status">${r.done ? `Renamed ${plural(r.done, "proxy").replace("proxys","proxies")}.` : "Nothing was renamed."}</p>` + btn;
  if (!r.changes.length) return intro + `<p class="hint" role="status">Every proxy already has the entity ID the format gives it.</p>` + btn;
  const rows = r.changes.map(c => `<li>${esc(c.name)}<br><span class="mono old">${esc(c.old)}</span> <span class="mono">&rarr; ${esc(c.new)}</span></li>`).join("");
  return intro + `<div class="rswarn" role="alert">Rename ${plural(r.changes.length, "proxy").replace("proxys","proxies")}? Home Assistant moves their history to the new IDs. Dashboards, automations and scripts that use the old IDs need updating.</div>
    <ul class="rslist">${rows}</ul>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button class="btn" data-act="rs-cancel">Cancel</button><button class="btn danger solid" data-act="rs-apply">Rename ${plural(r.changes.length, "proxy").replace("proxys","proxies")}</button></div>`;
}
function updateResetIds(focusSel){
  const b = $("#rs-box"); if (!b || !S.sheet) return; b.innerHTML = resetIdsHtml(S.sheet);
  if (focusSel) { const el = root.querySelector(focusSel); if (el) el.focus(); }
}
async function resetIds(apply){
  const s = S.sheet; s.reset = { busy:true, apply }; updateResetIds();
  let res = null;
  try { res = await api(apply ? "POST" : "GET", "magnolia_proxy/reset_entity_ids"); }
  catch (e) { if (S.sheet === s) { s.reset = null; s.error = errMsg(e); render(); } return; }
  if (S.sheet !== s) return;
  if (apply) {
    s.reset = { done:res.changes.length };
    try { await load(); } catch (_) { /* refreshed on the next poll */ }
    render(); if (res.changes.length) toast(`Renamed ${plural(res.changes.length, "proxy").replace("proxys","proxies")}`);
  } else { s.reset = { changes:res.changes }; updateResetIds(res.changes.length ? '[data-act="rs-cancel"]' : '[data-act="rs-ask"]'); }
}
function settingsSheet(s, busy){
  const title = "Settings";
  const body = `<div class="fl">Entity ID format for new proxies</div>
    <p class="hint" style="margin:4px 0 12px">New proxies get an entity ID built from these parts, in this order. Parts without a value are left out, and a first part that just repeats the entity type is dropped (<span class="mono">switch.switch_desk</span> becomes <span class="mono">switch.desk</span>). If the ID is taken, <span class="mono">_2</span>, <span class="mono">_3</span>&hellip; is added. It only applies when a proxy is created or its ID is reset to the default; you can still edit each ID.</p>
    <div id="fmt-box">${fmtChipsHtml(s)}</div>
    <div class="fmtprev" id="fmt-prev" aria-live="polite">${fmtPrevHtml(s)}</div>
    <div class="rsbox" id="rs-box">${resetIdsHtml(s)}</div>`;
  const isDefault = s.fmt.join() === DEFAULT_ID_FORMAT.join();
  const foot = `<button class="btn ghost" data-act="fmt-reset" ${isDefault || busy ? "disabled" : ""}>Reset</button><span style="flex:1"></span><button class="btn" data-act="sheet-close">${fmtChanged(s) ? "Cancel" : "Close"}</button><button class="btn primary" data-act="do-settings" ${busy || !fmtChanged(s) ? "disabled" : ""}>${busy ? "Saving…" : "Save"}</button>`;
  return { title, body, foot };
}
// Redraw the chips, the example and the buttons in place, keeping focus.
function updateFmt(focusSel){
  const s = S.sheet; if (!s || s.type !== "settings") return;
  const fid = focusSel || fidOf(root.activeElement);
  const box = $("#fmt-box"); if (box) box.innerHTML = fmtChipsHtml(s);
  const pv = $("#fmt-prev"); if (pv) pv.innerHTML = fmtPrevHtml(s);
  const f = $(".sfoot"); if (f) f.innerHTML = settingsSheet(s, S.busy).foot;
  if (s.reset && !s.reset.busy) s.reset = null; // the format changed: plan again
  const rb = $("#rs-box"); if (rb) rb.innerHTML = resetIdsHtml(s);
  if (focusSel) { const el = root.querySelector(focusSel); if (el) el.focus(); } else if (fid) focusByFid(fid);
}
function fmtMove(k, delta){
  const s = S.sheet, i = s.fmt.indexOf(k), j = i + delta;
  if (i < 0 || j < 0 || j >= s.fmt.length) return;
  s.fmt.splice(i, 1); s.fmt.splice(j, 0, k); updateFmt(`[data-chip="${k}"]`);
}
function fmtRemove(k){
  const s = S.sheet; if (k === "entity") return;
  const i = s.fmt.indexOf(k); s.fmt = s.fmt.filter(x => x !== k);
  const next = s.fmt[Math.min(i, s.fmt.length - 1)];
  updateFmt(next ? `[data-chip="${next}"]` : '[data-act="fmt-add-open"]');
}

function bkDownload(name, text){
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type:"application/json" }));
  a.download = name; a.style.display = "none"; root.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function renderSheet(){
  const root = $("#sheetRoot"), s = S.sheet;
  if (!s) { root.innerHTML = ""; return; }
  const fresh = s.fresh; s.fresh = false;
  let title = "", body = "", foot = "";
  const busy = S.busy;
  if (s.type === "new-device") {
    title = "New virtual device";
    const real = (S.data.real_devices || []).find(r => r.id === s.target);
    if (s.mode === "copy" && s.step === 2 && real) {
      title = `Proxy ${real.name}`;
      const ents = ndEntities(real), picked = ents.filter(e => s.ents.includes(e.entity_id));
      const ids = ndIds(s, real);
      const anyEnergy = picked.some(e => srcMap()[e.entity_id]?.is_energy);
      body = `<label class="rc"><input type="checkbox" data-bind="nd.takeName" ${s.takeName?"checked":""}><span class="rd sq"></span><span><span class="rt">Take over the device name</span>
          <span class="rs">${s.takeName ? `This device is named <b>${esc(real.name)}</b>; the real device is renamed <b>${esc(real.name)} Source</b>. Untick to choose another name.` : `The real device stays named <b>${esc(real.name)}</b>. Choose this device&rsquo;s name below.`}</span></span></label>` +
        (s.takeName ? "" : `<div class="field nest"><label class="l" for="nd-vname">Device name</label><input class="in" id="nd-vname" data-bind="nd.vname" value="${esc(s.vname)}" aria-describedby="nd-vnh" aria-invalid="${!!ndNameErr(s, real)}" autocomplete="off"><p class="hint" id="nd-vnh" aria-live="polite">${ndNameHint(s, real)}</p></div>`) +
        areaField(s) +
        `<label class="rc"><input type="checkbox" data-bind="nd.takeIds" ${s.takeIds?"checked":""}><span class="rd sq"></span><span><span class="rt">Take over the entities&rsquo; names and IDs</span>
          <span class="rs">${s.takeIds ? `Each proxy gets its source&rsquo;s name and entity ID, and the source is renamed with <span class="mono">_source</span> (e.g. <span class="mono">${esc(picked[0]?.entity_id || "switch.plug")}</span> &rarr; <span class="mono">${esc((picked[0]?.entity_id || "switch.plug") + "_source")}</span>), so dashboards and automations follow the proxies.` : "Proxies get their sources&rsquo; names and new entity IDs, which you can edit below; the sources keep theirs."}</span></span></label>` +
        (anyEnergy ? `<fieldset ><legend class="fl">Energy totals</legend>
          ${radio("nd-energy","source",s.energy==="source","Continue at the source&rsquo;s current reading","The proxy&rsquo;s total picks up where the source is now.","nd.energy")}
          ${radio("nd-energy","zero",s.energy==="zero","Start from 0","Count only what is consumed from now on.","nd.energy")}</fieldset>` : "") +
        `<label class="rc"><input type="checkbox" data-bind="nd.hide" ${s.hide?"checked":""}><span class="rd sq"></span><span><span class="rt">Hide the source entities</span>
          <span class="rs">Home Assistant stops showing the proxied entities in dashboards and pickers; the proxies keep mirroring them.</span></span></label>` +
        `<fieldset class="rpc"><legend class="fl">Entities to proxy<span class="n">${picked.length} of ${ents.length}</span></legend>` +
          (ents.length ? ents.map((e, i) => `<label class="rc"><input type="checkbox" data-bind="nd.ent" value="${esc(e.entity_id)}" ${s.ents.includes(e.entity_id)?"checked":""}><span class="rd sq"></span>
            <span><span class="rt">${esc(e.label)} <span class="tag">${esc(e.domain)}</span>${e.energy?' <span class="tag ok">energy</span>':""}${e.entity_category?` <span class="tag">${esc(e.entity_category)}</span>`:""}${e.proxied?' <span class="tag warn">already proxied</span>':""}</span>
            <span class="rs"><span class="mono">${esc(e.entity_id)}</span>${e.state?` · ${esc(e.state)}`:""}</span></span></label>` + (!s.takeIds && ids[e.entity_id] ? ndIdHtml(s, e, ids[e.entity_id], i) : "")).join("") : `<div class="none">This device has no entities a proxy can mirror.</div>`) +
        `</fieldset>`;
      const ok = ndReady(s, ids, real);
      foot = `<button class="btn" data-act="nd-back">Back</button><button class="btn primary" data-act="do-new-device" ${(busy||!ok)?"disabled":""}>${busy?"Creating…":`Create with ${plural(picked.length,"proxy").replace("proxys","proxies")}`}</button>`;
    } else {
      const rds = S.data.real_devices || [];
      body = `<fieldset><legend class="fl">Start from</legend>
          ${radio("nd-mode","empty",s.mode!=="copy","Empty device","Add proxies to it afterwards.","nd.mode")}
          ${radio("nd-mode","copy",s.mode==="copy","Proxy an existing device","Create a proxy for each of its entities, optionally taking over its name and entity IDs.","nd.mode", "", rds.length ? "" : "disabled")}</fieldset>` +
        (s.mode === "copy"
          ? `<div class="search rps"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg><input class="in" type="search" id="nd-q" data-bind="nd.q" value="${esc(s.q)}" placeholder="Search devices, areas, entities" aria-label="Search real devices" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search"></div>
             <div id="nd-list">${devListHtml(s, "nd.target", "nd-target")}</div>`
          : `<div class="field"><label class="l" for="nd-name">Name</label><input class="in" id="nd-name" data-bind="nd.name" value="${esc(s.name||"")}" placeholder="e.g. Garage Meter" autocomplete="off"></div>` + areaField(s));
      foot = s.mode === "copy"
        ? `<button class="btn" data-act="sheet-close">Cancel</button><button class="btn primary" data-act="nd-next" ${(!s.target||busy)?"disabled":""}>Next</button>`
        : `<button class="btn" data-act="sheet-close">Cancel</button><button class="btn primary" data-act="do-new-device" ${(busy||!(s.name||"").trim())?"disabled":""}>${busy?"Creating…":"Create device"}</button>`;
    }
  } else if (s.type === "rename-device") {
    const g = S.data.devices.find(d => d.id === s.id); if (!g) { S.sheet = null; root.innerHTML = ""; return; }
    title = "Rename device";
    body = `<div class="field"><label class="l" for="rn-name">Name</label><input class="in" id="rn-name" data-bind="rn.name" value="${esc(s.name||"")}" autocomplete="off"></div>
      <p class="hint">Only the name changes. The proxy entity IDs stay the same.</p>`;
    foot = `<button class="btn" data-act="sheet-close">Cancel</button><button class="btn primary" data-act="do-rename-device" ${(busy||!(s.name||"").trim()||s.name.trim()===s.orig)?"disabled":""}>${busy?"Renaming…":"Rename"}</button>`;
  } else if (s.type === "del-device") {
    const g = S.data.devices.find(d => d.id === s.id); if (!g) { S.sheet = null; root.innerHTML = ""; return; }
    title = "Delete this device?";
    const n = g.proxies.length + (g.calculations || []).length, np = [g.proxies.length ? plural(g.proxies.length,"proxy").replace("proxys","proxies") : "", (g.calculations || []).length ? plural(g.calculations.length,"calculation") : ""].filter(Boolean).join(" and ");
    const what = (g.calculations || []).length ? ["Its entity", "Its entities", "its entity", "all its entities"] : ["Its proxy", "Its proxies", "its proxy", "all its proxies"];
    // Calculations of other devices that use this device's proxies.
    const others = allCalcs().filter(c => c.virtual_device_id !== g.id && c.inputs.some(i => g.proxies.some(p => p.id === i)));
    body = n
      ? `<p><b>${esc(g.name)}</b> has ${np}. Choose what happens to ${n===1?"it":"them"}:</p>
        <p><b>Keep entities</b> deletes only the device. ${n===1?what[0]+" moves":what[1]+" move"} to Unassigned and ${n===1?"keeps its":"keep their"} entity ID${n===1?"":"s"}, history and totals, so dashboards and automations keep working.</p>
        <p><b>Delete</b> permanently removes the device and ${n===1?what[2]:what[3]}. Dashboards and automations that use ${n===1?"it":"them"} will stop working.${others.length ? ` ${calcNames(others)} on another page will go on without them.` : ""}</p>`
      : `<p><b>${esc(g.name)}</b> and all its settings will be permanently removed.</p>`;
    foot = `<button class="btn" data-act="sheet-close">Cancel</button>` +
      (n ? `<button class="btn" data-act="do-del-device" data-keep="1" ${busy?"disabled":""}>${busy && s.keep?"Deleting…":"Keep entities"}</button>` : "") +
      `<button class="btn danger solid" data-act="do-del-device" ${busy?"disabled":""}>${busy && !s.keep?"Deleting…":"Delete"}</button>`;
  } else if (s.type === "del-proxy") {
    const p = findProxy(s.id); if (!p) { S.sheet = null; root.innerHTML = ""; return; }
    title = "Delete this proxy?";
    const mono = v => `<span class="mono" style="font-size:13px;overflow-wrap:anywhere">${esc(v)}</span>`;
    const canRen = delRenameOk(p), ren = canRen && s.rename;
    body = `<p><b>${esc(p.name)}</b><br><span class="mono" style="font-size:13.5px;overflow-wrap:anywhere">${esc(p.entity_id)}</span></p>` +
      (ren ? `<p>The proxy entity is removed and the source ${mono(p.source_entity)} is renamed to ${mono(p.entity_id)}.</p>`
           : `<p>The proxy entity is removed. The source ${mono(p.source_entity)} is not touched.</p>`) +
      calcWarnHtml(p.id) +
      (canRen ? `<label class="rc"><input type="checkbox" data-bind="dp.rename" ${ren?"checked":""}><span class="rd sq"></span><span><span class="rt">Give the source this proxy&rsquo;s entity ID</span><span class="rs">Dashboards and automations that use ${mono(p.entity_id)} then follow the source instead of breaking.</span></span></label>` : "");
    foot = `<button class="btn" data-act="sheet-close">Keep it</button><button class="btn danger solid" data-act="do-del-proxy" ${busy?"disabled":""}>${busy?"Deleting…":"Delete proxy"}</button>`;
  } else if (s.type === "del-calc") {
    const c = allCalcs().find(x => x.id === s.id); if (!c) { S.sheet = null; root.innerHTML = ""; return; }
    title = "Delete this calculation?";
    body = `<p><b>${esc(c.name)}</b><br><span class="mono" style="font-size:13.5px;overflow-wrap:anywhere">${esc(c.entity_id || "")}</span></p><p>The calculated entity is removed. The proxies it uses are not touched.</p>`;
    foot = `<button class="btn" data-act="sheet-close">Keep it</button><button class="btn danger solid" data-act="do-del-calc" ${busy?"disabled":""}>${busy?"Deleting…":"Delete calculation"}</button>`;
  } else if (s.type === "attach") {
    const g = S.data.devices.find(d => d.id === s.id); if (!g) { S.sheet = null; root.innerHTML = ""; return; }
    title = "Add unassigned proxies";
    body = `<p style="color:var(--text2)">Pick proxies to move into <b style="color:var(--text)">${esc(g.name)}</b>. They keep their entity IDs, history and totals.</p>
      <div class="search rps"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg><input class="in" type="search" id="at-q" data-bind="at.q" value="${esc(s.q)}" placeholder="Search unassigned proxies" aria-label="Search unassigned proxies" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search"></div>
      <div id="at-list">${attachListHtml(s)}</div>`;
    foot = attachFoot(s);
  } else if (s.type === "move") {
    const p = findProxy(s.id); if (!p) { S.sheet = null; root.innerHTML = ""; return; }
    const cur = proxyGroupId(p);
    title = `Move ${p.name}`;
    const dests = [...S.data.devices.filter(d => d.id !== cur).map(d => ({ id:d.id, name:d.name, sub:`${d.model || "Virtual Device"} · ${plural(d.proxies.length,"proxy").replace("proxys","proxies")}` })),
      ...(cur !== "unassigned" ? [{ id:"unassigned", name:"Unassigned", sub:"Not part of any device" }] : [])];
    body = `<p style="color:var(--text2)"><span class="mono">${esc(p.entity_id)}</span> keeps its entity ID, history and total; only its device changes.</p>` +
      (dests.length ? `<fieldset><legend class="fl">Move to</legend>${dests.map(d => radio("mv-dest", d.id, s.dest===d.id, esc(d.name), esc(d.sub), "mv.dest")).join("")}</fieldset>` : `<div class="none">No other device to move to.</div>`);
    foot = `<button class="btn" data-act="sheet-close">Cancel</button><button class="btn primary" data-act="do-move" ${(!s.dest||busy)?"disabled":""}>${busy?"Moving…":"Move"}</button>`;
  } else if (s.type === "replace") {
    const g = group(); title = "Replace device";
    if (s.step === 0) {
      // The proxies follow several real devices: only one of them is replaced at a time.
      const srcs = bySrcDevice(g.proxies);
      body = `<p style="color:var(--text2)">The proxies of <b style="color:var(--text)">${esc(s.name)}</b> follow ${srcs.length} source devices. Only the proxies of the one you pick change.</p>
        <fieldset><legend class="fl">Which one do you want to replace?</legend>${srcs.map(sg => {
          const st = status(sg.proxies), model = sg.dev ? [sg.dev.manufacturer, sg.dev.model].filter(Boolean).join(" · ") : "Sources that aren’t on a device, or no longer exist";
          return radio("rp-source", sg.id || NO_DEV, s.source === (sg.id || NO_DEV), esc(srcName(sg)) + (st === "warn" ? ` <span class="tag warn">${esc(statusLabel(st))}</span>` : ""),
            (model ? esc(model) + "<br>" : "") + esc(sg.proxies.map(p => p.name).join(", ")), "rp.source");
        }).join("")}</fieldset>`;
      foot = `<button class="btn" data-act="sheet-close">Cancel</button><button class="btn primary" data-act="rp-next" ${rpSource(s)?"":"disabled"}>Next</button>`;
    } else if (s.step === 1) {
      const rds = S.data.real_devices || [], from = rpSource(s);
      body = `<p style="color:var(--text2)">Pick the new real device${from?.dev ? ` that replaces <b style="color:var(--text)">${esc(from.dev.name)}</b>` : ""}. ${from ? `${from.proxies.length === 1 ? "Its proxy" : `Each of its ${from.proxies.length} proxies`} in` : "Every proxy of"} <b style="color:var(--text)">${esc(s.name)}</b> is matched to an equivalent entity.</p>` +
        (rds.length ? `<div class="search rps"><svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg><input class="in" type="search" id="rp-q" data-bind="rp.q" value="${esc(s.q||"")}" placeholder="Search devices, areas, entities" aria-label="Search real devices" aria-controls="rp-list" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search"></div>
          <div id="rp-list">${rpListHtml(s)}</div>` : `<div class="none">No real devices found.</div>`);
      foot = `${s.source ? `<button class="btn" data-act="rp-back">Back</button>` : `<button class="btn" data-act="sheet-close">Cancel</button>`}<button class="btn primary" data-act="rp-plan" ${(!s.target||busy)?"disabled":""}>${busy?"Matching…":"Find matches"}</button>`;
    } else if (s.step === 3) {
      title = "Replace done";
      body = reportHtml(s.report);
      foot = `<button class="btn primary grow" data-act="sheet-close">Done</button>`;
    } else {
      const sm = srcMap(), chosen = s.chosen || {}; let changes = 0, open = 0;
      const items = s.items.map(it => {
        const pick = s.picks[it.proxy_id] || ""; const p = findProxy(it.proxy_id);
        if (pick && pick !== it.current_source_entity) changes++;
        if ((it.conflict_reason === "multiple_candidates" || it.conflict_reason === "switch_as_x") && !pick && !chosen[it.proxy_id]) open++;
        // Switches that get wrapped in a "Show as" helper of the proxy's type.
        const asX = new Set(it.switch_as_x || []), dom = esc(it.locked_domain);
        const multi = it.conflict_reason === "multiple_candidates" || it.conflict_reason === "switch_as_x";
        const xTag = c => asX.has(c) ? ` <span class="tag">as ${dom}</span>` : "";
        const suggested = multi && it.selected_source_entity;
        const tag = multi ? (suggested ? `<span class="tag">${it.candidates.length} options</span>` : '<span class="tag warn">Pick one</span>') : it.conflict_reason === "no_matching_entity" ? '<span class="tag warn">No match</span>' : '<span class="tag ok">Auto-matched</span>';
        const none = it.conflict_reason === "no_matching_entity";
        const bad = !!s.badPick[it.proxy_id];
        const stOf = c => { const x = sm[c]; return x && x.state != null && x.state !== "" ? ` · ${esc(x.state)}${x.unit_of_measurement ? " " + esc(x.unit_of_measurement) : ""}` : ""; };
        const sel = multi
          // Several entities on the new device fit: list them all to choose from.
          ? `<fieldset class="rpc"><legend class="fl">New source</legend>` +
              it.candidates.map(c => radio("rpc-"+it.proxy_id, c, pick===c,
                esc(sm[c]?.name || c) + xTag(c) + (c === it.selected_source_entity ? ' <span class="tag ok">Suggested</span>' : ""),
                `<span class="mono">${esc(c)}</span>${stOf(c)}`, "rp.choose", it.proxy_id)).join("") +
              radio("rpc-"+it.proxy_id, "", !pick && (suggested || chosen[it.proxy_id]), "Keep current source", `<span class="mono">${esc(it.current_source_entity)}</span>`, "rp.choose", it.proxy_id) +
            `</fieldset>`
            + (asX.has(pick) ? `<p class="hint">A ${dom} helper is created for <span class="mono">${esc(pick)}</span> (as with &ldquo;Show as ${dom}&rdquo; in Home Assistant). The switch is hidden and the helper becomes this proxy&rsquo;s source.</p>` : "")
          : `<label class="l" for="rp-${esc(it.proxy_id)}">New source</label>` + entityInput({ id:"rp-"+it.proxy_id, bind:"rp.pick", bindId:it.proxy_id, value:s.pickText[it.proxy_id] ?? pick, disabled:none,
            placeholder: none ? "No match — keeps current source" : "Empty keeps current source",
            options: it.candidates.map(c => sm[c] || { entity_id:c, name:c }) })
          + `<p class="hint" id="rph-${esc(it.proxy_id)}">${bad ? `<span class="bad">Not one of the matching entities.</span>` : (pick && sm[pick] ? `<b>${esc(sm[pick].name)}</b>` : "") + (asX.has(pick) ? ` &middot; switch, a ${dom} helper is created for it` : "")}</p>`;
        let modes = "";
        if (p && p.is_energy && pick && pick !== it.current_source_entity) {
          const m = s.modes[it.proxy_id] || "continue";
          modes = `<fieldset style="margin:10px 0 0"><legend class="fl">Total for ${esc(it.proxy_name)}</legend>
            ${radio("rpm-"+it.proxy_id,"continue",m==="continue","Continue running total","","rp.mode",it.proxy_id)}
            ${radio("rpm-"+it.proxy_id,"zero",m==="zero","Restart at 0","","rp.mode",it.proxy_id)}
            ${radio("rpm-"+it.proxy_id,"source",m==="source","Start at new reading",`${esc(fmtNum(inProxyUnit(p, sm[pick])))} ${esc(p.unit||"")}`,"rp.mode",it.proxy_id)}</fieldset>`;
        }
        let aside = "";
        if (none) {
          const a = ASIDE[s.aside[it.proxy_id]] ? s.aside[it.proxy_id] : "";
          if (a) changes++;
          // Disable and hide need the proxy's entity; one not added to HA yet can only be deleted.
          const acts = it.proxy_entity_id ? ["disable", "hide", "delete"] : ["delete"];
          aside = `<fieldset style="margin:10px 0 0"><legend class="fl">The new device has nothing for it to follow</legend>
            ${radio("rpa-"+it.proxy_id, "", !a, "Keep it as it is", `Still follows <span class="mono">${esc(it.current_source_entity)}</span>.`, "rp.aside", it.proxy_id)}
            ${acts.map(k => radio("rpa-"+it.proxy_id, k, a === k, ASIDE[k][0], ASIDE[k][1], "rp.aside", it.proxy_id)).join("")}</fieldset>${a === "delete" ? calcWarnHtml(it.proxy_id) : ""}`;
        }
        const mt = matchOffer(it, pick, sm), mOn = mt && (s.match[it.proxy_id] ?? mt.dflt);
        const matchHtml = mt ? `<label class="rc" style="margin:10px 0 0"><input type="checkbox" data-bind="rp.match" data-id="${esc(it.proxy_id)}" ${mOn?"checked":""}><span class="rd sq"></span><span><span class="rt">${esc(mt.title)}</span><span class="rs">${mt.desc}</span></span></label>` : "";
        return `<li><div class="top"><strong>${esc(it.proxy_name)}</strong><span class="tag">${esc(it.locked_domain)}</span>${tag}</div>
          <div class="cur">now: ${esc(it.current_source_entity)}</div>${none ? "" : sel}${modes}${matchHtml}${aside}</li>`;
      }).join("");
      body = `<p style="color:var(--text2)">${s.sourceName ? `Replacing <b style="color:var(--text)">${esc(s.sourceName)}</b>. ` : ""}Matched against <b style="color:var(--text)">${esc(s.targetName)}</b>.${open?` <span style="color:var(--mp-warn-text)">${plural(open,"proxy").replace("proxys","proxies")} need${open===1?"s":""} a choice.</span>`:""}</p><ul class="rp">${items}</ul>`;
      foot = `<button class="btn" data-act="rp-back">Back</button><button class="btn primary" data-act="rp-apply" ${(!changes||busy||Object.values(s.badPick).some(Boolean))?"disabled":""}>${busy?"Applying…":changes?`Apply ${plural(changes,"change")}`:"Nothing to apply"}</button>`;
    }
  } else if (s.type === "backup") {
    ({ title, body, foot } = backupSheet(s, busy));
  } else if (s.type === "settings") {
    ({ title, body, foot } = settingsSheet(s, busy));
  } else if (s.type === "hide-all") {
    const list = unhiddenSources(), n = list.length;
    title = "Hide all source entities";
    body = n ? `<p>Home Assistant stops showing ${n === 1 ? "this entity" : `these ${n} entities`} in dashboards and pickers. Your proxies keep mirroring ${n === 1 ? "it" : "them"}, and you can show ${n === 1 ? "it" : "them"} again in Settings &rsaquo; Entities.</p>
      <ul class="hl">${list.map(e => `<li class="mono">${esc(e)}</li>`).join("")}</ul>`
      : `<p>Every source entity that can be hidden already is.</p>`;
    foot = `<button class="btn" data-act="sheet-close">Cancel</button><button class="btn primary" data-act="do-hide-all" ${(busy||!n)?"disabled":""}>${busy?"Hiding…":n?`Hide ${plural(n,"entity").replace("entitys","entities")}`:"Nothing to hide"}</button>`;
  }
  const err = s.error ? `<div class="serr" role="alert">${esc(s.error)}</div>` : "";
  root.innerHTML = `<div class="scrim" data-act="sheet-close"></div>
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle" tabindex="-1" ${fresh?"":'style="animation:none"'}>
      <div class="grab"></div><h2 id="sheetTitle">${esc(title)}</h2><div class="sbody">${err}${body}</div><div class="sfoot">${foot}</div></div>`;
  if (!fresh) { const sc = $(".scrim"); if (sc) sc.style.animation = "none"; }
  if (fresh) { const f = root.querySelector("input.in,select.in,input[type=radio]:checked") || root.querySelector(".sheet"); setTimeout(() => f && f.focus({preventScroll:true}), 30); }
  if (s.scrollKeep != null) { const sb = $(".sbody"); if (sb) sb.scrollTop = s.scrollKeep; }
}

/* ---------- screens ---------- */
function applyScreen(){
  $("#stage").dataset.screen = S.screen;
  const desk = isWide();
  const r = $("#railScreen"), d = $("#detailScreen");
  wrap.dataset.rail = S.rail ? "1" : "0";
  r.inert = (desk ? !S.rail : S.screen === "detail") || !!S.sheet; d.inert = !desk && S.screen === "list" || !!S.sheet;
}

/* ---------- data ---------- */
function structSig(d){
  // Readings aren't part of it: they are updated in place.
  return JSON.stringify([d.devices.map(x => [x.id,x.name,x.model,x.area,x.proxies.map(p => [p.id,p.name,p.entity_id,p.source_entity,p.domain,p.calc_kind]), x.calculations]), d.unassigned_calculations,
    d.unassigned_proxies.map(p => [p.id,p.name,p.entity_id,p.source_entity,p.area]), (d.areas||[]).map(a => [a.id,a.name]), d.source_entities.map(s => s.entity_id + (s.hidden ? "~" : "")), d.real_devices.map(r => [r.id, r.name, (r.entities||[]).map(e => e.entity_id)])], (k, v) => k === "live_state" ? undefined : v);
}
function normalizeSel(){
  const ids = S.data.devices.map(d => d.id);
  if (S.sel !== "unassigned" && !ids.includes(S.sel)) S.sel = ids[0] || "unassigned";
  if (S.expanded && !findProxy(S.expanded)) S.expanded = null;
  if (S.calc.open) {
    if (S.calc.id && !allCalcs().some(c => c.id === S.calc.id)) S.calc = { open:false };
    else S.calc.inputs = S.calc.inputs.filter(findProxy);
  }
  Object.keys(S.edit).forEach(k => { if (!findProxy(k)) delete S.edit[k]; });
}
async function load(){
  const d = await api("GET", "magnolia_proxy/state");
  S.data = d; S.sig = structSig(d); S.loading = false; S.loadErr = null; normalizeSel();
}
async function initialLoad(){
  S.loading = true; S.loadErr = null; render();
  try { await load(); } catch (e) { S.loading = false; S.loadErr = errMsg(e); }
  render();
}
function updateLive(){
  for (const p of [...allProxies(), ...allCalcs()]) {
    const el = root.querySelector(`[data-live="${CSS.escape(p.id)}"]`);
    if (el) { const t = liveText(p); if (el.textContent !== t) el.textContent = t; el.dataset.st = liveSt(p); }
  }
  updateComp(); updateCalc();
}
async function refresh(){
  if (S.busy || S.loading) return;
  try {
    const d = await api("GET", "magnolia_proxy/state");
    if (S.busy) return;
    const sig = structSig(d); const changed = sig !== S.sig;
    S.data = d; S.sig = sig;
    if (changed) { normalizeSel(); render(); } else updateLive();
  } catch (_) { /* keep quiet: next tick retries */ }
}
async function act(fn, ok, inSheet){
  if (S.busy) return false;
  S.busy = true; S.error = null; if (S.sheet) S.sheet.error = null;
  if (S.sheet) S.sheet.scrollKeep = $(".sbody")?.scrollTop ?? null;
  render();
  let success = false;
  try { await fn(); success = true; } catch (e) { const m = errMsg(e); if (inSheet && S.sheet) S.sheet.error = m; else { S.error = m; } }
  try { await load(); } catch (e) { S.error = S.error || errMsg(e); }
  S.busy = false;
  render();
  if (success && ok) toast(ok);
  if (!success && !inSheet) { const sc = $("#dscroll"); if (sc) sc.scrollTop = 0; }
  return success;
}
let toastT;
function toast(msg){
  const r = $("#toastRoot"); r.innerHTML = `<div class="toast">${esc(msg)}</div>`;
  clearTimeout(toastT); toastT = setTimeout(() => { r.innerHTML = ""; }, 2600);
}
function copy(text, btn){
  const done = () => { toast("Copied " + text); if (btn) { btn.classList.add("copied"); setTimeout(() => btn.classList.remove("copied"), 900); } };
  const fallback = () => { const t = document.createElement("textarea"); t.value = text; t.style.cssText = "position:fixed;opacity:0"; root.appendChild(t); t.select(); try { document.execCommand("copy"); } catch(_){} t.remove(); done(); };
  try { if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback); else fallback(); } catch (_) { fallback(); }
}

/* ---------- actions ---------- */
function selectDev(id){
  S.sel = id; S.expanded = null; S.comp.open = false; S.calc = { open:false }; S.error = null;
  if (!isWide()) S.screen = "detail";
  render(); $("#dscroll").scrollTop = 0;
  if (!isWide()) setTimeout(() => $("#dtitle")?.focus({preventScroll:true}), 360);
}
function goBack(){
  if (S.screen !== "detail") return;
  S.screen = "list"; render();
  setTimeout(() => { const b = root.querySelector('.dev[aria-current="true"]'); b && b.focus({preventScroll:true}); }, 340);
}
// New proxy from the device list: in the device open beside the list on a
// wide panel, otherwise (phone, no device open) in Unassigned.
function newProxy(){
  const target = isWide() && S.data && (S.sel === "unassigned" || S.data.devices.some(d => d.id === S.sel)) ? S.sel : "unassigned";
  S.sel = target; S.error = null;
  if (!isWide()) S.screen = "detail";
  openComp();
}
function openComp(){
  S.comp = { open:true, name:"", nameTouched:false, source:"", srcText:"", takeover:false, eid:"", eidTouched:false, pid:"", pidTouched:false, ren:"", renTouched:false, mode:"zero", hist:"", histItems:null, histUnit:null, histLoading:false, histErr:null, hide:true };
  S.calc = { open:false };
  S.expanded = null; render();
  // Focus now, inside the tap: iOS raises the keyboard only for a focus made
  // during the user's gesture. A later focus leaves the field focused with no
  // keyboard, and the tap that then opens it lands on a shifting layout.
  // Scroll only the detail pane: scrollIntoView would also scroll the page,
  // which the panel undoes, making the form jump.
  const n = $("#cp-name"); if (n) { n.focus({preventScroll:true}); reveal(n, "center"); }
}
// Scroll the pane holding el (the detail pane or a sheet body) just enough to
// show it, or to centre it. Never scrolls the page itself.
function reveal(el, block){
  const sc = el && el.closest(".scroll,.sbody"); if (!sc) return;
  const r = el.getBoundingClientRect(), c = sc.getBoundingClientRect(), m = 12;
  let d = 0;
  if (block === "center") d = (r.top + r.height / 2) - (c.top + c.height / 2);
  else if (r.bottom > c.bottom - m) d = Math.min(r.bottom - c.bottom + m, r.top - c.top - m);
  else if (r.top < c.top + m) d = r.top - c.top - m;
  if (d) sc.scrollTop += d;
}
function setRail(open, focus){
  if (S.rail === open) return;
  S.rail = open; saveRail(); applyScreen();
  if (focus) { const b = root.querySelector(open ? ".railbtn" : ".railopen"); if (b) b.focus({preventScroll:true}); }
}
const ACT = {
  "select": el => selectDev(el.dataset.id),
  "back": goBack,
  "rail-toggle": () => setRail(!S.rail, true),
  "retry": initialLoad,
  "dismiss": () => { S.error = null; render(); },
  "src-toggle": el => {
    if (el.getAttribute("aria-disabled") === "true") return;
    const k = el.dataset.id; if (S.folded.has(k)) S.folded.delete(k); else S.folded.add(k);
    saveFolded(); render();
  },
  "rail-area": el => {
    if (el.getAttribute("aria-disabled") === "true") return;
    const k = el.dataset.id; if (S.areasFolded.has(k)) S.areasFolded.delete(k); else S.areasFolded.add(k);
    saveAreasFolded(); render();
    const b = [...root.querySelectorAll(".areah")].find(x => x.dataset.id === k); if (b) b.focus({preventScroll:true});
  },
  "view": el => { S.view = el.dataset.id; saveView(); render(); },
  "order": el => {
    if (el.getAttribute("aria-disabled") === "true") return;
    const g = group(), ids = g.proxies.map(p => p.id), i = ids.indexOf(el.dataset.id), j = i + (el.dataset.dir === "up" ? -1 : 1);
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]]; saveOrder(g, ids);
  },
  "clear-q": () => { S.q = ""; $("#q").value = ""; render(); },
  "toggle": el => { const id = el.dataset.id; S.calc = { open:false }; S.expanded = S.expanded === id ? null : id; if (S.expanded) { const p = findProxy(id); S.edit[id] = newEdit(p); S.fresh = id; } else delete S.edit[id]; render(); },
  "collapse": () => { const id = S.expanded; S.expanded = null; delete S.edit[id]; render(); setTimeout(() => focusByFid("a:toggle|"+id+"|"), 0); },
  "eid-copy": el => { const f = root.getElementById("ei-" + el.dataset.id); if (f) copy(f.value.trim(), el.closest(".eid")); },
  // Fills in the default ID (numbered if taken); Save changes applies it.
  "eid-default": async el => {
    const id = el.dataset.id, d = S.edit[id]; if (!d) return;
    const before = d.eid, name = d.name.trim();
    let eid;
    try { eid = (await api("GET", `magnolia_proxy/proxies/${id}/default_entity_id` + (name ? "?name=" + encodeURIComponent(name) : ""))).entity_id; }
    catch (e) { if (S.edit[id] === d) { S.error = errMsg(e); render(); const sc = $("#dscroll"); if (sc) sc.scrollTop = 0; } return; }
    // Closed, or edited again, while the request was running.
    const p = findProxy(id); if (!p || S.edit[id] !== d || d.eid !== before) return;
    d.eid = eid === p.entity_id ? null : eid;
    const f = root.getElementById("ei-" + id); if (f) f.value = eid;
    updateEid(p, d);
    if (d.eid === null) toast("This is the default entity ID");
  },
  "save": async el => {
    const id = el.dataset.id, p = findProxy(id), d = S.edit[id]; if (!p || !d) return;
    const body = {};
    if (eidError(p, d)) return;
    if (d.name.trim() !== p.name) body.name = d.name;
    if (editEid(p, d)) body.entity_id = editEid(p, d);
    if (d.source !== p.source_entity) { body.source_entity = d.source; if (p.is_energy) body.energy_mode = d.mode; }
    if (!Object.keys(body).length) { toast("No changes to save"); return; }
    if ("name" in body && !d.name.trim()) { S.error = "Proxy name is required"; render(); return; }
    const ok = await act(() => api("PATCH", "magnolia_proxy/proxies/" + id, body), "Saved " + (d.name.trim() || p.name));
    if (ok) { S.expanded = null; delete S.edit[id]; render(); }
  },
  "del-proxy": el => { const p = findProxy(el.dataset.id); openSheet({ type:"del-proxy", id:el.dataset.id, rename: !!p && delRenameOk(p) && p.source_entity === p.entity_id + "_source" }); },
  "do-del-proxy": async () => {
    const id = S.sheet.id, p = findProxy(id), ren = !!p && delRenameOk(p) && S.sheet.rename;
    const ok = await act(() => api("DELETE", "magnolia_proxy/proxies/" + id + (ren ? "?rename_source=1" : "")), ren ? `Proxy deleted; source renamed to ${p.entity_id}` : "Proxy deleted", true); if (ok) { S.expanded = null; S.sheet = null; render(); } },
  "rename-device": () => { const g = group(); openSheet({ type:"rename-device", id:g.id, name:g.name, orig:g.name }); },
  "do-rename-device": async () => {
    const id = S.sheet.id, name = (S.sheet.name || "").trim();
    const ok = await act(() => api("PATCH", "magnolia_proxy/devices/" + id, { name }), "Device renamed", true);
    if (ok) { S.sheet = null; render(); }
  },
  "del-device": () => openSheet({ type:"del-device", id:S.sel }),
  "do-del-device": async el => {
    const s = S.sheet, id = s.id, keep = el.dataset.keep === "1", dv = S.data.devices.find(d => d.id === id), nc = dv?.calculations?.length || 0, n = (dv?.proxies.length || 0) + nc;
    s.keep = keep;
    const ok = await act(() => api("DELETE", "magnolia_proxy/devices/" + id + (keep ? "?keep_proxies=1" : "")),
      keep ? `Device deleted · ${nc ? plural(n,"entity").replace("entitys","entities") : plural(n,"proxy").replace("proxys","proxies")} moved to Unassigned` : "Device deleted", true);
    if (ok) { S.sheet = null; S.expanded = null; if (keep) S.sel = "unassigned"; else S.screen = "list"; render(); }
  },
  "hide-open": () => openSheet({ type:"hide-all" }),
  "set-open": () => openSheet({ type:"settings", fmt:[...idFormat()], adding:false, q:"" }),
  "fmt-rm": el => fmtRemove(el.dataset.part),
  "rs-ask": () => resetIds(false),
  "rs-apply": () => resetIds(true),
  "rs-cancel": () => { S.sheet.reset = null; updateResetIds('[data-act="rs-ask"]'); },
  "fmt-add-open": () => { const s = S.sheet; s.adding = !s.adding; s.q = ""; updateFmt(s.adding ? "#fmt-q" : '[data-act="fmt-add-open"]'); },
  "fmt-add": el => {
    const s = S.sheet, k = el.dataset.part; if (!ID_PARTS.some(([p]) => p === k) || s.fmt.includes(k)) return;
    s.fmt.push(k); s.q = ""; s.adding = false; updateFmt(`[data-chip="${k}"]`);
  },
  "fmt-reset": () => { const s = S.sheet; s.fmt = [...DEFAULT_ID_FORMAT]; s.adding = false; updateFmt('[data-act="sheet-close"]'); },
  "do-settings": async () => {
    const s = S.sheet;
    const ok = await act(() => api("PATCH", "magnolia_proxy/settings", { entity_id_format:s.fmt }), null, true);
    if (ok && S.sheet === s) { s.reset = null; render(); toast("Settings saved"); }
  },
  "do-hide-all": async () => {
    let res = null;
    const ok = await act(async () => { res = await api("POST", "magnolia_proxy/hide_sources", {}); }, null, true);
    if (!ok) return;
    closeSheet(); const n = (res.hidden || []).length;
    toast(n ? `Hid ${plural(n,"source entity").replace("entitys","entities")}` : "Nothing to hide");
  },
  "bk-open": () => openSheet({ type:"backup", mode:"merge", data:null, fileName:"", preview:null, loading:false }),
  "bk-pick": () => { const f = $("#bk-file"); if (f) { f.value = ""; f.click(); } },
  "bk-back": () => { const s = S.sheet; s.preview = null; s.data = null; s.error = null; render(); },
  "bk-export": async () => {
    const s = S.sheet; s.exporting = true;
    const ok = await act(async () => {
      const d = await api("GET", "magnolia_proxy/export");
      bkDownload(`magnolia-proxy-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(d, null, 2) + "\n");
    }, "Backup downloaded", true);
    s.exporting = false; if (ok) render();
  },
  "bk-import": async () => {
    const s = S.sheet; let res = null;
    const ok = await act(async () => { res = await api("POST", "magnolia_proxy/import", { backup:s.data, mode:s.mode }); }, null, true);
    if (!ok || !res) return;
    const parts = [];
    const nd = res.devices.add.length, np = res.proxies.add.length, ud = res.devices.update.length + res.proxies.update.length, rm = res.devices.remove.length + res.proxies.remove.length;
    if (nd) parts.push(`${plural(nd, "device")} added`);
    if (np) parts.push(`${bkPlural(np, "proxy")} added`);
    if (ud) parts.push(`${ud} updated`);
    if (rm) parts.push(`${rm} deleted`);
    S.sheet = null;
    if (res.not_added_to_ha && res.not_added_to_ha.length) S.error = `Add ${bkNames(res.not_added_to_ha)} under Settings → Devices & services → Discovered to finish the import.`;
    if (!S.data.devices.some(x => x.id === S.sel)) normalizeSel();
    render(); toast("Backup imported" + (parts.length ? ": " + parts.join(", ") : ""));
  },
  "new-device": () => openSheet({ type:"new-device", name:"", area:"", areaTouched:false, mode:"empty", step:1, q:"", target:"", ents:[], ids:{}, takeName:true, takeIds:true, energy:"source", vname:"", hide:true }),
  "nd-next": () => {
    const s = S.sheet, real = (S.data.real_devices || []).find(r => r.id === s.target); if (!real) return;
    // Pre-tick the main entities: not diagnostic/config, not already proxied.
    s.ents = ndEntities(real).filter(e => !e.entity_category && !e.proxied).map(e => e.entity_id);
    s.ids = {};
    if (!s.areaTouched) s.area = (S.data.areas || []).some(a => a.id === real.area_id) ? real.area_id : "";
    // Keep an edited name when coming back to the same device only.
    if (s.vnameFor !== real.id) { s.vname = ndNameSug(real); s.vnameFor = real.id; }
    s.step = 2; s.scrollKeep = 0; render();
  },
  "nd-back": () => { S.sheet.step = 1; S.sheet.error = null; render(); },
  "do-new-device": async () => {
    const s = S.sheet; let newId = null, res = null;
    const copy = s.mode === "copy" && s.step === 2;
    const real = copy && (S.data.real_devices || []).find(r => r.id === s.target);
    // Send the IDs as shown, suggestions included.
    const ids = real && !s.takeIds ? Object.fromEntries(Object.entries(ndIds(s, real)).map(([k, x]) => [k, x.id])) : undefined;
    const ok = await act(async () => {
      res = await api("POST", "magnolia_proxy/devices", copy
        ? { copy_from:s.target, name:s.vname.trim(), take_over_name:s.takeName, entities:s.ents, take_over_ids:s.takeIds, entity_ids:ids, energy_mode:s.energy, area_id:s.area || null, hide_sources:s.hide }
        : { name:(s.name || "").trim(), model:DEVICE_MODEL, area_id:s.area || null });
      newId = res.device.id;
    }, copy ? null : "Device created", true);
    if (!ok) return;
    S.sheet = null; S.sel = newId; S.expanded = null; S.comp.open = false; if (!isWide()) S.screen = "detail";
    if (copy) {
      const fails = res.failed || [], n = (res.created || []).length;
      if (fails.length) S.error = `${plural(fails.length,"entity").replace("entitys","entities")} could not be proxied: ${fails.map(f => `${f.entity_id} (${f.error})`).join("; ")}`;
      toast(`Created ${res.device.name} with ${plural(n,"proxy").replace("proxys","proxies")}`);
    }
    render();
  },
  "sheet-close": closeSheet,
  "comp-open": openComp,
  "new-proxy": newProxy,
  "attach-open": () => openSheet({ type:"attach", id:S.sel, q:"", picked:[] }),
  "do-attach": () => moveProxies(S.sheet.picked, S.sheet.id),
  "move-open": el => openSheet({ type:"move", id:el.dataset.id, dest:"" }),
  "do-move": () => moveProxies([S.sheet.id], S.sheet.dest),
  "calc-open": () => {
    S.calc = { open:true, id:null, op:"mean", inputs:[], name:"", nameTouched:false, eid:"", eidTouched:false };
    S.comp.open = false; S.expanded = null; render(); reveal($("#calc-form"));
    root.querySelector('[data-bind="calc.op"]:checked')?.focus({preventScroll:true});
  },
  "calc-edit": el => {
    const c = allCalcs().find(x => x.id === el.dataset.id); if (!c) return;
    S.calc = S.calc.open && S.calc.id === c.id ? { open:false }
      : { open:true, id:c.id, op:c.operation, inputs:[...c.inputs].filter(findProxy), name:c.name, nameTouched:true, eid:"", eidTouched:false };
    S.comp.open = false; S.expanded = null; render();
  },
  "calc-close": () => { const id = S.calc.id; S.calc = { open:false }; render(); focusByFid(id ? "a:calc-edit|" + id + "|" : "a:calc-open||"); },
  "calc-save": async () => {
    const g = group(), info = calcInfo(g), c = S.calc, cur = info.cur; if (!info.ready) return;
    const body = {};
    if (!cur) Object.assign(body, { name:info.name.trim(), operation:c.op, inputs:c.inputs, virtual_device_id:g.id, entity_id:info.eid });
    else {
      if (info.name.trim() !== cur.name) body.name = info.name.trim();
      if (info.eid && info.eid !== cur.entity_id) body.entity_id = info.eid;
      if (!info.locked && c.op !== cur.operation) body.operation = c.op;
      if (!info.locked && JSON.stringify([...c.inputs].sort()) !== JSON.stringify([...cur.inputs].sort())) body.inputs = c.inputs;
      if (!Object.keys(body).length) { toast("No changes to save"); return; }
    }
    const ok = await act(() => cur ? api("PATCH", "magnolia_proxy/calculations/" + cur.id, body) : api("POST", "magnolia_proxy/calculations", body), cur ? "Saved " + info.name.trim() : "Calculation created");
    if (ok) { S.calc = { open:false }; render(); }
  },
  "del-calc": el => openSheet({ type:"del-calc", id:el.dataset.id }),
  "do-del-calc": async () => {
    const id = S.sheet.id, ok = await act(() => api("DELETE", "magnolia_proxy/calculations/" + id), "Calculation deleted", true);
    if (ok) { S.calc = { open:false }; S.sheet = null; render(); }
  },
  "comp-close": () => { S.comp.open = false; render(); },
  "comp-create": async () => {
    const g = group(), info = compInfo(g), c = S.comp, src = info.src; if (!info.ready) return;
    const body = { name:c.name.trim(), source_entity:c.source, virtual_device_id: g.un ? null : g.id };
    if (src.is_energy) body.energy_start = c.mode === "history" ? { mode:"history", entity_id:c.hist } : { mode:c.mode };
    if (info.takeover) { body.entity_id = c.eid.trim().toLowerCase(); if (c.ren.trim()) body.rename_source = c.ren.trim().toLowerCase(); }
    else if (info.ownId) body.entity_id = c.pidTouched ? c.pid.trim().toLowerCase() : info.defEid;
    if (c.hide && src.renamable && !src.hidden) body.hide_source = true;
    const ok = await act(() => api("POST", "magnolia_proxy/proxies", body), "Proxy created");
    if (ok) { S.comp.open = false; render(); }
  },
  "area-toggle": el => {
    // Redraw only the list so the sheet keeps its scroll position.
    const s = S.sheet; if (!s) return; const a = el.dataset.area, fid = fidOf(el);
    s.closed = { ...(s.closed || {}) }; if (s.closed[a]) delete s.closed[a]; else s.closed[a] = true;
    const nd = s.type !== "replace", l = $(nd ? "#nd-list" : "#rp-list");
    if (l) l.innerHTML = nd ? devListHtml(s, "nd.target", "nd-target") : rpListHtml(s);
    focusByFid(fid);
  },
  "replace": () => { const g = group(); openSheet({ type:"replace", step:bySrcDevice(g.proxies).length > 1 ? 0 : 1, source:"", name:g.name, target:"", q:"", match:{}, items:[], picks:{}, pickText:{}, badPick:{}, modes:{}, aside:{} }); },
  "rp-next": () => { const s = S.sheet; if (!rpSource(s)) return; s.step = 1; s.scrollKeep = 0; render(); $(".sheet")?.focus({preventScroll:true}); },
  "rp-plan": async () => {
    const s = S.sheet, from = rpSource(s); let r;
    if (s.source && !from) { s.step = 0; s.source = ""; render(); return; }   // its proxies changed meanwhile
    const rd = S.data.real_devices.find(x => x.id === s.target);
    const ok = await act(async () => { r = await api("POST", "magnolia_proxy/replace_plan", { virtual_device_id:S.sel, target_device_id:s.target }); }, null, true);
    if (ok && S.sheet) { s.items = from ? r.items.filter(it => from.proxies.some(p => p.id === it.proxy_id)) : r.items; s.sourceName = from ? srcName(from) : ""; s.targetName = rd?.name || s.target; s.picks = {}; s.pickText = {}; s.badPick = {}; s.chosen = {}; s.match = {}; s.aside = {}; s.items.forEach(it => { s.picks[it.proxy_id] = it.selected_source_entity || ""; s.pickText[it.proxy_id] = s.picks[it.proxy_id]; }); s.step = 2; s.scrollKeep = 0; render(); $(".sheet")?.focus({preventScroll:true}); }
  },
  "rp-back": () => { const s = S.sheet; s.step -= 1; s.error = null; s.scrollKeep = 0; render(); $(".sheet")?.focus({preventScroll:true}); },
  "rp-apply": async () => {
    const s = S.sheet, mappings = {}, energy_modes = {}; let res;
    s.items.forEach(it => { const pick = s.picks[it.proxy_id]; if (pick && pick !== it.current_source_entity) { mappings[it.proxy_id] = pick; const p = findProxy(it.proxy_id); if (p && p.is_energy) energy_modes[it.proxy_id] = s.modes[it.proxy_id] || "continue"; } });
    const names = Object.fromEntries(s.items.map(it => [it.proxy_id, it.proxy_name]));
    const match_state = Object.fromEntries(Object.entries(matchWanted(s)).filter(([k]) => k in mappings));
    const unmatched = asideWanted(s), nMap = Object.keys(mappings).length, nRm = Object.keys(unmatched).length;
    const ok = await act(async () => { res = await api("POST", "magnolia_proxy/replace_apply", { mappings, energy_modes, match_state, unmatched }); }, null, true);
    if (ok) {
      S.expanded = null;
      const rej = (res.rejected || []);
      const rejMsg = rej.length ? `${rej.length} of ${nMap + nRm} could not be applied: ${rej.map(i => names[i] || i).join(", ")}. Their sources did not pass validation, or the proxy could not be set aside.` : "";
      if (S.sheet && res.report) { Object.assign(S.sheet, { step:3, report:res.report, error: rejMsg || null, scrollKeep:0 }); render(); }
      else { S.sheet = null; if (rejMsg) S.error = rejMsg; render(); }
      if (!rej.length) toast([nMap ? "Replaced " + plural(nMap, "source") : "", nRm ? (nMap ? "set aside " : "Set aside ") + plural(nRm, "proxy").replace("proxys","proxies") : ""].filter(Boolean).join(", "));
    }
  },
  "nav": el => { closeSheet(); history.pushState(null, "", el.dataset.path); window.dispatchEvent(new CustomEvent("location-changed", { detail:{ replace:false } })); },
  "menu": () => host.dispatchEvent(new Event("hass-toggle-menu", { bubbles:true, composed:true })),
  "discover": async () => { const id = S.sel; await act(() => api("POST", "magnolia_proxy/devices/" + id), "Discovery re-sent"); },
};
root.addEventListener("click", e => {
  const el = e.target.closest("[data-act]"); if (!el || el.disabled) return;
  if (el.tagName === "A" && (el.dataset.act !== "nav" || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0)) return;
  const fn = ACT[el.dataset.act]; if (fn) { e.preventDefault(); fn(el); }
});
function bind(path, el, type){
  const v = el.value, id = el.dataset.id;
  switch (path) {
    case "q": S.q = v; renderRail(); keepFocus(renderDetail); break;
    case "edit.name": if (S.edit[id]) S.edit[id].name = v; break;
    case "edit.eid": { const d = S.edit[id], p = findProxy(id); if (d && p) { d.eid = v; updateEid(p, d); } break; }
    case "edit.source": {
      const d = S.edit[id], p = findProxy(id); if (!d || !p) break;
      const t = v.trim().toLowerCase(), ok = compatOpts(p).some(s => s.entity_id === t);
      const prevSource = d.source, prevInvalid = d.invalid;
      d.srcText = v; d.invalid = !ok; d.source = ok ? t : p.source_entity;
      if (d.source !== prevSource || d.invalid !== prevInvalid) {
        if (d.source !== prevSource) d.mode = "continue";
        render();
      }
      break;
    }
    case "edit.mode": if (S.edit[id]) S.edit[id].mode = v; break;
    case "comp.name": S.comp.name = v; S.comp.nameTouched = v.trim() !== ""; updateComp(); break;
    case "comp.takeover": {
      const c = S.comp; c.takeover = el.checked;
      if (c.takeover) syncTakeover(); else if (!c.nameTouched) c.name = "";
      render(); break;
    }
    case "comp.eid": S.comp.eid = v; S.comp.eidTouched = true; updateComp(); break;
    case "comp.pid": { const c = S.comp, t = v.trim().toLowerCase(), def = compInfo(group()).defEid; c.pid = v; c.pidTouched = t !== "" && t !== def; updateComp(); break; }
    case "comp.ren": S.comp.ren = v; S.comp.renTouched = true; updateComp(); break;
    case "comp.source": {
      const c = S.comp, t = v.trim().toLowerCase(), valid = srcMap()[t] ? t : "";
      c.srcText = v;
      if (valid !== c.source) { c.source = valid; c.mode = "zero"; c.hist = ""; c.eidTouched = false; c.renTouched = false; syncTakeover(); loadHist(); render(); }
      else { const h = $("#cp-src-hint"); if (h) h.innerHTML = compHint(); }
      break;
    }
    case "comp.mode": S.comp.mode = v; render(); break;
    case "comp.hide": S.comp.hide = el.checked; break;
    case "comp.hist": { const was = !!seamlessHist(); S.comp.hist = v; if (S.comp.takeover && was !== !!seamlessHist()) render(); else updateComp(); break; }
    case "calc.op": S.calc.op = v; render(); break;
    case "calc.input": { const c = S.calc; c.inputs = el.checked ? [...new Set([...c.inputs, v])] : c.inputs.filter(x => x !== v); render(); break; }
    case "calc.name": S.calc.name = v; S.calc.nameTouched = true; updateCalc(); break;
    case "calc.eid": { const c = S.calc; c.eid = v; c.eidTouched = v.trim() !== ""; updateCalc(); break; }
    case "nd.mode": S.sheet.mode = v; render(); break;
    case "bk.mode": if (S.sheet.mode !== v) { S.sheet.mode = v; bkPreview(); } break;
    case "bk.file": {
      const f = el.files && el.files[0], s = S.sheet; if (!f || !s) break;
      s.loading = true; s.error = null; render();
      f.text().then(t => {
        if (S.sheet !== s) return;
        try { s.data = JSON.parse(t); } catch (_) { s.loading = false; s.error = "That file isn't valid JSON. Choose a Magnolia Proxy backup file."; render(); return; }
        s.fileName = f.name; bkPreview();
      }, () => { if (S.sheet !== s) return; s.loading = false; s.error = "Couldn't read that file."; render(); });
      break;
    }
    case "nd.target": S.sheet.target = v; render(); break;
    case "nd.q": {
      const s = S.sheet; s.q = v; s.closed = {};
      if (s.target && !rpMatches(v).some(r => r.id === s.target)) s.target = "";
      const l = $("#nd-list"); if (l) l.innerHTML = devListHtml(s, "nd.target", "nd-target");
      const b = $('[data-act="nd-next"]'); if (b) b.disabled = !s.target || S.busy;
      break;
    }
    case "nd.takeName": S.sheet.takeName = el.checked; render(); break;
    case "nd.takeIds": S.sheet.takeIds = el.checked; S.sheet.scrollKeep = $(".sbody")?.scrollTop ?? null; render(); break;
    case "nd.id": {
      // A pasted full ID loses its domain: that part is fixed.
      const dom = id.split(".")[0] + "."; if (v.trim().toLowerCase().startsWith(dom)) el.value = v.trim().slice(dom.length);
      S.sheet.ids[id] = el.value; updateNdIds(); break;
    }
    case "nd.hide": S.sheet.hide = el.checked; break;
    case "nd.energy": S.sheet.energy = v; break;
    case "nd.vname": { S.sheet.vname = v; updateNdIds(); break; }
    case "nd.ent": {
      const s = S.sheet; s.ents = el.checked ? [...new Set([...s.ents, v])] : s.ents.filter(x => x !== v);
      s.scrollKeep = $(".sbody")?.scrollTop ?? null; render(); break;
    }
    case "nd.area": S.sheet.area = v; S.sheet.areaTouched = true; if (S.sheet.step === 2) updateNdIds(); break;
    case "nd.name": { S.sheet.name = v; const b = $('[data-act="do-new-device"]'); if (b) b.disabled = !v.trim() || S.busy; break; }
    case "dp.rename": S.sheet.rename = el.checked; render(); break;
    case "rp.source": S.sheet.source = v; S.sheet.scrollKeep = $(".sbody")?.scrollTop ?? null; render(); break;
    case "rp.target": S.sheet.target = v; S.sheet.scrollKeep = $(".sbody")?.scrollTop ?? null; render(); break;
    case "mv.dest": S.sheet.dest = v; render(); break;
    case "at.pick": {
      const s = S.sheet; s.picked = el.checked ? [...new Set([...s.picked, v])] : s.picked.filter(x => x !== v);
      const f = $(".sfoot"); if (f) f.innerHTML = attachFoot(s); break;
    }
    case "at.q": {
      const s = S.sheet; s.q = v;
      const l = $("#at-list"); if (l) l.innerHTML = attachListHtml(s); break;
    }
    case "rp.q": {
      // Narrow the list in place so the search box keeps focus and caret.
      // A search opens every area again so no match stays hidden.
      const s = S.sheet; s.q = v; s.closed = {};
      if (s.target && !rpMatches(v).some(r => r.id === s.target)) s.target = "";
      const l = $("#rp-list"); if (l) l.innerHTML = rpListHtml(s);
      const b = $('[data-act="rp-plan"]'); if (b) b.disabled = !s.target || S.busy;
      break;
    }
    case "rp.pick": {
      const s = S.sheet, it = s.items.find(i => i.proxy_id === id); if (!it) break;
      const t = v.trim().toLowerCase(), isBad = t !== "" && !it.candidates.includes(t);
      const pick = isBad ? "" : t, wasBad = !!s.badPick[id], prev = s.picks[id] || "";
      s.pickText[id] = v; s.badPick[id] = isBad; s.picks[id] = pick;
      if (pick !== prev || isBad !== wasBad) { s.scrollKeep = $(".sbody")?.scrollTop ?? null; render(); }
      break;
    }
    case "rp.choose": {
      const s = S.sheet, it = s.items.find(i => i.proxy_id === id); if (!it || (v && !it.candidates.includes(v))) break;
      s.picks[id] = v; s.pickText[id] = v; s.badPick[id] = false; (s.chosen ||= {})[id] = true;
      s.scrollKeep = $(".sbody")?.scrollTop ?? null; render(); break;
    }
    case "rp.mode": S.sheet.modes[id] = v; break;
    case "rp.match": S.sheet.match[id] = el.checked; break;
    case "rp.aside": { const s = S.sheet; s.aside[id] = v; s.scrollKeep = $(".sbody")?.scrollTop ?? null; render(); break; }
    case "fmt.q": {
      const s = S.sheet; s.q = v;
      const left = ID_PARTS.filter(([k]) => !s.fmt.includes(k)), q = v.trim().toLowerCase(), opts = left.filter(([, l]) => l.toLowerCase().includes(q));
      const ul = $("#fmt-opts"); if (ul) ul.innerHTML = opts.length ? opts.map(([k, l]) => `<li><button data-act="fmt-add" data-part="${k}">${esc(l)}</button></li>`).join("") : `<li class="hint" style="padding:8px 12px">No part matches.</li>`;
      break;
    }
    case "rn.name": { S.sheet.name = v; const b = $('[data-act="do-rename-device"]'); if (b) b.disabled = !v.trim() || v.trim() === S.sheet.orig || S.busy; break; }
  }
}
const TEXTUAL = new Set(["fmt.q","q","rp.q","at.q","nd.q","nd.vname","nd.id","edit.name","edit.eid","edit.source","comp.name","comp.source","comp.eid","comp.pid","comp.ren","calc.name","calc.eid","rp.pick","nd.name","rn.name"]);
root.addEventListener("input", e => {
  const b = e.target.dataset && e.target.dataset.bind; if (b && TEXTUAL.has(b)) bind(b, e.target, "input");
  const sid = e.target.dataset && e.target.dataset.sug;
  if (sid && e.isTrusted) { sugIdx = -1; const el = root.getElementById(sid); if (el && root.activeElement === el) sugOpen(el); }
});
root.addEventListener("focusin", e => { if (e.target.dataset && e.target.dataset.sug && !e.target.disabled) { sugIdx = -1; sugOpen(e.target); } });
root.addEventListener("focusout", e => { if (e.target.dataset && e.target.dataset.sug) sugClose(e.target); });
// mousedown keeps focus in the input, so the list isn't closed before the pick lands.
root.addEventListener("mousedown", e => {
  const li = e.target.closest && e.target.closest(".sug [data-pick]"); if (!li) return;
  e.preventDefault();
  const input = li.closest(".combo")?.querySelector("input"); if (input) sugPick(input, li.dataset.pick);
});
root.addEventListener("change", e => { const b = e.target.dataset && e.target.dataset.bind; if (b && !TEXTUAL.has(b)) bind(b, e.target, "change"); });
root.addEventListener("submit", e => e.preventDefault());

/* ---------- drag a proxy onto a device in the sidebar ---------- */
let dragId = null;
const dropOk = el => { const p = dragId && findProxy(dragId); return !!(p && el && el.dataset.drop !== proxyGroupId(p)); };
// Reordering the entity ID format's parts in Settings.
let chipDrag = null;
function chipTarget(e){
  const c = e.target.closest && e.target.closest("[data-chip]"); if (!c || !chipDrag) return null;
  const r = c.getBoundingClientRect(); return { c, after: e.clientX > r.left + r.width / 2 };
}
function clearChipIns(){ root.querySelectorAll(".ins-l,.ins-r").forEach(x => x.classList.remove("ins-l","ins-r")); }
root.addEventListener("dragstart", e => {
  const chip = e.target.closest && e.target.closest("[data-chip]");
  if (chip) { chipDrag = chip.dataset.chip; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", chipDrag); chip.classList.add("dragging"); return; }
  const row = e.target.closest && e.target.closest("[data-drag]"); if (!row || S.busy) return;
  dragId = row.dataset.drag;
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", findProxy(dragId)?.entity_id || dragId);
  row.classList.add("dragging"); wrap.classList.add("dnd");
});
// In the manual view, dragging over a row of the same device reorders: the
// proxy goes before or after that row, by which half of it the pointer is on.
function ordTarget(e){
  const row = e.target.closest && e.target.closest("[data-ord]"), g = group();
  if (!row || !dragId || S.q.trim() || S.view !== "manual" || !g || g.un || !g.proxies.some(p => p.id === dragId)) return null;
  const r = row.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
  return { row, after };
}
function clearIns(){ root.querySelectorAll(".ins-before,.ins-after").forEach(x => x.classList.remove("ins-before","ins-after")); }
root.addEventListener("dragover", e => {
  if (chipDrag) {
    const t = chipTarget(e); clearChipIns(); if (!t) return;
    e.preventDefault(); e.dataTransfer.dropEffect = "move";
    if (t.c.dataset.chip !== chipDrag) t.c.classList.add(t.after ? "ins-r" : "ins-l");
    return;
  }
  const o = ordTarget(e);
  if (o) {
    e.preventDefault(); e.dataTransfer.dropEffect = "move";
    const cls = o.after ? "ins-after" : "ins-before";
    if (!o.row.classList.contains(cls)) { clearIns(); if (o.row.dataset.ord !== dragId) o.row.classList.add(cls); }
    return;
  }
  clearIns();
  const t = e.target.closest && e.target.closest("[data-drop]"); if (!t || !dropOk(t)) return;
  e.preventDefault(); e.dataTransfer.dropEffect = "move";
  root.querySelectorAll(".drop").forEach(x => x !== t && x.classList.remove("drop")); t.classList.add("drop");
});
root.addEventListener("dragleave", e => {
  const t = e.target.closest && e.target.closest("[data-drop]"); if (t && !t.contains(e.relatedTarget)) t.classList.remove("drop");
});
root.addEventListener("drop", e => {
  if (chipDrag) {
    const t = chipTarget(e), k = chipDrag, s = S.sheet; chipDrag = null; clearChipIns();
    if (!t || !s || s.type !== "settings") return;
    e.preventDefault();
    if (t.c.dataset.chip === k) { updateFmt(); return; }
    const rest = s.fmt.filter(x => x !== k), at = rest.indexOf(t.c.dataset.chip) + (t.after ? 1 : 0);
    rest.splice(at, 0, k); s.fmt = rest; updateFmt(`[data-chip="${k}"]`);
    return;
  }
  const o = ordTarget(e);
  if (o) {
    e.preventDefault();
    const g = group(), id = dragId, ids = g.proxies.map(p => p.id).filter(x => x !== id);
    dragEnd();
    if (o.row.dataset.ord === id) return;
    const at = ids.indexOf(o.row.dataset.ord) + (o.after ? 1 : 0); ids.splice(at, 0, id);
    if (ids.join() !== g.proxies.map(p => p.id).join()) saveOrder(g, ids);
    return;
  }
  const t = e.target.closest && e.target.closest("[data-drop]"); if (!t || !dropOk(t)) return;
  e.preventDefault(); const id = dragId, dest = t.dataset.drop; dragEnd(); moveProxies([id], dest);
});
function dragEnd(){ dragId = null; wrap.classList.remove("dnd"); root.querySelectorAll(".drop,.dragging").forEach(x => x.classList.remove("drop","dragging")); clearIns(); }
root.addEventListener("dragend", () => { if (chipDrag) { chipDrag = null; clearChipIns(); root.querySelectorAll(".chip.dragging").forEach(x => x.classList.remove("dragging")); } dragEnd(); });

/* ---------- keyboard ---------- */
root.addEventListener("keydown", e => {
  const t = e.target, typing = t.matches && t.matches("input:not([type=radio]),select,textarea");
  if (t.dataset && t.dataset.sug) {
    const ul = root.getElementById("sg-" + t.dataset.sug), open = ul && !ul.hidden, n = open ? ul.children.length : 0;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) { sugIdx = e.key === "ArrowDown" ? 0 : -1; sugOpen(t); return; }
      sugIdx = e.key === "ArrowDown" ? (sugIdx + 1) % n : (sugIdx <= 0 ? n - 1 : sugIdx - 1);
      sugOpen(t); return;
    }
    if (e.key === "Enter" && open && sugIdx >= 0) { e.preventDefault(); sugPick(t, ul.children[sugIdx].dataset.pick); return; }
    if (e.key === "Escape" && open) { e.preventDefault(); e.stopPropagation(); sugClose(t); return; }
    if (e.key === "Tab" && open) sugClose(t);
  }
  if (t.dataset && t.dataset.chip && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); fmtMove(t.dataset.chip, e.key === "ArrowLeft" ? -1 : 1); return; }
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); fmtRemove(t.dataset.chip); return; }
  }
  if (e.key === "Escape" && S.sheet && S.sheet.type === "settings" && S.sheet.adding) {
    e.preventDefault(); S.sheet.adding = false; updateFmt('[data-act="fmt-add-open"]'); return;
  }
  if (e.key === "Escape") {
    if (S.sheet) { closeSheet(); e.preventDefault(); }
    else if (t.id === "q" && S.q) { S.q = ""; t.value = ""; render(); }
    else if (S.comp.open) { S.comp.open = false; render(); }
    else if (S.expanded) { ACT.collapse(); }
    else if (!isWide() && S.screen === "detail") goBack();
    return;
  }
  if (e.key === "Enter" && t.dataset && t.dataset.bind === "nd.name" && (S.sheet && (S.sheet.name || "").trim())) { e.preventDefault(); ACT["do-new-device"](); return; }
  if (S.sheet) { // focus trap
    if (e.key === "Tab") {
      const f = [...root.querySelectorAll(".sheet button:not([disabled]):not([tabindex='-1']),.sheet input:not([disabled]),.sheet select:not([disabled]),.sheet [data-chip]")].filter(x => x.offsetParent !== null || x.type === "radio");
      if (!f.length) return; const first = f[0], last = f[f.length-1];
      if (e.shiftKey && (root.activeElement === first || root.activeElement.classList.contains("sheet"))) { last.focus(); e.preventDefault(); }
      else if (!e.shiftKey && root.activeElement === last) { first.focus(); e.preventDefault(); }
    }
    return;
  }
  if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey) { e.preventDefault(); if (isWide()) setRail(true); $("#q").focus(); return; }
  if (e.key === "[" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && isWide()) { e.preventDefault(); setRail(!S.rail, true); return; }
  if ((e.key === "ArrowDown" || e.key === "ArrowUp") && t.classList && t.classList.contains("dev")) {
    const all = [...root.querySelectorAll("#railList .dev")]; const i = all.indexOf(t); const n = all[i + (e.key === "ArrowDown" ? 1 : -1)];
    if (n) { e.preventDefault(); n.focus(); if (isWide()) { S.sel = n.dataset.id; S.expanded = null; S.comp.open = false; render(); } }
  }
  if (e.key === "ArrowDown" && t.id === "q") { const f = root.querySelector("#railList .dev"); if (f) { e.preventDefault(); f.focus(); } }
  if (e.key === "Enter" && t.dataset && t.dataset.bind === "comp.name") { const b = $("#cp-go"); if (b && !b.disabled) b.click(); }
  if (e.key === "Enter" && t.dataset && (t.dataset.bind === "edit.name" || t.dataset.bind === "edit.eid")) { const b = root.querySelector('[data-act="save"]'); if (b) b.click(); }
});

/* ---------- lifecycle ---------- */
let timer = null, ro = null, started = false;
// 100dvh is too tall when Home Assistant puts the panel below a top inset (the
// iOS app): its bottom, with the New device button, ends below the screen. Fill
// only the space from the panel's top to the bottom of the visible viewport.
// Measure the top as laid out, not as scrolled: when the list hits its end, iOS
// hands the swipe on to the page, which scrolls the whole panel up. Measuring
// the scrolled top would grow the panel by that much, keeping the page
// scrollable and the header's top half under the status bar.
function layoutTop(){
  let top = host.getBoundingClientRect().top + (scrollY || 0);
  for (let n = host.parentNode || host.host; n && n !== document; n = n.parentNode || n.host) {
    if (n.nodeType === 1 && n !== document.documentElement && n !== document.body) top += n.scrollTop || 0;
  }
  return Math.max(0, top);
}
// While a text field is focused (the on-screen keyboard is up), iOS shrinks the
// visible area and scrolls the page to keep the field in view. Sizing from the
// laid-out top then leaves a blank band between the panel's bottom and the
// keyboard, so reach from where the panel is now to the visible bottom instead.
function editing(){
  const a = root.activeElement;
  return !!a && (a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && !/^(checkbox|radio|button|submit|range|color|file)$/.test(a.type)));
}
function fitHeight(){
  const vv = window.visualViewport;
  const h = editing() && vv
    ? Math.round(vv.offsetTop + vv.height - host.getBoundingClientRect().top)
    : Math.round(innerHeight - layoutTop());
  if (h > 200) { const v = h + "px"; if (host.style.height !== v) host.style.height = v; }
  // The keyboard shrank the panel: keep the field being typed in on screen.
  if (editing()) reveal(root.activeElement);
}
// Once the panel fits, the page has nothing left to scroll; put back any
// offset it already took.
function onPageScroll(){
  fitHeight();
  if (scrollY > 0 && document.documentElement.scrollHeight <= innerHeight + 1) scrollTo(0, 0);
}
// Focus moves before the keyboard finishes; refit now and once it settles.
// focusout fires before focus leaves, so wait a frame to see where it went.
function onFocusChange(){ requestAnimationFrame(fitHeight); setTimeout(fitHeight, 350); }
function measure(){ fitHeight(); wrap.dataset.wide = host.clientWidth >= 760 ? "1" : "0"; applyScreen(); }
return {
  onHass(){ if (!started) { started = true; initialLoad(); } },
  setNarrow(v){ $("#menuBtn").hidden = !v; },
  start(){
    if (!ro && typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(measure); ro.observe(host); }
    addEventListener("resize", measure); addEventListener("orientationchange", measure); addEventListener("scroll", onPageScroll, { passive:true });
    if (window.visualViewport) { visualViewport.addEventListener("resize", fitHeight); visualViewport.addEventListener("scroll", fitHeight); }
    root.addEventListener("focusin", onFocusChange); root.addEventListener("focusout", onFocusChange);
    measure(); requestAnimationFrame(measure);
    if (!timer) timer = setInterval(refresh, 10000);
  },
  stop(){ removeEventListener("resize", measure); removeEventListener("orientationchange", measure); removeEventListener("scroll", onPageScroll);
    if (window.visualViewport) { visualViewport.removeEventListener("resize", fitHeight); visualViewport.removeEventListener("scroll", fitHeight); }
    root.removeEventListener("focusin", onFocusChange); root.removeEventListener("focusout", onFocusChange); if (timer) { clearInterval(timer); timer = null; } if (ro) { ro.disconnect(); ro = null; } },
};
}

class MagnoliaProxyPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this.shadowRoot.innerHTML = `<style>${PANEL_CSS}</style>${PANEL_HTML}`;
    this._m = mount(this, this.shadowRoot);
  }

  connectedCallback() {
    this._m.start();
  }

  disconnectedCallback() {
    this._m.stop();
  }

  set hass(hass) {
    this._hass = hass;
    this._m.onHass();
  }

  get hass() {
    return this._hass;
  }

  set narrow(value) {
    this._m.setNarrow(!!value);
  }

  // Set by Home Assistant on custom panels; unused here.
  set route(_value) {}
  set panel(_value) {}
}

customElements.define("magnolia-proxy-panel", MagnoliaProxyPanel);
