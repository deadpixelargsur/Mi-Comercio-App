/* Mi Comercio · interfaz */
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'$ '+Math.round(n||0).toLocaleString('es-AR');
const PAY=['Efectivo','Tarjeta','Transferencia','Billetera virtual'];
const TYPES=['Kiosco','Vendedor de alimentos','Prestador de servicios','Venta de frutas y vegetales','Minimarket','Otro'];
const LIM={jefe:2,supervisor:10,empleado:100};
const S={boot:false,user:null,open:false,loading:false,setup:false,shop:undefined,ready:false,items:[],sales:[],staff:[],
  tab:'ventas',per:'dia',cart:{},sl:[],sf:null,pay:'Efectivo',q:'',edit:null,fk:null,msg:'',sync:''};
let pending=false,unsubs=[];
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}}};
const cnt=r=>S.staff.filter(x=>x.role===r).length;
const isBoss=()=>!!(S.shop&&S.user&&S.shop.owner===S.user.email);
const me=()=>{
  if(!S.shop||!S.user)return null;
  if(isBoss())return{role:'jefe',name:S.user.given||S.user.name||'Jefe'};
  const m=S.staff.find(x=>x.id===S.user.id);return m?{role:m.role,name:m.name,id:m.id}:null};
const svc=()=>S.shop&&['Prestador de servicios','Otro'].includes(S.shop.type);
const rnd=()=>Array.from({length:6},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random()*32|0]).join('');
const start=p=>{const d=new Date();d.setHours(0,0,0,0);if(p==='semana')d.setDate(d.getDate()-((d.getDay()+6)%7));if(p==='mes')d.setDate(1);return d.getTime()};
const card=h=>`<main><div class="card">${h}</div></main>`;
const msg=()=>S.msg?`<div class="msg">${esc(S.msg)}</div>`:'';
const grp=L=>{const o={};L.forEach(x=>o[x.pay]=(o[x.pay]||0)+x.amount);return Object.entries(o).map(([a,b])=>`<div class="row"><span>${esc(a)}</span><b>${money(b)}</b></div>`).join('')||'<p class="mu">Sin ventas todavía</p>'};

