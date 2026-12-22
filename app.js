const $ = id => document.getElementById(id);
let childId = null, childName = "", channel = null;
const rewardOptions = [
  ["play_3h","3 hores de PlayStation",800],
  ["play_1h","1 hora de PlayStation",400],
  ["weekday_30m","30 minuts de PlayStation (entre setmana, 1 cop/setmana)",500],
  ["product_25","Producte de 25 € (1 cop/mes)",2000]
];

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault(); showMessage($("loginMessage"),"Connectant...");
  try { await login($("email").value.trim(), $("password").value); }
  catch(err) { showMessage($("loginMessage"),err.message,"error"); }
});
$("logout").addEventListener("click", logout);

async function start() {
  try {
    const info = await getSessionProfile();
    if (!info) return;
    if (info.profile.role !== "child" || !info.profile.child_id) { location.href="parents.html"; return; }
    childId = info.profile.child_id;
    childName = childId === "jan" ? "Jan" : "Nil";
    $("loginPanel").classList.add("hidden"); $("childPanel").classList.remove("hidden"); $("logout").classList.remove("hidden");
    $("childName").textContent = childName;
    $("todayLabel").textContent = new Date().toLocaleDateString("ca-ES",{weekday:"long",day:"numeric",month:"long"});
    await refresh();
    channel = db.channel("child-live-"+childId)
      .on("postgres_changes",{event:"*",schema:"public",table:"children",filter:`id=eq.${childId}`},refresh)
      .on("postgres_changes",{event:"*",schema:"public",table:"tasks"},refresh)
      .on("postgres_changes",{event:"*",schema:"public",table:"task_completions",filter:`child_id=eq.${childId}`},refresh)
      .on("postgres_changes",{event:"*",schema:"public",table:"transactions",filter:`child_id=eq.${childId}`},refresh)
      .subscribe();
  } catch(err) { $("loginPanel").classList.remove("hidden"); showMessage($("loginMessage"),err.message,"error"); }
}
async function refresh() {
  if (!childId) return;
  const [{data:child,error:cErr},{data:tasks,error:tErr},{data:done,error:dErr},{data:history,error:hErr}] = await Promise.all([
    db.from("children").select("*").eq("id",childId).single(),
    db.from("tasks").select("*").eq("active",true).order("id"),
    db.from("task_completions").select("task_id").eq("child_id",childId).eq("completed_on",new Date().toLocaleDateString("en-CA")),
    db.from("transactions").select("*").eq("child_id",childId).order("created_at",{ascending:false}).limit(30)
  ]);
  if (cErr || tErr || dErr || hErr) { console.error(cErr||tErr||dErr||hErr); return; }
  $("points").textContent = child.points;
  const completed = new Set(done.map(x=>x.task_id));
  const weekend = [0,6].includes(new Date().getDay());
  $("tasks").innerHTML = "";
  tasks.filter(t => weekend ? t.days_type !== "weekdays" : t.days_type !== "weekends").forEach(task => {
    const card = document.createElement("article"); card.className="task";
    const timing = !weekend && task.start_time && task.end_time ? `${task.start_time.slice(0,5)}–${task.end_time.slice(0,5)}` : "Tot el dia";
    const isDone = completed.has(task.id);
    card.innerHTML = `<div><strong></strong><small>${timing} · ${task.points} punts</small></div><button class="${isDone?"secondary":"primary"}" ${isDone?"disabled":""}>${isDone?"Feta":"Completar"}</button>`;
    card.querySelector("strong").textContent=task.title;
    if (!isDone) card.querySelector("button").addEventListener("click",async()=>{
      const b=card.querySelector("button"); b.disabled=true;
      const {error}=await db.rpc("complete_task",{p_task_id:task.id});
      if(error){alert(error.message);b.disabled=false;} else await refresh();
    });
    $("tasks").append(card);
  });
  $("rewards").innerHTML="";
  rewardOptions.forEach(([code,title,cost])=>{
    const card=document.createElement("article");card.className="reward";
    card.innerHTML=`<div><strong></strong><small>${cost} punts</small></div><button class="secondary">Bescanviar</button>`;
    card.querySelector("strong").textContent=title;
    const b=card.querySelector("button"); b.disabled=child.points<cost;
    b.addEventListener("click",async()=>{
      if(!confirm(`Vols bescanviar "${title}" per ${cost} punts?`))return;
      b.disabled=true;const {error}=await db.rpc("redeem_reward",{p_reward_code:code});
      if(error){alert(error.message);b.disabled=false;}else await refresh();
    });$("rewards").append(card);
  });
  $("history").innerHTML=history.length?history.map(h=>`<div class="history-row"><div><strong>${escapeHtml(h.description)}</strong><small>${catalanDate(h.created_at)}</small></div><b class="${h.amount>=0?"positive":"negative"}">${h.amount>0?"+":""}${h.amount}</b></div>`).join(""):"Encara no hi ha moviments.";
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
start();
