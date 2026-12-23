import { brand } from "./theme-generated.js";
export const style = `${brand}
:root{
 --action:var(--ruve-primary);--focus:var(--ruve-focus);
}
:root{color-scheme:light dark;--bg:var(--ruve-background);--paper:var(--ruve-surface);--ink:var(--ruve-text);--gray:var(--ruve-neutral-80);--line:var(--ruve-neutral-20);--success:var(--ruve-success);--mint:#dbf4e9;--decline:var(--ruve-error);--cool:var(--ruve-neutral-5);--week:var(--ruve-neutral-10);--opportunity:var(--ruve-warning);--neutral-bar:var(--ruve-neutral-70)}
@media(prefers-color-scheme:dark){:root{--action:var(--ruve-detail);--focus:var(--ruve-detail);--bg:var(--ruve-umber);--paper:var(--ruve-text);--ink:var(--ruve-background);--gray:var(--ruve-neutral-20);--line:var(--ruve-neutral-80);--success:#76e5cc;--mint:#173f36;--decline:#ffb4b4;--cool:var(--ruve-neutral-95);--week:var(--ruve-neutral-90);--opportunity:#e5c66b;--neutral-bar:var(--ruve-neutral-30)}}
*{box-sizing:border-box}html{scroll-padding:24px}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 var(--ruve-font-body);font-variant-numeric:tabular-nums}
.wrap{width:min(1100px,91%);margin:auto}a{color:inherit;text-decoration:none}a:hover,summary:hover{color:var(--action);text-decoration:underline;text-underline-offset:4px}header{background:var(--bg);border-bottom:1px solid var(--line)}
.top,.brand,.private,.title,.meta,.good,.setup div,.name,.weeks{display:flex;align-items:center}.top,.title,.setup div{justify-content:space-between}.top{min-height:72px;gap:16px;flex-wrap:wrap}
.brand{font-weight:750;font-size:21px;letter-spacing:-.8px;gap:10px}.brand svg{flex:none}.brand:hover{text-decoration:none}
h1,h2,h3,.brand{font-family:var(--ruve-font-display)}code,small,.dates,.columns,th{font-family:var(--ruve-font-mono)}
.private{gap:8px;color:var(--gray);font-size:13px;font-weight:600}.private i{background:var(--ruve-primary);width:7px;height:7px;border-radius:50%;box-shadow:0 0 0 4px var(--cool)}
.title{align-items:end;gap:8px;flex-wrap:wrap;margin:42px 0 12px}.dates{color:var(--gray);margin-bottom:5px;font-size:14px}
h1,h2,h3,p{margin:0}h1{font-size:clamp(32px,4vw,45px);line-height:1.15;letter-spacing:-1.8px;margin-top:6px}h2{font-size:27px;letter-spacing:-.85px;line-height:1.2}h3{font-size:18px;letter-spacing:-.4px;margin-top:20px}small,.columns,th{font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:var(--gray)}small{color:var(--action);overflow-wrap:anywhere}p{color:var(--gray);line-height:1.6;margin:6px 0 18px}
.meta{font-size:14px;gap:7px 16px;flex-wrap:wrap;color:var(--gray)}.meta b{color:var(--ink)}.meta span:before{content:"";border-left:1px solid var(--line);margin-right:16px}
.cards,.tasks{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:26px}
article,.panel{background:var(--paper);border:1px solid var(--line);border-radius:16px;overflow:hidden}article{padding:26px 30px}.focus{background:var(--ruve-text);color:var(--ruve-surface);border-top:4px solid var(--ruve-primary)}
.focus small{color:var(--ruve-detail)}.focus p{color:var(--ruve-background);max-width:55ch}.focus h2{margin:12px 0 8px}
.focus a{display:inline-block;padding:10px 16px;border-radius:8px;background:var(--ruve-primary);color:var(--ruve-on-primary);font-size:14px;font-weight:700}
.focus a:hover{background:var(--ruve-background);color:var(--ruve-text)}.focus a:focus-visible{outline:3px solid var(--ruve-parchment);outline-offset:3px}
.strengths{display:flex;flex-direction:column}.strengths small{margin-bottom:12px}.good{flex:1;gap:12px;min-height:49px;font-weight:600;font-size:14px}.good+.good,.setup div+div{border-top:1px solid var(--line)}.good b{background:var(--mint);color:var(--success);border-radius:50%;width:24px;text-align:center;line-height:24px}.good strong{margin-left:auto;color:var(--success)}
section{margin-top:42px}summary{cursor:pointer}summary:focus-visible,a:focus-visible{outline:2px solid var(--focus);outline-offset:-2px}
.rule>summary,.columns{display:grid;grid-template-columns:minmax(245px,2.35fr) 1fr 1fr .5fr .75fr .65fr;align-items:center;padding:17px 24px;gap:16px}.columns{background:var(--cool);padding-block:13px;font-size:10.5px;letter-spacing:1px}
.rule>summary{list-style:none;border-top:1px solid var(--line);font-size:14px}.rule>summary::-webkit-details-marker{display:none}
.name{gap:15px;font-weight:600}.name i{border:solid var(--gray);border-width:0 1.5px 1.5px 0;transform:rotate(-45deg);width:7px;height:7px;flex-shrink:0}.rule[open] .name i{transform:rotate(45deg)}
.rule:target,.rule[open]{background:var(--bg);box-shadow:inset 3px 0 var(--action)}.columns span:nth-last-child(-n+3),.rule strong,.fraction,.change{text-align:right}
.bar{background:var(--cool);border-radius:4px;height:7px}.bar b{background:var(--neutral-bar);display:block;border-radius:inherit;height:100%}.strength .bar b{background:var(--success)}.opportunity .bar b{background:var(--opportunity)}
.tag{border:1px solid var(--line);font-size:12px;line-height:1.6;padding:1px 9px;width:fit-content;color:var(--gray);border-radius:20px}.fraction,.change,td span{color:var(--gray)}.improving{color:var(--success)}.declining{color:var(--decline)}
.inside{padding:4px 36px 24px 46px}.inside h3,.tasks h3{margin-top:8px}.inside p{max-width:820px}.tip{border-radius:8px;background:var(--cool);color:var(--ink);border-left:3px solid var(--ruve-primary);padding:12px 16px;margin:16px 0}.method,.evidence{margin-top:16px;font-size:14px}.method summary,.evidence summary{font-weight:600;color:var(--action)}.evidence .scroll,.method .scroll{max-height:380px}
.tasks{grid-template-columns:repeat(auto-fit,minmax(260px,1fr));margin-top:0}.tasks p{font-size:14px;margin-bottom:0}.tasks article{padding:22px}
.scroll{overflow:auto}table{border-collapse:collapse;white-space:nowrap;text-align:left;min-width:100%;font-size:14px}td,th{padding:13px 18px}th{background:var(--cool);font-size:10.5px}td{border-top:1px solid var(--line)}td:first-child{font-weight:600}.weeks{gap:4px}.weeks span{padding:3px 6px;font-size:12px;background:linear-gradient(0deg,var(--week) var(--rate),var(--bg) var(--rate));border-radius:4px;color:var(--ink)}
.setup div{padding:12px 22px;gap:16px;font-size:14px}.setup span{text-align:right;color:var(--gray);overflow-wrap:anywhere}footer{margin:40px 0 0;padding:22px 0 36px;border-top:1px solid var(--line);color:var(--gray);font-size:13px}
@media(max-width:900px){.cards,.tasks{grid-template-columns:1fr}.rule>summary,.columns{grid-template-columns:2.5fr 1fr .6fr .8fr .7fr}.bar,.columns span:nth-child(3){display:none}}
@media(max-width:680px){.top{padding:14px 0;gap:12px}.title{margin:28px 0 4px}.meta{font-size:12px;gap:6px 10px}.meta span:before{margin-right:10px}.cards{margin-top:18px}.cards,.tasks{gap:12px}article{padding:21px}.focus p{max-width:100%}section{margin-top:32px}h2{font-size:23px}.rule>summary,.columns{padding:16px 12px;gap:7px;grid-template-columns:1fr 45px 50px}.name{gap:9px}.tag,.change,.columns span:nth-child(2),.columns span:last-child{display:none}.rule>summary{font-size:13px}.columns{font-size:9px;letter-spacing:0}.inside{padding:6px 16px 16px}.fraction{font-size:12px}.setup div{padding:10px 14px;flex-wrap:wrap}}

.chapter>summary{display:flex;align-items:center;gap:14px}
.explore{margin-top:26px;border-top:1px solid var(--line)}
.chapter{border-bottom:1px solid var(--line)}
.chapter>summary{padding:18px 4px;font-weight:650;list-style:none}
.chapter>summary::-webkit-details-marker{display:none}
.chapter>summary span{margin-left:auto;font-size:13px;font-weight:400;color:var(--gray)}
.chapter>summary:after{content:"+";margin-left:4px;color:var(--action);font:22px var(--ruve-font-mono)}
.chapter[open]>summary:after{content:"−"}
.chapter section{margin:12px 0 28px}.chapter section+section{margin-top:36px}
.inside:target{scroll-margin-top:60px}
@media(max-width:680px){
.top{min-height:58px;padding:9px 0}.brand svg{width:34px;height:34px}
.title{margin:18px 0 5px;gap:5px}.dates{font-size:12px;margin:0}
.cards{margin-top:14px}.cards article{padding:16px 18px}
.cards h2{margin:6px 0;font-size:21px}.cards p{font-size:14px;line-height:1.45}
.focus p{margin-bottom:12px}.explore{margin-top:16px}
.chapter>summary{gap:6px;padding:13px 0;font-size:14px}.chapter>summary span{font-size:12px}
}

.picker{border:0;min-width:0;padding:0;margin:22px 0 0}
.picker legend,.picker input{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}
.picker label{display:inline-grid;place-items:center;min-height:44px;min-width:92px;padding:0 18px;background:var(--paper);border:1px solid var(--line);cursor:pointer;font-size:14px;font-weight:600}
.picker label:first-of-type{border-radius:12px 0 0 12px}.picker label:last-of-type{border-radius:0 12px 12px 0}
.picker input:checked+label{background:var(--ruve-primary);color:var(--ruve-on-primary);border-color:var(--ruve-primary)}
.picker input:focus-visible+label,.scroll:focus-visible{outline:3px solid var(--focus);outline-offset:3px;position:relative}
.picker label:hover{text-decoration:underline}
.view{margin-top:14px;grid-template-columns:1.55fr 1fr}
.picker input~.view{display:none}
#pick-0:checked~#view-0,#pick-1:checked~#view-1,#pick-2:checked~#view-2{display:grid}
.chart-title,.sample>div:first-child{display:flex;align-items:center;gap:10px}
.chart-title{justify-content:space-between;flex-wrap:wrap}.chart-title b{font-size:16px}
.sample{margin-top:18px;font-weight:600}.sample span{margin-left:auto;font-size:14px;color:var(--gray);font-weight:400}
.sample strong{font-size:21px;text-align:right;min-width:3em}
.strip{display:flex;height:23px;margin-top:4px;gap:3px}
.strip i{flex:1;border-radius:3px;background:var(--cool)}
.strip .filled{background:var(--action)}.past .filled{background:var(--neutral-bar)}
.signal p{font-size:13px;margin:12px 0 0}
.view .focus{display:flex;flex-direction:column;align-items:flex-start;justify-content:center}
.view .focus p{font-size:18px;line-height:1.42;margin:12px 0 20px;font-weight:500}
.view .focus a,.empty a{min-height:44px;display:inline-flex;align-items:center}
.empty{margin-top:24px}.empty a{color:var(--action);font-weight:600}
@media(max-width:900px){.view{grid-template-columns:1fr}}
@media(max-width:680px){
.picker{margin-top:16px}.picker label{width:33.33%;min-width:0;padding:0 4px}
.chart-title h2{margin:0;font-size:18px}.chart-title b{font-size:14px}
.sample{margin-top:10px;font-size:14px}.sample strong{font-size:18px}
.strip{height:19px;gap:2px}.signal p{font-size:12px;margin-top:9px}
.view .focus p{font-size:16px;margin:6px 0 12px}.view .focus a{width:100%;justify-content:center}
}
@media(forced-colors:active){.strip .filled{border:6px solid CanvasText}.picker input:checked+label{border:3px solid Highlight}}
`;
