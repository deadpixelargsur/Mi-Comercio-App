/* Mi Comercio · interfaz v2 */
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'$ '+Math.round(n||0).toLocaleString('es-AR');
const PAY=['Efectivo','Tarjeta','Transferencia','Billetera virtual'];
const TYPES=['Kiosco','Vendedor de alimentos','Prestador de servicios','Venta de frutas y vegetales','Minimarket','Otro'];
const LIM={jefe:2,supervisor:10,empleado:100};
const todayStr=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const fmtDate=ts=>{const d=new Date(ts);return d.toLocaleDateString('es-AR',{day:'2-digit',month:'2-digit',year:'2-digit'})};
const fmtTime=ts=>{const d=new Date(ts);return d.toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})};
const dayBounds=str=>{const[y,m,d]=(str||todayStr()).split('-').map(Number);return[new Date(y,m-1,d,0,0,0,0).getTime(),new Date(y,m-1,d,23,59,59,999).getTime()]};

const S={
  boot:false,user:null,open:false,loading:false,setup:false,shop:undefined,ready:false,
  items:[],sales:[],expenses:[],staff:[],
  tab:'ventas',per:'dia',refDate:todayStr(),empFilter:'',empDate:todayStr(),
  theme:'auto',cart:{},sl:[],svcId:'',pay:'Efectivo',q:'',
  discOn:false,discPct:0,
  edit:null,fk:null,editSale:null,msg:'',sync:''
};
let pending=false,unsubs=[];
const ls={
  get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},
  set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}
};
const applyTheme=t=>{
  S.theme=t||'auto';ls.set('mc_theme',S.theme);
  const el=document.documentElement;
  if(S.theme==='auto')el.removeAttribute('data-theme');
  else el.setAttribute('data-theme',S.theme);
};
const cycleTheme=()=>{
  const next=S.theme==='auto'?'light':S.theme==='light'?'dark':'auto';
  applyTheme(next);draw();
};
const themeLabel=()=>S.theme==='light'?'Claro':S.theme==='dark'?'Oscuro':'Auto';

const cnt=r=>S.staff.filter(x=>x.role===r).length;
const isBoss=()=>!!(S.shop&&S.user&&S.shop.owner===S.user.email);
const me=()=>{
  if(!S.shop||!S.user)return null;
  if(isBoss())return{role:'jefe',name:S.user.given||S.user.name||'Jefe'};
  const m=S.staff.find(x=>x.id===S.user.id);return m?{role:m.role,name:m.name,id:m.id}:null};
const svc=()=>S.shop&&['Prestador de servicios','Otro'].includes(S.shop.type);
const rnd=()=>Array.from({length:6},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random()*32|0]).join('');
const start=(p,refStr)=>{
  const[y,m,day]=(refStr||todayStr()).split('-').map(Number);
  const d=new Date(y,m-1,day,0,0,0,0);
  if(p==='semana')d.setDate(d.getDate()-((d.getDay()+6)%7));
  if(p==='mes')d.setDate(1);
  return d.getTime();
};
const endPeriod=(p,refStr)=>{
  const[y,m,day]=(refStr||todayStr()).split('-').map(Number);
  const d=new Date(y,m-1,day,23,59,59,999);
  if(p==='semana'){const s=new Date(start('semana',refStr));d.setTime(s.getTime()+7*864e5-1)}
  if(p==='mes'){d.setMonth(d.getMonth()+1,0);d.setHours(23,59,59,999)}
  return d.getTime();
};
const card=h=>`<main><div class="card">${h}</div></main>`;
const msg=()=>S.msg?`<div class="msg">${esc(S.msg)}</div>`:'';
const grp=L=>{const o={};L.forEach(x=>o[x.pay]=(o[x.pay]||0)+x.amount);return Object.entries(o).map(([a,b])=>`<div class="row"><span>${esc(a)}</span><b>${money(b)}</b></div>`).join('')||'<p class="mu">Sin ventas todavía</p>'};

/* ---------- arranque ---------- */
(async()=>{
  applyTheme(ls.get('mc_theme')||'auto');
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
  if(!window.CONFIG||!CONFIG.CLIENT_ID){S.boot=true;S.nocfg=true;return draw()}
  draw();
  Drive.setHandlers(s=>{S.sync=s;const e=$('#sync');if(e)e.textContent=s},()=>{unsub();S.open=false;S.shop=undefined;S.msg='Ya no tienes acceso a este comercio.';draw()});
  try{S.user=await Drive.resume();const f=ls.get('mc_file');if(S.user&&f)await run(()=>openFile(f))}
  catch(e){S.msg='No se pudo cargar Google. Revisa tu conexión.'}
  S.boot=true;draw();
})();

