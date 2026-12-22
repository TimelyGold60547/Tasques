const $ = id => document.getElementById(id);
let channel=null;
$("loginForm").addEventListener("submit",async e=>{
  e.preventDefault();showMessage($("loginMessage"),"Connectant...");
  try{await login($("email").value.trim(),$("password").value);}
  catch(err){showMessage($("loginMessage"),err.message,"error");}
});
$("logout").addEventListener("click",logout);
$("adjustForm").addEventListener("submit",async e=>{
  e.preventDefault();showMessage($("adjustMessage"),"Desant...");
  const {error}=await db.rpc("parent_adjust_points",{p_child_id:$("adjustChild").value,p_amount:Number($("adjustAmount").value),p_description:$("adjustDescription").value.trim()});
  if(error)showMessage($("adjustMessage"),error.message,"error");
  else{showMessage($("adjustMessage"),"Punts actualitzats.","success");$("adjustForm").reset();await refresh();}
});
$("taskForm").addEventListener("submit",async e=>{
  e.preventDefault();showMessage($("taskMessage"),"Desant...");
  const id=$("taskId").value;
  const payload={title:$("taskTitle").value.trim(),points:Number($("taskPoints").value),days_type:$("taskDays").value,start_time:$("taskStart").value||null,end_time:$("taskEnd").value||null,active:true};
  const query=id?db.from("tasks").update(payload).eq("id",id):db.from("tasks").insert(payload);
  const {error}=await query;
  if(error)showMessage($("taskMessage"),error.message,"error");
  else{showMessage($("taskMessage"),"Tasca desada.","success");$("taskForm").reset();$("taskId").value="";await refresh();}
});
$("clearTask").addEventListener("click",()=>{$("taskForm").reset();$("taskId").value="";});
async function start(){
 try{
  const info=await getSessionProfile();if(!info)return;
  if(info.profile.role!=="parent"){location.href="index.html";return;}
  $("loginPanel").classList.add("hidden");$("parentPanel").classList.remove("hidden");$("logout").classList.remove("hidden");
  await refresh();
  channel=db.channel("parents-live")
   .on("postgres_changes",{event:"*",schema:"public",table:"children"},refresh)
   .on("postgres_changes",{event:"*",schema:"public",table:"tasks"},refresh)
   .on("postgres_changes",{event:"*",schema:"public",table:"transactions"},refresh)
   .on("postgres_changes",{event:"*",schema:"public",table:"notifications"},refresh)
   .subscribe();
 }catch(err){showMessage($("loginMessage"),err.message,"error");}
}
async function refresh(){
 const [{data:children,error:cErr},{data:tasks,error:tErr},{data:notifications,error:nErr},{data:history,error:hErr}]=await Promise.all([
  db.from("children").select("*").order("id"),db.from("tasks").select("*").order("id"),
  db.from("notifications").select("*").order("created_at",{ascending:false}).limit(30),
  db.from("transactions").select("*").order("created_at",{ascending:false}).limit(50)
 ]);
 if(cErr||tErr||nErr||hErr){console.error(cErr||tErr||nErr||hErr);return;}
 $("janPoints").textContent=(children.find(x=>x.id==="jan")||{}).points??"—";
 $("nilPoints").textContent=(children.find(x=>x.id==="nil")||{}).points??"—";
 $("taskAdminList").innerHTML=tasks.map(t=>`<div class="history-row"><div><strong>${esc(t.title)}</strong><small>${t.points} punts · ${esc(t.days_type)} · ${t.start_time?t.start_time.slice(0,5)+"–"+t.end_time.slice(0,5):"Tot el dia"} ${t.active?"":"· Inactiva"}</small></div><div class="actions"><button class="secondary edit">Editar</button><button class="danger remove">${t.active?"Desactivar":"Activar"}</button></div></div>`).join("");
 [...$("taskAdminList").querySelectorAll(".history-row")].forEach((row,i)=>{
  row.querySelector(".edit").onclick=()=>{const t=tasks[i];$("taskId").value=t.id;$("taskTitle").value=t.title;$("taskPoints").value=t.points;$("taskDays").value=t.days_type;$("taskStart").value=t.start_time||"";$("taskEnd").value=t.end_time||"";window.scrollTo({top:0,behavior:"smooth"});};
  row.querySelector(".remove").onclick=async()=>{const {error}=await db.from("tasks").update({active:!tasks[i].active}).eq("id",tasks[i].id);if(error)alert(error.message);else refresh();};
 });
 $("notifications").innerHTML=notifications.length?notifications.map(n=>`<div class="history-row"><div><strong>${esc(n.title)}</strong><small>${esc(n.message)} · ${catalanDate(n.created_at)}</small></div><span class="${n.is_read?"muted":"positive"}">${n.is_read?"Llegida":"Nova"}</span></div>`).join(""):"Encara no hi ha notificacions.";
 $("familyHistory").innerHTML=history.length?history.map(h=>`<div class="history-row"><div><strong>${h.child_id==="jan"?"Jan":"Nil"} · ${esc(h.description)}</strong><small>${catalanDate(h.created_at)}</small></div><b class="${h.amount>=0?"positive":"negative"}">${h.amount>0?"+":""}${h.amount}</b></div>`).join(""):"Encara no hi ha moviments.";
}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
start();
