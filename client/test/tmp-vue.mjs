import { lancer } from './navigateur.mjs';
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const D=path.resolve('dist');const srv=http.createServer((q,r)=>{const u=new URL(q.url,'http://x').pathname,f=u==='/'?D+'/index.html':D+u;if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':f.endsWith('.html')?'text/html':'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(k=>srv.listen(0,'127.0.0.1',k));
const b=await lancer({logiciel:true}),p=await(await b.newContext({viewport:{width:900,height:500},hasTouch:true,isMobile:true,locale:'fr-FR'})).newPage();p.setDefaultTimeout(100000);p.on('console',m=>{if(m.type()==='error')console.log('C',m.text().slice(0,600));});p.on('pageerror',e=>console.log('ERREUR',String(e)));
const a=-68.6*Math.PI/180,jeu=(x,y)=>[-379+x*Math.sin(a)+y*Math.cos(a),-510-x*Math.cos(a)+y*Math.sin(a)],[gx,gy]=jeu(-14.4,391);
await p.addInitScript(l=>localStorage.setItem('obelisque.lieu',l),JSON.stringify({v:1,x:gx,y:gy,h:0}));
await p.setViewportSize({width:200,height:92});await p.goto(`http://127.0.0.1:${srv.address().port}/?zones=1&hd=0&proches=0#boucle`);await p.waitForFunction(()=>window.__game);
await p.evaluate(()=>{window.__game.garde(false);document.getElementById('go').click();});await p.waitForFunction(()=>window.__game.started());console.log('depart');for(let i=0;i<0;i++){await new Promise(r=>setTimeout(r,4000));console.log(await p.evaluate(()=>{const l=window.__game.levriers();return JSON.stringify({m:l.montree,z:window.__game.zones?.()?.ici,r:window.__game.zone?.('esplanade')??Object.keys(window.__game).filter(k=>/zone|lieu/i.test(k))})}).catch(e=>String(e)));}
await p.waitForFunction(()=>window.__game.levriers().montree,null,{polling:300,timeout:60000});
await p.evaluate(([x,y])=>{const g=window.__game;let t=performance.now();g.npcCalm?.(true);window.requestAnimationFrame=()=>0;g.setWalker({x,y,vx:0,vy:0,h:0},0);window.pas=n=>{for(let i=0;i<n;i++){t+=16;g.clock(t);g.step(1);g.render(true);}};window.aller=(n,cy)=>{const l=g.levriers();l.decaler(l.decale+n*100+cy-l.heure);};},[gx,gy]);
await p.setViewportSize({width:900,height:500});await p.evaluate(()=>window.pas(3));
const V=JSON.parse(process.argv[2]);
for(const [nom,cy,ox,oy,oz,tx,ty,tz,fov] of V){const o=jeu(ox,oy),t=jeu(tx,ty);
 await p.evaluate(([cy,o,oz,t,tz,fov])=>{window.aller(17000010,cy);window.pas(2);const g=window.__game,c=g.camera,f=c.fov;c.position.set(o[0],oz,-o[1]);c.up.set(0,1,0);c.lookAt(t[0],tz,-t[1]);c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld();g.renderer.render(g.scene,c);c.fov=f;c.updateProjectionMatrix();},[cy,o,oz,t,tz,fov??55]);
 await p.screenshot({path:`../qa/v-${nom}.jpg`,type:'jpeg',quality:85});}
console.log(await p.evaluate(()=>JSON.stringify(window.__game.renderer.info.render)));
await b.close();srv.close();process.exit(0);