function draw(){
  const a=document.activeElement;
  if(a&&a.closest&&a.closest('#app')&&/INPUT|SELECT/.test(a.tagName)){pending=true;return}
  pending=false;$('#app').innerHTML=view();
}
document.addEventListener('focusout',()=>{if(pending)setTimeout(draw,80)});
async function run(fn,err){
  S.loading=true;S.msg='';if(document.activeElement)document.activeElement.blur();draw();
  try{await fn()}catch(e){console.error(e);S.msg=e.status===404||e.status===403?'No tienes acceso a ese archivo. Pídele al jefe que te invite.':(err||'No se pudo completar. Revisa tu conexión.')}
  S.loading=false;draw()}
const unsub=()=>{unsubs.forEach(f=>f());unsubs=[]};
async function openFile(id){
  await Drive.open(id);S.open=true;S.ready=false;S.shop=undefined;unsub();const d=Drive.db;
  unsubs=[
    d.doc('shop/main').onSnapshot(s=>{S.shop=s.exists?s.data():null;S.ready=true;draw()}),
    ...['items','sales','expenses','staff'].map(c=>d.collection(c).onSnapshot(s=>{S[c]=s.docs.map(x=>({id:x.id,...x.data()}));draw()}))
  ];
  if(S.shop===null){leave();throw new Error('archivo no válido')}
}

/* ---------- vistas ---------- */
function view(){
  if(S.nocfg)return card('<h2>Falta configurar Google</h2><p class="mu">Completa CLIENT_ID, API_KEY y APP_ID en el archivo config.js (ver README).</p>');
  if(!S.boot||S.loading)return card('Cargando…');
  if(!S.user)return card(`<h2>Mi comercio</h2><p class="mu">Ventas, stock, equipo y balances. Tus datos se guardan en tu propio Google Drive.</p>${msg()}<button class="p w" onclick="signIn()">Iniciar sesión con Google</button><button class="w" style="margin-top:8px" onclick="cycleTheme()">Tema: ${themeLabel()}</button>`);
  if(!S.open)return S.setup?setup():choose();
  if(!S.ready)return card('Cargando…');
  if(S.shop===null||S.shop===undefined)return card('Cargando…');
  const m=me();if(!m)return joinView();
  const tabs=[['ventas','Ventas']];
  if(m.role!=='empleado')tabs.push(['stock','Stock']);
  if(m.role==='jefe')tabs.push(['balance','Balance'],['equipo','Equipo']);
  if(!tabs.find(t=>t[0]===S.tab))S.tab='ventas';
  const body={ventas,stock,balance,equipo}[S.tab]();
  return `<header><div><b>${esc(S.shop.name)}</b><small>${esc(S.shop.type)} · <span id="sync" onclick="Drive.reconnect().then(()=>Drive.pull(true)).catch(()=>{})">${esc(S.sync)}</span></small></div><span class="badge">${m.role}</span><button class="sm" onclick="cycleTheme()">${themeLabel()}</button><button class="sm" onclick="logout()">Salir</button></header>
  <main>${msg()}${body}</main>
  <nav>${tabs.map(t=>`<button class="${S.tab===t[0]?'on':''}" onclick="go('${t[0]}')">${t[1]}</button>`).join('')}</nav>`;
}
function go(t){S.fk=null;S.tab=t;S.msg='';S.edit=null;S.editSale=null;draw()}

/* ---------- sesión ---------- */
async function signIn(){S.msg='';try{S.user=await Drive.signIn()}catch(e){S.msg='No se pudo iniciar sesión con Google'}draw()}
function signOut(){unsub();Drive.signOut();Object.assign(S,{user:null,open:false,setup:false,shop:undefined,ready:false,items:[],sales:[],expenses:[],staff:[],cart:{},sl:[],tab:'ventas',msg:''});draw()}
async function logout(){
  if(!isBoss()&&S.user){try{await Drive.db.doc('staff/'+S.user.id).delete();await Drive.flushNow()}catch(e){}}
  signOut()}
