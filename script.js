"use strict";

const STORAGE_KEY = "tasquesCasaApp_v2";
const TASKS = [
  {id:"bed",name:"Fer el llit",points:10,group:"Matí",start:"06:00",end:"09:00"},
  {id:"breakfast",name:"Recollir l'esmorzar",points:10,group:"Matí",start:"06:00",end:"09:00"},
  {id:"dishwasher",name:"Carregar o descarregar el rentavaixelles",points:20,group:"Migdia",start:"13:00",end:"15:00"},
  {id:"tableNoon",name:"Parar o desparar taula i posar els plats al rentavaixelles",points:15,group:"Migdia",start:"13:00",end:"15:00"},
  {id:"study",name:"Fer els deures o estudiar",points:30,group:"Tarda",start:"16:00",end:"18:30"},
  {id:"backpack",name:"Preparar la motxilla per a l'endemà",points:10,group:"Tarda",start:"16:00",end:"18:30"},
  {id:"clothes",name:"Endreçar la roba de l'habitació",points:15,group:"Tarda",start:"16:00",end:"18:30"},
  {id:"shower",name:"Dutxar-se i endreçar el lavabo",points:10,group:"Vespre",start:"19:00",end:"22:00"},
  {id:"dinner",name:"Fer el sopar",points:25,group:"Vespre",start:"19:00",end:"22:00"},
  {id:"kitchen",name:"Ajudar a la cuina (parar taula, ajudar a cuinar...)",points:10,group:"Vespre",start:"19:00",end:"22:00"},
  {id:"tableDinner",name:"Desparar taula i posar els plats al rentavaixelles",points:15,group:"Vespre",start:"19:00",end:"22:00"},
  {id:"hygiene",name:"Higiene personal",points:10,group:"Vespre",start:"19:00",end:"22:00"},
  {id:"sweep",name:"Escombrar i treure la pols d'una habitació",points:50,group:"Extres de cap de setmana",weekendOnly:true},
  {id:"vacuum",name:"Passar l'aspirador a tota la casa",points:50,group:"Extres de cap de setmana",weekendOnly:true},
  {id:"bathroom",name:"Netejar un lavabo",points:50,group:"Extres de cap de setmana",weekendOnly:true}
];

const REWARDS = {
  ps30:{name:"30 minuts de PlayStation (entre setmana)",cost:500,emoji:"🎮",limit:"weekly"},
  ps60:{name:"1 hora de PlayStation",cost:400,emoji:"🕹️"},
  ps180:{name:"3 hores de PlayStation",cost:800,emoji:"🎮"},
  product25:{name:"Producte de 25 €",cost:2000,emoji:"🎁",limit:"monthly"}
};

function freshState(){return {points:0,completed:{},transactions:[],theme:"light",redeemed:{}};}
let state;
try { state = {...freshState(), ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}")}; }
catch { state = freshState(); }
state.completed ||= {}; state.transactions ||= []; state.redeemed ||= {};

const $ = id => document.getElementById(id);
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}
function dateKey(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
function isWeekend(d=new Date()){return d.getDay()===0 || d.getDay()===6;}
function timeMinutes(d=new Date()){return d.getHours()*60+d.getMinutes();}
function toMinutes(t){const [h,m]=t.split(":").map(Number);return h*60+m;}
function inWindow(task,d=new Date()){const now=timeMinutes(d);return now>=toMinutes(task.start) && now<toMinutes(task.end);}
function dateLabel(d=new Date()){return new Intl.DateTimeFormat("ca-ES",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(d);}
function weekKey(d=new Date()){
  const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());
  const day=(x.getDay()+6)%7; x.setDate(x.getDate()-day);
  return dateKey(x);
}
function monthKey(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;}
function todayCompleted(){return state.completed[dateKey()] || [];}
function canDo(task,d=new Date()){
  if(todayCompleted().includes(task.id))return {ok:false,reason:"Ja completada avui"};
  if(task.weekendOnly && !isWeekend(d))return {ok:false,reason:"Només els caps de setmana"};
  if(!isWeekend(d) && !task.weekendOnly && !inWindow(task,d))return {ok:false,reason:`Disponible de ${task.start} a ${task.end}`};
  return {ok:true,reason:isWeekend(d)?"Disponible tot el dia":`Fins a les ${task.end}`};
}
function addTransaction(description,amount,type,emoji,date=new Date()){
  state.transactions.unshift({id:Date.now()+Math.random(),description,amount,type,emoji,date:date.toISOString()});
}
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600);}

