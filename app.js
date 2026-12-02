'use strict';
const $=id=>document.getElementById(id);
const MAX_IMG=300000, JPEG='data:image/jpeg;base64,';
const okImg=s=>typeof s==='string'&&s.startsWith(JPEG)&&s.length<MAX_IMG;
const okColor=c=>typeof c==='string'&&/^#[0-9a-fA-F]{6}$/.test(c);
let auth,db,user=null,bid=null,booth=null,isOwner=false,loaded=false;
let color='#ff3b5c',tinted=true,frames=[],stream=null,strips=[],mineId=null,myData=null,busy=false,posting=false,unsub=null;
const FW=280,FH=210,PAD=16,GAP=12,FOOT=64,SW=FW+PAD*2,SH=PAD+4*FH+3*GAP+FOOT;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function show(id){document.querySelectorAll('section').forEach(s=>s.classList.toggle('on',s.id===id));window.scrollTo(0,0)}
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');setTimeout(()=>t.classList.remove('on'),3200)}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
function note(h,p,btn){$('noteH').textContent=h;$('noteP').textContent=p||'';$('noteB').textContent=btn||'Home';show('note')}
const home=()=>location.pathname;
const isAdminUI=()=>!!user&&!user.isAnonymous&&!!user.email&&(window.ADMIN_EMAILS||[]).some(e=>String(e).toLowerCase()===user.email.toLowerCase());
const linkFor=id=>location.origin+location.pathname+'?b='+id;

/* ================= light colour ================= */
function setColor(c,t=true){color=c;tinted=t;document.documentElement.style.setProperty('--c',t?c:'#d9d2cf');
  ['t1','t2'].forEach(i=>$(i).style.display=t?'block':'none');$('hexl').textContent=t?c:'natural light'}
function hsl2hex(h){const l=.55,k=n=>(n+h/30)%12,a=Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1));
  return '#'+[f(0),f(8),f(4)].map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('')}
const wheel=$('wheel'),knob=$('knob');let drag=false;
function pick(e){const r=wheel.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const a=Math.atan2(y,x)*180/Math.PI,ang=a*Math.PI/180,R=r.width*.36;
  knob.style.left=r.width/2+Math.cos(ang)*R+'px';knob.style.top=r.height/2+Math.sin(ang)*R+'px';setColor(hsl2hex((a+360)%360))}
wheel.addEventListener('pointerdown',e=>{drag=true;wheel.setPointerCapture(e.pointerId);pick(e)});
wheel.addEventListener('pointermove',e=>drag&&pick(e));
wheel.addEventListener('pointerup',()=>drag=false);
$('mid').addEventListener('click',()=>{setColor('#d9d2cf',false);knob.style.left='-99px'});

/* ================= camera + shooting ================= */
async function cam(){
  if(stream)return;
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:1280},height:{ideal:960}},audio:false});
    $('v').srcObject=stream;$('camMsg').style.display='none';$('shoot').disabled=false}
  catch(e){$('camMsg').style.display='flex';$('camMsg').textContent='Camera blocked. Allow camera access for this page (lock icon in the address bar), then reload.'}
}
function stopCam(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}$('camMsg').textContent='Allow the camera to switch the booth on…';$('camMsg').style.display='flex';$('shoot').disabled=true}
function grab(){
  const v=$('v'),c=document.createElement('canvas');c.width=FW*2;c.height=FH*2;const x=c.getContext('2d');
  const vw=v.videoWidth||1280,vh=v.videoHeight||960,tr=c.width/c.height;let sw=vw,sh=vw/tr;if(sh>vh){sh=vh;sw=vh*tr}
  x.save();x.translate(c.width,0);x.scale(-1,1);x.drawImage(v,(vw-sw)/2,(vh-sh)/2,sw,sh,0,0,c.width,c.height);x.restore();
  if(tinted){x.globalCompositeOperation='soft-light';x.globalAlpha=.7;x.fillStyle=color;x.fillRect(0,0,c.width,c.height);
    x.globalCompositeOperation='screen';x.globalAlpha=.55;const g=x.createRadialGradient(c.width/2,c.height/2,c.width*.2,c.width/2,c.height/2,c.width*.75);
    g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,color);x.fillStyle=g;x.fillRect(0,0,c.width,c.height)}
  x.globalCompositeOperation='source-over';x.globalAlpha=1;return c}