function leave(){unsub();Drive.close();S.open=false;S.shop=undefined;S.ready=false;draw()}
function choose(){return card(`<h2>Hola, ${esc(S.user.given||S.user.name)}</h2><p class="mu">${esc(S.user.email)}</p>${msg()}
<button class="p w" onclick="ownerStart()">Soy el dueño: abrir o crear mi comercio</button>
<button class="w" style="margin-top:8px" onclick="staffStart()">Soy supervisor o empleado: unirme a un comercio</button>
<button class="w" style="margin-top:8px" onclick="signOut()">Cerrar sesión</button>`)}
function ownerStart(){run(async()=>{const L=await Drive.findMine();if(L.length)await openFile(L[0].id);else S.setup=true},'No se pudo consultar tu Google Drive')}
function staffStart(){run(async()=>{const id=await Drive.pick();if(id)await openFile(id)},'No se pudo abrir el selector de archivos')}
function setup(){return card(`<h2>Crear mi comercio</h2><p class="mu">Se creará un archivo en tu Google Drive. El stock es opcional: puedes cargarlo ahora o después.</p>${msg()}
<label>Nombre del comercio</label><input id="sn" placeholder="Ej.: Kiosco Don Pepe">
<label>Tipo de comercio</label><select id="st">${TYPES.map(t=>`<option>${t}</option>`).join('')}</select>
<button class="p w" onclick="createShop()">Crear comercio</button><button class="w" style="margin-top:8px" onclick="S.setup=false;draw()">Volver</button>`)}
function createShop(){const n=$('#sn').value.trim(),t=$('#st').value;if(!n){S.msg='Escribe el nombre del comercio';return draw()}
  run(async()=>{const now=Date.now(),f=await Drive.createFile({shop:{main:{name:n,type:t,code:rnd(),owner:S.user.email,ownerName:S.user.name,ts:now,_u:now}}});await openFile(f.id);S.setup=false},'No se pudo crear el comercio en tu Drive')}
function joinView(){return card(`<h2>${esc(S.shop.name)}</h2><p class="mu">Ingresa el código que te dio el jefe y tu nombre.</p>${msg()}
<label>Código de acceso</label><input id="jc" autocapitalize="characters" placeholder="ABC123">
<label>Tu nombre</label><input id="jn" value="${esc(S.user.given||'')}" placeholder="Nombre">
<button class="p w" onclick="join()">Entrar</button><button class="w" style="margin-top:8px" onclick="leave()">Elegir otro comercio</button>`)}
async function join(){const c=$('#jc').value.trim().toUpperCase(),n=$('#jn').value.trim();
  if(!n||c!==S.shop.code){S.msg=!n?'Escribe tu nombre':'Código incorrecto';return draw()}
  if(cnt('empleado')>=LIM.empleado){S.msg='Se alcanzó el máximo de 100 empleados';return draw()}
  try{await Drive.db.doc('staff/'+S.user.id).set({name:n,email:S.user.email,role:'empleado',ts:Date.now()});S.msg=''}catch(e){S.msg='No se pudo ingresar'}draw()}

