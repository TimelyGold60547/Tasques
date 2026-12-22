const SUPABASE_URL = window.SUPABASE_URL;
const SUPABASE_KEY = window.SUPABASE_PUBLISHABLE_KEY;

if (!window.supabase || !SUPABASE_URL || !SUPABASE_KEY ||
    SUPABASE_URL.includes("ENGANXA_AQUI") || SUPABASE_KEY.includes("ENGANXA_AQUI")) {
  console.error("Falta configurar supabase-config.js");
}
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

async function getSessionProfile() {
  const { data: { session }, error } = await db.auth.getSession();
  if (error) throw error;
  if (!session) return null;
  const { data: profile, error: pError } = await db
    .from("profiles").select("role, child_id").eq("user_id", session.user.id).single();
  if (pError) throw pError;
  return { session, profile };
}
function showMessage(el, message, type="") {
  el.textContent = message;
  el.className = "message " + type;
}
function catalanDate(value) {
  return new Date(value).toLocaleString("ca-ES", { dateStyle:"short", timeStyle:"short" });
}
async function logout() {
  await db.auth.signOut();
  location.href = "index.html";
}
async function login(email, password) {
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw error;
  const info = await getSessionProfile();
  if (!info) throw new Error("No s'ha pogut iniciar la sessió.");
  location.href = info.profile.role === "parent" ? "parents.html" : "index.html";
}