function drawSlots(){const s=$('slots');s.textContent='';for(let i=0;i<4;i++){const d=el('div','slot');if(frames[i]){d.classList.add('f');d.style.backgroundImage=`url(${frames[i].toDataURL('image/jpeg',.5)})`}s.appendChild(d)}}
async function shoot(){
  if(busy)return;busy=true;frames=[];drawSlots();$('shoot').hidden=true;$('redo').hidden=true;$('keep').hidden=true;
  await wait(300);
  for(let i=0;i<4;i++){
    if(!busy)return;
    $('flood').style.background=tinted?color:'#fff';
    for(let n=3;n>0;n--){$('cd').textContent=n;await wait(n===1?500:900);if(!busy)return}
    $('flood').classList.add('on');await wait(450);if(!busy)return;
    $('cd').textContent='';frames.push(grab());await wait(250);
    $('flood').classList.remove('on');drawSlots();await wait(800)}
  busy=false;$('redo').hidden=false;$('keep').hidden=false;
}
$('shoot').addEventListener('click',shoot);$('redo').addEventListener('click',shoot);

/* ================= strip composition ================= */
function compose(){
  const k=2,c=document.createElement('canvas');c.width=SW*k;c.height=SH*k;const x=c.getContext('2d');x.scale(k,k);
  x.fillStyle='#f3ecdf';x.fillRect(0,0,SW,SH);
  const g=x.createLinearGradient(0,0,0,SH);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,tinted?color+'55':'rgba(0,0,0,.05)');x.fillStyle=g;x.fillRect(0,0,SW,SH);
  frames.forEach((f,i)=>{const y=PAD+i*(FH+GAP);x.drawImage(f,PAD,y,FW,FH);
    const vg=x.createLinearGradient(0,y,0,y+FH);vg.addColorStop(0,'rgba(0,0,0,.12)');vg.addColorStop(.5,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.18)');x.fillStyle=vg;x.fillRect(PAD,y,FW,FH)});
  x.globalAlpha=.07;for(let i=0;i<2600;i++){x.fillStyle=Math.random()>.5?'#000':'#fff';x.fillRect(Math.random()*SW,Math.random()*SH,1,1)}x.globalAlpha=1;
  const fy=SH-FOOT+10,nm=cleanName()||'booth guest';
  x.fillStyle='#1a1418';x.font='italic 500 22px Fraunces,Georgia,serif';x.textAlign='center';x.fillText(nm,SW/2,fy+16);
  x.font='500 9px "DM Mono",monospace';x.fillStyle='#6b5f66';x.fillText(new Date().toLocaleDateString(undefined,{day:'2-digit',month:'short',year:'numeric'}).toUpperCase()+'  ·  BOOTH NO.1',SW/2,fy+34);
  x.fillStyle=tinted?color:'#8a8085';x.beginPath();x.arc(SW/2,fy+46,4,0,7);x.fill();
  let q=.8,u;do{u=c.toDataURL('image/jpeg',q);q-=.1}while(u.length>170000&&q>.3);return u}
const cleanName=()=>($('nm').value||'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,30);

/* ================= wall ================= */
function render(){
  const w=$('strips'),good=strips.filter(s=>okImg(s.img));
  $('cnt0').textContent=good.length?`${good.length} strip${good.length>1?'s':''} on the wall`:'';
  $('wt').textContent=good.length?`the wall · ${good.length}`:'the wall';
  const ids=new Set(good.map(s=>s.id));
  w.querySelectorAll('.strip').forEach(e=>{if(!ids.has(e.dataset.id))e.remove()});
  const have=new Set([...w.querySelectorAll('.strip')].map(e=>e.dataset.id));
  w.querySelectorAll('.empty').forEach(e=>e.remove());
  if(!good.length){w.appendChild(el('div','empty','no strips yet. be the first.'));return}
  let added=false;
  good.forEach(s=>{if(have.has(s.id))return;added=true;
    const d=el('div','strip'+(s.id===mineId?' me':''));d.dataset.id=s.id;
    const im=new Image();im.src=s.img;im.alt='photo strip by '+String(s.name||'guest').slice(0,30);d.appendChild(im);
    if(isOwner){const b=el('button','x','×');b.title='Remove strip';b.addEventListener('click',()=>delStrip(s.id));d.appendChild(b)}
    w.appendChild(d)});
  if(added)setTimeout(()=>{const m=w.querySelector('.me')||w.lastElementChild;m&&m.scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'})},300);
}
async function delStrip(id){if(!confirm('Remove this strip from the wall?'))return;
  try{await db.collection('booths').doc(bid).collection('strips').doc(id).delete()}catch(e){toast('Could not remove it')}}

function listen(){
  if(unsub)unsub();
  unsub=db.collection('booths').doc(bid).collection('strips').orderBy('ts','desc').limit(30).onSnapshot(s=>{
    const arr=s.docs.map(d=>({id:d.id,...d.data()})).reverse();
    if(mineId&&myData&&!arr.find(a=>a.id===mineId))arr.push(myData);strips=arr;render()},
    ()=>toast('Could not reach the wall'));
}

/* ================= posting ================= */
$('keep').addEventListener('click',async()=>{
  if(posting||!booth)return;posting=true;
  const img=compose(),ref=db.collection('booths').doc(bid).collection('strips').doc(),id=ref.id;
  if(!okImg(img)){toast('Strip too large, retake');posting=false;return}
  const name=cleanName()||'booth guest',col=tinted?color:'#ffffff',ts=Date.now();
  const data={img,name,color:col,ts,uid:user.uid};
  const b=db.batch();b.set(ref,data);
  if(!user.isAnonymous)b.set(db.collection('users').doc(user.uid).collection('strips').doc(id),{img,name,color:col,ts,booth:bid,boothTitle:booth.title});
  try{await b.commit()}catch(e){toast(booth.closed?'This booth is closed':'Could not post your strip. Try again.');posting=false;return}
  mineId=id;myData={id,...data};posting=false;
  render();show('wall');stopCam();
});
$('again').addEventListener('click',()=>{frames=[];drawSlots();$('shoot').hidden=false;$('redo').hidden=true;$('keep').hidden=true;busy=false;show('booth');cam()});
$('go').addEventListener('click',()=>{frames=[];busy=false;$('shoot').hidden=false;$('redo').hidden=true;$('keep').hidden=true;show('booth');drawSlots();setColor(color);cam()});
$('seeWall').addEventListener('click',()=>{render();show('wall')});
$('backB').addEventListener('click',()=>{busy=false;$('flood').classList.remove('on');$('cd').textContent='';stopCam();show('intro')});
$('backW').addEventListener('click',()=>show('intro'));
$('print').addEventListener('click',()=>{try{window.print()}catch(e){toast('Print blocked here. Use Story pic to save.')}});

/* ================= story image ================= */
const loadImg=s=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=s});
$('story').addEventListener('click',async()=>{
  const list=strips.filter(s=>okImg(s.img)).slice(-3);if(!list.length)return;
  const imgs=await Promise.all(list.map(s=>loadImg(s.img)));
  const c=$('cv');c.width=1080;c.height=1920;const x=c.getContext('2d');
  const col=okColor(myData&&myData.color)?myData.color:(okColor(color)?color:'#ff3b5c');
  const g=x.createRadialGradient(540,780,60,540,900,1300);g.addColorStop(0,col);g.addColorStop(.5,col+'66');g.addColorStop(1,'#07050a');
  x.fillStyle='#07050a';x.fillRect(0,0,1080,1920);x.fillStyle=g;x.fillRect(0,0,1080,1920);
  const n=imgs.length,gap=16,w=Math.min(330,(1000-gap*(n-1))/n),h=w*imgs[0].height/imgs[0].width,x0=(1080-(w*n+gap*(n-1)))/2,y0=(1920-h)/2+30;
  imgs.forEach((im,i)=>{x.save();x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=50;x.shadowOffsetY=24;x.drawImage(im,x0+i*(w+gap),y0,w,h);x.restore()});
  x.textAlign='center';x.fillStyle='#fff';x.font='italic 500 120px Fraunces,Georgia,serif';x.fillText('booth no. 1',540,230);
  x.font='500 28px "DM Mono",monospace';x.fillStyle='rgba(255,255,255,.8)';x.fillText('ADD YOURS TO THE WALL',540,300);x.fillText(strips.length+' STRIPS AND COUNTING',540,1790);
  const blob=await new Promise(r=>c.toBlob(r,'image/png'));
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='booth-story.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
});

/* ================= host dashboard ================= */
$('gsign').addEventListener('click',async()=>{
  const p=new firebase.auth.GoogleAuthProvider();
  try{await auth.signInWithPopup(p)}
  catch(e){if(e.code==='auth/popup-blocked'||e.code==='auth/operation-not-supported-in-this-environment')auth.signInWithRedirect(p);
    else if(e.code!=='auth/popup-closed-by-user'&&e.code!=='auth/cancelled-popup-request')$('homeMsg').textContent='Sign-in failed ('+(e.code||'error')+')'}
});
$('sout').addEventListener('click',()=>auth.signOut().then(()=>{location.href=home()}));
$('noteB').addEventListener('click',()=>{location.href=home()});
$('myPage').addEventListener('click',()=>{location.href=home()});
async function copyText(t){try{await navigator.clipboard.writeText(t);toast('Link copied')}catch(e){prompt('Copy this link:',t)}}
$('mk').addEventListener('click',async()=>{
  const title=($('newT').value||'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,60);if(!title){toast('Give your booth a name');return}
  $('mk').disabled=true;
  try{const ref=db.collection('booths').doc();await ref.set({owner:user.uid,title,created:Date.now(),closed:false});location.href=home()+'?b='+ref.id}
  catch(e){toast('Could not create the booth');$('mk').disabled=false}
});
async function dashboard(){
  $('homeOut').style.display='none';$('homeIn').hidden=false;
  $('hi').textContent='hey '+((user.displayName||'host').split(' ')[0]).slice(0,30);
  show('home');
  db.collection('owners').doc(user.uid).set({name:String(user.displayName||'host').slice(0,60),email:user.email||''}).catch(()=>{});
  $('adminBox').hidden=true;if(isAdminUI())adminPanel();
  const list=$('bList');list.textContent='';
  try{
    const s=await db.collection('booths').where('owner','==',user.uid).get();
    const rows=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.created||0)-(a.created||0));
    if(!rows.length)list.appendChild(el('div','sign','no booths yet. create one above.'));
    rows.forEach(b=>{
      const card=el('div','card'),info=el('div');info.appendChild(el('b','',b.title));
      info.appendChild(el('small','',new Date(b.created||0).toLocaleDateString()+(b.closed?' · closed':' · open')));card.appendChild(info);
      const r=el('div','row');
      const open=el('button','pill sm','Open');open.addEventListener('click',()=>{location.href=home()+'?b='+b.id});
      const cp=el('button','pill ghost sm','Copy link');cp.addEventListener('click',()=>copyText(linkFor(b.id)));
      const cl=el('button','pill ghost sm',b.closed?'Reopen':'Close');cl.addEventListener('click',async()=>{try{await db.collection('booths').doc(b.id).update({closed:!b.closed});dashboard()}catch(e){toast('Could not update')}});
      const dl=el('button','pill ghost sm','Delete');dl.addEventListener('click',()=>delBooth(b));
      [open,cp,cl,dl].forEach(x=>r.appendChild(x));card.appendChild(r);list.appendChild(card)});
  }catch(e){list.appendChild(el('div','sign','could not load your booths'))}
  const m=$('mine');m.textContent='';
  try{
    const s=await db.collection('users').doc(user.uid).collection('strips').orderBy('ts','desc').limit(40).get();
    if(s.empty)m.appendChild(el('div','sign','strips you take while signed in are saved here'));
    s.docs.forEach(d=>{const v=d.data();if(!okImg(v.img))return;const f=el('figure'),im=new Image();im.src=v.img;im.alt='your strip';f.appendChild(im);f.appendChild(el('figcaption','',String(v.boothTitle||'').slice(0,60)));m.appendChild(f)});
  }catch(e){m.appendChild(el('div','sign','could not load saved strips'))}
}
async function adminPanel(){
  const box=$('adminBox'),list=$('aList');box.hidden=false;list.textContent='';
  try{
    const [bs,os]=await Promise.all([db.collection('booths').get(),db.collection('owners').get()]);
    const who={};os.docs.forEach(d=>{const v=d.data();who[d.id]=String(v.name||'')+(v.email?' <'+v.email+'>':'')});
    const rows=bs.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.created||0)-(a.created||0));
    const hosts=new Set(rows.map(r=>r.owner));
    $('aStat').textContent=rows.length+' booths · '+hosts.size+' hosts · '+rows.filter(r=>!r.closed).length+' open';
    if(!rows.length)list.appendChild(el('div','sign','no booths yet'));
    rows.forEach(b=>{
      const card=el('div','card'),info=el('div');info.appendChild(el('b','',String(b.title||'')));
      info.appendChild(el('small','',(who[b.owner]||('host '+String(b.owner).slice(0,8)))+' · '+new Date(b.created||0).toLocaleDateString()+(b.closed?' · closed':' · open')));
      const peek=el('div','mine');peek.style.marginTop='8px';info.appendChild(peek);card.appendChild(info);
      const r=el('div','row');
      const pk=el('button','pill ghost sm','Peek');pk.addEventListener('click',async()=>{
        peek.textContent='';try{const s=await db.collection('booths').doc(b.id).collection('strips').orderBy('ts','desc').limit(8).get();
          if(s.empty)peek.appendChild(el('small','','no strips'));
          s.docs.forEach(d=>{const v=d.data();if(!okImg(v.img))return;const f=el('figure'),im=new Image();im.src=v.img;im.alt='strip';f.appendChild(im);f.appendChild(el('figcaption','',String(v.name||'').slice(0,30)));peek.appendChild(f)})}
        catch(e){toast('Could not load strips')}});
      const open=el('button','pill sm','Open');open.addEventListener('click',()=>{location.href=home()+'?b='+b.id});
      const cl=el('button','pill ghost sm',b.closed?'Reopen':'Close');cl.addEventListener('click',async()=>{try{await db.collection('booths').doc(b.id).update({closed:!b.closed});dashboard()}catch(e){toast('Could not update')}});
      const dl=el('button','pill ghost sm','Delete');dl.addEventListener('click',()=>delBooth(b));
      [pk,open,cl,dl].forEach(x=>r.appendChild(x));card.appendChild(r);list.appendChild(card)});
  }catch(e){list.appendChild(el('div','sign','admin access denied. Check the email in firestore.rules'))}
}
async function delBooth(b){
  if(!confirm('Delete "'+b.title+'" and all its strips for good?'))return;
  try{
    const sc=db.collection('booths').doc(b.id).collection('strips');
    for(;;){const s=await sc.limit(400).get();if(s.empty)break;const bt=db.batch();s.docs.forEach(d=>bt.delete(d.ref));await bt.commit()}
    await db.collection('booths').doc(b.id).delete();dashboard();
  }catch(e){toast('Could not delete')}
}