/* ---------- ventas ---------- */
function subtotalCart(){
  const prodTot=Object.entries(S.cart).reduce((a,[id,q])=>{const i=S.items.find(x=>x.id===id);return a+(i&&i.kind!=='servicio'?i.price*q:0)},0);
  const svcTot=S.sl.reduce((a,x)=>a+x.p,0);
  return prodTot+svcTot;
}
function finalTotal(){
  const sub=subtotalCart();
  const pct=S.discOn?Math.min(100,Math.max(0,parseFloat(S.discPct)||0)):0;
  return Math.max(0,sub*(1-pct/100));
}
function ventas(){
  const m=me(),mine=S.sales.filter(x=>x.seller===m.name&&x.ts>=start('dia',todayStr()));
  const prods=S.items.filter(i=>i.kind!=='servicio');
  const svcs=S.items.filter(i=>i.kind==='servicio');
  const q=S.q.trim().toLowerCase();
  const filteredProds=q?prods.filter(i=>i.name.toLowerCase().includes(q)):prods;
  const sub=subtotalCart(),tot=finalTotal();

  const selSvc=svcs.find(x=>x.id===S.svcId)||svcs[0];
  const defPrice=selSvc&&selSvc.price?selSvc.price:'';
  const defCost=selSvc&&selSvc.cost?selSvc.cost:'';

  return `
  <div class="card">
    <h3 style="margin:0 0 8px">Venta · Productos cargados</h3>
    <label>Buscar producto por nombre</label>
    <input id="q" value="${esc(S.q)}" oninput="S.q=this.value;refreshProdSelect()" placeholder="Ej.: Gaseosa, Pan…">
    <label>Seleccionar producto</label>
    <div style="display:flex;gap:8px;align-items:center">
      <select id="prodSel" style="margin:0;flex:1">${filteredProds.length?filteredProds.map(i=>`<option value="${i.id}">${esc(i.name)} (${money(i.price)}${typeof i.qty==='number'?', stock '+i.qty:''})</option>`).join(''):'<option value="">Sin productos cargados</option>'}</select>
      <button class="p" onclick="addSelectedProd()">+ Agregar</button>
    </div>
    <div id="cartRows" style="margin-top:8px">${cartRows()}</div>
  </div>

  <div class="card">
    <h3 style="margin:0 0 8px">Venta · Servicio</h3>
    ${svcs.length?`
      <label>Servicio</label>
      <select id="svcSel" onchange="S.svcId=this.value;draw()">
        ${svcs.map(i=>`<option value="${i.id}" ${selSvc&&selSvc.id===i.id?'selected':''}>${esc(i.name)}</option>`).join('')}
      </select>
      <div class="grid">
        <div><label>Costo (materiales/repuestos)</label><input id="sc" type="number" inputmode="decimal" value="${defCost}" placeholder="0"></div>
        <div><label>Precio final (al cliente)</label><input id="sp" type="number" inputmode="decimal" value="${defPrice}" placeholder="0"></div>
      </div>
      <button class="w" onclick="addSvcUnified()">Agregar servicio a la venta</button>
    `:`<p class="mu">No hay servicios cargados. Puedes agregar uno en Stock o ingresar el monto directo abajo.</p>`}
    ${S.sl.map((x,k)=>`<div class="row"><span>${esc(x.n)}<br><small>Servicio · costo ${money(x.c)}</small></span><span><b>${money(x.p)}</b> <button class="d sm" onclick="S.sl.splice(${k},1);draw()">✕</button></span></div>`).join('')}
  </div>

  <div class="card">
    <h3 style="margin:0 0 8px">Total</h3>
    <div class="row"><span>Subtotal</span><b>${money(sub)}</b></div>
    <label class="chk"><input type="checkbox" ${S.discOn?'checked':''} onchange="S.discOn=this.checked;draw()"> Aplicar descuento (%)</label>
    ${S.discOn?`<label>Porcentaje de descuento (0–100)</label><input id="dp" type="number" inputmode="decimal" min="0" max="100" value="${esc(S.discPct)}" oninput="S.discPct=this.value;refreshTotal()">`:''}
    <div class="row"><span>Total a cobrar</span><b id="totView" class="big">${money(tot)}</b></div>
    <label>Monto manual (opcional; si lo dejas vacío se usa el total)</label>
    <input id="amt" type="number" inputmode="decimal" placeholder="${Math.round(tot)||'0'}">
    <label>Medio de pago</label>
    <div class="chips">${PAY.map(p=>`<button class="${S.pay===p?'on':''}" onclick="S.pay='${p}';draw()">${p}</button>`).join('')}</div>
    <button class="p w" onclick="sell()">Registrar venta</button>
  </div>

  <div class="card"><b>Mis ventas de hoy</b> <small>(${mine.length})</small><div class="big">${money(mine.reduce((a,x)=>a+x.amount,0))}</div>${grp(mine)}</div>`;
}

function cartRows(){
  const entries=Object.entries(S.cart).filter(([,q])=>q>0);
  if(!entries.length)return '<p class="mu" style="margin:6px 0 0">Sin productos agregados en esta venta.</p>';
  return entries.map(([id,q])=>{
    const i=S.items.find(x=>x.id===id);if(!i)return '';
    return `<div class="row"><span>${esc(i.name)}<br><small>${money(i.price)} c/u</small></span><span class="qty"><button onclick="addc('${id}',-1)">−</button><b>${q}</b><button onclick="addc('${id}',1)">+</button></span></div>`;
  }).join('');
}
function refreshProdSelect(){
  const sel=$('#prodSel');if(!sel)return;
  const q=S.q.trim().toLowerCase();
  const prods=S.items.filter(i=>i.kind!=='servicio'&&(!q||i.name.toLowerCase().includes(q)));
  sel.innerHTML=prods.length?prods.map(i=>`<option value="${i.id}">${esc(i.name)} (${money(i.price)}${typeof i.qty==='number'?', stock '+i.qty:''})</option>`).join(''):'<option value="">Sin coincidencias</option>';
}
function refreshTotal(){
  const el=$('#totView');if(el)el.textContent=money(finalTotal());
}
function addSelectedProd(){
  const id=$('#prodSel')?.value;if(!id)return;
  S.cart[id]=(S.cart[id]||0)+1;draw();
}
function addSvcUnified(){
  const svcs=S.items.filter(x=>x.kind==='servicio');
  const id=$('#svcSel')?.value||S.svcId||(svcs[0]&&svcs[0].id);
  const i=S.items.find(x=>x.id===id);
  const p=parseFloat($('#sp')?.value),c=parseFloat($('#sc')?.value)||0;
  if(!i){S.msg='Selecciona un servicio';return draw()}
  if(isNaN(p)||p<0){S.msg='Ingresa el precio final del servicio';return draw()}
  S.sl.push({id:i.id,n:i.name,c,p});S.msg='';draw();
}
function addc(id,d){S.cart[id]=Math.max(0,(S.cart[id]||0)+d);if(!S.cart[id])delete S.cart[id];draw()}