/* ---------- arranque ---------- */
(async()=>{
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
  unsubs=[d.doc('shop/main').onSnapshot(s=>{S.shop=s.exists?s.data():null;S.ready=true;draw()}),
    ...['items','sales','staff'].map(c=>d.collection(c).onSnapshot(s=>{S[c]=s.docs.map(x=>({id:x.id,...x.data()}));draw()}))];
  if(S.shop===null){leave();throw new Error('archivo no válido')}}

/* ---------- vistas ---------- */
function view(){
  if(S.nocfg)return card('<h2>Falta configurar Google</h2><p class="mu">Completa CLIENT_ID, API_KEY y APP_ID en el archivo config.js (ver README).</p>');
  if(!S.boot||S.loading)return card('Cargando…');
  if(!S.user)return card(`<h2>Mi comercio</h2><p class="mu">Ventas, stock, equipo y balances. Tus datos se guardan en tu propio Google Drive.</p>${msg()}<button class="p w" onclick="signIn()">Iniciar sesión con Google</button>`);
  if(!S.open)return S.setup?setup():choose();
  if(!S.ready)return card('Cargando…');
  if(S.shop===null||S.shop===undefined)return card('Cargando…');
  const m=me();if(!m)return joinView();
  const tabs=[['ventas','Ventas']];
  if(m.role!=='empleado')tabs.push(['stock','Stock']);
  if(m.role==='jefe')tabs.push(['balance','Balance'],['equipo','Equipo']);
  if(!tabs.find(t=>t[0]===S.tab))S.tab='ventas';
  const body={ventas,stock,balance,equipo}[S.tab]();
  return `<header><div><b>${esc(S.shop.name)}</b><small>${esc(S.shop.type)} · <span id="sync" onclick="Drive.reconnect().then(()=>Drive.pull(true)).catch(()=>{})">${esc(S.sync)}</span></small></div><span class="badge">${m.role}</span><button onclick="logout()">Salir</button></header>
  <main>${msg()}${body}</main>
  <nav>${tabs.map(t=>`<button class="${S.tab===t[0]?'on':''}" onclick="go('${t[0]}')">${t[1]}</button>`).join('')}</nav>`;
}
function go(t){S.fk=null;S.tab=t;S.msg='';S.edit=null;draw()}

/* ---------- sesión ---------- */
async function signIn(){S.msg='';try{S.user=await Drive.signIn()}catch(e){S.msg='No se pudo iniciar sesión con Google'}draw()}
function signOut(){unsub();Drive.signOut();Object.assign(S,{user:null,open:false,setup:false,shop:undefined,ready:false,items:[],sales:[],staff:[],cart:{},sl:[],sf:null,tab:'ventas',msg:''});draw()}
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
function ventas(){const m=me(),mine=S.sales.filter(x=>x.seller===m.name&&x.ts>=start('dia'));
  const tot=Object.entries(S.cart).reduce((a,[id,q])=>{const i=S.items.find(x=>x.id===id);return a+(i&&i.kind!=='servicio'?i.price*q:0)},0)+S.sl.reduce((a,x)=>a+x.p,0);
  return `<div class="card"><label>Buscar producto o servicio</label><input id="q" value="${esc(S.q)}" oninput="S.q=this.value;list()" placeholder="Buscar…">
<div id="list">${rows()}</div></div>
${S.sf?sform():''}<div class="card">${S.sl.map((x,k)=>`<div class="row"><span>${esc(x.n)}<br><small>Servicio · costo ${money(x.c)}</small></span><span><b>${money(x.p)}</b> <button class="d" onclick="S.sl.splice(${k},1);draw()">✕</button></span></div>`).join('')}<div class="row"><span>Total</span><b>${money(tot)}</b></div>
<label>Monto de la venta (si lo dejas vacío se usa el total)</label><input id="amt" type="number" inputmode="decimal" placeholder="${tot||'0'}">
<label>Medio de pago</label><div class="chips">${PAY.map(p=>`<button class="${S.pay===p?'on':''}" onclick="S.pay='${p}';draw()">${p}</button>`).join('')}</div>
<button class="p w" onclick="sell()">Registrar venta</button></div>
<div class="card"><b>Mis ventas de hoy</b> <small>(${mine.length})</small><div class="big">${money(mine.reduce((a,x)=>a+x.amount,0))}</div>${grp(mine)}</div>`}
function rows(){const q=S.q.toLowerCase(),L=S.items.filter(i=>i.name.toLowerCase().includes(q));
  if(!S.items.length)return '<p class="mu">Todavía no hay productos cargados: ingresa solo el monto de la venta.</p>';
  return L.map(i=>i.kind==='servicio'?`<div class="row"><span>${esc(i.name)}<br><small>Servicio · el costo y el precio se ingresan al vender</small></span><button onclick="S.sf='${i.id}';draw()">Agregar</button></div>`:`<div class="row"><span>${esc(i.name)}<br><small>${money(i.price)}${typeof i.qty==='number'?' · stock '+i.qty:''}</small></span>
<span class="qty"><button onclick="addc('${i.id}',-1)">−</button><b>${S.cart[i.id]||0}</b><button onclick="addc('${i.id}',1)">+</button></span></div>`).join('')||'<p class="mu">Sin resultados</p>'}
function list(){const l=$('#list');if(l)l.innerHTML=rows()}
function sform(){const i=S.items.find(x=>x.id===S.sf);if(!i){S.sf=null;return ''}
  return `<div class="card"><b>${esc(i.name)}</b><label>Costo (repuestos, materiales, etc.)</label><input id="sc" type="number" inputmode="decimal" placeholder="0"><label>Precio final (cobrado al cliente)</label><input id="sp" type="number" inputmode="decimal"><div class="grid"><button onclick="S.sf=null;draw()">Cancelar</button><button class="p" onclick="addSvc()">Agregar a la venta</button></div></div>`}
function addSvc(){const i=S.items.find(x=>x.id===S.sf),p=parseFloat($('#sp').value),c=parseFloat($('#sc').value)||0;if(!i||isNaN(p)||p<0){S.msg='Ingresa el precio final del servicio';return draw()}S.sl.push({id:i.id,n:i.name,c,p});S.sf=null;S.msg='';draw()}
function addc(id,d){S.cart[id]=Math.max(0,(S.cart[id]||0)+d);draw()}
async function sell(){
  const its=Object.keys(S.cart).filter(k=>S.cart[k]>0).map(id=>{const i=S.items.find(x=>x.id===id);return i&&{id,n:i.name,q:S.cart[id],p:i.price,c:i.cost||0,k:i.kind}}).filter(Boolean);
  its.push(...S.sl.map(x=>({id:x.id,n:x.n,q:1,p:x.p,c:x.c,k:'servicio'})));
  const tot=its.reduce((a,i)=>a+i.p*i.q,0),man=parseFloat($('#amt')?.value),amount=!(man>0)?tot:man;
  if(!amount){S.msg='Ingresa un monto o elige productos';return draw()}
  const m=me(),cost=its.reduce((a,i)=>a+i.c*i.q,0);
  try{await Drive.db.collection('sales').add({ts:Date.now(),items:its,amount,cost,pay:S.pay,seller:m.name,role:m.role});
    for(const i of its){const it=S.items.find(x=>x.id===i.id);if(it&&it.kind==='producto'&&typeof it.qty==='number')await Drive.db.doc('items/'+i.id).update({qty:Math.max(0,it.qty-i.q)})}
    S.cart={};S.sl=[];S.msg='Venta registrada ✔'}catch(e){S.msg='No se pudo guardar la venta'}draw()}

/* ---------- stock ---------- */
function stock(){
  if(S.edit!==null){const i=S.items.find(x=>x.id===S.edit)||{kind:svc()&&S.shop.type!=='Otro'?'servicio':'producto'},sv=(S.fk||i.kind)==='servicio';
    return `<div class="card"><h3>${S.edit==='new'?'Agregar':'Editar'}</h3>
${svc()?`<label>Tipo</label><select id="fk" onchange="S.fk=this.value;this.blur();draw()"><option value="producto" ${sv?'':'selected'}>Producto</option><option value="servicio" ${sv?'selected':''}>Servicio (sin stock)</option></select>`:''}
<label>Nombre</label><input id="fn" value="${esc(i.name||'')}">
${sv?'<p class="mu">El costo y el precio final se piden cuando se realiza la venta.</p>':`<label>Precio de venta</label><input id="fp" type="number" inputmode="decimal" value="${i.price??''}">
<label>Cantidad en stock (opcional)</label><input id="fq" type="number" inputmode="numeric" value="${i.qty??''}">`}
<div class="grid"><button onclick="S.edit=null;draw()">Cancelar</button><button class="p" onclick="saveItem()">Guardar</button></div></div>`}
  return `<button class="p w" onclick="ed('new')">+ Agregar ${svc()?'producto o servicio':'producto'}</button><div class="card" style="margin-top:12px">${
  S.items.map(i=>`<div class="row"><span>${esc(i.name)}<br><small>${i.kind==='servicio'?'Servicio · costo y precio al vender':money(i.price)+(typeof i.qty==='number'?' · stock '+i.qty:'')}</small></span><span><button onclick="ed('${i.id}')">Editar</button> <button class="d" onclick="delItem('${i.id}')">Quitar</button></span></div>`).join('')||'<p class="mu">Stock vacío. Es opcional: agrega productos cuando quieras.</p>'}</div>`}
function ed(id){S.edit=id;S.fk=null;draw()}
async function saveItem(){
  const old=S.items.find(x=>x.id===S.edit),kind=$('#fk')?$('#fk').value:(old?.kind||(svc()&&S.shop.type!=='Otro'?'servicio':'producto')),n=$('#fn').value.trim(),p=kind==='servicio'?0:parseFloat($('#fp').value);
  if(!n||isNaN(p)){S.msg='Completa nombre y precio';return draw()}
  const d={name:n,price:p,kind,cost:old?.cost||0};
  if(kind==='producto'){const q=parseInt($('#fq')?.value);if(!isNaN(q))d.qty=q}
  try{await(S.edit==='new'?Drive.db.collection('items').doc():Drive.db.doc('items/'+S.edit)).set(d);S.edit=null;S.fk=null;S.msg='Guardado ✔'}catch(e){S.msg='No se pudo guardar'}draw()}
async function delItem(id){try{await Drive.db.doc('items/'+id).delete()}catch(e){S.msg='No se pudo quitar'}draw()}

/* ---------- balance ---------- */
function balance(){const L=S.sales.filter(x=>x.ts>=start(S.per)),t=L.reduce((a,x)=>a+x.amount,0),c=L.reduce((a,x)=>a+(x.cost||0),0),by={};
  L.forEach(x=>by[x.seller]=(by[x.seller]||0)+x.amount);
  return `<div class="chips">${[['dia','Día'],['semana','Semana'],['mes','Mes']].map(p=>`<button class="${S.per===p[0]?'on':''}" onclick="S.per='${p[0]}';draw()">${p[1]}</button>`).join('')}</div>
<div class="grid"><div class="card"><small>Ventas</small><div class="big">${money(t)}</div><small>${L.length} operaciones</small></div>
<div class="card"><small>Ganancia estimada</small><div class="big" style="color:var(--ok)">${money(t-c)}</div><small>Costos ${money(c)}</small></div></div>
<div class="card"><b>Por medio de pago</b>${grp(L)}</div>
<div class="card"><b>Por vendedor</b>${Object.entries(by).map(([a,b])=>`<div class="row"><span>${esc(a)}</span><b>${money(b)}</b></div>`).join('')||'<p class="mu">Sin ventas</p>'}</div>`}

/* ---------- equipo ---------- */
function equipo(){
  return `<div class="card"><b>Código de acceso del equipo</b><p class="mu">Cada persona inicia sesión con Google, elige el archivo compartido y escribe este código y su nombre.</p><div class="code">${esc(S.shop.code)}</div>
<button class="w" onclick="newCode()">Generar código nuevo</button></div>
<div class="card"><b>Invitar a una persona</b><p class="mu">Escribe su correo de Google: se le compartirá el comercio de tu Drive.</p><input id="inv" type="email" placeholder="correo@gmail.com"><button class="p w" onclick="invite()">Invitar</button></div>
<div class="card"><b>Personal (${S.staff.length})</b> <small>Jefes ${cnt('jefe')+1}/2 · Supervisores ${cnt('supervisor')}/10 · Empleados ${cnt('empleado')}/100</small>${S.staff.map(x=>`<div class="row"><span>${esc(x.name)}<br><small>${esc(x.email||'')}</small></span><span><select onchange="setRole('${x.id}',this.value);this.blur()" style="width:auto;margin:0">${['empleado','supervisor','jefe'].map(r=>`<option value="${r}" ${x.role===r?'selected':''}>${r}</option>`).join('')}</select> <button class="d" onclick="rm('${x.id}')">Quitar</button></span></div>`).join('')||'<p class="mu">Aún no hay personal vinculado.</p>'}</div>`}
async function newCode(){try{await Drive.db.doc('shop/main').update({code:rnd()})}catch(e){S.msg='No se pudo cambiar el código'}draw()}
async function invite(){const e=$('#inv').value.trim().toLowerCase();if(!/^\S+@\S+\.\S+$/.test(e)){S.msg='Escribe un correo válido';return draw()}
  try{await Drive.share(e);S.msg='Invitación enviada a '+e}catch(x){S.msg='No se pudo invitar. Solo el dueño puede compartir el archivo.'}draw()}
async function setRole(id,r){const cur=S.staff.find(x=>x.id===id);if(!cur||cur.role===r)return draw();
  if(cnt(r)>=LIM[r]-(r==='jefe'?1:0)){S.msg=r==='jefe'?'Máximo 2 jefes por comercio':r==='supervisor'?'Máximo 10 supervisores por comercio':'Máximo 100 empleados por comercio';return draw()}
  try{await Drive.db.doc('staff/'+id).update({role:r});S.msg=''}catch(e){S.msg='No se pudo cambiar el rol'}draw()}
async function rm(id){const x=S.staff.find(s=>s.id===id);
  try{await Drive.db.doc('staff/'+id).delete();if(x&&x.email)await Drive.revoke(x.email).catch(()=>{S.msg='Se quitó de la lista, pero no se pudo retirar el acceso en Drive.'})}catch(e){S.msg='No se pudo quitar'}draw()}