/* ================= booth page ================= */
async function loadBooth(){
  if(loaded)return;loaded=true;
  try{const s=await db.collection('booths').doc(bid).get();if(!s.exists){note('no such booth','This link is not valid, or the booth was deleted.');return}booth=s.data()}
  catch(e){note('cannot open','Something went wrong opening this booth.');return}
  isOwner=!!user&&(booth.owner===user.uid||isAdminUI());
  $('bsign').textContent='● '+String(booth.title||'booth').slice(0,60)+(booth.closed?' · closed':' · now open');
  $('go').hidden=!!booth.closed;
  $('ownerBar').hidden=!isOwner;$('closeB').textContent=booth.closed?'Reopen booth':'Close booth';
  listen();show('intro');
}
$('copyL').addEventListener('click',()=>copyText(linkFor(bid)));
$('closeB').addEventListener('click',async()=>{
  try{await db.collection('booths').doc(bid).update({closed:!booth.closed});booth.closed=!booth.closed;
    $('go').hidden=booth.closed;$('closeB').textContent=booth.closed?'Reopen booth':'Close booth';
    $('bsign').textContent='● '+String(booth.title).slice(0,60)+(booth.closed?' · closed':' · now open')}
  catch(e){toast('Could not update')}
});

/* ================= boot ================= */
function onAuth(u){
  user=u;
  if(bid){
    if(!u){auth.signInAnonymously().catch(()=>note('guest access is off','The host has not switched on guest entry yet.'));return}
    loadBooth();
  }else{
    if(u&&!u.isAnonymous)dashboard();
    else{$('homeOut').style.display='flex';$('homeIn').hidden=true;show('home')}
  }
}
(function init(){
  setColor(color);
  const c=window.FIREBASE_CONFIG;
  if(!c||!c.apiKey||String(c.apiKey).startsWith('PASTE')||!window.firebase){$('homeMsg').textContent='Not set up yet. See README step 2.';return}
  const q=new URLSearchParams(location.search).get('b');
  if(q!==null){if(!/^[A-Za-z0-9]{20}$/.test(q)){note('invalid link','This booth link is not valid.');return}bid=q}
  firebase.initializeApp(c);auth=firebase.auth();db=firebase.firestore();
  auth.getRedirectResult().catch(()=>{});
  auth.onAuthStateChanged(onAuth);
})();