async function sell(){
  const its=Object.keys(S.cart).filter(k=>S.cart[k]>0).map(id=>{
    const i=S.items.find(x=>x.id===id);
    return i&&{id,n:i.name,q:S.cart[id],p:i.price,c:i.cost||0,k:i.kind};
  }).filter(Boolean);
  its.push(...S.sl.map(x=>({id:x.id,n:x.n,q:1,p:x.p,c:x.c,k:'servicio'})));
  const sub=its.reduce((a,i)=>a+i.p*i.q,0);
  const pct=S.discOn?Math.min(100,Math.max(0,parseFloat(S.discPct)||0)):0;
  const calcTot=Math.max(0,sub*(1-pct/100));
  const man=parseFloat($('#amt')?.value);
  const amount=!(man>0)?calcTot:man;
  if(!amount&&!its.length){S.msg='Ingresa un monto o elige productos/servicios';return draw()}
  const m=me(),cost=its.reduce((a,i)=>a+i.c*i.q,0);
  try{
    await Drive.db.collection('sales').add({
      ts:Date.now(),items:its,subtotal:sub,discountPct:pct,amount,cost,
      pay:S.pay,seller:m.name,role:m.role
    });
    for(const i of its){
      const it=S.items.find(x=>x.id===i.id);
      if(it&&it.kind==='producto'&&typeof it.qty==='number'){
        await Drive.db.doc('items/'+i.id).update({qty:Math.max(0,it.qty-i.q)});
      }
    }
    S.cart={};S.sl=[];S.discOn=false;S.discPct=0;S.msg='Venta registrada ✔';
  }catch(e){S.msg='No se pudo guardar la venta'}
  draw();
}