function render(){
  const d=new Date(), weekend=isWeekend(d), done=todayCompleted();
  $("pointsBalance").textContent=state.points.toLocaleString("ca-ES");
  const visibleTasks=weekend?TASKS:TASKS.filter(t=>!t.weekendOnly);
  $("tasksProgress").textContent=`${done.filter(id=>visibleTasks.some(t=>t.id===id)).length}/${visibleTasks.length}`;
  $("progressCaption").textContent=weekend?"Tasques disponibles avui":"Tasques del dia";
  $("todayLabel").textContent=dateLabel(d);
  $("dayBadge").textContent=weekend?"Cap de setmana":"Entre setmana";
  $("timeNotice").textContent=weekend
    ?"Avui pots fer totes les tasques en qualsevol moment. Cada tasca es pot completar una vegada."
    :"Les tasques només es poden completar dins del seu horari. Cada tasca es pot completar una vegada al dia.";
  renderTasks(visibleTasks,d);
  renderShop();
  renderHistory();
  $("themeToggle").textContent=state.theme==="dark"?"☀️":"🌙";
  document.body.classList.toggle("dark",state.theme==="dark");
}
function renderTasks(tasks,d){
  const groups=[...new Set(tasks.map(t=>t.group))];
  $("taskGroups").innerHTML=groups.map(group=>{
    const list=tasks.filter(t=>t.group===group);
    const time=list[0].weekendOnly?"Tot el dia":`${list[0].start}–${list[0].end}`;
    return `<section class="group"><h3 class="group-title">${group}<span>${time}</span></h3>${list.map(task=>{
      const done=todayCompleted().includes(task.id), access=canDo(task,d);
      return `<article class="task-card ${done?"done":""}">
        <div class="task-main"><div class="task-name">${escapeHTML(task.name)}</div><div class="task-meta">${done?"Completada avui":access.reason}</div></div>
        <span class="task-points">+${task.points} pts</span>
        <button class="complete-button" data-task="${task.id}" ${!access.ok?"disabled":""}>${done?"Feta ✓":"Completar"}</button>
      </article>`;
    }).join("")}</section>`;
  }).join("");
  document.querySelectorAll("[data-task]").forEach(btn=>btn.addEventListener("click",()=>completeTask(btn.dataset.task)));
}
function renderShop(){
  document.querySelectorAll("[data-reward]").forEach(btn=>{
    const reward=REWARDS[btn.dataset.reward], d=new Date();
    let allowed=true, reason="";
    if(reward.limit==="weekly" && isWeekend(d)){allowed=false;reason="Només entre setmana";}
    if(reward.limit==="weekly" && state.redeemed[`ps30:${weekKey(d)}`]){allowed=false;reason="Ja bescanviat aquesta setmana";}
    if(reward.limit==="monthly" && state.redeemed[`product25:${monthKey(d)}`]){allowed=false;reason="Ja comprat aquest mes";}
    if(state.points<reward.cost){allowed=false;reason="Et falten punts";}
    btn.disabled=!allowed;btn.textContent=allowed?"Bescanvia":reason;
  });
}
function renderHistory(){
  const list=$("historyList");
  if(!state.transactions.length){list.innerHTML='<div class="empty">Encara no hi ha moviments. Completa una tasca per començar a guanyar punts!</div>';return;}
  list.innerHTML=state.transactions.slice(0,150).map(tx=>{
    const spend=tx.type==="spend", d=new Date(tx.date);
    const date=new Intl.DateTimeFormat("ca-ES",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"}).format(d);
    return `<article class="history-item ${spend?"spend":""}"><div class="history-symbol">${tx.emoji}</div><div class="history-description">${escapeHTML(tx.description)}<div class="history-date">${date}</div></div><div class="history-amount">${spend?"−":"+"}${tx.amount.toLocaleString("ca-ES")} pts</div></article>`;
  }).join("");
}
function completeTask(id){
  const task=TASKS.find(t=>t.id===id);if(!task)return;
  const access=canDo(task);
  if(!access.ok){toast(access.reason);return;}
  const key=dateKey();state.completed[key] ||= [];state.completed[key].push(id);
  state.points+=task.points;addTransaction(task.name,task.points,"earn","⭐");
  save();render();toast(`Has guanyat ${task.points} punts!`);
}
function buyReward(id){
  const reward=REWARDS[id];if(!reward)return;
  const d=new Date();
  if(state.points<reward.cost){toast("No tens prou punts.");return;}
  if(reward.limit==="weekly" && isWeekend(d)){toast("Aquesta recompensa només es pot bescanviar entre setmana.");return;}
  if(reward.limit==="weekly" && state.redeemed[`ps30:${weekKey(d)}`]){toast("Ja has bescanviat aquesta recompensa aquesta setmana.");return;}
  if(reward.limit==="monthly" && state.redeemed[`product25:${monthKey(d)}`]){toast("Ja has comprat aquest producte aquest mes.");return;}
  if(!confirm(`Vols bescanviar ${reward.name} per ${reward.cost.toLocaleString("ca-ES")} punts?`))return;
  state.points-=reward.cost;
  if(reward.limit==="weekly")state.redeemed[`ps30:${weekKey(d)}`]=true;
  if(reward.limit==="monthly")state.redeemed[`product25:${monthKey(d)}`]=true;
  addTransaction(reward.name,reward.cost,"spend",reward.emoji);
  save();render();toast("Bescanvi fet correctament!");
}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

document.querySelectorAll(".tab").forEach(tab=>tab.addEventListener("click",()=>{
  document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t===tab));
  document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
  $(`${tab.dataset.page}Page`).classList.add("active");
}));
document.querySelectorAll("[data-reward]").forEach(btn=>btn.addEventListener("click",()=>buyReward(btn.dataset.reward)));
$("themeToggle").addEventListener("click",()=>{state.theme=state.theme==="dark"?"light":"dark";save();render();});
render();

// Actualitza els horaris i els comptadors quan canvia l'hora o el dia.
setInterval(()=>render(),30000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)render();});
if("serviceWorker" in navigator && location.protocol!=="file:"){
  window.addEventListener("load",()=>navigator.serviceWorker.register("service-worker.js").catch(err=>console.log("Service worker:",err)));
}
