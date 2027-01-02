// La feuille de style de l'Assaut (T1435), posée au premier passage. Les couleurs et le verre sont ceux du reste du jeu.
const AS = '#assaut';
export const STYLE = `
body.assaut>*:not(#assaut):not(canvas):not(#passage):not(#rotate):not(.cr):not(style):not(script):not(#as-avis){display:none!important}
body.assaut.passage #assaut{display:none}
${AS}{position:fixed;inset:0;z-index:4;overflow:hidden;color:#fff;font-weight:700;font-size:13px;user-select:none;-webkit-user-select:none;touch-action:none;text-shadow:0 1px 3px rgba(0,0,0,.8)}
${AS} *{box-sizing:border-box}
${AS} .plein{position:absolute;inset:0;pointer-events:none}
#as-blanc{background:#fff;opacity:0}#as-gris{background:#8d9094;opacity:0}
#as-sang{box-shadow:inset 0 0 90px 20px rgba(150,0,0,.85);opacity:0}
#as-lunette{display:none;background:radial-gradient(circle at 50% 50%,transparent 0 44vh,#000 calc(44vh + 2px))}
#as-lunette::before,#as-lunette::after{content:'';position:absolute;left:50%;top:50%;background:#000;width:88vh;height:1px;transform:translate(-50%,-50%)}
#as-lunette::after{width:1px;height:88vh}
#as-tact{position:absolute;inset:0;touch-action:none}
#as-hud,#as-hud *{pointer-events:none}
#as-hud{position:absolute;inset:0}
#as-haut{position:absolute;left:50%;top:calc(var(--st,0px) + 6px);transform:translateX(-50%);display:flex;align-items:center;gap:10px}
#as-haut b{font-size:22px;min-width:26px;text-align:center}#as-heure{background:var(--verre);border:1px solid var(--fil);border-radius:10px;padding:3px 12px;font-size:17px;font-variant-numeric:tabular-nums;min-width:66px;text-align:center}
#as-heure.charge{color:#ff8a70;border-color:#ff8a70}
.as-vies{display:flex;gap:3px;width:56px}.as-vies i{width:11px;height:14px;border-radius:5px 5px 2px 2px;background:rgba(255,255,255,.22)}
.as-vies i.on{background:#9fc0ff}#as-vies1 i.on{background:#ff9d8a}#as-vies0{justify-content:flex-end}
#as-radar{position:absolute;left:calc(var(--sl,0px) + 8px);top:calc(var(--st,0px) + 8px);width:108px;height:108px;border-radius:50%;background:var(--verre);border:1px solid var(--fil)}
#as-zone{position:absolute;left:calc(var(--sl,0px) + 8px);top:calc(var(--st,0px) + 120px);width:108px;text-align:center;font-size:11px;letter-spacing:.06em}
#as-fil{position:absolute;right:calc(var(--sr,0px) + 62px);top:calc(var(--st,0px) + 8px);text-align:right;line-height:1.5;font-size:12px}
#as-fil div{white-space:nowrap}#as-fil em{font-style:normal;color:var(--gold);padding:0 6px}#as-fil .as-p{width:16px;height:16px;vertical-align:middle}#as-fil .as-p.large{width:34px;height:17px}
#as-bas{position:absolute;left:50%;bottom:calc(var(--sb,0px) + 6px);transform:translateX(-50%);display:flex;gap:14px;align-items:flex-end;white-space:nowrap}
#as-bas>div{background:var(--verre);border:1px solid var(--fil);border-radius:10px;padding:3px 10px;text-align:center}
#as-bas b{font-size:21px;font-variant-numeric:tabular-nums}#as-bas small{display:block;font-size:10px;opacity:.85;letter-spacing:.04em}
#as-argent b{color:#9fe08a;font-size:16px}
#as-porteur{position:absolute;left:50%;bottom:calc(var(--sb,0px) + 58px);transform:translateX(-50%);color:var(--gold);white-space:nowrap}
#as-mire{position:absolute;left:50%;top:50%}#as-mire i{position:absolute;background:#eafff0;box-shadow:0 0 2px #000;width:2px;height:7px;left:-1px;top:-3.5px}
#as-mire.dessus i{background:#ff6a58}#as-mire i:nth-child(1){transform:translateY(calc(-4px - var(--e)))}#as-mire i:nth-child(2){transform:translateY(calc(4px + var(--e)))}
#as-mire i:nth-child(3){transform:rotate(90deg) translateY(calc(-4px - var(--e)))}#as-mire i:nth-child(4){transform:rotate(90deg) translateY(calc(4px + var(--e)))}
#as-marque{position:absolute;left:50%;top:50%;width:0;height:0;opacity:0}#as-marque i{position:absolute;width:2px;height:9px;background:#fff;left:-1px;top:-4.5px;box-shadow:0 0 2px #000}
#as-marque i:nth-child(1){transform:rotate(45deg) translateY(-12px)}#as-marque i:nth-child(2){transform:rotate(135deg) translateY(-12px)}#as-marque i:nth-child(3){transform:rotate(225deg) translateY(-12px)}#as-marque i:nth-child(4){transform:rotate(315deg) translateY(-12px)}
#as-marque.tete i{background:#ff4a3a;height:12px}
#as-coup{position:absolute;left:50%;top:50%;width:0;height:0;opacity:0}#as-coup i{position:absolute;left:-36px;top:-92px;width:72px;height:24px;border-top:6px solid #e0362a;border-radius:50%}
#as-titre{position:absolute;left:0;right:0;top:19%;text-align:center;opacity:0;transition:opacity .25s}#as-titre.on{opacity:1}
#as-titre b{display:block;font-size:26px;letter-spacing:.08em}#as-titre span{display:block;font-size:13px;color:var(--gold);margin-top:3px}
#as-suivi{position:absolute;left:0;right:0;bottom:calc(var(--sb,0px) + 66px);text-align:center}
#as-manche{position:absolute;left:0;top:0;opacity:0;pointer-events:none;width:0;height:0}
#as-manche.on{opacity:1}#as-manche::before{content:'';position:absolute;left:-56px;top:-56px;width:112px;height:112px;border-radius:50%;border:2px solid rgba(255,255,255,.4);background:rgba(20,16,26,.25)}
#as-manche i{position:absolute;left:-24px;top:-24px;width:48px;height:48px;border-radius:50%;background:rgba(255,255,255,.7)}#as-manche.lent i{background:rgba(159,192,255,.75)}
#as-tact button,.as-ecran button{position:absolute;margin:0;padding:0;color:#fff;font:inherit;text-shadow:inherit;background:var(--verre);border:1.5px solid var(--fil);border-radius:50%;touch-action:none;display:flex;align-items:center;justify-content:center;text-align:center;font-size:10px;line-height:1.1;letter-spacing:.03em}
#as-tact button.tenu:not([data-b=utiliser]),#as-tact button.actif{background:rgba(233,181,72,.6);border-color:var(--gold)}
#as-tact [data-b=feu]{right:calc(var(--sr,0px) + 76px);bottom:calc(var(--sb,0px) + 56px);width:96px;height:96px;background:rgba(160,40,30,.55)}
#as-tact [data-b=feug]{left:calc(var(--sl,0px) + 14px);top:calc(var(--st,0px) + 150px);width:64px;height:64px}
#as-tact [data-b=saut]{right:calc(var(--sr,0px) + 12px);bottom:calc(var(--sb,0px) + 30px);width:56px;height:56px}
#as-tact [data-b=viser]{right:calc(var(--sr,0px) + 12px);bottom:calc(var(--sb,0px) + 96px);width:56px;height:56px}
#as-tact [data-b=arme]{right:calc(var(--sr,0px) + 12px);bottom:calc(var(--sb,0px) + 162px);width:48px;height:48px}
#as-tact [data-b=recharger]{right:calc(var(--sr,0px) + 82px);bottom:calc(var(--sb,0px) + 164px);width:48px;height:48px}
#as-tact [data-b=bas]{right:calc(var(--sr,0px) + 178px);bottom:calc(var(--sb,0px) + 10px);width:48px;height:48px}
#as-tact [data-b=explosive]{right:calc(var(--sr,0px) + 12px);bottom:calc(var(--sb,0px) + 222px)}
#as-tact [data-b=fumigene]{right:calc(var(--sr,0px) + 66px);bottom:calc(var(--sb,0px) + 222px)}
#as-tact [data-b=aveuglante]{right:calc(var(--sr,0px) + 120px);bottom:calc(var(--sb,0px) + 222px)}
#as-tact [data-b=explosive],#as-tact [data-b=fumigene],#as-tact [data-b=aveuglante]{width:46px;height:46px}
.as-p{width:52%;height:52%;flex:none;pointer-events:none;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}.as-p.large{width:40px;height:20px}
#as-tact [data-b=utiliser]{right:calc(var(--sr,0px) + 180px);bottom:calc(var(--sb,0px) + 136px);width:74px;height:74px;border-color:var(--gold);background:conic-gradient(rgba(233,181,72,.85) calc(var(--k,0)*1turn),var(--verre) 0)}
#as-tact button[hidden],.as-ecran button[hidden]{display:none}
#as-tact.clavier button{display:none}
#as-boutons #as-pause{border-radius:10px}
#as-pause{right:calc(var(--sr,0px) + 8px);top:calc(var(--st,0px) + 8px);width:44px;height:44px;font-size:14px!important}
#as-tact #as-score{left:calc(50% - 90px);top:calc(var(--st,0px) + 2px);width:180px;height:38px;border:0;background:none;border-radius:8px}
#as-tact #as-achats{left:50%;top:calc(var(--st,0px) + 46px);transform:translateX(-50%);height:44px;min-width:110px;padding:0 16px;border-radius:22px;font-size:14px;border-color:var(--gold)}
#as-tact.clavier #as-achats:not([hidden]),#as-tact.clavier #as-pause:not([hidden]){display:flex}
.as-ecran{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(12,10,18,.62);padding:calc(var(--st,0px) + 8px) calc(var(--sr,0px) + 8px) calc(var(--sb,0px) + 8px) calc(var(--sl,0px) + 8px);touch-action:none}
.as-ecran[hidden]{display:none}
.as-panneau{background:rgba(24,20,32,.94);border:1px solid var(--fil);border-radius:16px;padding:12px 14px;max-width:660px;width:100%;max-height:100%;overflow-y:auto;text-align:center}
.as-panneau h2{margin:0 0 6px;font-size:17px;letter-spacing:.08em;color:var(--gold)}.as-panneau p{margin:3px 0;font-weight:500;font-size:12px;line-height:1.35}
.as-rang .as-rang{margin:0 8px}.as-rang>span{font-weight:500;font-size:12px}.as-ecran .as-panneau .as-rang .as-rang button{min-width:44px}
.as-rang{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:center;margin:7px 0}
.as-ecran .as-panneau button{position:static;border-radius:10px;min-height:44px;min-width:76px;padding:4px 10px;font-size:12px;flex-direction:column;gap:1px}
.as-ecran .as-panneau button.choisi{border-color:var(--gold);background:rgba(233,181,72,.35)}
.as-ecran .as-panneau button.principal{background:var(--gold);color:#1a1420;text-shadow:none;min-width:160px;font-size:15px;border-color:var(--gold)}
.as-ecran .as-panneau button:disabled{opacity:.36}
.as-ecran .as-panneau,.as-ecran .as-panneau button{touch-action:pan-y}
.as-articles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:6px 0;align-items:start}.as-articles>div{display:flex;flex-direction:column;gap:4px}
.as-panneau .as-articles p{margin:0;font-size:10px;letter-spacing:.08em;opacity:.7;text-transform:uppercase}
.as-ecran .as-panneau .as-articles button{min-width:0;width:100%;min-height:44px;flex-direction:row;justify-content:flex-start;gap:6px;padding:2px 6px;text-align:left}
.as-articles button span{display:flex;flex-direction:column;min-width:0}.as-articles b{font-size:11px;line-height:1.1}.as-articles small{color:#9fe08a;font-size:10px}
.as-articles .as-p{width:36px}.as-articles .as-p.large{width:40px}.as-articles button:disabled small{color:#fff}
.as-panneau table{width:100%;border-collapse:collapse;font-size:12px}.as-panneau td,.as-panneau th{padding:1px 8px;text-align:right}.as-panneau td:first-child,.as-panneau th:first-child{text-align:left}
.as-panneau tr.moi{color:var(--gold)}.as-panneau tr.mort{opacity:.5}
#as-avis button{display:block;margin:6px auto 0;min-height:44px;min-width:120px;color:#fff;font:inherit;background:var(--verre);border:1.5px solid var(--fil);border-radius:10px}
#as-avis{position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:9;background:var(--verre);border:1px solid var(--fil);border-radius:10px;padding:8px 14px;color:#fff;font-size:13px;pointer-events:none;text-align:center}
`;