/* ---------- stock ---------- */
function stock(){
  if(S.edit!==null){
    const i=S.items.find(x=>x.id===S.edit)||{kind:svc()&&S.shop.type!=='Otro'?'servicio':'producto'};
    const sv=(S.fk||i.kind)==='servicio';
    return `<div class="card"><h3>${S.edit==='new'?'Agregar':'Editar'}</h3>
${svc()?`<label>Tipo</label><select id="fk" onchange="S.fk=this.value;this.blur();draw()"><option value="producto" ${sv?'':'selected'}>Producto</option><option value="servicio" ${sv?'selected':''}>Servicio (sin stock)</option></select>`:''}
<label>Nombre</label><input id="fn" value="${esc(i.name||'')}">
${sv?`
  <label>Costo estimado (opcional)</label><input id="scost" type="number" inputmode="decimal" value="${i.cost||''}" placeholder="Opcional">
  <label>Precio final estimado (opcional)</label><input id="sprice" type="number" inputmode="decimal" value="${i.price||''}" placeholder="Opcional">
  <p class="mu">Si los dejas vacíos, se pedirán al momento de vender.</p>
`:`
  <label>Precio de venta</label><input id="fp" type="number" inputmode="decimal" value="${i.price??''}">
  <label>Cantidad en stock (opcional)</label><input id="fq" type="number" inputmode="numeric" value="${i.qty??''}">
`}
<div class="grid"><button onclick="S.edit=null;draw()">Cancelar</button><button class="p" onclick="saveItem()">Guardar</button></div></div>`;
  }
  return `<button class="p w" onclick="ed('new')">+ Agregar ${svc()?'producto o servicio':'producto'}</button>
  <div class="card" style="margin-top:12px">${
    S.items.map(i=>`<div class="row"><span>${esc(i.name)}<br><small>${
      i.kind==='servicio'
        ?`Servicio · costo ${i.cost?money(i.cost):'al vender'} · precio ${i.price?money(i.price):'al vender'}`
        :`${money(i.price)}${typeof i.qty==='number'?' · stock '+i.qty:''}`
    }</small></span><span class="actions"><button class="sm" onclick="ed('${i.id}')">Editar</button> <button class="d sm" onclick="delItem('${i.id}')">Quitar</button></span></div>`).join('')
    ||'<p class="mu">Stock vacío. Es opcional: agrega productos cuando quieras.</p>'
  }</div>`;
}
function ed(id){S.edit=id;S.fk=null;draw()}
async function saveItem(){
  const old=S.items.find(x=>x.id===S.edit);
  const kind=$('#fk')?$('#fk').value:(old?.kind||(svc()&&S.shop.type!=='Otro'?'servicio':'producto'));
  const n=$('#fn').value.trim();
  if(!n){S.msg='Completa el nombre';return draw()}
  let p=0,c=0;
  if(kind==='servicio'){
    const pv=parseFloat($('#sprice')?.value),cv=parseFloat($('#scost')?.value);
    p=!isNaN(pv)&&pv>=0?pv:0;
    c=!isNaN(cv)&&cv>=0?cv:0;
  }else{
    p=parseFloat($('#fp').value);
    if(isNaN(p)||p<0){S.msg='Completa el precio de venta';return draw()}
    c=old?.cost||0;
  }
  const d={name:n,price:p,kind,cost:c};
  if(kind==='producto'){const q=parseInt($('#fq')?.value);if(!isNaN(q))d.qty=q}
  try{
    await(S.edit==='new'?Drive.db.collection('items').doc():Drive.db.doc('items/'+S.edit)).set(d);
    S.edit=null;S.fk=null;S.msg='Guardado ✔';
  }catch(e){S.msg='No se pudo guardar'}
  draw();
}
async function delItem(id){try{await Drive.db.doc('items/'+id).delete()}catch(e){S.msg='No se pudo quitar'}draw()}

/* ---------- balance (solo jefe) ---------- */
function balance(){
  const from=start(S.per,S.refDate),to=endPeriod(S.per,S.refDate);
  const L=S.sales.filter(x=>x.ts>=from&&x.ts<=to).sort((a,b)=>b.ts-a.ts);
  const E=S.expenses.filter(x=>x.ts>=from&&x.ts<=to).sort((a,b)=>b.ts-a.ts);
  const t=L.reduce((a,x)=>a+x.amount,0);
  const c=L.reduce((a,x)=>a+(x.cost||0),0);
  const eg=E.reduce((a,x)=>a+(x.amount||0),0);
  const net=t-c-eg;

  const sellers=[...new Set([...S.staff.map(x=>x.name),...S.sales.map(x=>x.seller)].filter(Boolean))];
  const empSel=S.empFilter||sellers[0]||'';
  const[eFrom,eTo]=dayBounds(S.empDate);
  const empSales=S.sales.filter(x=>x.seller===empSel&&x.ts>=eFrom&&x.ts<=eTo).sort((a,b)=>a.ts-b.ts);

  const editModal=S.editSale?(()=>{
    const s=S.editSale;
    return `<div class="card" style="border-color:var(--ac)">
      <h3 style="margin:0 0 8px">Editar venta (${fmtDate(s.ts)} ${fmtTime(s.ts)})</h3>
      <label>Monto</label><input id="esAmt" type="number" inputmode="decimal" value="${s.amount}">
      <label>Costo</label><input id="esCost" type="number" inputmode="decimal" value="${s.cost||0}">
      <label>Medio de pago</label><select id="esPay">${PAY.map(p=>`<option ${s.pay===p?'selected':''}>${p}</option>`).join('')}</select>
      <label>Vendedor</label><input id="esSeller" value="${esc(s.seller||'')}">
      <div class="grid"><button onclick="S.editSale=null;draw()">Cancelar</button><button class="p" onclick="saveSaleEdit()">Guardar cambios</button></div>
    </div>`;
  })():'';

  return `
  <div class="card">
    <div class="chips">
      ${[['dia','Día'],['semana','Semana'],['mes','Mes']].map(p=>`<button class="${S.per===p[0]?'on':''}" onclick="S.per='${p[0]}';draw()">${p[1]}</button>`).join('')}
    </div>
    <label>Fecha de referencia (revisa días anteriores)</label>
    <input type="date" value="${esc(S.refDate)}" onchange="S.refDate=this.value||todayStr();S.empDate=S.refDate;draw()">
  </div>

  <div class="grid">
    <div class="card"><small>Ventas</small><div class="big">${money(t)}</div><small>${L.length} operaciones</small></div>
    <div class="card"><small>Egresos</small><div class="big" style="color:var(--bad)">${money(eg)}</div><small>${E.length} registros</small></div>
  </div>
  <div class="card"><small>Ganancia neta estimada (ventas − costos − egresos)</small><div class="big" style="color:${net>=0?'var(--ok)':'var(--bad)'}">${money(net)}</div><small>Costos de venta: ${money(c)}</small></div>

  <div class="card"><b>Por medio de pago</b>${grp(L)}</div>

  <div class="card">
    <h3 style="margin:0 0 8px">Registrar egreso de dinero</h3>
    <p class="mu">Compra de mercadería, insumos, retiros de caja, etc.</p>
    <label>Detalle / motivo</label><input id="exNote" placeholder="Ej.: Reposición de bebidas, retiro de caja">
    <div class="grid">
      <div><label>Monto</label><input id="exAmt" type="number" inputmode="decimal" placeholder="0"></div>
      <div><label>Medio</label><select id="exPay">${PAY.map(p=>`<option>${p}</option>`).join('')}</select></div>
    </div>
    <button class="p w" onclick="addExpense()">Guardar egreso</button>
    <div style="margin-top:10px">${E.map(x=>`<div class="row"><span>${esc(x.note||'Egreso')}<br><small>${fmtDate(x.ts)} ${fmtTime(x.ts)} · ${esc(x.pay||'')}</small></span><span><b>${money(x.amount)}</b> <button class="d sm" onclick="delExpense('${x.id}')">✕</button></span></div>`).join('')||'<p class="mu">Sin egresos en el período.</p>'}</div>
  </div>

  ${editModal}

  <div class="card">
    <h3 style="margin:0 0 8px">Ventas individuales</h3>
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>Fecha y hora</th><th>Monto</th><th>Vendedor</th><th>Acciones</th></tr></thead>
        <tbody>${L.length?L.map(x=>`<tr>
          <td>${fmtDate(x.ts)}<br><small>${fmtTime(x.ts)}</small></td>
          <td><b>${money(x.amount)}</b><br><small>${esc(x.pay||'')}</small></td>
          <td>${esc(x.seller||'')}</td>
          <td class="actions">
            <button class="sm" onclick="startEditSale('${x.id}')">Editar</button>
            <button class="d sm" onclick="delSale('${x.id}')">Eliminar</button>
          </td>
        </tr>`).join(''):'<tr><td colspan="4" class="mu">Sin ventas en el período.</td></tr>'}</tbody>
      </table>
    </div>
  </div>

  <div class="card">
    <h3 style="margin:0 0 8px">Ventas por empleado (por fecha y hora)</h3>
    <div class="grid">
      <div><label>Empleado</label><select onchange="S.empFilter=this.value;draw()">${sellers.map(s=>`<option value="${esc(s)}" ${s===empSel?'selected':''}>${esc(s)}</option>`).join('')}</select></div>
      <div><label>Fecha</label><input type="date" value="${esc(S.empDate)}" onchange="S.empDate=this.value||todayStr();draw()"></div>
    </div>
    <div class="row"><span>Total del día</span><b>${money(empSales.reduce((a,x)=>a+x.amount,0))}</b></div>
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>Hora</th><th>Detalle</th><th>Pago</th><th>Monto</th></tr></thead>
        <tbody>${empSales.length?empSales.map(x=>`<tr>
          <td>${fmtTime(x.ts)}</td>
          <td>${esc((x.items||[]).map(i=>`${i.n} x${i.q}`).join(', ')||'Venta directa')}</td>
          <td>${esc(x.pay||'')}</td>
          <td><b>${money(x.amount)}</b></td>
        </tr>`).join(''):'<tr><td colspan="4" class="mu">Sin ventas para ese empleado en la fecha.</td></tr>'}</tbody>
      </table>
    </div>
  </div>`;
}

function startEditSale(id){const s=S.sales.find(x=>x.id===id);if(s){S.editSale={...s};draw()}}
async function saveSaleEdit(){
  const s=S.editSale;if(!s)return;
  const amt=parseFloat($('#esAmt').value),cost=parseFloat($('#esCost').value)||0;
  const pay=$('#esPay').value,seller=$('#esSeller').value.trim()||s.seller;
  if(isNaN(amt)||amt<0){S.msg='Ingresa un monto válido';return draw()}
  try{
    await Drive.db.doc('sales/'+s.id).update({amount:amt,cost,pay,seller});
    S.editSale=null;S.msg='Venta actualizada ✔';
  }catch(e){S.msg='No se pudo actualizar la venta'}
  draw();
}
async function delSale(id){
  const s=S.sales.find(x=>x.id===id);
  try{
    if(s&&Array.isArray(s.items)){
      for(const i of s.items){
        const it=S.items.find(x=>x.id===i.id);
        if(it&&it.kind==='producto'&&typeof it.qty==='number'){
          await Drive.db.doc('items/'+i.id).update({qty:it.qty+(i.q||0)});
        }
      }
    }
    await Drive.db.doc('sales/'+id).delete();
    S.msg='Venta eliminada ✔';
  }catch(e){S.msg='No se pudo eliminar la venta'}
  draw();
}
async function addExpense(){
  const note=$('#exNote').value.trim(),amt=parseFloat($('#exAmt').value),pay=$('#exPay').value;
  if(isNaN(amt)||amt<=0){S.msg='Ingresa un monto de egreso válido';return draw()}
  try{
    await Drive.db.collection('expenses').add({ts:Date.now(),note:note||'Egreso',amount:amt,pay,by:me().name});
    S.msg='Egreso registrado ✔';
  }catch(e){S.msg='No se pudo guardar el egreso'}
  draw();
}
async function delExpense(id){try{await Drive.db.doc('expenses/'+id).delete()}catch(e){S.msg='No se pudo eliminar'}draw()}

/* ---------- equipo ---------- */
function equipo(){
  return `<div class="card"><b>Código de acceso del equipo</b><p class="mu">Cada persona inicia sesión con Google, elige el archivo compartido y escribe este código y su nombre.</p><div class="code">${esc(S.shop.code)}</div>
<button class="w" onclick="newCode()">Generar código nuevo</button></div>
<div class="card"><b>Invitar a una persona</b><p class="mu">Escribe su correo de Google: se le compartirá el comercio de tu Drive.</p><input id="inv" type="email" placeholder="correo@gmail.com"><button class="p w" onclick="invite()">Invitar</button></div>
<div class="card"><b>Personal (${S.staff.length})</b> <small>Jefes ${cnt('jefe')+1}/2 · Supervisores ${cnt('supervisor')}/10 · Empleados ${cnt('empleado')}/100</small>${S.staff.map(x=>`<div class="row"><span>${esc(x.name)}<br><small>${esc(x.email||'')}</small></span><span class="actions"><select onchange="setRole('${x.id}',this.value);this.blur()" style="width:auto;margin:0">${['empleado','supervisor','jefe'].map(r=>`<option value="${r}" ${x.role===r?'selected':''}>${r}</option>`).join('')}</select> <button class="d sm" onclick="rm('${x.id}')">Quitar</button></span></div>`).join('')||'<p class="mu">Aún no hay personal vinculado.</p>'}</div>`}
async function newCode(){try{await Drive.db.doc('shop/main').update({code:rnd()})}catch(e){S.msg='No se pudo cambiar el código'}draw()}
async function invite(){const e=$('#inv').value.trim().toLowerCase();if(!/^\S+@\S+\.\S+$/.test(e)){S.msg='Escribe un correo válido';return draw()}
  try{await Drive.share(e);S.msg='Invitación enviada a '+e}catch(x){S.msg='No se pudo invitar. Solo el dueño puede compartir el archivo.'}draw()}
async function setRole(id,r){const cur=S.staff.find(x=>x.id===id);if(!cur||cur.role===r)return draw();
  if(cnt(r)>=LIM[r]-(r==='jefe'?1:0)){S.msg=r==='jefe'?'Máximo 2 jefes por comercio':r==='supervisor'?'Máximo 10 supervisores por comercio':'Máximo 100 empleados por comercio';return draw()}
  try{await Drive.db.doc('staff/'+id).update({role:r});S.msg=''}catch(e){S.msg='No se pudo cambiar el rol'}draw()}
async function rm(id){const x=S.staff.find(s=>s.id===id);
  try{await Drive.db.doc('staff/'+id).delete();if(x&&x.email)await Drive.revoke(x.email).catch(()=>{S.msg='Se quitó de la lista, pero no se pudo retirar el acceso en Drive.'})}catch(e){S.msg='No se pudo quitar'}draw()}