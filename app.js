(function(){
"use strict";
var KEY = "rahul_set_logger_v1";
var SESSIONS = DATA.S, MEALS = DATA.M;
// Bump when the program changes so much that it should start again at week 1.
var PLAN = 4;
var DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
var MUSCLE_LIST = ["Chest","Back","Quads","Hamstrings","Glutes","Shoulders","Biceps","Triceps","Calves","Abs"];
var MAX_REST_GAP_SEC = 45 * 60;
// Finishing later than this after the last set means Finish was forgotten.
var LATE_FINISH_SEC = 5 * 60;
var CYCLE_GAP_DAYS = 28;
var DEFAULT_BODY_MASS_KG = 75;
var MAX_WEIGHT_KG = 1000;
var MAX_REPS = 10000;
// Swaps that are not loaded in plain kg. On an assisted machine the number
// on the stack is help, so it must count down from body mass, not up.
var SWAP_LOADS = {
  "Assisted pull-up machine":"assist",
  "Assisted dip machine":"assist",
  "Hanging knee raise":"bw",
  "Captain's chair leg raise":"bw",
  "45-degree back extension":"bw",
  "Bulgarian split squat":"bw",
  "Dead hang":"bw",
  "Close-grip push-up":"bw"
};
// Exact 78-exercise mapping (Plan 4 exercises + swaps) to TalktoFit v2.0.0 clip IDs.
var FORM_CLIPS = {
  "Incline dumbbell press (20\u201330\u00b0)":{ id:"dumbbell-incline-bench-press" },
  "Incline machine chest press":{ id:"incline-machine-chest-press" },
  "Incline Smith press":{ id:"smith-machine-incline-bench-press" },
  "Bodyweight dip (controlled)":{ id:"parallel-bar-dips" },
  "Assisted dip machine":{ id:"machine-dips", similar:true },
  "Machine chest press":{ id:"machine-chest-press" },
  "Seated shoulder press":{ id:"selectorized-overhead-press-machine", similar:true },
  "Seated dumbbell shoulder press":{ id:"dumbbell-seated-overhead-press" },
  "Machine shoulder press":{ id:"selectorized-overhead-press-machine" },
  "Dumbbell lateral raise":{ id:"dumbbell-lateral-raise" },
  "Cable lateral raise (per side)":{ id:"cable-low-single-arm-lateral-raise" },
  "Machine lateral raise":{ id:"machine-lateral-raise" },
  "Overhead rope extension":{ id:"cable-rope-overhead-tricep-extension" },
  "Rope triceps pressdown":{ id:"cable-rope-pushdown" },
  "EZ-bar overhead extension":{ id:"cable-overhead-straight-bar-extensions", similar:true },
  "Machine preacher curl":{ id:"machine-preacher-curl" },
  "EZ-bar preacher curl":{ id:"ez-bar-preacher-curl" },
  "Cable curl":{ id:"cable-bar-curl" },
  "Bodyweight pull-up":{ id:"pull-ups" },
  "Lat pulldown (overhand)":{ id:"lat-pulldown" },
  "Assisted pull-up machine":{ id:"machine-assisted-pull-up" },
  "Close neutral chest-supported row":{ id:"machine-neutral-row", similar:true },
  "Seated cable row (close neutral)":{ id:"machine-seated-cable-row", similar:true },
  "T-bar chest-supported row":{ id:"chest-supported-t-bar-row" },
  "Reverse pec deck":{ id:"reverse-pec-deck" },
  "Cable rear-delt fly":{ id:"cable-crossover-rear-delt-fly" },
  "Face pull":{ id:"cable-rope-face-pulls" },
  "Reverse crunch":{ id:"reverse-crunch" },
  "Hanging knee raise":{ id:"hanging-knee-raises" },
  "Captain's chair leg raise":{ id:"captains-chair-knee-raise", similar:true },
  "Incline dumbbell curl":{ id:"dumbbell-incline-curl" },
  "Bayesian cable curl":{ id:"bayesian-curl" },
  "Seated alternating DB curl":{ id:"seated-dumbbell-curl", similar:true },
  "Single-arm cable pushdown":{ id:"cable-single-arm-rope-pushdown", similar:true },
  "Straight-bar pressdown":{ id:"cable-bar-pushdown" },
  "Hack squat":{ id:"machine-hack-squat" },
  "Pendulum squat":{ id:"pendulum-squat-v-squat" },
  "45-degree leg press":{ id:"machine-leg-press" },
  "Supported reverse lunge (per leg) or light two-leg press":{ id:"bodyweight-reverse-lunge", similar:true },
  "Bulgarian split squat":{ id:"bulgarian-split-squat" },
  "Light two-leg press":{ id:"machine-leg-press" },
  "Seated two-leg curl":{ id:"seated-leg-curl" },
  "Lying leg curl":{ id:"lying-leg-curl" },
  "Single-leg seated curl":{ id:"seated-leg-curl", similar:true },
  "Two-leg extension":{ id:"machine-leg-extension" },
  "Single-leg extension":{ id:"machine-leg-extension", similar:true },
  "Sissy squat (supported)":{ id:"sissy-squat" },
  "Seated calf raise":{ id:"machine-seated-calf-raise" },
  "Standing calf raise":{ id:"standing-calf-raise-machine" },
  "Leg-press calf raise":{ id:"calf-press" },
  "Dumbbell hammer curl":{ id:"dumbbell-hammer-curl" },
  "Rope hammer curl":{ id:"cable-rope-hammer-curl" },
  "Cross-body hammer curl":{ id:"cross-body-hammer-curl" },
  "Kneeling cable crunch":{ id:"kneeling-cable-crunch" },
  "Machine ab crunch":{ id:"machine-crunch" },
  "Bodyweight chin-up":{ id:"chin-ups" },
  "Neutral-grip pulldown":{ id:"neutral-grip-lat-pulldown" },
  "Underhand lat pulldown":{ id:"narrow-pulldown", similar:true },
  "Wider chest-supported row":{ id:"chest-supported-dumbbell-row", similar:true },
  "Wide-grip cable row":{ id:"wide-grip-seated-cable-row" },
  "Seal dumbbell row":{ id:"seal-row" },
  "Barbell Romanian deadlift":{ id:"barbell-romanian-deadlift" },
  "Dumbbell Romanian deadlift":{ id:"dumbbell-stiff-leg-deadlift", similar:true },
  "45-degree back extension":{ id:"machine-45-degree-back-extension" },
  "Horizontal leg press":{ id:"machine-horizontal-leg-press" },
  "Machine hip thrust":{ id:"machine-hip-thrust" },
  "Barbell hip thrust":{ id:"barbell-hip-thrust" },
  "Cable pull-through":{ id:"cable-pull-through" },
  "Farmer carry":{ id:"dumbbell-farmer-carry" },
  "Trap-bar carry":{ id:"trap-bar-carry" },
  "Dead hang":{ id:"dead-hang" },
  "Flat dumbbell press":{ id:"dumbbell-bench-press" },
  "Smith machine bench press":{ id:"smith-machine-bench-press" },
  "Bodyweight dip":{ id:"parallel-bar-dips" },
  "Decline machine press":{ id:"decline-machine-chest-press" },
  "Pec deck":{ id:"machine-pec-fly" },
  "Cable chest fly":{ id:"cable-pec-fly" },
  "Incline DB fly":{ id:"dumbbell-incline-chest-fly" }
};
function formClipFor(name){
  if(!name) return null;
  return Object.prototype.hasOwnProperty.call(FORM_CLIPS, name) ? FORM_CLIPS[name] : null;
}
window.FORM_CLIPS = FORM_CLIPS;

function uid(p){ return p + Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
function pad(n){ return (n<10?"0":"")+n; }
function dateKey(d){ d = d || new Date(); return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()); }
function shiftDateKey(k, delta){
  var p=k.split("-");
  var d=new Date(+p[0], +p[1]-1, +p[2] + delta, 12, 0, 0);
  return dateKey(d);
}
function fmtDate(k){ var p=k.split("-"); var d=new Date(+p[0],+p[1]-1,+p[2]); var mon=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]; return DAYS[d.getDay()]+" "+d.getDate()+" "+mon[d.getMonth()]; }
function fmt(sec){ sec=Math.max(0,Math.floor(sec)); var h=Math.floor(sec/3600), m=Math.floor((sec%3600)/60), s=sec%60; return h>0 ? h+":"+pad(m)+":"+pad(s) : m+":"+pad(s); }
function sessionById(id){ for(var i=0;i<SESSIONS.length;i++) if(SESSIONS[i].id===id) return SESSIONS[i]; return SESSIONS[0]; }
// Every week is the same and the weeks never run out. A row with 0 sets is a
// retired exercise kept so old History still reads.
function planned(def){ return def.sets > 0; }
function isDirectArmDef(def){
  return !!(def && def.kind === "isolation" && def.muscles && (def.muscles[0] === "Biceps" || def.muscles[0] === "Triceps"));
}
function plannedSetsFor(def, deload){
  if(!def) return 0;
  var base = Number(def.sets) || 0;
  if(base <= 0) return 0;
  if(deload && isDirectArmDef(def)) return Math.max(1, Math.round(base / 2));
  return base;
}
var PLANNED = SESSIONS.filter(function(s){ return s.exercises.some(planned); });
function currentProgram(){
  var s = sessionById(state.sessionId);
  var deload = !!getPrefs().deload;
  return {
    id:s.id,
    label:s.label,
    exercises:s.exercises.filter(planned).map(function(def){
      var n = plannedSetsFor(def, deload);
      return n === def.sets ? def : Object.assign({}, def, { sets:n });
    })
  };
}
function planOf(x){ return (x && x.plan) || 1; }

function parseRestTarget(restStr){
  if(!restStr) return { min:120, max:180 };
  var mMin = /(\d+)\s*(?:[–-]\s*(\d+))?\s*min/i.exec(restStr);
  if(mMin) return { min:Number(mMin[1])*60, max:Number(mMin[2]||mMin[1])*60 };
  var mSec = /(\d+)\s*(?:[–-]\s*(\d+))?\s*s/i.exec(restStr);
  if(mSec) return { min:Number(mSec[1]), max:Number(mSec[2]||mSec[1]) };
  return { min:120, max:180 };
}

function parseRepRange(repStr){
  var m = /(\d+)\s*[–-]\s*(\d+)/.exec(String(repStr||""));
  if(m) return { min:Number(m[1]), max:Number(m[2]) };
  var s = /(\d+)/.exec(String(repStr||""));
  if(s) return { min:Number(s[1]), max:Number(s[1]) };
  return null;
}

function snapDef(def){
  if(!def) return null;
  return {
    id:def.id||null,
    load:def.load||"kg",
    unit:def.unit||null,
    rest:def.rest||null,
    reps:def.reps||null,
    sets:def.sets||null,
    kind:def.kind||null,
    muscles:Array.isArray(def.muscles) ? def.muscles.slice() : null
  };
}

function defaultPrefs(){
  return { restSound:true, restFlash:true, wakeLock:true, showRir:false, deload:false };
}
function getPrefs(){
  var p = defaultPrefs();
  if(state && state.prefs && typeof state.prefs === "object"){
    Object.keys(p).forEach(function(k){ if(typeof state.prefs[k]==="boolean") p[k]=state.prefs[k]; });
  }
  return p;
}

// ---------- state ----------
function fresh(){
  return {
    v:1, plan:PLAN, week:"1", sessionId:SESSIONS[0].id, tab:"workout", openedDay:dateKey(),
    books:{}, mealsByDate:{}, bodyweightByDate:{}, prefs:defaultPrefs(), history:[]
  };
}

function parseBackup(raw){
  var data = JSON.parse(raw);
  function object(x){ return x !== null && typeof x === "object" && !Array.isArray(x); }
  function check(ok){ if(!ok) throw new Error("Invalid workout backup"); }
  function stamp(x){ return x == null || (Number.isFinite(x) && x >= 0 && x <= 8640000000000000); }
  function validDay(x){
    return typeof x === "string" && /^\d{4}-\d\d-\d\d$/.test(x) && dateKey(new Date(x+"T12:00:00"))===x;
  }
  function validKey(k){ return /^[1-9]\d{0,3}:(push1|pull1|tue|armback|thu|push2|pull2|pull|push|both|mon|wed|arm1|fri|arm2|sat)$/.test(k); }
  function validId(id){ return typeof id==="string" && /^[a-zA-Z0-9_-]+$/.test(id); }
  function uniqueIds(list){
    var seen = new Set();
    list.forEach(function(item){
      check(object(item) && validId(item.id) && !seen.has(item.id));
      seen.add(item.id);
    });
  }
  function exercises(list, draft){
    check(Array.isArray(list) && list.length);
    if(draft) uniqueIds(list);
    list.forEach(function(e){
      check(object(e) && typeof e.name==="string" && (e.defName==null || typeof e.defName==="string"));
      check(e.defId==null || typeof e.defId==="string");
      check(e.def==null || object(e.def));
      check(e.swappedFrom==null || typeof e.swappedFrom==="string");
      check(Array.isArray(e.sets) && e.sets.length);
      if(draft) uniqueIds(e.sets);
      e.sets.forEach(function(row){
        check(object(row) && typeof row.done==="boolean" && typeof row.reps==="string" && typeof row.weight==="string");
        check(stamp(row.doneAt) && stamp(row.restBefore) && stamp(row.restStartAt) && stamp(row.prevDoneAt) && stamp(row.prevRestStartAt));
        check(row.kind==null || ["working","warmup","drop"].includes(row.kind));
        check(row.rir==null || typeof row.rir==="string");
      });
    });
  }
  function meals(m){
    check(object(m));
    Object.keys(m).forEach(function(k){
      check(object(m[k]) && typeof m[k].eaten==="boolean" && typeof m[k].note==="string" && (m[k].swapped==null || typeof m[k].swapped==="boolean") && (m[k].option==null || typeof m[k].option==="string"));
    });
  }
  check(object(data) && data.v===1 && validKey(data.week+":"+data.sessionId));
  check(["workout","meals","history","summary"].includes(data.tab));
  check(object(data.books) && object(data.mealsByDate) && Array.isArray(data.history));
  check([data].concat(Object.values(data.books), data.history).every(function(x){ return object(x) && (x.plan==null || Number.isInteger(x.plan)); }));
  check(data.openedDay==null || validDay(data.openedDay));
  if(data.bodyweightByDate != null){
    check(object(data.bodyweightByDate));
    Object.keys(data.bodyweightByDate).forEach(function(k){
      var v = data.bodyweightByDate[k];
      check(validDay(k) && Number.isFinite(v) && v >= 20 && v <= 350);
    });
  }
  if(data.prefs != null){
    check(object(data.prefs));
  }
  Object.keys(data.books).forEach(function(k){
    var b=data.books[k];
    check(validKey(k) && object(b) && [b.startedAt,b.finishedAt,b.restStart,b.lastDoneAt].every(stamp));
    check(b.logDate==null || validDay(b.logDate));
    check(b.savedHistoryId==null || validId(b.savedHistoryId));
    check(b.touched==null || typeof b.touched==="boolean");
    exercises(b.exercises, true);
  });
  Object.keys(data.mealsByDate).forEach(function(k){ check(validDay(k)); meals(data.mealsByDate[k]); });
  uniqueIds(data.history);
  data.history.forEach(function(h){
    check(validDay(h.dateKey) && validKey(h.bookKey) && h.bookKey===h.week+":"+h.sessionId && stamp(h.savedAt));
    check(object(h.totals) && ["done","planned","volume"].every(function(k){return Number.isFinite(h.totals[k]);}));
    check(stamp(h.totals.elapsedSec) && stamp(h.totals.avgRest) && Number.isFinite(h.savedAt));
    exercises(h.exercises, false);
    meals(h.meals);
  });
  return data;
}

var storedRaw = null, storageIssue = "";
function load(){
  try { storedRaw = localStorage.getItem(KEY); }
  catch(e){ storageIssue="unavailable"; return fresh(); }
  try {
    var parsed = storedRaw===null ? fresh() : parseBackup(storedRaw);
    if(!parsed.bodyweightByDate) parsed.bodyweightByDate = {};
    if(!parsed.prefs) parsed.prefs = defaultPrefs();
    hydrateBookDefs(parsed);
    startPlan(parsed);
    return parsed;
  }
  catch(e){ storageIssue="damaged"; return fresh(); }
}

function hydrateBookDefs(data){
  Object.keys(data.books||{}).forEach(function(k){
    var sessId = k.split(":")[1];
    var sess = sessionById(sessId);
    var b = data.books[k];
    (b.exercises||[]).forEach(function(ex){
      if(ex.custom) return;
      var found = null;
      if(ex.defId) found = sess.exercises.find(function(d){ return d.id===ex.defId; });
      if(!found && ex.defName) found = sess.exercises.find(function(d){ return d.name===ex.defName; });
      if(found){
        if(!ex.defId) ex.defId = found.id;
        if(!ex.def) ex.def = snapDef(found);
      }
    });
  });
}

// Move a log from an earlier program to week 1 of this one. History is kept, and
// so are ticked sets that were never saved. Everything else starts clean.
function startPlan(data){
  if(planOf(data) === PLAN) return;
  function unsaved(k){
    var b = data.books[k];
    if(!b || !b.exercises.some(function(e){ return e.sets.some(function(s){ return s.done; }); })) return false;
    var h = linkedEntryFor(b, k, data.history);
    return !h || exercisesSignature(b.exercises) !== exercisesSignature(h.exercises);
  }
  Object.keys(data.books).forEach(function(k){ if(!unsaved(k)) delete data.books[k]; });
  data.plan = PLAN;
  if(!data.books[data.week+":"+data.sessionId]){
    data.week = "1";
    data.sessionId = SESSIONS[0].id;
  }
}

var state = load();
function showStorage(){
  var label=document.getElementById("savedInd");
  var banner=document.getElementById("storageAlert");
  var messages={
    damaged:"Could not read the original log. It is still on this device. Download it before restoring a backup in History.",
    conflict:"A different tab changed this log. Export your edits in History, then reload to see the newer copy.",
    unavailable:"Changes are only in this tab. Export a backup in History before leaving."
  };
  var message=storageIssue ? "Not saved" : "Saved on device";
  if(label.textContent!==message) label.textContent=message;
  label.classList.toggle("problem",!!storageIssue);
  banner.hidden=!storageIssue;
  document.getElementById("storageText").textContent=messages[storageIssue] || "";
  document.getElementById("recoverBtn").hidden=storageIssue!=="damaged";
}

// Safari keeps the whole log at two bytes a character if any character needs it,
// so one dash in "8–12" would halve the room. Escaped, it reads back the same.
// Going through bytes makes Safari drop the wide form it already picked.
function compact(data){
  var ascii = JSON.stringify(data).replace(/[^\x00-\x7f]/g, function(c){ return "\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"); });
  return new TextDecoder().decode(new TextEncoder().encode(ascii));
}
function save(replacement){
  if(storageIssue==="damaged" && !replacement) return false;
  try {
    if(!replacement) state.openedDay = dateKey();
    var next=compact(replacement || state);
    if(localStorage.getItem(KEY)!==storedRaw) storageIssue="conflict";
    else {
      if(next!==storedRaw){ localStorage.setItem(KEY,next); logChanged(); }
      storedRaw=next;
      storageIssue="";
    }
  } catch(e){ if(storageIssue!=="damaged") storageIssue="unavailable"; }
  showStorage();
  return !storageIssue;
}

// ---------- online copy ----------
// Kept apart from the log, so the code never ends up in an exported backup.
var SYNC_KEY = KEY + "_sync";
var SYNC_DELAY_MS = 10000, SYNC_GAP_MS = 120000;
var syncTimer = null, syncing = false, syncError = "", syncUnsupported = false;
function isStaticSyncHost(){
  return /(^|\.)github\.io$/i.test(location.hostname || "");
}
function syncUnavailableMsg(){
  return "Online coach sync is only available on the Netlify URL (rahul-set-logger.netlify.app).";
}
function isSyncUnavailable(sync){
  return isStaticSyncHost() || syncUnsupported || !!(sync && sync.unsupported);
}
function getSync(){
  try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch(e){ return {}; }
}
function setSync(next){
  try {
    if(next) localStorage.setItem(SYNC_KEY, JSON.stringify(next));
    else localStorage.removeItem(SYNC_KEY);
    return true;
  } catch(e){ return false; }
}
function logChanged(){
  var sync = getSync();
  if(!sync.code || isSyncUnavailable(sync)) return;
  if(!sync.pending){ sync.pending = true; setSync(sync); }
  scheduleSync();
}
function scheduleSync(){
  var sync = getSync();
  if(!sync.code || !sync.pending || isSyncUnavailable(sync)) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(sendLog, Math.max(SYNC_DELAY_MS, (sync.sentAt||0) + SYNC_GAP_MS - Date.now()));
}
async function sendLog(manual){
  var sync = getSync(), sent = storedRaw;
  if(!sync.code || syncing || storageIssue || !sent) return;
  if(manual !== true && (!sync.pending || isSyncUnavailable(sync))) return;
  clearTimeout(syncTimer);
  if(isStaticSyncHost()){
    syncUnsupported = true;
    syncError = syncUnavailableMsg();
    sync.pending = false;
    sync.unsupported = true;
    setSync(sync);
    showSync();
    return;
  }
  syncing = true;
  syncError = "";
  showSync();
  try {
    var res = await fetch("/api/log", {
      method:"PUT", body:sent, signal:AbortSignal.timeout(30000),
      headers:{ "Content-Type":"application/json", "Authorization":"Bearer "+sync.code }
    });
    var now = getSync();
    if(now.code !== sync.code) return;
    if(res.ok){
      syncUnsupported = false;
      delete now.unsupported;
      now.sentAt = Date.now();
      now.pending = localStorage.getItem(KEY) !== sent;
      setSync(now);
    } else if(res.status===401) syncError = "That code was not accepted. Disconnect, then enter it again.";
    else if(res.status===405){
      syncUnsupported = true;
      syncError = syncUnavailableMsg();
      now.pending = false;
      now.unsupported = true;
      setSync(now);
    } else syncError = "The online copy could not be updated. It will try again.";
  } catch(e){ syncError = "No connection. It will send when you are back online."; }
  finally {
    syncing = false;
    showSync();
    if(!syncError && !syncUnsupported) scheduleSync();
  }
}
function syncText(){
  var sync = getSync();
  if(syncing) return "Sending…";
  if(isSyncUnavailable(sync)) return syncUnavailableMsg();
  if(syncError) return syncError;
  if(!sync.sentAt) return "Not sent yet.";
  var at = new Date(sync.sentAt);
  return "Last sent "+fmtDate(dateKey(at))+", "+pad(at.getHours())+":"+pad(at.getMinutes())+(sync.pending ? ". Newer changes will follow." : ".");
}
function showSync(){
  var el = document.getElementById("syncStatus");
  if(!el) return;
  var bad = !!syncError || isSyncUnavailable(getSync());
  el.textContent = syncText();
  el.classList.toggle("bad", bad);
}
function syncCard(){
  var sync = getSync();
  var on = !!sync.code;
  var staticHost = isStaticSyncHost();
  var unavail = isSyncUnavailable(sync);
  if(staticHost && !on){
    return '<div class="card"><h2>Online copy for your coach</h2><div class="status" id="syncStatus" role="status">'+esc(syncUnavailableMsg())+'</div><p class="foot-note">This static site cannot upload to /api/log. Use Export backup (JSON) below to share or move your log.</p></div>';
  }
  return '<div class="card"><h2>Online copy for your coach</h2>'+(on
    ? '<div class="status'+(syncError||unavail?' bad':'')+'" id="syncStatus" role="status">'+esc(syncText())+'</div>'+(staticHost?'':'<button class="btn block" id="syncNow">Send now</button>')+'<button class="btn block" id="syncOff">Disconnect</button>'
    : '<div class="bw-row"><input id="syncCode" placeholder="Your code" aria-label="Online copy code" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" aria-describedby="syncErr"><button class="btn sm" id="syncOn">Connect</button></div><div class="field-error" id="syncErr" role="alert"></div>')+
    '<p class="foot-note">'+(on ? (unavail ? 'Automatic syncing is paused on this host. Disconnect to clear the saved code.' : 'Workouts, meals and bodyweight are sent by themselves after you change them. Disconnecting stops this, but does not delete what was sent.') : 'Sends your workouts, meals and bodyweight to a private online copy that your coach can read. Only someone with the code can open it.')+'</p></div>';
}

function downloadFile(raw, filename, mime){
  var url=URL.createObjectURL(new Blob([raw],{type:mime}));
  var a=document.createElement("a");
  a.href=url;
  a.download=filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function(){URL.revokeObjectURL(url);},2000);
}
function downloadBackup(raw, label){
  downloadFile(raw, "rahul-set-logger-"+label+"-"+dateKey()+".json", "application/json");
}
document.getElementById("recoverBtn").addEventListener("click",function(){
  if(storageIssue==="damaged") downloadBackup(storedRaw,"original");
});

function emptySet(){
  return { id:uid("s"), reps:"", weight:"", done:false, doneAt:null, restBefore:null, restStartAt:null, kind:"working", rir:"" };
}
function buildBook(session){
  return {
    plan:PLAN,
    startedAt:null, finishedAt:null, restStart:null, lastDoneAt:null,
    logDate:null, savedHistoryId:null, touched:false,
    exercises: session.exercises.map(function(def){
      var sets=[]; for(var i=0;i<def.sets;i++) sets.push(emptySet());
      return { id:uid("e"), name:def.name, defId:def.id||null, defName:def.name, def:snapDef(def), custom:false, swappedFrom:null, sets:sets };
    })
  };
}
function hasAnyUserData(b){
  if(!b || !Array.isArray(b.exercises)) return false;
  if(b.startedAt || b.finishedAt || b.restStart || b.lastDoneAt || b.savedHistoryId) return true;
  return b.exercises.some(function(ex){
    if(ex.custom || ex.swappedFrom) return true;
    return (ex.sets||[]).some(function(s){ return s.done || s.reps.trim() || s.weight.trim() || (s.kind && s.kind!=="working") || s.rir; });
  });
}
function matchesProgramSetCounts(b, session){
  if(!b || b.exercises.length !== session.exercises.length) return false;
  for(var i=0;i<session.exercises.length;i++){
    var ex=b.exercises[i], def=session.exercises[i];
    if(ex.custom) return false;
    var same = (ex.defId && def.id && ex.defId===def.id) || ex.defName===def.name;
    if(!same || ex.sets.length !== def.sets) return false;
  }
  return true;
}

function bkey(){ return state.week + ":" + state.sessionId; }
var ephemeralCache = { key:null, book:null };
function book(create){
  var k = bkey();
  var sess = currentProgram();
  var existing = state.books[k];
  if(existing && !existing.touched && !hasAnyUserData(existing) && !matchesProgramSetCounts(existing, sess)){
    delete state.books[k];
    existing = null;
  }
  if(!existing){
    if(!create){
      if(ephemeralCache.key !== k || !matchesProgramSetCounts(ephemeralCache.book, sess)){
        ephemeralCache = { key:k, book:buildBook(sess) };
      }
      return ephemeralCache.book;
    }
    var created = (ephemeralCache.key === k && ephemeralCache.book && matchesProgramSetCounts(ephemeralCache.book, sess))
      ? ephemeralCache.book
      : buildBook(sess);
    ephemeralCache = { key:null, book:null };
    created.touched = true;
    state.books[k] = created;
    return created;
  }
  if(create) existing.touched = true;
  return existing;
}

function applyDeloadToDrafts(){
  var deload = !!getPrefs().deload;
  ephemeralCache = { key:null, book:null };
  Object.keys(state.books || {}).forEach(function(k){
    var b = state.books[k];
    if(!b || planOf(b) !== PLAN || linkedEntryFor(b, k)) return;
    var sess = sessionById(k.split(":")[1]);
    (b.exercises || []).forEach(function(ex){
      if(ex.custom) return;
      var base = (ex.defId && sess.exercises.find(function(d){ return d.id === ex.defId; }))
        || (ex.defName && sess.exercises.find(function(d){ return d.name === ex.defName; }))
        || null;
      if(!base || !isDirectArmDef(base)) return;
      var target = plannedSetsFor(base, deload);
      ex.def = Object.assign({}, ex.def || snapDef(base), { sets:target });
      var workCount = function(){ return ex.sets.filter(function(s){ return !isWarmup(s); }).length; };
      while(workCount() > target){
        var rmIdx = -1;
        for(var i = ex.sets.length - 1; i >= 0; i--){
          var s = ex.sets[i];
          if(!isWarmup(s) && !s.done && !s.reps.trim() && !s.weight.trim()){ rmIdx = i; break; }
        }
        if(rmIdx < 0) break;
        ex.sets.splice(rmIdx, 1);
      }
      while(workCount() < target){
        ex.sets.push(emptySet());
      }
    });
  });
}

function defOf(ex, sessId){
  if(!ex || ex.custom) return null;
  var def = programDef(ex, sessId);
  if(!def || !ex.swappedFrom) return def;
  // A swap keeps the slot's sets, reps, rest and muscles, but not the
  // original exercise's cues or the way its load is entered.
  return Object.assign({}, def, { name:ex.name, load:SWAP_LOADS[ex.name]||"kg", note:null, form:null });
}
function programDef(ex, sessId){
  var s = sessionById(sessId || state.sessionId);
  if(ex.defId){
    for(var i=0;i<s.exercises.length;i++) if(s.exercises[i].id===ex.defId) return withSets(s.exercises[i]);
  }
  if(ex.defName){
    for(var j=0;j<s.exercises.length;j++) if(s.exercises[j].name===ex.defName) return withSets(s.exercises[j]);
  }
  return ex.def || null;
  // The workout's own copy knows how many sets were planned when it was made.
  function withSets(d){
    return Object.assign({}, d, { sets:(ex.def && Number(ex.def.sets)) || d.sets || ex.sets.length });
  }
}

function mealsForDate(dk, create){
  if(!state.mealsByDate[dk]){
    if(!create) return {};
    state.mealsByDate[dk] = {};
  }
  return state.mealsByDate[dk];
}
function mealById(id){
  for(var i=0; i<MEALS.length; i++) if(MEALS[i].id === id) return MEALS[i];
  return null;
}
function defaultMealOptionId(x){
  return (x && x.options && x.options.length) ? x.options[0].id : "";
}
function mealEntry(eaten, note, option, mealDef){
  var out = { eaten:!!eaten, note:String(note||"") };
  var def = typeof mealDef === "string" ? mealById(mealDef) : mealDef;
  var defOpt = defaultMealOptionId(def);
  var opt = "";
  if(typeof option === "string") opt = option;
  else if(option === true) opt = (def && def.legacySwapOption) || "chicken";
  if(opt && (!defOpt || opt !== defOpt)){
    out.option = opt;
    if(def && def.legacySwapOption && opt === def.legacySwapOption) out.swapped = true;
  }
  return out;
}
function mealOf(m,id){
  var st = m && m[id];
  var def = mealById(id);
  if(!st) return { eaten:false, note:"", swapped:false, option:"" };
  var opt = typeof st.option === "string" && st.option
    ? st.option
    : (st.swapped ? ((def && def.legacySwapOption) || "chicken") : "");
  var legacy = !!(def && def.legacySwapOption && opt === def.legacySwapOption);
  return { eaten:!!st.eaten, note:String(st.note||""), swapped:legacy || (!def && !!st.swapped), option:opt };
}
function mealOptionOf(x, st){
  if(!x || !x.options || !x.options.length) return null;
  var id = st && (st.option || (st.swapped ? (x.legacySwapOption || x.options[x.options.length - 1].id) : ""));
  if(id){
    for(var i=0; i<x.options.length; i++) if(x.options[i].id === id) return x.options[i];
  }
  return x.options[0];
}
function mealMacrosOf(x, st){
  var opt = mealOptionOf(x, st);
  if(opt) return { kcal:opt.kcal||0, p:opt.p||0, c:opt.c||0, f:opt.f||0 };
  if(st && st.swapped && x.swapMacros) return x.swapMacros;
  return { kcal:x.kcal||0, p:x.p||0, c:x.c||0, f:x.f||0 };
}
function mealOptionTag(x, st){
  var opt = mealOptionOf(x, st);
  if(opt && x.options && opt.id !== x.options[0].id){
    return " (" + (opt.logLabel || opt.label.toLowerCase()) + ")";
  }
  if(!opt && st && st.swapped && x.swapLabel) return " ("+x.swapLabel+")";
  return "";
}
function mergedMealsForHistory(h){
  var live = state.mealsByDate[h.dateKey];
  if(!live) return h.meals || {};
  var out = {};
  MEALS.forEach(function(m){
    var st = live[m.id] ? mealOf(live, m.id) : mealOf(h.meals, m.id);
    out[m.id] = mealEntry(st.eaten, st.note, st.option, m);
  });
  return out;
}
function syncMealsToHistory(dk){
  var live = state.mealsByDate[dk];
  if(!live) return;
  state.history.forEach(function(h){
    if(h.dateKey !== dk) return;
    var copy = {};
    MEALS.forEach(function(m){
      var st = mealOf(live, m.id);
      copy[m.id] = mealEntry(st.eaten, st.note, st.option, m);
    });
    h.meals = copy;
  });
}

// External load per recorded rep. Never multiply body mass, seconds or assistance.
function parseLoad(row, def){
  var raw = String(row.weight==null?"":row.weight).trim();
  if(raw.length > 24) return null;
  var w = raw.toLowerCase();
  if(!w && def && def.load==="bw") w="bw";
  if(w==="bw" || w==="bodyweight") return { label:"BW", kg:0, signed:0, bw:true, perSide:false };

  var perSide = false;
  var sideMatch = /\s*(?:\/\s*(?:side|hand)|per\s+(?:side|hand)|each)\s*$/i;
  if(sideMatch.test(w)){
    perSide = true;
    w = w.replace(sideMatch, "").trim();
  }
  w = w.replace(/\s*kg$/i, "").trim();

  if(/,\d{3}(?:\D|$)/.test(w)) return null;
  if(/,/.test(w)){
    if(!/^((?:bw\s*)?\+|bw\s*-)?\s*\d*,\d{1,2}$/.test(w)) return null;
    w = w.replace(",", ".");
  }

  var m = /^((?:bw\s*)?\+|bw\s*-)?\s*(\d+(?:\.\d{1,3})?|\.\d{1,3})$/.exec(w);
  if(!m) return null;
  var kg = Number(m[2]);
  if(!Number.isFinite(kg) || kg < 0 || kg > MAX_WEIGHT_KG) return null;
  if(perSide && m[1]) return null;
  if(def && def.load==="assist" && !m[1] && !perSide) return { label:"BW-"+kg, kg:0, signed:-kg, bw:true, perSide:false };
  if(!m[1]){
    return perSide
      ? { label:kg+"/side", kg:kg, signed:kg, bw:false, perSide:true }
      : { label:kg+" kg", kg:kg, signed:kg, bw:false, perSide:false };
  }
  if(m[1].endsWith("-")) return { label:"BW-"+kg, kg:0, signed:-kg, bw:true, perSide:false };
  return { label:"BW+"+kg, kg:kg, signed:kg, bw:true, perSide:false };
}

function invalidSet(s, def){
  var reps = String(s.reps||"").trim();
  if(reps.length > 10 || !/^\d+$/.test(reps) || !Number.isSafeInteger(+reps) || +reps < 1 || +reps > MAX_REPS)
    return { field:"reps", message:"Enter a whole number of "+(def && def.unit==="s"?"seconds":"reps")+" from 1 to "+MAX_REPS+"." };
  var rawW = String(s.weight||"").trim();
  if(/,\d{3}(?:\D|$)/.test(rawW))
    return { field:"weight", message:"Don't use thousands commas — enter kg like 12.5 or 50/side." };
  var load = parseLoad(s, def);
  if(!load || !Number.isFinite(load.kg * Number(reps))){
    if(rawW.length > 24 || Number(rawW.replace(/[^\d.]/g,"")) > MAX_WEIGHT_KG)
      return { field:"weight", message:"Enter a weight up to "+MAX_WEIGHT_KG+" kg (e.g. 70, 50/side, BW+5)." };
    if(def && def.load==="assist") return { field:"weight", message:"Enter the machine's assistance in kg, e.g. 20." };
    return { field:"weight", message:"Enter kg (e.g. 50 or 50/side), BW, BW+5 or BW-5." };
  }
  return null;
}

// Any fixed body mass ranks bodyweight sets in the right order, so one value
// is used for every date. Otherwise gaining weight alone would set records.
function bodyMass(){
  var map = state.bodyweightByDate || {};
  var keys = Object.keys(map).sort();
  return keys.length ? map[keys[keys.length - 1]] : DEFAULT_BODY_MASS_KG;
}
// Scores are only comparable within one metric. Per-side and total loads stay
// apart because the bar or sled weight is unknown.
function strengthOf(s, def){
  var load = parseLoad(s, def);
  var reps = Number(s.reps);
  if(!load || !Number.isFinite(reps) || reps < 1) return null;
  var mass = Math.max(0, bodyMass() + load.signed);
  var factor = reps === 1 ? 1 : 1 + reps / 30;
  if(def && def.unit === "s"){
    var held = load.bw ? mass : load.kg;
    return { metric:load.bw ? "bwtime" : (load.perSide ? "sidetime" : "time"), score:(held || 1) * reps, label:load.label+" × "+reps+" s" };
  }
  if(load.bw) return { metric:"bw", score:mass * factor, label:load.label+"×"+reps };
  if(load.kg > 0){
    var est = Math.round(load.kg * factor * 10) / 10;
    return { metric:load.perSide ? "side" : "kg", score:est, label:est+(load.perSide?"/side":" kg")+" e1RM", e1rm:est };
  }
  return { metric:"reps", score:reps, label:reps+" reps" };
}

function volumeText(n){
  return Number.isFinite(n) ? n.toLocaleString("en-AU",{maximumFractionDigits:2}) : "0";
}

function isWarmup(s){ return s && s.kind === "warmup"; }
function matchingHistorySet(ex, s, lh){
  if(isWarmup(s) || !lh || !lh.done || !lh.done.length) return null;
  var workIdx = 0;
  for(var i = 0; i < ex.sets.length; i++){
    if(ex.sets[i] === s) break;
    if(!isWarmup(ex.sets[i])) workIdx++;
  }
  return lh.done[Math.min(workIdx, lh.done.length - 1)] || null;
}
function weightStepFor(def){
  return def && def.kind === "isolation" ? 1.25 : 2.5;
}
// Parse first-session "Suggested: ..." notes into ghost target weight & reps so
// fresh exercises can be logged in a single tap and steppers start sensibly.
function parseSuggestedTarget(def){
  if(!def || !def.note) return null;
  var m = /Suggested:\s*([^\n]+)/i.exec(def.note);
  if(!m) return null;
  var sent = m[1].split(/\.(?:\s|$)/)[0].trim();
  if(!sent) return null;
  var body = sent.replace(/^warm\s*up\s+at\s+[^,]+,\s*then\s+/i, "");
  body = body.split(/,\s*then\b/i)[0].trim();
  var weight = "";
  var sideM = /(\d+(?:\.\d+)?)\s*\/\s*side\b/i.exec(body);
  if(sideM){
    weight = sideM[1] + "/side";
  } else {
    var kgM = /(\d+(?:\.\d+)?)\s*kg\b/i.exec(body);
    if(kgM){
      weight = kgM[1];
    } else if(/one\s+step\s+heavier/i.test(body)){
      var lastM = /Last\s*\([^)]*\):\s*([^\n.]+(?:\.\d+[^\n.]*)*)/i.exec(def.note);
      if(lastM){
        var matches = lastM[1].match(/(\d+(?:\.\d+)?)\s*[×x]\s*\d+/gi);
        if(matches && matches.length){
          var lastW = parseFloat(matches[matches.length - 1]);
          if(Number.isFinite(lastW)){
            weight = String(Math.round((lastW + weightStepFor(def)) * 100) / 100);
          }
        }
      }
    } else if(def.load === "bw"){
      weight = "BW";
    }
  }
  var reps = "";
  var aimM = /\baim\s+(\d+)/i.exec(body);
  if(aimM){
    reps = aimM[1];
  } else {
    var timesM = /[×x]\s*(\d+)/i.exec(body);
    if(timesM) reps = timesM[1];
    else if(weight){
      var range = parseRepRange(def.reps);
      if(range) reps = String(range.min);
    }
  }
  if(!weight && !reps) return null;
  return { weight:weight, reps:reps };
}
// Blank reps and weight carry from: (1) previous set in current exercise,
// (2) progressed target or matching last-session set, or (3) first-session
// suggested note. Warm-ups never inherit or bleed into working sets.
function carriedWeight(ex, s, lh, def){
  var found = "";
  for(var i = 0; i < ex.sets.length && ex.sets[i] !== s; i++){
    if(isWarmup(ex.sets[i]) === isWarmup(s) && ex.sets[i].weight.trim()) found = ex.sets[i].weight.trim();
  }
  if(found) return found;
  if(isWarmup(s)) return "";
  var d = def || defOf(ex);
  if(lh && lh.done && lh.done.length){
    var repeatLast = !!(ui.repeatLastByEx && ui.repeatLastByEx[ex.id]);
    var prog = !repeatLast && d ? progressionPlan(d, lh) : null;
    if(prog && prog.progressed && prog.weight) return prog.weight;
    var src = matchingHistorySet(ex, s, lh);
    return src && src.weight ? String(src.weight).trim() : "";
  }
  var sug = parseSuggestedTarget(d);
  return sug && sug.weight ? sug.weight : "";
}
function carriedReps(ex, s, lh, def){
  var found = "";
  for(var i = 0; i < ex.sets.length && ex.sets[i] !== s; i++){
    if(isWarmup(ex.sets[i]) === isWarmup(s) && ex.sets[i].done && ex.sets[i].reps.trim()) found = ex.sets[i].reps.trim();
  }
  if(found) return found;
  if(isWarmup(s)) return "";
  var d = def || defOf(ex);
  if(lh && lh.done && lh.done.length){
    var repeatLast = !!(ui.repeatLastByEx && ui.repeatLastByEx[ex.id]);
    var prog = !repeatLast && d ? progressionPlan(d, lh) : null;
    if(prog && prog.progressed){
      if(prog.reps) return prog.reps;
      var pSrc = matchingHistorySet(ex, s, lh);
      if(prog.repBump && pSrc && /^\d+$/.test(String(pSrc.reps||"").trim())){
        var rNum = parseInt(String(pSrc.reps).trim(), 10);
        return String(Math.min(prog.maxReps || MAX_REPS, rNum + prog.repBump));
      }
    }
    var src = matchingHistorySet(ex, s, lh);
    return src && src.reps ? String(src.reps).trim() : "";
  }
  var sug = parseSuggestedTarget(d);
  return sug && sug.reps ? sug.reps : "";
}
function asShown(ex, s, lh, def){
  var reps = s.reps.trim() ? s.reps : carriedReps(ex, s, lh, def);
  var weight = s.weight.trim() ? s.weight : carriedWeight(ex, s, lh, def);
  return (reps === s.reps && weight === s.weight) ? s : Object.assign({}, s, { reps:reps, weight:weight });
}
function stepRepsValue(ex, s, def, lh, delta){
  var raw = s.reps.trim();
  var ghost = raw ? "" : carriedReps(ex, s, lh, def);
  var src = raw || ghost;
  var next;
  if(src && /^\d+$/.test(src)){
    next = parseInt(src, 10) + delta;
  } else {
    var range = parseRepRange(def && def.reps);
    var base = range ? range.min : 1;
    next = delta > 0 ? base : Math.max(1, base - 1);
  }
  return String(Math.max(1, Math.min(MAX_REPS, next)));
}
function stepWeightValue(ex, s, def, lh, delta){
  var step = weightStepFor(def);
  var isBw = !!(def && def.load === "bw");
  var isAssist = !!(def && def.load === "assist");
  var isSideNote = /45-degree leg press|light two-leg press/i.test(ex.name);
  var raw = s.weight.trim() || carriedWeight(ex, s, lh, def);
  var parsed = parseLoad({ weight:raw }, def);
  if(isAssist){
    var help = parsed ? Math.abs(parsed.signed) : 0;
    var nextHelp = Math.max(0, Math.min(MAX_WEIGHT_KG, Math.round((help + delta * step) * 100) / 100));
    return String(nextHelp);
  }
  if((parsed && parsed.bw) || (isBw && !raw)){
    var signed = parsed ? parsed.signed : 0;
    var nextSigned = Math.max(-MAX_WEIGHT_KG, Math.min(MAX_WEIGHT_KG, Math.round((signed + delta * step) * 100) / 100));
    return nextSigned === 0 ? "BW" : (nextSigned > 0 ? "BW+" + nextSigned : "BW" + nextSigned);
  }
  var perSide = (parsed && parsed.perSide) || (!raw && isSideNote);
  var kg = parsed ? parsed.kg : 0;
  var nextKg = Math.max(0, Math.min(MAX_WEIGHT_KG, Math.round((kg + delta * step) * 100) / 100));
  return perSide ? nextKg + "/side" : String(nextKg);
}

function totals(b, sessId){
  var t={ volume:0, bwSets:0, done:0, planned:0, warmupsDone:0, exercisesDone:0, rests:[], firstDone:null, lastDone:null, invalid:0, unticked:0, untickedList:[], prs:0 };
  b.exercises.forEach(function(ex){
    var def = defOf(ex, sessId), any=false;
    if(prSetId(ex, def, priorBestForExercise(ex.name, b))) t.prs++;
    ex.sets.forEach(function(s, idx){
      var wu = isWarmup(s);
      if(!wu) t.planned++;
      if(!s.done){
        if(s.reps.trim()){
          t.unticked++;
          t.untickedList.push(ex.name+" (set "+(idx+1)+")");
        }
        return;
      }
      if(invalidSet(s,def)){ t.invalid++; return; }
      if(s.restBefore!=null && s.restBefore<=MAX_REST_GAP_SEC) t.rests.push(s.restBefore);
      if(s.doneAt){
        if(t.firstDone===null || s.doneAt<t.firstDone) t.firstDone=s.doneAt;
        if(t.lastDone===null || s.doneAt>t.lastDone) t.lastDone=s.doneAt;
      }
      if(wu){ t.warmupsDone++; return; }
      any=true;
      t.done++;
      var load=parseLoad(s,def);
      if(load.bw) t.bwSets++;
      if(!def || def.unit!=="s") t.volume += load.kg * Number(s.reps);
    });
    if(any) t.exercisesDone++;
  });
  return t;
}

function setText(s, ex, def){
  var unit = def && def.unit==="s" ? " s" : "";
  var load = parseLoad(s, def);
  var base = (load ? load.label : s.weight.trim() || "? kg")+"×"+(s.reps.trim() || "?")+unit;
  if(s.kind === "warmup") base += " (W)";
  else if(s.kind === "drop") base += " (D)";
  if(s.rir) base += " @RIR "+s.rir;
  return base;
}

function linkedEntryFor(b, key, history){
  if(!b) return null;
  history = history || state.history;
  if(b.savedHistoryId){
    return history.find(function(h){ return h.id===b.savedHistoryId; }) || null;
  }
  if(!("savedHistoryId" in b) && b.logDate){
    return history.find(function(h){ return h.bookKey===key && h.dateKey===b.logDate; }) || null;
  }
  return null;
}
function linkedHistoryEntry(b){ return linkedEntryFor(b, bkey()); }

function exercisesSignature(list){
  return JSON.stringify((list||[]).map(function(e){
    return [e.name, (e.sets||[]).map(function(s){ return [s.reps, s.weight, s.done, s.kind||"working", s.rir||""]; })];
  }));
}
function hasUnsavedWork(b, key){
  if(!b || !hasAnyUserData(b)) return false;
  var linked = linkedEntryFor(b, key);
  if(linked) return exercisesSignature(b.exercises) !== exercisesSignature(linked.exercises);
  return b.exercises.some(function(ex){
    return ex.custom || ex.swappedFrom || ex.sets.some(function(s){ return s.done || s.reps.trim() || s.weight.trim(); });
  });
}
// Opened again on a later day, so ticks are corrections, not live sets.
function isPastWorkout(b){
  return !!b.logDate && b.logDate !== dateKey() && (!b.lastDoneAt || (Date.now() - b.lastDoneAt)/1000 > MAX_REST_GAP_SEC);
}
function finishBook(b){
  if(b.finishedAt) return;
  var now = Date.now();
  b.finishedAt = b.lastDoneAt && (now - b.lastDoneAt)/1000 > LATE_FINISH_SEC ? b.lastDoneAt : now;
}

// Rest is counted up to the upper target of the exercise just done (e.g. 3:00
// on a 2–3 min lift). Anything past that is set-up and lifting.
function syncTiming(b){
  var restAfter = new Map();
  b.exercises.forEach(function(e){
    var def = defOf(e), rest = parseRestTarget(def && def.rest).max;
    e.sets.forEach(function(s){ restAfter.set(s, rest); });
  });
  var done = Array.from(restAfter.keys())
    .filter(function(s){ return s.done && s.doneAt!=null; })
    .sort(function(a,c){ return a.doneAt - c.doneAt; });
  var last = null;
  done.forEach(function(s, i){
    if(last===null){
      s.restBefore = null;
    } else {
      var base = (s.restStartAt!=null && s.restStartAt>=last && s.restStartAt<=s.doneAt) ? s.restStartAt : last;
      var gap = Math.round((s.doneAt - base)/1000);
      s.restBefore = gap > MAX_REST_GAP_SEC ? null : Math.min(restAfter.get(done[i-1]), Math.max(0, gap));
    }
    last = s.doneAt;
  });
  if(last !== b.lastDoneAt) b.restStart = last;
  b.lastDoneAt = last;
  var linked = linkedHistoryEntry(b);
  if(last===null){
    var undone = b.exercises.some(function(e){ return e.sets.some(function(s){ return s.prevDoneAt && b.logDate===dateKey(new Date(s.prevDoneAt)); }); });
    b.startedAt = b.restStart = null;
    if(!undone || b.logDate===dateKey()){ b.finishedAt = null; b.logDate = linked ? linked.dateKey : null; }
  } else {
    b.startedAt = done[0].doneAt;
    if(!b.logDate){
      b.logDate = linked ? linked.dateKey : dateKey(new Date(done[0].doneAt));
    }
  }
}

function workoutDate(b,t){
  return b.logDate || (t && t.firstDone ? dateKey(new Date(t.firstDone)) : dateKey());
}

function elapsedSec(b, t){
  var times = b.exercises.flatMap(function(e){
    var def = defOf(e);
    return e.sets.filter(function(s){ return s.done && s.doneAt!=null && !invalidSet(s, def); }).map(function(s){ return s.doneAt; });
  }).sort(function(a,c){ return a-c; });
  if(!times.length) return null;
  var total = 0;
  for(var i=1;i<times.length;i++){
    var gap = (times[i] - times[i-1]) / 1000;
    if(gap > 0 && gap <= MAX_REST_GAP_SEC) total += gap;
  }
  var last = times[times.length - 1];
  var end = b.finishedAt || Date.now();
  var tail = (end - last) / 1000;
  if(tail > 0 && tail <= (b.finishedAt ? MAX_REST_GAP_SEC : LATE_FINISH_SEC)) total += tail;
  return Math.max(0, total);
}
function elapsedText(b,t){ var s=elapsedSec(b,t); return s===null ? "0:00" : fmt(s); }

function lastRestTarget(b){
  var bestAt = -1, target = { min:120, max:180 };
  b.exercises.forEach(function(ex){
    var def = defOf(ex);
    ex.sets.forEach(function(s){
      if(s.done && s.doneAt!=null && s.doneAt>bestAt){
        bestAt = s.doneAt;
        target = parseRestTarget(def && def.rest);
      }
    });
  });
  return target;
}

function daysBetween(a, b){ return Math.round((Date.parse(b+"T12:00:00Z") - Date.parse(a+"T12:00:00Z")) / 86400000); }
function historyTime(h){
  var last = 0;
  (h.exercises||[]).forEach(function(e){ (e.sets||[]).forEach(function(s){ if(s.done && s.doneAt > last) last = s.doneAt; }); });
  return last || h.savedAt || 0;
}
function compareHistoryChron(a, b){
  if(a.dateKey !== b.dateKey) return a.dateKey < b.dateKey ? -1 : 1;
  return historyTime(a) - historyTime(b);
}

// Week numbers can be used again. A new program, a big step back in week number, or
// the same session weeks later, starts a new run.
function weekHistory(week, b){
  var linked = linkedHistoryEntry(b);
  var list = state.history.slice();
  var draft = !linked && b && b.logDate && b.lastDoneAt ? { id:"draft", draft:true, plan:planOf(b), week:state.week, bookKey:bkey(), dateKey:b.logDate, savedAt:b.lastDoneAt } : null;
  if(draft) list.push(draft);
  list.sort(compareHistoryChron);
  var run = 0, prevWeek = null, prevPlan = null, seen = {}, target = null;
  var anchor = draft || linked;
  if(anchor && String(anchor.week)!==String(week)) anchor = null;
  var runs = list.map(function(h){
    var w = Number(h.week)||1;
    if(prevWeek!==null && (planOf(h)!==prevPlan || prevWeek - w >= 4 || (seen[h.bookKey] && daysBetween(seen[h.bookKey], h.dateKey) >= CYCLE_GAP_DAYS))){ run++; seen = {}; }
    seen[h.bookKey] = h.dateKey;
    prevWeek = w;
    prevPlan = planOf(h);
    if(anchor ? h===anchor : (prevPlan===PLAN && String(h.week)===String(week))) target = run;
    return run;
  });
  return list.filter(function(h, i){ return runs[i]===target && !h.draft && String(h.week)===String(week); });
}
function weekSessionsSaved(week, b){
  return new Set(weekHistory(week, b).map(function(h){ return h.sessionId; })).size;
}

function normName(n){ return String(n||"").replace(/\s*\(.*?\)\s*/g," ").trim().toLowerCase(); }

// "Before" is decided by when a workout happened, never by its week number, so
// sessions done out of order and repeated week numbers still count.
function isPriorHistory(h, currentBook){
  var linked = linkedHistoryEntry(currentBook);
  if(linked && h.id === linked.id) return false;
  var day = currentBook && currentBook.logDate;
  if(!day) return true;
  if(h.dateKey !== day) return h.dateKey < day;
  return !currentBook.startedAt || historyTime(h) <= currentBook.startedAt;
}

function lastFromHistoryLoose(name, currentBook){
  function find(exact){
    var best = null;
    state.history.forEach(function(h){
      if(!isPriorHistory(h, currentBook)) return;
      (h.exercises||[]).forEach(function(e){
        var match = exact ? (e.name===name) : (normName(e.name)===normName(name));
        if(!match) return;
        var done = (e.sets||[]).filter(function(s){ return s.done && !isWarmup(s); });
        if(!done.length) return;
        if(!best || compareHistoryChron(h, best.h) > 0) best = { h:h, e:e, done:done };
      });
    });
    return best;
  }
  return find(true) || find(false);
}

function priorBestForExercise(name, currentBook){
  var best = {};
  var targetNorm = normName(name);
  state.history.forEach(function(h){
    (h.exercises||[]).forEach(function(e){
      if(normName(e.name) !== targetNorm || !isPriorHistory(h, currentBook)) return;
      (e.sets||[]).forEach(function(s){
        if(!s.done || isWarmup(s)) return;
        var est = strengthOf(s, e.def||null);
        if(est && !(best[est.metric] >= est.score)) best[est.metric] = est.score;
      });
    });
  });
  return best;
}

// One record per exercise: the best set of the day, if it beats all history.
function prSetId(ex, def, prior){
  var top = null;
  ex.sets.forEach(function(s){
    if(!s.done || isWarmup(s) || invalidSet(s, def)) return;
    var cur = strengthOf(s, def);
    if(!cur || prior[cur.metric]==null || cur.score <= prior[cur.metric] + 0.01) return;
    var gain = cur.score / prior[cur.metric];
    if(!top || gain > top.gain) top = { id:s.id, gain:gain };
  });
  return top && top.id;
}

function bwLabel(signed){ return "BW"+(signed>0?"+":"")+(signed||""); }

function formatLoadInput(load, def){
  if(!load) return "";
  if(def && def.load === "assist") return load.signed === 0 ? "BW" : String(Math.abs(load.signed));
  if(load.bw) return load.signed === 0 ? "BW" : bwLabel(load.signed);
  return load.perSide ? load.kg + "/side" : String(load.kg);
}
function formatSignedLoadInput(top, nextSigned, def){
  if(def && def.load === "assist") return nextSigned === 0 ? "BW" : String(Math.abs(nextSigned));
  if(top.bw) return nextSigned === 0 ? "BW" : bwLabel(nextSigned);
  return top.perSide ? nextSigned + "/side" : String(nextSigned);
}

// Double progression: earn every rep in the range on every set, then add load.
function progressionPlan(def, lh){
  if(!def || !lh || !lh.done.length) return null;
  var range = parseRepRange(def.reps);
  if(!range) return null;
  var lhDef = lh.e.def || def;
  var straight = lh.done.filter(function(s){ return s.kind !== "drop"; });
  if(!straight.length) straight = lh.done;
  var sets = straight.map(function(s){ return { reps:Number(s.reps)||0, load:parseLoad(s, lhDef) }; })
    .filter(function(x){ return x.reps > 0 && x.load; });
  if(!sets.length) return null;
  var top = sets.reduce(function(a, x){ return x.load.signed > a.load.signed ? x : a; }).load;
  var planned = (lh.e.sets||[]).filter(function(s){ return !isWarmup(s) && s.kind !== "drop"; }).length;
  var split = lh.e.defId && lh.h.exercises.filter(function(e){ return e.defId === lh.e.defId; }).length > 1;
  var needed = split ? def.sets||1 : Math.min(def.sets||1, planned||1);
  var minReps = Math.min.apply(null, sets.map(function(x){ return x.reps; }));
  var sameLoad = sets.every(function(x){ return x.load.signed === top.signed && x.load.perSide === top.perSide; });
  var allTop = minReps >= range.max;
  var unit = def.unit === "s" ? " s" : " reps";
  var topInput = formatLoadInput(top, lhDef);

  if(sets.length < needed){
    return { text:"Next target: complete all "+needed+" sets at "+top.label+" before adding load.", progressed:false, mode:"hold" };
  }
  if(allTop && !sameLoad){
    return { text:"Next target: use "+top.label+" for every set.", progressed:true, mode:"load", weight:topInput, reps:String(range.max), lastWeightLabel:top.label };
  }
  if(top.bw && top.signed === 0 && def.unit !== "s"){
    var ready = Math.max(8, range.max);
    if(minReps >= ready){
      return { text:"Next target: "+ready+"+ strict reps on every set — ready for BW+2.5 kg.", progressed:true, mode:"load", weight:"BW+2.5", reps:String(range.min), lastWeightLabel:"BW" };
    }
    if(allTop){
      return { text:"Next target: hit "+range.max+" reps on every set — build to "+ready+" before adding weight.", progressed:true, mode:"reps", weight:"BW", reps:String(Math.min(ready, minReps + 1)), lastWeightLabel:"BW" };
    }
    return { text:"Next target: push strict reps toward "+range.max+" (last lowest set: "+minReps+").", progressed:true, mode:"reps", weight:"BW", reps:null, repBump:1, maxReps:range.max, lastWeightLabel:"BW" };
  }
  if(allTop){
    var next = Math.round((top.signed + (def.kind === "isolation" && !top.bw && def.unit !== "s" ? 1.25 : 2.5)) * 100) / 100;
    if(top.bw && top.signed < 0) next = Math.min(0, next);
    var nextLabel = top.bw ? (next === 0 ? "strict BW" : bwLabel(next)+" kg") : next+(top.perSide?"/side":" kg");
    return { text:"Next target: hit "+range.max+unit+" on every set — progress to "+nextLabel+".", progressed:true, mode:"load", weight:formatSignedLoadInput(top, next, def), reps:String(range.min), lastWeightLabel:top.label };
  }
  if(minReps >= range.min){
    return { text:"Next target: hold "+top.label+" and push "+(def.unit==="s"?"":"reps ")+"toward "+range.max+(def.unit==="s"?" s":"")+".", progressed:true, mode:"reps", weight:topInput, reps:null, repBump:1, maxReps:range.max, lastWeightLabel:top.label };
  }
  return { text:"Next target: hold "+top.label+" and rebuild clean "+(def.unit==="s"?"holds":"reps")+" inside "+def.reps+".", progressed:false, mode:"hold" };
}
function progressionCue(def, lh){
  var p = progressionPlan(def, lh);
  return p ? p.text : "";
}

function extractSuggestion(note){
  if(!note) return "";
  var m = /Suggested:\s*([^.]+(?:\.[^.]+)?\.)/i.exec(note);
  if(m) return "Suggested: " + m[1].trim();
  if(/^New exercise/i.test(note)) return note.split(".")[0] + ".";
  return "";
}

function logText(b, meals, opts){
  opts = opts||{};
  var sess = opts.session || sessionById(state.sessionId);
  var lines = ["Log this workout: Week "+(opts.week||state.week)+" · "+sess.label+(opts.date?" · "+fmtDate(opts.date):"")];
  b.exercises.forEach(function(ex){
    var def = opts.defs ? (ex.def || opts.defs[ex.defId] || opts.defs[ex.defName] || null) : defOf(ex);
    var done = ex.sets.filter(function(s){ return s.done; });
    if(!done.length) return;
    lines.push("- "+ex.name+": "+done.map(function(s){ return setText(s,ex,def); }).join(", "));
  });
  if(opts.date && state.bodyweightByDate && Number.isFinite(state.bodyweightByDate[opts.date])){
    lines.push("");
    lines.push("Bodyweight ("+fmtDate(opts.date)+"): "+state.bodyweightByDate[opts.date]+" kg");
  }
  var eaten = MEALS.filter(function(m){ return mealOf(meals,m.id).eaten; }).length;
  lines.push("");
  lines.push("Meals"+(opts.date?" ("+fmtDate(opts.date)+")":"")+": "+eaten+" / "+MEALS.length+" eaten");
  MEALS.forEach(function(m){
    var st = mealOf(meals,m.id);
    var note = String(st.note||"").trim();
    if(!st.eaten && note==="") return;
    var swapTag = mealOptionTag(m, st);
    lines.push("- "+m.name+swapTag+": "+(st.eaten?"eaten":"not ticked")+(note!==""?" — "+note:""));
  });
  return lines.join("\n");
}

function historyText(h){
  var sess = sessionById(h.sessionId);
  var defs = {};
  sess.exercises.forEach(function(d){ if(d.id) defs[d.id]=d; defs[d.name]=d; });
  (h.exercises||[]).forEach(function(e){
    if(e.def){
      if(e.defId && !defs[e.defId]) defs[e.defId]=e.def;
      if(e.defName && !defs[e.defName]) defs[e.defName]=e.def;
    }
  });
  var meals = mergedMealsForHistory(h);
  var txt = logText({exercises:h.exercises}, meals, {session:sess, week:h.week, date:h.dateKey, defs:defs});
  txt = txt.replace("Log this workout:", "Workout log:");
  var t = h.totals||{};
  txt += "\n\nSets: "+(t.done||0)+" / "+(t.planned||0)+" · Volume: "+volumeText(t.volume||0)+" kg"+(t.elapsedSec?" · Time: "+fmt(t.elapsedSec):"");
  return txt;
}

function mealsDayText(dk, meals){
  var eaten = MEALS.filter(function(m){ return mealOf(meals,m.id).eaten; }).length;
  var lines = ["Meals ("+fmtDate(dk)+"): "+eaten+" / "+MEALS.length+" eaten"];
  MEALS.forEach(function(m){
    var st = mealOf(meals,m.id);
    var note = String(st.note||"").trim();
    if(!st.eaten && note==="") return;
    var swapTag = mealOptionTag(m, st);
    lines.push("- "+m.name+swapTag+": "+(st.eaten?"eaten":"not ticked")+(note!==""?" — "+note:""));
  });
  return lines.join("\n");
}

function csvEsc(v){
  var s = String(v==null?"":v);
  return /[",\r\n]/.test(s) ? '"'+s.replace(/"/g,'""')+'"' : s;
}
function exportHistoryCsv(){
  var rows = [["date","week","session","exercise","set_number","set_type","reps","weight","volume_kg","e1rm_kg","rir","rest_sec"].join(",")];
  var sorted = state.history.slice().sort(compareHistoryChron);
  sorted.forEach(function(h){
    var sessLabel = sessionById(h.sessionId).label;
    (h.exercises||[]).forEach(function(ex){
      var def = ex.def || null;
      (ex.sets||[]).forEach(function(s, idx){
        if(!s.done) return;
        var ld = parseLoad(s, def);
        var wu = isWarmup(s);
        var vol = (ld && (!def || def.unit!=="s") && !wu) ? (ld.kg * Number(s.reps)) : 0;
        var est = wu ? null : strengthOf(s, def);
        rows.push([
          h.dateKey, h.week, sessLabel, ex.name, idx+1, s.kind||"working",
          s.reps, ld ? ld.label : s.weight, vol,
          est && est.e1rm ? est.e1rm : "",
          s.rir||"", s.restBefore!=null ? s.restBefore : ""
        ].map(csvEsc).join(","));
      });
    });
  });
  // Excel reads the file as UTF-8 only when it starts with a byte order mark.
  return "\ufeff" + rows.join("\r\n");
}

function copyText(text, cb){
  function fallback(){
    try {
      var ta=document.createElement("textarea");
      ta.value=text; ta.setAttribute("readonly","");
      ta.style.position="fixed"; ta.style.opacity="0";
      document.body.appendChild(ta);
      ta.select(); ta.setSelectionRange(0,text.length);
      var ok=document.execCommand("copy");
      document.body.removeChild(ta);
      cb(ok);
    } catch(e){ cb(false); }
  }
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(function(){ cb(true); }, fallback);
  } else fallback();
}

// ---------- Rest Alert (Beep + Screen Flash) & Wake Lock ----------
var wakeLockSentinel = null, wakeLockPending = false;
function needsWakeLock(){
  var prefs = getPrefs();
  var b = book(false);
  return !!prefs.wakeLock && state.tab === "workout" && document.visibilityState === "visible" && !b.finishedAt;
}
function syncWakeLock(){
  var need = needsWakeLock();
  if(need && navigator.wakeLock && navigator.wakeLock.request && !wakeLockSentinel && !wakeLockPending){
    wakeLockPending = true;
    navigator.wakeLock.request("screen").then(function(s){
      if(!needsWakeLock()){ s.release().catch(function(){}); return; }
      wakeLockSentinel = s;
      s.addEventListener("release", function(){ if(wakeLockSentinel === s) wakeLockSentinel = null; });
    }).catch(function(){}).then(function(){ wakeLockPending = false; });
  } else if(!need && wakeLockSentinel){
    wakeLockSentinel.release().catch(function(){});
    wakeLockSentinel = null;
  }
}

// iOS only lets sound play from an audio context that a tap has started, so the
// tick that starts the rest timer also readies the chime.
var audioCtx = null;
function primeAudio(){
  if(!getPrefs().restSound) return;
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return;
    if(!audioCtx || audioCtx.state === "closed") audioCtx = new AC();
    if(audioCtx.state !== "running"){
      var p = audioCtx.resume();
      if(p && p.catch) p.catch(function(){});
    }
  } catch(_){}
}

function triggerRestAlert(){
  var prefs = getPrefs();
  if(prefs.restFlash){
    document.body.classList.remove("rest-flash");
    void document.body.offsetWidth;
    document.body.classList.add("rest-flash");
    setTimeout(function(){ document.body.classList.remove("rest-flash"); }, 1600);
  }
  if(prefs.restSound){
    try {
      primeAudio();
      var ctx = audioCtx;
      if(!ctx || ctx.state !== "running") return;
      var now = ctx.currentTime;
      [880, 1174.66].forEach(function(freq, i){
        var osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.16);
        gain.gain.setValueAtTime(0.001, now + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.16 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.18);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now + i * 0.16);
        osc.stop(now + i * 0.16 + 0.2);
      });
    } catch(_){}
  }
}

// ---------- Plate Calculator ----------
var PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
function calcPlatesPerSide(targetKg, barKg, perSideMode){
  var perSide = perSideMode ? targetKg : (targetKg - barKg) / 2;
  if(!Number.isFinite(perSide) || perSide <= 0) return { plates:[], loaded:perSideMode ? 0 : barKg, remainder:0 };
  var rem = Math.round(perSide * 100) / 100;
  var out = [];
  PLATES.forEach(function(p){
    while(rem + 0.001 >= p && out.length < 12){
      out.push(p);
      rem = Math.round((rem - p) * 100) / 100;
    }
  });
  var sumSide = out.reduce(function(a,c){ return a+c; }, 0);
  return {
    plates:out,
    perSideLoaded:Math.round(sumSide * 100) / 100,
    loaded:perSideMode ? Math.round(sumSide * 100) / 100 : Math.round((barKg + sumSide * 2) * 100) / 100,
    remainder:rem
  };
}

// ---------- SVG Sparkline Helper ----------
function renderSparklineSvg(points, unitSuffix){
  if(!points || points.length < 2) return "";
  var w = 320, h = 56, padX = 8, padY = 10;
  var vals = points.map(function(p){ return p.y; });
  var minV = Math.min.apply(null, vals), maxV = Math.max.apply(null, vals);
  if(maxV - minV < 0.01){ minV -= 1; maxV += 1; }
  var coords = points.map(function(p, i){
    var x = padX + (i / (points.length - 1)) * (w - padX * 2);
    var y = h - padY - ((p.y - minV) / (maxV - minV)) * (h - padY * 2);
    return { x:Math.round(x*10)/10, y:Math.round(y*10)/10, v:p.y };
  });
  var path = coords.map(function(c, i){ return (i===0?"M":"L")+c.x+" "+c.y; }).join(" ");
  var area = path + " L"+coords[coords.length-1].x+" "+(h-2)+" L"+coords[0].x+" "+(h-2)+" Z";
  var dots = coords.map(function(c, i){
    var fill = i === coords.length - 1 ? "#2ed67b" : "#6cb8ff";
    return '<circle cx="'+c.x+'" cy="'+c.y+'" r="'+(i===coords.length-1?3.8:2.6)+'" fill="'+fill+'"/>';
  }).join("");
  return '<svg class="spark" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none" role="img" aria-label="Trend from '+vals[0]+(unitSuffix||"")+' to '+vals[vals.length-1]+(unitSuffix||"")+'">'+
    '<path d="'+area+'" fill="rgba(108,184,255,0.12)"/>'+
    '<path d="'+path+'" fill="none" stroke="#6cb8ff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'+
    dots+'</svg>';
}

// ---------- rendering ----------
var app = document.getElementById("app");
var modalBackdrop = document.getElementById("modalBackdrop");
var modalSheet = document.getElementById("modalSheet");
var ui = {
  clearAsk:false,
  importAsk:null,
  deleteHistId:null,
  swapExId:null,
  status:"",
  histStatus:{},
  expanded:new Set(),
  day:dateKey(),
  mealDate:dateKey(),
  histView:"sessions",
  newExDraft:"",
  bwError:"",
  bwDraft:"",
  lastToggle:null,
  activeSetByEx:{},
  repeatLastByEx:{},
  autoSaveUndo:null,
  pendingSync:false,
  restAlertedFor:null,
  modal:null,
  formModal:null,
  plateTarget:"70",
  plateBar:20,
  platePerSide:false
};

function sessionChanged(){
  ui.clearAsk=false;
  ui.status="";
  ui.importAsk=null;
  ui.deleteHistId=null;
  ui.swapExId=null;
  ui.reader=null;
  ui.backupStatus="";
  ui.expanded.clear();
  ui.newExDraft="";
  ui.lastToggle=null;
  ui.activeSetByEx={};
  ui.repeatLastByEx={};
  if(ui.modal === "form"){
    ui.modal = null;
    ui.formModal = null;
  }
}

// The list always reaches a few weeks past the latest one in the log.
function weeksOffered(){
  var used = [state.week].concat(Object.keys(state.books).map(function(k){ return k.split(":")[0]; }),
    state.history.map(function(h){ return h.week; }));
  return used.reduce(function(top, w){ return Math.max(top, Number(w)); }, 1) + 4;
}
function renderHeader(){
  var w=document.getElementById("weekSel"), s=document.getElementById("sessSel");
  var weeks = weeksOffered();
  while(w.options.length > weeks) w.remove(w.options.length-1);
  while(w.options.length < weeks) w.appendChild(new Option("Week "+(w.options.length+1), String(w.options.length+1)));
  // Also list a session outside this week's plan while it holds a workout.
  var list = SESSIONS.filter(function(x){
    var k = state.week+":"+x.id;
    return PLANNED.includes(x) || x.id===state.sessionId || hasUnsavedWork(state.books[k], k);
  });
  var ids = list.map(function(x){ return x.id; }).join();
  if(s.dataset.ids !== ids){
    s.dataset.ids = ids;
    s.replaceChildren.apply(s, list.map(function(x){ return new Option(x.label, x.id); }));
  }
  w.value=state.week; s.value=state.sessionId;
  document.getElementById("finishBtn").textContent = state.tab==="summary" ? "Workout" : "Finish";
  Array.prototype.forEach.call(document.querySelectorAll("#tabs button"), function(b){
    var active = b.dataset.tab===state.tab;
    b.classList.toggle("on", active);
    b.setAttribute("aria-current", active ? "page" : "false");
  });
  var today = dateKey();
  if(ui.mealDate === ui.day) ui.mealDate = today;
  ui.day = today;
  if(!ui.mealDate || ui.mealDate > today) ui.mealDate = today;
  document.getElementById("dateInd").textContent = fmtDate(today);
  var sess = sessionById(state.sessionId);
  document.getElementById("sessionSub").textContent = "Wk "+state.week+" · "+sess.label;
  document.body.classList.toggle("show-rir", !!getPrefs().showRir);
  updateStats();
  syncWakeLock();
}

function updateStats(){
  var b = book(false), t = totals(b), now = Date.now();
  var restBtn = document.getElementById("restStat");
  restBtn.disabled = !!b.finishedAt;
  var restSec = b.restStart ? Math.max(0, ((b.finishedAt || now) - b.restStart)/1000) : 0;
  var idle = restSec > MAX_REST_GAP_SEC;
  if(idle) restSec = 0;
  var target = lastRestTarget(b);
  var restTxt = fmt(Math.min(restSec, target.max));
  var restReady = !!b.restStart && !b.finishedAt && restSec >= target.min;
  var restDone = !!b.restStart && !b.finishedAt && restSec >= target.max;
  var restPct = Math.min(100, (restSec / Math.max(1, target.min)) * 100);

  if(restReady && ui.restAlertedFor !== b.restStart && document.visibilityState === "visible"){
    ui.restAlertedFor = b.restStart;
    triggerRestAlert();
  }

  document.getElementById("restV").textContent = restTxt;
  var restL = document.getElementById("restL");
  restL.textContent = b.finishedAt ? "Rest · finished" : (restDone ? "Rest done · restart" : (restReady ? "Rest · ready" : (idle || !b.restStart ? "Rest · tap to start" : "Rest · tap to reset")));
  restBtn.classList.toggle("rest-ready", restReady);
  restBtn.setAttribute("aria-label", "Rest timer " + restTxt + " " + restL.textContent);
  var bar = document.getElementById("restBar");
  if(bar) bar.style.width = restPct + "%";

  document.getElementById("volV").textContent = volumeText(t.volume)+" kg";
  document.getElementById("setsV").textContent = t.done+" / "+t.planned;
  var topProg = document.getElementById("topProg");
  if(topProg) topProg.style.width = (t.planned ? Math.min(100, (t.done / t.planned) * 100) : 0) + "%";

  var e=document.getElementById("elapsedV");
  if(e) e.textContent = elapsedText(b,t);
}

// ---------- lazy 3D exercise form viewer ----------
var formPlayer = null;
var formMountedKey = null;
var formLoadToken = 0;
var formWasPlaying = false;
var formModPromise = null;

function disposeFormPlayer(){
  formLoadToken++;
  formWasPlaying = false;
  formMountedKey = null;
  if(formPlayer){
    try { formPlayer.dispose(); } catch(e){}
    formPlayer = null;
  }
}

function formTextFor(ex, def){
  if(def && def.form) return def.form;
  if(ex && ex.name){
    for(var i=0; i<SESSIONS.length; i++){
      var list = SESSIONS[i].exercises || [];
      for(var j=0; j<list.length; j++){
        if(list[j].name === ex.name && list[j].form) return list[j].form;
      }
    }
  }
  return "";
}

function showFormFallback(msg){
  var stage = document.getElementById("form3dStage");
  var spin = document.getElementById("form3dSpinner");
  var fb = document.getElementById("form3dFallback");
  var ctrls = document.getElementById("form3dCtrls");
  if(spin) spin.hidden = true;
  if(stage) stage.hidden = true;
  if(ctrls) ctrls.hidden = true;
  if(fb){
    fb.textContent = msg || "3D form animation unavailable offline";
    fb.hidden = false;
  }
}

function updateFormButtons(){
  var playBtn = document.getElementById("f3dPlay");
  var spdBtn = document.getElementById("f3dSpeed");
  if(playBtn && formPlayer){
    var playing = !!formPlayer.playing;
    playBtn.textContent = playing ? "Pause" : "Play";
    playBtn.setAttribute("aria-pressed", String(!playing));
    playBtn.classList.toggle("on", !playing);
  }
  if(spdBtn && formPlayer){
    var slow = formPlayer.speed < 0.75;
    spdBtn.textContent = slow ? "0.5x" : "1x";
    spdBtn.setAttribute("aria-pressed", String(slow));
    spdBtn.classList.toggle("on", slow);
  }
}

function startFormPlayer(info){
  var token = ++formLoadToken;
  var canvas = document.getElementById("form3dCanvas");
  if(!canvas) return;
  var loadMod = formModPromise || (formModPromise = import("./form3d.js"));
  loadMod.then(function(mod){
    if(token !== formLoadToken || ui.modal !== "form") return;
    var p = mod.createFormPlayer(canvas, {
      accent: 0xff5a4e,
      background: 0x0f1522
    });
    formPlayer = p;
    return p.load(info.clipId).then(function(ok){
      if(!ok || token !== formLoadToken || ui.modal !== "form"){
        if(formPlayer !== p){ try { p.dispose(); } catch(e){} }
        return;
      }
      var spin = document.getElementById("form3dSpinner");
      if(spin) spin.hidden = true;
      var ctrls = document.getElementById("form3dCtrls");
      if(ctrls){
        Array.prototype.forEach.call(ctrls.querySelectorAll("button"), function(b){ b.disabled = false; });
      }
      updateFormButtons();
    });
  }).catch(function(){
    formModPromise = null;
    if(token !== formLoadToken || ui.modal !== "form") return;
    if(formPlayer){
      try { formPlayer.dispose(); } catch(e){}
      formPlayer = null;
    }
    showFormFallback("3D form animation unavailable offline");
  });
}

var modalOpener = null;
function renderModal(){
  var wasOpen = !modalBackdrop.hidden;
  var active = document.activeElement;
  var keep = wasOpen && modalSheet.contains(active) ? { act:active.dataset.act, v:active.dataset.v, k:active.dataset.k } : null;
  Array.prototype.forEach.call(document.body.children, function(el){
    if(el !== modalBackdrop && !/^(SCRIPT|IFRAME)$/.test(el.tagName)) el.inert = !!ui.modal;
  });
  if(ui.modal !== "form" && (formPlayer || formMountedKey)){
    disposeFormPlayer();
  }
  if(!ui.modal){
    ui.formModal = null;
    modalBackdrop.hidden = true;
    modalSheet.classList.remove("form-sheet");
    modalSheet.innerHTML = "";
    if(wasOpen && modalOpener) modalOpener.focus();
    modalOpener = null;
    return;
  }
  if(!wasOpen) modalOpener = active;
  modalBackdrop.hidden = false;
  if(ui.modal === "form" && ui.formModal){
    var key = ui.formModal.clipId + "|" + ui.formModal.name;
    if(wasOpen && formMountedKey === key && modalSheet.querySelector("#form3dCanvas")){
      return;
    }
    disposeFormPlayer();
    modalSheet.classList.add("form-sheet");
    drawModal();
    formMountedKey = key;
    var closeBtn = modalSheet.querySelector('[data-act="closemodal"]');
    if(closeBtn) closeBtn.focus({ preventScroll:true });
    startFormPlayer(ui.formModal);
    return;
  }
  modalSheet.classList.remove("form-sheet");
  drawModal();
  var target = keep && active.id && document.getElementById(active.id) || keep && Array.prototype.find.call(modalSheet.querySelectorAll("button"), function(el){
    return el.dataset.act===keep.act && el.dataset.v===keep.v && el.dataset.k===keep.k;
  });
  (target || modalSheet.querySelector('[data-act="closemodal"]')).focus({ preventScroll:true });
}
function drawModal(){
  if(ui.modal === "form" && ui.formModal){
    var info = ui.formModal;
    var fh = '<div class="sheet-head"><div class="form3d-head-title"><h2 id="modalTitle">'+esc(info.name)+'</h2>';
    if(info.similar) fh += '<span class="similar-pill">Similar movement</span>';
    fh += '</div><button type="button" class="btn sm" data-act="closemodal">Done</button></div>';
    fh += '<div class="form3d-stage" id="form3dStage">'
      + '<canvas id="form3dCanvas" aria-label="Interactive 3D form animation for '+esc(info.name)+'"></canvas>'
      + '<span class="form3d-drag-hint">Drag to rotate</span>'
      + '<div class="form3d-spinner" id="form3dSpinner" role="status"><span class="form3d-ring" aria-hidden="true"></span><span>Loading 3D form…</span></div>'
      + '</div>';
    fh += '<div class="form3d-fallback" id="form3dFallback" role="status" hidden>3D form animation unavailable offline</div>';
    fh += '<div class="form3d-ctrls" id="form3dCtrls">'
      + '<button type="button" class="btn sm" id="f3dPlay" data-act="f3dplay" aria-pressed="false" disabled>Pause</button>'
      + '<button type="button" class="btn sm" id="f3dSpeed" data-act="f3dspeed" aria-pressed="false" disabled>1x</button>'
      + '<button type="button" class="btn sm" id="f3dReset" data-act="f3dreset" disabled>Reset view</button>'
      + '</div>';
    if(info.form){
      fh += '<div class="form3d-cues"><div class="form3d-cues-ttl">Form cues</div><div class="form">'+esc(info.form)+'</div></div>';
    }
    fh += '<p class="form3d-credit">3D motion &amp; models: MIT licensed (Mustafa Cihat Aykaş, devteamdrew).</p>';
    modalSheet.innerHTML = fh;
    return;
  }
  if(ui.modal === "plates"){
    var targetVal = parseFloat(String(ui.plateTarget).replace(",",".")) || 0;
    var calc = calcPlatesPerSide(targetVal, ui.plateBar, ui.platePerSide);
    var platesHtml = calc.plates.length
      ? calc.plates.map(function(p){ return '<span class="plate p'+String(p).replace(".","_")+'">'+p+'</span>'; }).join("")
      : '<span class="muted" style="color:var(--muted);font-size:13.5px">Empty bar / no plates needed</span>';
    var h = '<div class="sheet-head"><h2 id="modalTitle">Plate calculator (kg)</h2><button class="btn sm" data-act="closemodal">Done</button></div>';
    h += '<div class="seg" style="margin-top:0"><button class="'+(!ui.platePerSide?'on':'')+'" data-act="pmode" data-v="total">Barbell total</button><button class="'+(ui.platePerSide?'on':'')+'" data-act="pmode" data-v="side">Per side (leg press)</button></div>';
    h += '<div class="bw-row" style="margin-top:10px"><input id="plateInp" inputmode="decimal" value="'+esc(ui.plateTarget)+'" aria-label="Target weight in kg" placeholder="Weight (kg)"></div>';
    if(!ui.platePerSide){
      h += '<div class="quick-chips">';
      [20, 15, 10, 0].forEach(function(bk){
        h += '<button type="button" class="chip'+(ui.plateBar===bk?' accent':'')+'" data-act="pbar" data-v="'+bk+'">Bar '+bk+' kg</button>';
      });
      h += '</div>';
    }
    h += '<div class="plate-viz" id="plateViz">'+platesHtml+'</div>';
    h += '<div class="kv" style="margin-top:8px"><span>Each side</span><span id="plateSideTxt">'+(calc.plates.length ? calc.plates.join(" + ") + " kg ("+calc.perSideLoaded+" kg/side)" : "0 kg")+'</span></div>';
    h += '<div class="kv"><span>Loaded '+(ui.platePerSide?'per side':'total')+'</span><span id="plateTotalTxt">'+calc.loaded+' kg'+(calc.remainder>0?' (short '+calc.remainder+' kg/side)':'')+'</span></div>';
    modalSheet.innerHTML = h;
    return;
  }
  if(ui.modal === "settings"){
    var prefs = getPrefs();
    var rows = [
      { k:"restSound", l:"Rest complete sound", s:"Play a soft chime when your minimum rest target is hit" },
      { k:"restFlash", l:"Loud-gym screen flash", s:"Pulse a green border flash when rest target hits" },
      { k:"wakeLock", l:"Keep screen awake", s:"Prevent your phone from dimming during an active workout" },
      { k:"showRir", l:"Show RIR effort column", s:"Add optional Reps-in-Reserve (0–4) selector per set" },
      { k:"deload", l:"Deload week (half arm sets)", s:"Halve planned direct biceps & triceps sets so elbows recover (use every 6–8 weeks)" }
    ];
    var sh = '<div class="sheet-head"><h2 id="modalTitle">Workout settings</h2><button class="btn sm" data-act="closemodal">Done</button></div>';
    rows.forEach(function(r){
      sh += '<div class="toggle-row"><div><div class="tl">'+esc(r.l)+'</div><div class="ts">'+esc(r.s)+'</div></div>';
      sh += '<button class="switch" role="switch" aria-checked="'+prefs[r.k]+'" aria-label="'+esc(r.l)+'" data-act="pref" data-k="'+r.k+'"></button></div>';
    });
    sh += '<p class="foot-note">Tip: tap any set number (1, 2, 3) to mark it as Warm-up (W) or Drop set (D).</p>';
    modalSheet.innerHTML = sh;
  }
}

function render(persist){
  renderHeader();
  if(state.tab==="workout") renderWorkout();
  else if(state.tab==="meals") renderMeals();
  else if(state.tab==="summary") renderSummary();
  else renderHistory();
  renderModal();
  if(persist===false) showStorage();
  else save();
}

function renderWorkout(){
  var b = book(false), t = totals(b), sess = sessionById(state.sessionId), h = "";
  var prefs = getPrefs();
  var showRir = !!prefs.showRir, isDeload = !!prefs.deload;
  if(ui.autoSaveUndo){
    h += '<div class="toast" id="autoSaveToast" role="status"><span>Saved yesterday’s <b>'+esc(ui.autoSaveUndo.label)+'</b> ('+esc(fmtDate(ui.autoSaveUndo.dateKey))+') to History.</span><div class="toast-acts"><button type="button" class="btn sm" id="undoAutoSave">Undo</button><button type="button" class="toast-x" id="dismissAutoSave" aria-label="Dismiss notice">×</button></div></div>';
  }
  var logDay = workoutDate(b, t);
  if(b.logDate && logDay !== dateKey()){
    var unsaved = hasUnsavedWork(b, bkey());
    h += '<div class="banner '+(unsaved?'warn':'info')+'">'+(unsaved
      ? 'This workout from <b>'+esc(fmtDate(logDay))+'</b> has changes that are not in History yet. Save it before starting a new one.<div class="banner-actions"><button class="btn sm" id="saveOld">Review and save</button> <button class="btn sm" id="clearOld">Clear it</button></div>'
      : 'This is your saved workout from <b>'+esc(fmtDate(logDay))+'</b>. Edits here update that entry.<div class="banner-actions"><button class="btn sm" id="startFresh">Start a new workout</button></div>')+'</div>';
  }
  if(isDeload){
    h += '<div class="banner warn" id="deloadBanner"><b>Deload week active</b> — direct biceps &amp; triceps sets are halved (2 instead of 4; 1 instead of 2) so elbows and tendons recover. Turn off in Settings next week.</div>';
  }

  // Session muscle preview pills (shows which muscles today hits & lights them emerald once trained)
  var sessMuscles = [], hitMuscles = new Set();
  b.exercises.forEach(function(ex){
    var def = defOf(ex);
    var ms = (def && def.muscles) || (ex.def && ex.def.muscles) || [];
    var hasDone = ex.sets.some(function(s){ return s.done && !isWarmup(s) && !invalidSet(s, def); });
    ms.forEach(function(m){
      if(!sessMuscles.includes(m)) sessMuscles.push(m);
      if(hasDone) hitMuscles.add(m);
    });
  });
  if(sessMuscles.length){
    h += '<div class="muscle-pills" aria-label="Target muscles">'+sessMuscles.map(function(m){
      return '<span class="mpill'+(hitMuscles.has(m)?' hit':'')+'">'+esc(m)+'</span>';
    }).join("")+'</div>';
  }

  var anyBw = b.exercises.some(function(ex){ var d = defOf(ex); return d && d.load==="bw"; });
  h += '<p class="hint">Log weight in kg.'+(anyBw?' Bodyweight sets can leave it blank.':'')+' Tap a set number for <b>W</b> warm-up or <b>D</b> drop set.</p>';
  var wNote = DATA.W[Math.min(Math.max(0, Number(state.week) - 1), DATA.W.length - 1)] || DATA.W[0];
  if(planOf(b)===PLAN && wNote) h += '<p class="hint" id="weekNote">'+esc(wNote)+'</p>';
  if(sess.id==="pull1"||sess.id==="pull2"||sess.id==="armback") h += '<p class="hint">Optional warm-up · 1–2 easy pull-up/chin-up singles, outside working sets.</p>';

  b.exercises.forEach(function(ex){
    var def = defOf(ex);
    var workingSets = ex.sets.filter(function(s){ return !isWarmup(s); });
    var doneCount = workingSets.filter(function(s){ return s.done && !invalidSet(s, def); }).length;
    var allDone = workingSets.length > 0 && doneCount === workingSets.length;
    var badgeCls = allDone ? "done" : (doneCount > 0 ? "active" : "");
    var isDirectArm = isDirectArmDef(def);
    var deloadNote = (isDeload && isDirectArm) ? " · Deload" : "";
    var target = def ? (ex.swappedFrom ? workingSets.length : def.sets)+"×"+def.reps+" · rest "+def.rest+deloadNote+(ex.swappedFrom?" · swapped from "+ex.swappedFrom:"") : "Added exercise · rest as needed";
    var prId = prSetId(ex, def, priorBestForExercise(ex.name, b));

    h += '<section class="ex'+(allDone?' ex-complete':'')+'" data-ex="'+esc(ex.id)+'">';
    h += '<div class="ex-head"><div class="ex-title"><h2>'+esc(ex.name)+'</h2><div class="target">'+esc(target)+'</div></div>';
    var clip = formClipFor(ex.name);
    h += '<div class="ex-head-right">'+(clip?'<button type="button" class="chip accent form-btn" data-act="openform" aria-label="View 3D form for '+esc(ex.name)+'">Form</button>':'')+'<span class="ex-badge '+badgeCls+'">'+(allDone?'✓ ':'')+doneCount+' / '+workingSets.length+'</span></div></div>';

    var lh = lastFromHistoryLoose(ex.name, b);
    var repeatLast = !!(ui.repeatLastByEx && ui.repeatLastByEx[ex.id]);
    if(lh){
      h += '<div class="note hist"><span><b>Last ('+esc(fmtDate(lh.h.dateKey))+', '+esc(sessionById(lh.h.sessionId).label)+'):</b> '+esc(lh.done.map(function(s){return setText(s,lh.e,lh.e.def||null);}).join(", "))+'</span><button type="button" class="chip accent" data-act="copylast">↺ Copy last session</button></div>';
      var plan = progressionPlan(def, lh);
      if(plan && plan.text){
        var repChip = '';
        if(plan.progressed){
          repChip = '<button type="button" class="chip'+(repeatLast?' accent':'')+'" data-act="repeatlast" aria-pressed="'+repeatLast+'">'
            +(repeatLast ? '✓ Repeating last · Use target' : ('Repeat last'+(plan.mode==="load" && plan.lastWeightLabel ? ' ('+esc(plan.lastWeightLabel)+')' : '')))
            +'</button>';
        }
        h += '<div class="note prog-cue"><span>'+esc(plan.text)+'</span>'+repChip+'</div>';
      }
    } else if(def && def.note){
      var sug = extractSuggestion(def.note);
      if(sug) h += '<div class="note suggest">'+esc(sug)+'</div>';
    }

    if(ui.swapExId === ex.id && def && def.swaps && def.swaps.length){
      h += '<div class="swap-box"><div class="swap-ttl">Machine taken? '+(doneCount || ex.sets.some(function(s){ return s.done; }) ? 'Ticked sets stay logged as '+esc(ex.name)+'. The rest move to:' : 'Swap this slot (keeps sets &amp; targets):')+'</div><div class="quick-chips" style="margin-top:0">';
      def.swaps.forEach(function(alt){
        if(alt === ex.name) return;
        h += '<button type="button" class="chip" data-act="doswap" data-val="'+esc(alt)+'">'+esc(alt)+'</button>';
      });
      if(ex.swappedFrom){
        h += '<button type="button" class="chip accent" data-act="doswap" data-val="'+esc(ex.swappedFrom)+'">↺ Restore '+esc(ex.swappedFrom)+'</button>';
      }
      h += '<button type="button" class="chip" data-act="closeswap">Cancel</button></div></div>';
    }

    if(def && (def.form || def.note)){
      h += '<details'+(ui.expanded.has(ex.id)?' open':'')+'><summary>Form &amp; training notes</summary>';
      if(def.form) h += '<div class="form">'+esc(def.form)+'</div>';
      if(def.note) h += '<div class="note">'+esc(def.note)+'</div>';
      h += '</details>';
    }

    var unit = def && def.unit==="s" ? "Seconds" : "Reps";
    var isSideNote = /45-degree leg press|light two-leg press/i.test(ex.name);
    var isBw = !!(def && def.load==="bw");
    var isAssist = !!(def && def.load==="assist");
    var weightInputMode = (isBw || isSideNote || ex.custom) ? "text" : "decimal";
    var wStep = weightStepFor(def);
    var activeId = ui.activeSetByEx && ui.activeSetByEx[ex.id];
    var stepperSet = (activeId && ex.sets.find(function(s){ return s.id === activeId && !s.done; }))
      || ex.sets.find(function(s){ return !s.done; }) || null;
    var stepperSetId = stepperSet ? stepperSet.id : null;
    var stepperTag = "";

    h += '<div class="hdr"><div>Set</div><div>'+unit+'</div><div></div><div>'+(isAssist?'Assist kg':'Weight')+'</div>'+(showRir?'<div>RIR</div>':'')+'<div>✓</div></div>';
    var prevWeight = "";
    var hasBlankWeight = false;
    var workNum = 0;
    ex.sets.forEach(function(s, i){
      var kind = s.kind || "working";
      if(kind !== "warmup") workNum++;
      var carriedW = carriedWeight(ex, s, lh, def);
      var carriedR = carriedReps(ex, s, lh, def);
      var shownSet = asShown(ex, s, lh, def);
      if(s.weight.trim()){ if(kind !== "warmup") prevWeight = s.weight.trim(); }
      else if(prevWeight && !s.done && kind !== "warmup") hasBlankWeight = true;
      var err = s.done ? invalidSet(s, def) : null;
      var ready = !s.done && (shownSet.reps.trim() !== "") && !invalidSet(shownSet, def);
      var prHit = s.id === prId;
      var hasGhostR = !s.done && !s.reps.trim() && !!carriedR;
      var hasGhostW = !s.done && !s.weight.trim() && !!carriedW;
      var repsPlaceholder = hasGhostR ? carriedR : (def ? def.reps : "reps");
      var wtPlaceholder = hasGhostW ? carriedW : (isBw ? "BW" : (isSideNote ? "50/side" : (isAssist ? "help kg" : "kg")));
      var badgeLabel = kind==="warmup" ? "W" : (kind==="drop" ? "D" : String(workNum));
      if(s.id === stepperSetId) stepperTag = kind==="warmup" ? "W" : (kind==="drop" ? "D" : "S"+workNum);

      h += '<div class="set'+(s.done?' done':'')+(kind==="warmup"?' warmup':'')+(kind==="drop"?' drop':'')+(err?' invalid':'')+(ready?' ready':'')+'" data-set="'+esc(s.id)+'" data-tag="'+esc(kind==="warmup"?"W":(kind==="drop"?"D":"S"+workNum))+'">';
      h += '<button type="button" class="n" data-act="settype" title="'+(s.done?'Completed set — tap to confirm changing set type':'Tap to switch Working / Warm-up / Drop set')+'" aria-label="Set '+(i+1)+' type '+kind+'">'+badgeLabel+'</button>';
      h += '<input'+(hasGhostR?' class="has-ghost"':'')+' inputmode="numeric" enterkeyhint="next" aria-label="'+unit+' set '+(i+1)+'" data-f="reps" value="'+esc(s.reps)+'" placeholder="'+esc(repsPlaceholder)+'">';
      h += '<div class="x">×</div>';
      h += '<input'+(hasGhostW?' class="has-ghost"':'')+' type="text" inputmode="'+weightInputMode+'" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="'+(isAssist?'Assistance':'Weight')+' set '+(i+1)+'" data-f="weight" value="'+esc(s.weight)+'" placeholder="'+esc(wtPlaceholder)+'">';
      if(showRir){
        h += '<select class="rir-sel" data-f="rir" aria-label="RIR set '+(i+1)+'">';
        ["","0","1","2","3","4"].forEach(function(rv){
          h += '<option value="'+rv+'"'+(s.rir===rv?' selected':'')+'>'+(rv===""?"—":rv)+'</option>';
        });
        h += '</select>';
      }
      h += '<button class="chk" data-act="toggle" aria-label="Complete set '+(i+1)+'" aria-pressed="'+s.done+'">✓</button>';
      h += '<div class="set-error" role="alert">'+(err?esc(err.message):'')+'</div></div>';

      var metaParts = [];
      if(prHit) metaParts.push('<span class="pr-pill">🏆 PR</span>');
      if(s.done && s.restBefore!==null && s.restBefore!==undefined){
        metaParts.push('<span class="restrec">Rest before this set: '+fmt(s.restBefore)+'</span>');
      }
      if(metaParts.length) h += '<div class="set-meta">'+metaParts.join("")+'</div>';
    });

    if(stepperSetId){
      var rLbl = def && def.unit === "s" ? "Sec" : "Reps";
      var wLbl = isAssist ? "Help" : (isSideNote ? "/side" : "kg");
      h += '<div class="step-bar" data-set-step="'+esc(stepperSetId)+'" data-rlbl="'+esc(rLbl)+'" aria-label="Quick adjust '+esc(stepperTag)+'">';
      h += '<div class="step-grp"><button type="button" class="step-btn" data-act="stepreps" data-delta="-1" aria-label="Decrease '+rLbl.toLowerCase()+' by 1">−1</button><span class="step-lbl"><b data-step-tag>'+esc(stepperTag)+'</b><span>'+rLbl+'</span></span><button type="button" class="step-btn" data-act="stepreps" data-delta="1" aria-label="Increase '+rLbl.toLowerCase()+' by 1">+1</button></div>';
      h += '<div class="step-grp"><button type="button" class="step-btn" data-act="stepwt" data-delta="-1" aria-label="Decrease weight by '+wStep+' kg">−'+wStep+'</button><span class="step-lbl">'+wLbl+'</span><button type="button" class="step-btn" data-act="stepwt" data-delta="1" aria-label="Increase weight by '+wStep+' kg">+'+wStep+'</button></div>';
      h += '</div>';
    }

    var chips = [];
    if(prevWeight && hasBlankWeight){
      chips.push('<button type="button" class="chip" data-act="fillwt" data-val="'+esc(prevWeight)+'">↺ Fill '+esc(prevWeight)+'</button>');
    }
    var hasOpenSet = ex.sets.some(function(s){ return !s.done; });
    if(isBw && hasOpenSet){
      ["BW","+2.5","+5","BW-5"].forEach(function(v){
        chips.push('<button type="button" class="chip" data-act="setw" data-val="'+v+'">'+v+'</button>');
      });
    } else if(isSideNote && hasOpenSet){
      chips.push('<button type="button" class="chip" data-act="setw" data-val="50/side">50/side</button>');
      chips.push('<button type="button" class="chip" data-act="setw" data-val="40/side">40/side</button>');
    }
    if(chips.length) h += '<div class="quick-chips">'+chips.join("")+'</div>';

    h += '<div class="exfoot"><div class="exfoot-left"><button class="link" data-act="addwu">+ Warm-up</button><button class="link" data-act="addset">+ Add set</button>'+(def && def.swaps && def.swaps.length ? '<button class="link dim" data-act="openswap">⇄ '+(ex.swappedFrom?'Swapped':'Swap')+'</button>' : '')+'</div>';
    h += '<div class="exfoot-right">'+(ex.sets.length>1?'<button class="link dim" data-act="rmset">− Remove last set</button>':'')+(ex.custom?'<button class="link dim" data-act="rmex">Remove exercise</button>':'')+'</div></div>';
    h += '</section>';
  });

  h += '<div class="addbox"><input id="newEx" placeholder="Add custom exercise" aria-label="New exercise name" value="'+esc(ui.newExDraft)+'"><button class="btn" id="addExBtn">+ Add exercise</button></div>';
  h += '<div class="clear">';
  if(!ui.clearAsk) h += '<button class="btn danger block" id="clearBtn">Clear current session</button>';
  else h += '<div class="confirm">Clear all sets, reps, weights and timers for <b>Week '+esc(state.week)+' · '+esc(sess.label)+'</b>? Saved history and meals are kept, and logging this session again will save as a new History entry.<div class="btns"><button class="btn" id="clearNo">Cancel</button><button class="btn danger" id="clearYes">Yes, clear session</button></div></div>';
  h += '<p class="foot-note">Drafts stay on this device. Tap Finish to save a snapshot directly to History. Export a backup before switching devices.</p></div>';
  app.innerHTML = h;
}

function bodyweightSummary(dk){
  var map = state.bodyweightByDate || {};
  var keys = Object.keys(map).filter(function(k){ return k <= dk && Number.isFinite(map[k]); }).sort();
  if(!keys.length) return null;
  var recent7 = keys.slice(-7).map(function(k){ return map[k]; });
  var avg7 = Math.round((recent7.reduce(function(a,c){return a+c;},0) / recent7.length) * 10) / 10;
  var prev = keys.length >= 2 ? map[keys[keys.length - 2]] : null;
  var cur = map[keys[keys.length - 1]];
  var delta = prev != null ? Math.round((cur - prev) * 10) / 10 : null;
  return { avg7:avg7, cur:cur, delta:delta, count:keys.length };
}

function showBodyweight(dk){
  var kg = (state.bodyweightByDate||{})[dk], stats = bodyweightSummary(dk);
  document.getElementById("bwCur").textContent = kg != null ? kg+" kg" : "Not logged";
  document.getElementById("bwStat").innerHTML = !stats ? "" :
    '<span>7-entry avg: <b>'+stats.avg7+' kg</b></span>'+(stats.delta!=null?'<span>vs prev: <b>'+(stats.delta>0?'+':'')+stats.delta+' kg</b></span>':'');
}

function renderMeals(){
  var today = dateKey();
  var dk = ui.mealDate || today;
  var isToday = dk === today;
  var m = mealsForDate(dk, false);
  var done = MEALS.filter(function(x){ return mealOf(m,x.id).eaten; }).length;
  var curBw = (state.bodyweightByDate && state.bodyweightByDate[dk] != null) ? String(state.bodyweightByDate[dk]) : "";

  var h = '<div class="day-nav">';
  h += '<button class="btn sm" id="mealPrev" aria-label="‹ Prev day">‹ Prev</button>';
  h += '<div class="day-nav-mid"><div class="day-nav-title">'+esc(fmtDate(dk))+'</div><div class="day-nav-sub">'+(isToday?'Today':'Past day · editable')+'</div></div>';
  h += '<button class="btn sm" id="mealNext" aria-label="Next › day"'+(isToday?' disabled':'')+'>Next ›</button>';
  h += '</div>';
  if(!isToday){
    h += '<div style="text-align:center;margin-top:8px"><button class="chip" id="mealToday">Jump back to today ('+esc(fmtDate(today))+')</button></div>';
  }

  h += '<div class="bw-card">';
  h += '<div class="kv" style="padding:0"><span><b>Morning bodyweight</b></span><span id="bwCur"></span></div>';
  h += '<div class="bw-row"><input id="bwInp" inputmode="decimal" placeholder="Bodyweight in kg (e.g. 74.2)" aria-label="Bodyweight in kg" value="'+esc(ui.bwError ? ui.bwDraft : curBw)+'"'+(ui.bwError?' aria-invalid="true"':'')+' aria-describedby="bwErr"><button class="btn sm" id="bwSaveBtn">Save</button></div>';
  h += '<div class="field-error" id="bwErr" role="alert">'+esc(ui.bwError)+'</div>';
  h += '<div class="bw-stat" id="bwStat"></div>';
  h += '</div>';

  var eatenM = { kcal:0, p:0, c:0, f:0 }, totalM = { kcal:0, p:0, c:0, f:0 };
  MEALS.forEach(function(x){
    var st = mealOf(m, x.id);
    var mm = mealMacrosOf(x, st);
    totalM.kcal += mm.kcal;
    totalM.p += mm.p;
    totalM.c += mm.c;
    totalM.f += mm.f;
    if(st.eaten){
      eatenM.kcal += mm.kcal;
      eatenM.p += mm.p;
      eatenM.c += mm.c;
      eatenM.f += mm.f;
    }
  });

  h += '<div class="meal-prog">';
  h += '<div class="kv" style="padding:0"><span><b>Meals done</b> · '+esc(fmtDate(dk))+'</span><span>'+done+' / '+MEALS.length+'</span></div>';
  h += '<div class="bar"><i style="width:'+(done/MEALS.length*100)+'%"></i></div>';
  h += '<div class="macro-grid" id="macroTotals" aria-label="Daily macro totals">';
  h += '<div class="macro-box cal"><div class="mv">'+volumeText(eatenM.kcal)+'</div><div class="mt">/ '+volumeText(totalM.kcal)+' kcal</div><div class="ml">Calories</div></div>';
  h += '<div class="macro-box pro"><div class="mv">'+eatenM.p+' g</div><div class="mt">/ '+totalM.p+' g</div><div class="ml">Protein</div></div>';
  h += '<div class="macro-box carb"><div class="mv">'+eatenM.c+' g</div><div class="mt">/ '+totalM.c+' g</div><div class="ml">Carbs</div></div>';
  h += '<div class="macro-box fat"><div class="mv">'+eatenM.f+' g</div><div class="mt">/ '+totalM.f+' g</div><div class="ml">Fats</div></div>';
  h += '</div>';
  var lunchOpt = mealOptionOf(mealById("lunch"), mealOf(m, "lunch"));
  var dinnerOpt = mealOptionOf(mealById("dinner"), mealOf(m, "dinner"));
  var hasChicken = (lunchOpt && lunchOpt.id === "chicken") || (dinnerOpt && dinnerOpt.id === "chicken");
  var hasWholeEggs = (lunchOpt && lunchOpt.id === "whole_eggs") || (dinnerOpt && dinnerOpt.id === "whole_eggs");
  var prepBits = [hasChicken ? "Chicken & rice cooked weight" : "Rice cooked weight", "oats dry"];
  if(dinnerOpt && dinnerOpt.id === "eggs_whites") prepBits.push("egg whites liquid");
  if(hasWholeEggs) prepBits.push("whole-egg swaps use non-stick spray (no oil)");
  prepBits.push("oil counted once");
  h += '<p class="foot-note" style="margin-top:8px">Daily plan: ~'+volumeText(totalM.kcal)+' kcal · '+totalM.p+' g P · '+totalM.c+' g C · '+totalM.f+' g F (4 meals, no beef). '+esc(prepBits.join(", "))+'. High-volume tip: hit 140+ g protein daily and add 250–400 kcal on training days if strength stalls or elbows ache.</p>';
  var undo = ui.mealsUndo && ui.mealsUndo.day === dk;
  if(done < MEALS.length) h += '<button class="btn primary block" id="mealAll">'+(done ? 'Log the other '+(MEALS.length-done === 1 ? 'meal' : (MEALS.length-done)+' meals') : 'Log all '+MEALS.length+' meals')+'</button>';
  else if(undo) h += '<button class="btn block" id="mealAllUndo">All meals logged · Undo</button>';
  h += '</div>';

  MEALS.forEach(function(x){
    var st = mealOf(m, x.id);
    var opt = mealOptionOf(x, st);
    var mm = mealMacrosOf(x, st);
    var hasOpts = !!(x.options && x.options.length > 1);
    var itemsText = opt ? opt.items : x.items;
    var macroHtml = x.kcal != null
      ? '<div class="meal-macros" aria-label="'+esc(x.name)+' macros">'
        +'<span class="mtag cal">'+mm.kcal+' kcal</span>'
        +'<span class="mtag pro">'+mm.p+' g P</span>'
        +'<span class="mtag carb">'+mm.c+' g C</span>'
        +'<span class="mtag fat">'+mm.f+' g F</span>'
        +'</div>'
      : '';
    var swapHtml = '';
    if(hasOpts){
      swapHtml = '<div class="meal-swap-row" role="group" aria-label="'+esc(x.name)+' options" style="--meal-opts:'+x.options.length+'">'
        + x.options.map(function(o){
            var active = opt && o.id === opt.id;
            return '<button type="button" class="chip'+(active?' accent':'')+'" data-act="mealswap" data-opt="'+esc(o.id)+'" aria-pressed="'+active+'">'+esc(o.label)+'</button>';
          }).join("")
        + '</div>';
    } else if(x.swap){
      swapHtml = '<div class="swap">'+esc(x.swap)+'</div>';
    }
    h += '<div class="meal'+(st.eaten?' done':'')+'" data-meal="'+x.id+'"><div><h2>'+esc(x.name)+'</h2>'+macroHtml+'<div class="items">'+esc(itemsText)+'</div>'+(hasOpts?'':swapHtml)+'</div>';
    h += '<button class="mchk" data-act="meal" aria-pressed="'+st.eaten+'" aria-label="Mark '+esc(x.name)+' eaten">✓</button>';
    if(hasOpts) h += swapHtml;
    h += '<textarea data-act="mealnote" placeholder="Optional note (what you actually ate)" aria-label="'+esc(x.name)+' note">'+esc(st.note)+'</textarea></div>';
  });
  h += '<p class="foot-note">Meals and bodyweight save per calendar day and stay synced with History. Use Prev/Next above to view rest days or past logs.</p>';
  app.innerHTML = h;
  showBodyweight(dk);
}

function renderSummary(){
  var b = book(false), t = totals(b), sess = sessionById(state.sessionId), dk = workoutDate(b, t), m = state.mealsByDate[dk] || {};
  var mealsDone = MEALS.filter(function(x){ return mealOf(m,x.id).eaten; }).length;
  var avg = t.rests.length ? t.rests.reduce(function(a,c){return a+c;},0)/t.rests.length : null;
  var wk = weekSessionsSaved(state.week, b), wkPlanned = planOf(b)===1 ? 6 : PLANNED.length;
  var text = logText(b, m, { date:dk });

  var h = '<p class="hint">Week '+esc(state.week)+' · '+esc(sess.label)+' · '+esc(fmtDate(dk))+'</p>';
  var existing = linkedHistoryEntry(b), saved = existing && !hasUnsavedWork(b, bkey());
  if(saved) h += '<div class="banner '+(storageIssue?'danger':'info')+'" id="savedStatus" role="status">'+(storageIssue ? 'Not saved on this device. Export a backup in History before leaving.' : '<b>'+esc(ui.status || "Saved in History")+'.</b> To change it, edit the sets in Workout and tap Finish again.')+'</div>';
  if(!t.done && !t.invalid && !t.unticked){
    h += '<div class="banner info" id="emptyFinishNote">No working sets ticked yet — tick your completed sets in Workout, then tap Finish to save to History.</div>';
  }
  if(t.prs > 0){
    h += '<div class="banner gold">🏆 <b>'+t.prs+' new personal record'+(t.prs===1?'':'s')+'</b> set in this session!</div>';
  }
  if(t.unticked > 0){
    var preview = t.untickedList.slice(0, 3).join(", ") + (t.untickedList.length > 3 ? " +"+(t.untickedList.length-3)+" more" : "");
    h += '<div class="banner warn" role="alert"><b>'+t.unticked+' filled-in set'+(t.unticked===1?' is':'s are')+' not ticked:</b> '+esc(preview)+'. Unticked sets are excluded from volume and History.<div class="banner-actions"><button class="btn sm" id="reviewUnticked">Review in Workout</button></div></div>';
  }
  if(t.invalid){
    h += '<div class="banner danger" role="alert">Correct or untick the highlighted sets in Workout before saving or copying.</div>';
  }

  h += '<div class="card"><div class="big3"><div><div class="v">'+t.done+'</div><div class="l">Working sets</div></div><div><div class="v" id="elapsedV">'+elapsedText(b,t)+'</div><div class="l">Active time</div></div><div><div class="v">'+volumeText(t.volume)+'</div><div class="l">Volume (kg)</div></div></div></div>';
  h += '<div class="card"><h2>This week</h2><div class="kv"><span>Week '+esc(state.week)+' sessions saved</span><span>'+wk+' of '+wkPlanned+'</span></div><div class="bar"><i style="width:'+Math.min(100,wk/wkPlanned*100)+'%"></i></div></div>';
  h += '<div class="card"><h2>Key insights</h2>';
  h += '<div class="kv"><span>Average rest</span><span>'+(avg===null?'—':fmt(avg))+'</span></div>';
  h += '<div class="kv"><span>Working sets completed</span><span>'+t.done+' / '+t.planned+'</span></div>';
  if(t.warmupsDone) h += '<div class="kv"><span>Warm-up sets logged</span><span>'+t.warmupsDone+'</span></div>';
  h += '<div class="kv"><span>Exercises with sets</span><span>'+t.exercisesDone+' / '+b.exercises.length+'</span></div>';
  h += '<div class="kv"><span>Meals done ('+esc(fmtDate(dk))+')</span><span>'+mealsDone+' / '+MEALS.length+'</span></div>';
  if(t.bwSets) h += '<div class="kv"><span>Bodyweight sets</span><span>'+t.bwSets+'</span></div>';
  h += '<p class="foot-note">Volume counts working sets (entered kg × reps, including added weight) and excludes warm-ups, body mass, assistance and timed carries. Rest stops counting at each exercise’s upper target. Gaps over 45 min are excluded from active time and rest.</p></div>';

  h += '<div class="card"><h2>By exercise</h2>';
  var any=false;
  b.exercises.forEach(function(ex){
    var def = defOf(ex);
    var done = ex.sets.filter(function(s){ return s.done; });
    if(!done.length) return;
    any=true;
    h += '<div class="kv"><span>'+esc(ex.name)+'</span><span>'+esc(done.map(function(s){ return setText(s,ex,def); }).join(", "))+'</span></div>';
  });
  if(!any) h += '<div class="empty" style="padding:12px">No sets ticked yet.</div>';
  h += '</div>';

  var blocked = !t.done || t.invalid;
  if(!saved) h += '<button class="btn primary block" id="saveHist"'+(blocked?' disabled':'')+'>'+(existing?'Update saved session in History':'Save session to History')+'</button>';
  h += '<div class="card"><h2>Workout and meals log</h2><pre class="log" id="logPre">'+esc(text)+'</pre><button class="btn block" id="copyLog"'+(t.invalid?' disabled':'')+'>Copy workout &amp; meals log</button><div class="status" id="copyStatus"></div><p class="foot-note">Paste the log into Grok Bot chat so your coach can record and review your sets and meals.</p></div>';
  app.innerHTML = h;
}

function weeklyMuscleSets(week, b){
  var counts = {};
  MUSCLE_LIST.forEach(function(m){ counts[m] = 0; });
  var countedKeys = new Set();
  function tallyExercises(exercises, sessId){
    (exercises||[]).forEach(function(ex){
      var def = defOf(ex, sessId) || ex.def || null;
      var ms = (def && def.muscles) || [];
      if(!ms.length) return;
      var workingDone = (ex.sets||[]).filter(function(s){ return s.done && !isWarmup(s); }).length;
      if(!workingDone) return;
      ms.forEach(function(m, idx){
        if(counts[m] == null) counts[m] = 0;
        // Primary muscle gets full working sets, secondary muscles get 0.5 set credit
        counts[m] += idx === 0 ? workingDone : workingDone * 0.5;
      });
    });
  }
  weekHistory(week, b).forEach(function(h){
    countedKeys.add(h.bookKey);
    tallyExercises(h.exercises, h.sessionId);
  });
  Object.keys(state.books||{}).forEach(function(k){
    var draft = state.books[k];
    if(planOf(draft)!==planOf(b) || !k.startsWith(week+":") || countedKeys.has(k) || linkedEntryFor(draft, k)) return;
    if(!draft.logDate || Math.abs(daysBetween(draft.logDate, dateKey())) >= CYCLE_GAP_DAYS) return;
    tallyExercises(state.books[k].exercises, k.split(":")[1]);
  });
  return counts;
}

function renderProgressView(){
  var sorted = state.history.slice().sort(compareHistoryChron);
  var totalVol = sorted.reduce(function(acc, h){ return acc + ((h.totals && h.totals.volume) || 0); }, 0);
  var totalSets = sorted.reduce(function(acc, h){ return acc + ((h.totals && h.totals.done) || 0); }, 0);

  var h = '<div class="card"><div class="big3"><div><div class="v">'+sorted.length+'</div><div class="l">Sessions</div></div><div><div class="v">'+totalSets+'</div><div class="l">Total sets</div></div><div><div class="v">'+volumeText(totalVol)+'</div><div class="l">Lifetime kg</div></div></div></div>';

  // 84-day (12-week) activity heatmap
  var today = dateKey();
  var workDays = new Set(sorted.map(function(x){ return x.dateKey; }));
  var mealDays = new Set(Object.keys(state.mealsByDate||{}).filter(function(dk){
    var m = state.mealsByDate[dk];
    return MEALS.some(function(x){ var st = mealOf(m, x.id); return st.eaten || String(st.note||"").trim()!==""; });
  }));
  h += '<div class="card"><h2>Activity heatmap (last 84 days)</h2><div class="heatmap">';
  for(var d = -83; d <= 0; d++){
    var dk = shiftDateKey(today, d);
    var cls = workDays.has(dk) ? "work" : (mealDays.has(dk) ? "meal" : "");
    if(d === 0) cls += " today";
    h += '<div class="hcell '+cls+'" title="'+esc(fmtDate(dk))+(workDays.has(dk)?' · Workout':(mealDays.has(dk)?' · Meals':''))+'"></div>';
  }
  h += '</div><div class="heat-leg"><span><i style="background:var(--green)"></i>Workout</span><span><i style="background:rgba(108,184,255,.45)"></i>Meals only</span><span><i style="background:var(--surface2);border:1px solid var(--line)"></i>Rest</span></div></div>';

  // Weekly muscle set coverage scaled against the 7-day plan's true weekly targets
  var mCounts = weeklyMuscleSets(state.week, book(false));
  var deloadOn = !!getPrefs().deload;
  var mTargets = {};
  MUSCLE_LIST.forEach(function(m){ mTargets[m] = 0; });
  PLANNED.forEach(function(s){
    s.exercises.filter(planned).forEach(function(def){
      var n = plannedSetsFor(def, deloadOn);
      (def.muscles||[]).forEach(function(m, idx){
        if(mTargets[m] == null) mTargets[m] = 0;
        mTargets[m] += idx === 0 ? n : n * 0.5;
      });
    });
  });
  var anyMuscle = MUSCLE_LIST.some(function(m){ return mCounts[m] > 0; });
  h += '<div class="card"><h2>Week '+esc(state.week)+' muscle coverage (sets)</h2>';
  if(!anyMuscle){
    h += '<p class="foot-note" style="margin-top:0">Complete sets in Week '+esc(state.week)+' to track working sets against your 7-day plan targets.</p>';
  } else {
    MUSCLE_LIST.forEach(function(m){
      var val = Math.round(mCounts[m] * 10) / 10;
      if(val <= 0) return;
      var tgt = Math.round((mTargets[m] || 10) * 10) / 10;
      var pct = Math.min(100, (val / Math.max(1, tgt)) * 100);
      var cls = val >= tgt * 0.75 && val <= tgt * 1.15 ? "opt" : (val > tgt * 1.15 ? "high" : "");
      h += '<div class="mbar-row"><div class="mbar-head"><span>'+esc(m)+'</span><span>'+val+' / '+tgt+' sets</span></div><div class="mbar-track"><i class="'+cls+'" style="width:'+pct+'%"></i></div></div>';
    });
    h += '<p class="foot-note">Primary muscles receive 1 set credit; secondary synergistic muscles receive 0.5. Bars scale to your 7-day plan’s weekly target (green ≥ 75% of target).</p>';
  }
  h += '</div>';

  // Bodyweight trend chart
  var bwKeys = Object.keys(state.bodyweightByDate||{}).sort();
  if(bwKeys.length){
    var bwPts = bwKeys.slice(-20).map(function(k){ return { x:k, y:state.bodyweightByDate[k] }; });
    var firstBw = bwPts[0].y, lastBw = bwPts[bwPts.length - 1].y;
    var diffBw = Math.round((lastBw - firstBw) * 10) / 10;
    h += '<div class="card"><h2>Bodyweight trend</h2>';
    h += '<div class="kv" style="padding-top:0"><span>Latest ('+esc(fmtDate(bwPts[bwPts.length-1].x))+')</span><span>'+lastBw+' kg'+(bwPts.length>=2?' ('+(diffBw>0?'+':'')+diffBw+' kg)':'')+'</span></div>';
    h += renderSparklineSvg(bwPts, " kg");
    h += '</div>';
  }

  // Per-exercise e1RM progression + sparklines
  var byEx = {};
  sorted.forEach(function(item){
    (item.exercises||[]).forEach(function(e){
      var done = (e.sets||[]).filter(function(s){ return s.done && !isWarmup(s); });
      if(!done.length) return;
      var k = normName(e.name);
      if(!byEx[k]) byEx[k] = { name:e.name, entries:[] };
      byEx[k].name = e.name;
      var bestEst = null, topLoad = null, maxReps = 0;
      done.forEach(function(s){
        var ld = parseLoad(s, e.def||null);
        var r = Number(s.reps)||0;
        if(ld && (!topLoad || ld.signed > topLoad.signed)) topLoad = ld;
        if(r > maxReps) maxReps = r;
        var est = strengthOf(s, e.def||null);
        if(est && (!bestEst || (est.metric === bestEst.metric && est.score > bestEst.score))) bestEst = est;
      });
      byEx[k].entries.push({
        dateKey:item.dateKey,
        week:item.week,
        topLoad:topLoad,
        maxReps:maxReps,
        bestEst:bestEst,
        summary:done.map(function(s){ return setText(s,e,e.def||null); }).join(", ")
      });
    });
  });
  var keys = Object.keys(byEx).sort(function(a,b){ return byEx[a].name.localeCompare(byEx[b].name); });
  if(!keys.length){
    h += '<div class="empty">Save at least one workout to see estimated 1RM curves and progression across weeks.</div>';
    return h;
  }
  h += '<div class="card"><h2>Exercise strength curves</h2>';
  keys.forEach(function(k){
    var exItem = byEx[k], list = exItem.entries;
    var first = list[0], last = list[list.length - 1];
    var delta = "1 log", flat = true;
    if(list.length >= 2){
      var sameKind = first.topLoad && last.topLoad && first.topLoad.bw === last.topLoad.bw && first.topLoad.perSide === last.topLoad.perSide;
      if(sameKind && last.topLoad.signed !== first.topLoad.signed){
        var diffKg = Math.round((last.topLoad.signed - first.topLoad.signed) * 100) / 100;
        delta = (diffKg > 0 ? "+" : "") + diffKg + " kg";
        flat = diffKg <= 0;
      } else if(last.maxReps !== first.maxReps){
        var diffR = last.maxReps - first.maxReps;
        delta = (diffR > 0 ? "+" : "") + diffR + " reps";
        flat = diffR <= 0;
      } else {
        delta = "Steady";
      }
    }
    var sparkPts = list.filter(function(en){ return en.bestEst && last.bestEst && en.bestEst.metric === last.bestEst.metric; }).map(function(en){ return { x:en.dateKey, y:Math.round(en.bestEst.score * 10) / 10 }; });
    h += '<div class="prog-row"><div class="prog-head"><span class="prog-name">'+esc(exItem.name)+'</span><span class="prog-delta'+(flat?' flat':'')+'">'+esc(delta)+'</span></div>';
    if(last.bestEst) h += '<div class="prog-sub">'+(last.bestEst.e1rm?'Best est: ':'Best set: ')+esc(last.bestEst.label)+'</div>';
    if(sparkPts.length >= 2) h += renderSparklineSvg(sparkPts, last.bestEst && last.bestEst.e1rm ? " kg" : "");
    h += '<div class="prog-list">'+list.slice(-4).reverse().map(function(en){
      return '<b>'+esc(fmtDate(en.dateKey))+' (Wk '+esc(en.week)+'):</b> '+esc(en.summary);
    }).join('<br>')+'</div></div>';
  });
  h += '</div>';
  return h;
}

function renderHistory(){
  var h = ui.status ? '<p role="status" class="status">'+esc(ui.status)+'</p>' : '';
  h += '<div class="seg" role="tablist"><button role="tab" aria-selected="'+(ui.histView==="sessions")+'" class="'+(ui.histView==="sessions"?'on':'')+'" data-act="hview" data-v="sessions">Sessions</button><button role="tab" aria-selected="'+(ui.histView==="progress")+'" class="'+(ui.histView==="progress"?'on':'')+'" data-act="hview" data-v="progress">Progress</button></div>';

  if(ui.histView === "progress"){
    h += renderProgressView();
  } else {
    var list = state.history.slice().sort(function(a,b){
      var c = compareHistoryChron(b, a);
      return c !== 0 ? c : (b.savedAt - a.savedAt);
    });
    h += '<p class="hint">'+list.length+' session'+(list.length===1?'':'s')+' in History</p>';
    if(!list.length) h += '<div class="empty">No saved sessions yet. After a workout, tap <b>Finish</b> to save it directly to History.</div>';
    list.forEach(function(x){
      var t = x.totals||{};
      var meals = mergedMealsForHistory(x);
      var md = MEALS.filter(function(mm){ return mealOf(meals,mm.id).eaten; }).length;
      h += '<div class="hitem" data-h="'+esc(x.id)+'"><div class="t"><div class="t-info"><h2>'+esc(fmtDate(x.dateKey))+' · '+esc(sessionById(x.sessionId).label)+'</h2><div class="meta">Week '+esc(x.week)+' · '+t.done+'/'+t.planned+' sets · '+volumeText(t.volume||0)+' kg · meals '+md+'/'+MEALS.length+(t.elapsedSec?' · '+fmt(t.elapsedSec):'')+'</div></div>';
      h += '<div class="t-acts"><button class="btn sm" data-act="hedit">Edit</button><button class="btn sm" data-act="hcopy">Copy</button><button class="btn sm danger" data-act="hdelask" aria-label="Delete session">Delete</button></div></div>';
      if(ui.deleteHistId === x.id){
        h += '<div class="confirm">Delete this saved session from History? Your meals for '+esc(fmtDate(x.dateKey))+' are kept.<div class="btns"><button class="btn sm" data-act="hdelno">Cancel</button><button class="btn sm danger" data-act="hdelyes">Yes, delete</button></div></div>';
      }
      h += '<ul>';
      (x.exercises||[]).forEach(function(e){
        var done = (e.sets||[]).filter(function(s){ return s.done; });
        if(!done.length) return;
        h += '<li>'+esc(e.name)+': '+esc(done.map(function(s){ return setText(s,e,e.def||null); }).join(", "))+'</li>';
      });
      h += '</ul><div class="status" style="text-align:left">'+esc(ui.histStatus[x.id]||'')+'</div></div>';
    });

    var workoutDates = new Set(state.history.map(function(x){ return x.dateKey; }));
    var restMealDays = Object.keys(state.mealsByDate).filter(function(dk){
      if(workoutDates.has(dk)) return false;
      var m = state.mealsByDate[dk] || {};
      return MEALS.some(function(x){ var st = mealOf(m, x.id); return st.eaten || String(st.note||"").trim()!==""; });
    }).sort().reverse();
    if(restMealDays.length){
      h += '<div class="card"><h2>Rest-day meals</h2>';
      restMealDays.slice(0, 14).forEach(function(dk){
        var m = state.mealsByDate[dk];
        var md = MEALS.filter(function(mm){ return mealOf(m,mm.id).eaten; }).length;
        h += '<div class="kv"><span>'+esc(fmtDate(dk))+' · '+md+'/'+MEALS.length+' eaten</span><span style="display:flex;gap:6px"><button class="btn sm" data-act="openmeal" data-d="'+esc(dk)+'">View</button><button class="btn sm" data-act="copymeal" data-d="'+esc(dk)+'">Copy</button></span></div>';
      });
      h += '</div>';
    }
  }

  h += syncCard();
  h += '<div class="card"><h2>Backup &amp; export</h2><button class="btn block" id="exportBtn">Export backup (JSON)</button><button class="btn block" id="exportCsvBtn">Export workouts (CSV)</button><button class="btn block" id="importBtn">Import backup (JSON)</button>';
  if(ui.importAsk) h += '<div class="confirm">Replace the data on this device with the backup file ('+ui.importAsk.history.length+' saved sessions)?<div class="btns"><button class="btn" id="importNo">Cancel</button><button class="btn danger" id="importYes">Yes, restore</button></div></div>';
  h += '<div class="status" id="backupStatus" role="status">'+esc(ui.backupStatus||"")+'</div><p class="foot-note">Export JSON keeps a full copy of sessions, meals, bodyweight and history. Export CSV opens cleanly in Excel, Numbers, or Google Sheets.</p></div>';
  app.innerHTML = h;
}

// ---------- actions ----------
// Ticked sets are facts about the exercise they were done on. Only open sets
// move to the new exercise, and a restore moves them back.
function swapExercise(b, ex, nextName){
  if(nextName === ex.name) return;
  var original = ex.swappedFrom || ex.name;
  var origin = nextName === original ? null : original;
  var open = ex.sets.filter(function(s){ return !s.done; });
  var done = ex.sets.filter(function(s){ return s.done; });
  var twin = b.exercises.find(function(e){ return e !== ex && !e.custom && e.defId === ex.defId && e.name === nextName; });
  if(done.length && !open.length){
    if(!window.confirm("All sets of "+ex.name+" are ticked. Relabel them as "+nextName+"?")) return;
    if(twin){
      twin.sets = twin.sets.concat(done);
      b.exercises.splice(b.exercises.indexOf(ex), 1);
    } else { ex.name = nextName; ex.swappedFrom = origin; }
    return;
  }
  open.forEach(function(s){ s.weight = ""; });
  if(twin){
    twin.sets = twin.sets.concat(open);
  } else if(done.length){
    b.exercises.splice(b.exercises.indexOf(ex) + 1, 0, {
      id:uid("e"), name:nextName, defId:ex.defId, defName:ex.defName, def:ex.def, custom:false, swappedFrom:origin, sets:open
    });
  } else {
    ex.name = nextName; ex.swappedFrom = origin;
    return;
  }
  if(done.length) ex.sets = done;
  else b.exercises.splice(b.exercises.indexOf(ex), 1);
}

function storeBodyweight(text){
  var raw = String(text||"").trim();
  ui.bwError = ""; ui.bwDraft = raw;
  if(!raw) return true;
  var m = /^(\d{2,3}(?:[.,]\d+)?)\s*(?:kgs?)?$/i.exec(raw);
  var kg = m ? Math.round(Number(m[1].replace(",",".")) * 10) / 10 : NaN;
  if(!(kg >= 20 && kg <= 350)){
    ui.bwError = "Enter your weight in kg, from 20 to 350 (e.g. 74.2).";
    return false;
  }
  if(!state.bodyweightByDate) state.bodyweightByDate = {};
  state.bodyweightByDate[ui.mealDate || dateKey()] = kg;
  return true;
}

// Puts this session in History, or updates the entry it was saved as.
function saveToHistory(){
  var bk = book(true), t = totals(bk), dk = workoutDate(bk, t), mm = state.mealsByDate[dk] || {};
  if(!t.done || t.invalid || !Number.isFinite(t.volume)) return false;
  var exs = bk.exercises.map(function(e){
    var d = defOf(e);
    return {
      name:e.name,
      defId:e.defId||null,
      defName:e.defName||null,
      custom:!!e.custom,
      swappedFrom:e.swappedFrom||null,
      def:d ? snapDef(d) : null,
      sets:e.sets.map(function(s){
        return { reps:s.reps, weight:s.weight, done:s.done, doneAt:s.doneAt, restBefore:s.restBefore, restStartAt:s.restStartAt||null, kind:s.kind||"working", rir:s.rir||"" };
      })
    };
  });
  var mealsCopy = {};
  MEALS.forEach(function(x){ var s = mealOf(mm, x.id); mealsCopy[x.id] = mealEntry(s.eaten, s.note, s.option, x); });
  finishBook(bk);
  var es = elapsedSec(bk, t);
  var entry = {
    id:uid("h"),
    savedAt:Date.now(),
    finishedAt:bk.finishedAt,
    dateKey:dk,
    plan:planOf(bk),
    week:state.week,
    sessionId:state.sessionId,
    bookKey:bkey(),
    exercises:exs,
    meals:mealsCopy,
    totals:{
      done:t.done,
      planned:t.planned,
      volume:t.volume,
      bwSets:t.bwSets,
      elapsedSec: es===null ? null : Math.round(es),
      avgRest: t.rests.length ? Math.round(t.rests.reduce(function(a,c){return a+c;},0)/t.rests.length) : null
    }
  };
  var existing = linkedHistoryEntry(bk);
  if(existing){
    var idx = state.history.indexOf(existing);
    entry.id = existing.id;
    state.history[idx] = entry;
    bk.savedHistoryId = existing.id;
    ui.status = "Updated in History";
  } else {
    state.history.push(entry);
    bk.savedHistoryId = entry.id;
    ui.status = "Saved to History";
  }
  if(!save()) ui.status = "Session is in memory only. Export a backup before leaving.";
  return true;
}

// A session outside this week's plan has nothing to rebuild, so leave it.
function resetSession(){
  var sess = currentProgram();
  if(sess.exercises.length) state.books[bkey()] = buildBook(sess);
  else {
    delete state.books[bkey()];
    state.sessionId = PLANNED[0].id;
  }
}
function useSession(key){
  var p = key.split(":");
  state.week = p[0]; state.sessionId = p[1]; state.tab = "workout";
  sessionChanged();
}
// Rebuild an editable workout from a History entry.
function bookFromHistory(h){
  var end = historyTime(h);
  var b = {
    plan:planOf(h), startedAt:null, finishedAt:h.finishedAt||end, restStart:null, lastDoneAt:null,
    logDate:h.dateKey, savedHistoryId:h.id, touched:true,
    exercises:h.exercises.map(function(e){
      return { id:uid("e"), name:e.name, defId:e.defId||null, defName:e.defName||null, def:e.def||null, custom:!!e.custom, swappedFrom:e.swappedFrom||null,
        sets:e.sets.map(function(s){ return Object.assign(emptySet(), s, { id:uid("s") }); }) };
    })
  };
  var books = {}; books[h.bookKey] = b;
  hydrateBookDefs({ books:books });
  // Older entries have no finish time. Recover it from the active time.
  var missing = h.finishedAt ? 0 : (h.totals.elapsedSec||0) - (elapsedSec(b)||0);
  if(missing > 0) b.finishedAt += missing * 1000;
  return b;
}

// Sessions run in order, whatever the weekday. This is the one after the latest
// saved session, passing over any already done out of order.
function nextSession(today){
  if(!state.history.length) return null;
  var done = state.history.filter(function(h){ return planOf(h) === PLAN; }).sort(compareHistoryChron);
  var last = done[done.length-1];
  if(!last) return { week:"1", sessionId:PLANNED[0].id };
  function doneRecently(key){
    return done.some(function(h){ return h.bookKey === key && Math.abs(daysBetween(h.dateKey, today)) < CYCLE_GAP_DAYS; });
  }
  var week = Number(last.week), i = PLANNED.findIndex(function(s){ return s.id === last.sessionId; });
  do {
    i++;
    if(i === PLANNED.length){ i = 0; week++; }
  } while(doneRecently(week+":"+PLANNED[i].id));
  return { week:String(week), sessionId:PLANNED[i].id };
}
// History already holds a saved workout, so its session page is dropped after a
// few weeks. Otherwise the log would fill the phone's storage twice as fast.
function dropOldBooks(today){
  Object.keys(state.books).forEach(function(k){
    var b = state.books[k], h = linkedEntryFor(b, k);
    if(h && k !== bkey() && daysBetween(h.dateKey, today) >= CYCLE_GAP_DAYS && !hasUnsavedWork(b, k)) delete state.books[k];
  });
}

// A new day always opens on today's Workout tab and next session (Pull Day 2
// leads to the next week). An unfinished valid workout from an earlier day is
// auto-saved to History with a non-blocking Undo toast.
function advanceToNext(){
  var today = dateKey();
  if(state.openedDay === today) return false;
  state.openedDay = today;
  dropOldBooks(today);
  var switchedTab = state.tab !== "workout";
  state.tab = "workout";
  var curKey = bkey();
  var current = state.books[curKey];
  var undoInfo = null;
  if(current && hasUnsavedWork(current, curKey)){
    var curT = totals(current);
    var curDay = workoutDate(current, curT);
    if(planOf(current) === PLAN && curDay < today && curT.done > 0 && curT.invalid === 0){
      var prevWeek = state.week, prevSessionId = state.sessionId;
      var prevBookSnap = JSON.parse(JSON.stringify(current));
      var prevLinked = linkedEntryFor(current, curKey);
      var prevHistSnap = prevLinked ? JSON.parse(JSON.stringify(prevLinked)) : null;
      if(saveToHistory()){
        undoInfo = {
          histId:current.savedHistoryId,
          hadPrevHist:!!prevHistSnap,
          prevHist:prevHistSnap,
          prevKey:curKey,
          prevWeek:prevWeek,
          prevSessionId:prevSessionId,
          prevBook:prevBookSnap,
          label:sessionById(prevSessionId).label,
          dateKey:curDay
        };
      }
    } else {
      if(switchedTab) sessionChanged();
      return switchedTab;
    }
  }
  var next = nextSession(today);
  if(!next){
    if(switchedTab || undoInfo) sessionChanged();
    if(undoInfo){ ui.autoSaveUndo = undoInfo; save(); return true; }
    return switchedTab;
  }
  var key = next.week+":"+next.sessionId, old = state.books[key];
  if(old && linkedEntryFor(old, key) && !hasUnsavedWork(old, key)) delete state.books[key];
  state.week = next.week;
  state.sessionId = next.sessionId;
  dropOldBooks(today);
  sessionChanged();
  if(undoInfo){
    ui.autoSaveUndo = undoInfo;
    save();
  }
  return true;
}

function autoAdvanceAfterTick(b, exId){
  requestAnimationFrame(function(){
    if(state.tab !== "workout") return;
    var exIdx = b.exercises.findIndex(function(e){ return e.id === exId; });
    if(exIdx < 0) return;
    var ex = b.exercises[exIdx];
    var hdr = document.querySelector("header.top");
    var nav = document.querySelector("nav.tabs");
    var topSafe = (hdr ? hdr.getBoundingClientRect().bottom : 0) + 12;
    var botSafe = (nav ? nav.getBoundingClientRect().top : window.innerHeight) - 12;
    var nextSet = ex.sets.find(function(s){ return !s.done; });
    if(nextSet){
      var rowEl = app.querySelector('[data-set="'+nextSet.id+'"]');
      var exEl = app.querySelector('section[data-ex="'+exId+'"]');
      var stepEl = exEl && exEl.querySelector('.step-bar');
      if(!rowEl) return;
      var top = rowEl.getBoundingClientRect().top;
      var bot = Math.max(rowEl.getBoundingClientRect().bottom, stepEl ? stepEl.getBoundingClientRect().bottom : 0);
      if(bot > botSafe){
        window.scrollBy({ top: bot - botSafe + 16, behavior: "smooth" });
      } else if(top < topSafe){
        window.scrollBy({ top: top - topSafe - 12, behavior: "smooth" });
      }
      return;
    }
    // Exercise finished: smoothly bring the next unfinished exercise into view.
    var nextEx = null;
    for(var i = exIdx + 1; i < b.exercises.length; i++){
      if(b.exercises[i].sets.some(function(s){ return !s.done; })){ nextEx = b.exercises[i]; break; }
    }
    if(!nextEx) return;
    var nextExEl = app.querySelector('section[data-ex="'+nextEx.id+'"]');
    if(!nextExEl) return;
    var rect = nextExEl.getBoundingClientRect();
    if(rect.top < topSafe || rect.top > botSafe - 120){
      var targetY = Math.max(0, window.scrollY + rect.top - topSafe);
      window.scrollTo({ top: targetY, behavior: "smooth" });
    }
  });
}

function findSet(exId, setId, create){
  var b = book(!!create);
  var ex = b.exercises.find(function(e){ return e.id===exId; });
  if(!ex) return null;
  var s = ex.sets.find(function(q){ return q.id===setId; });
  return s ? { b:b, ex:ex, s:s } : null;
}

app.addEventListener("toggle",function(ev){
  var ex=ev.target.closest("[data-ex]");
  if(!ex) return;
  if(ev.target.open) ui.expanded.add(ex.dataset.ex);
  else ui.expanded.delete(ex.dataset.ex);
},true);

function showError(el,error){
  el.classList.toggle("invalid",!!error);
  el.querySelector(".set-error").textContent=error ? error.message : "";
  el.querySelectorAll("input").forEach(function(input){
    input.setAttribute("aria-invalid",String(!!error && input.dataset.f===error.field));
  });
}

function rollover(){
  var today = dateKey();
  if(ui.day && ui.day !== today){
    if(ui.mealDate === ui.day) ui.mealDate = today;
    render(false);
    return true;
  }
  return false;
}

app.addEventListener("keydown", function(ev){
  if(ev.key !== "Enter") return;
  var el = ev.target;
  if(el.id === "newEx"){
    ev.preventDefault();
    var addBtn = document.getElementById("addExBtn");
    if(addBtn) addBtn.click();
    return;
  }
  if(el.id === "bwInp"){
    ev.preventDefault();
    var bwBtn = document.getElementById("bwSaveBtn");
    if(bwBtn) bwBtn.click();
    return;
  }
  if(el.dataset && el.dataset.f === "reps"){
    ev.preventDefault();
    var setEl = el.closest("[data-set]");
    var wInp = setEl && setEl.querySelector('[data-f="weight"]');
    if(wInp) wInp.focus();
    return;
  }
  if(el.dataset && el.dataset.f === "weight"){
    ev.preventDefault();
    var setEl2 = el.closest("[data-set]");
    var chk = setEl2 && setEl2.querySelector(".chk");
    if(chk) chk.click();
  }
});

app.addEventListener("change", function(ev){
  var el = ev.target;
  if(el.id === "bwInp"){
    // Leaving the field saves it. Re-rendering here would swallow the tap that
    // moved focus away, so only the message is updated.
    if(storeBodyweight(el.value)){ save(); showBodyweight(ui.mealDate || dateKey()); }
    document.getElementById("bwErr").textContent = ui.bwError;
    el.setAttribute("aria-invalid", String(!!ui.bwError));
    return;
  }
  if(el.dataset && el.dataset.f === "rir"){
    var exEl = el.closest("[data-ex]"), setEl = el.closest("[data-set]");
    var r = findSet(exEl.dataset.ex, setEl.dataset.set, true);
    if(!r) return;
    r.s.rir = el.value;
    save();
  }
});

app.addEventListener("focusin", function(ev){
  var el = ev.target;
  if(!el.dataset || (el.dataset.f !== "reps" && el.dataset.f !== "weight")) return;
  var exEl = el.closest("[data-ex]"), setEl = el.closest("[data-set]");
  if(!exEl || !setEl || setEl.classList.contains("done")) return;
  var exId = exEl.dataset.ex, setId = setEl.dataset.set;
  if(!ui.activeSetByEx) ui.activeSetByEx = {};
  ui.activeSetByEx[exId] = setId;
  var bar = exEl.querySelector(".step-bar");
  if(bar){
    bar.dataset.setStep = setId;
    var tag = setEl.dataset.tag || "";
    var tagEl = bar.querySelector("[data-step-tag]");
    if(tagEl && tag) tagEl.textContent = tag;
    bar.setAttribute("aria-label", "Quick adjust " + (tag || "set"));
  }
});

app.addEventListener("input", function(ev){
  var el = ev.target;
  ui.lastToggle = null;
  if(el.id === "newEx"){
    ui.newExDraft = el.value;
    return;
  }
  if(el.dataset && (el.dataset.f === "reps" || el.dataset.f === "weight")){
    var exEl = el.closest("[data-ex]"), setEl = el.closest("[data-set]");
    var r = findSet(exEl.dataset.ex, setEl.dataset.set, true);
    if(!r) return;
    r.s[el.dataset.f] = el.value;
    var def = defOf(r.ex);
    var lhI = lastFromHistoryLoose(r.ex.name, r.b);
    var shownI = r.s.done ? r.s : asShown(r.ex, r.s, lhI, def);
    var err = invalidSet(shownI, def);
    if(r.s.done || setEl.classList.contains("invalid")) showError(setEl, err);
    setEl.classList.toggle("ready", !r.s.done && shownI.reps.trim()!=="" && !err);
    save();
    updateStats();
    return;
  }
  if(el.dataset && el.dataset.act==="mealnote"){
    var dk = ui.mealDate || dateKey();
    var m = mealsForDate(dk, true);
    var id = el.closest("[data-meal]").dataset.meal;
    var st = mealOf(m, id);
    m[id] = mealEntry(st.eaten, el.value, st.option, id);
    syncMealsToHistory(dk);
    save();
    return;
  }
});

app.addEventListener("focusout", function(){
  if(ui.pendingSync){
    setTimeout(function(){
      if(!app.contains(document.activeElement) && ui.pendingSync){
        ui.pendingSync = false;
        render(false);
      }
    }, 0);
  }
});

app.addEventListener("click", function(ev){
  var btn = ev.target.closest("button");
  if(!btn) return;
  var act = btn.dataset.act;
  if(act !== "toggle"){
    if(ui.lastToggle && (performance.now() - ui.lastToggle.perf) < 350 &&
       ev.clientX && ev.clientY && ui.lastToggle.x && ui.lastToggle.y &&
       Math.hypot(ev.clientX - ui.lastToggle.x, ev.clientY - ui.lastToggle.y) < 44){
      return;
    }
    ui.lastToggle = null;
  }
  var exEl = btn.closest("[data-ex]");

  if(btn.id === "dismissAutoSave"){
    ui.autoSaveUndo = null;
    render(false);
    return;
  }
  if(btn.id === "undoAutoSave"){
    var u = ui.autoSaveUndo;
    if(!u) return;
    if(u.hadPrevHist && u.prevHist){
      var hi = state.history.findIndex(function(h){ return h.id === u.histId; });
      if(hi >= 0) state.history[hi] = u.prevHist;
    } else {
      state.history = state.history.filter(function(h){ return h.id !== u.histId; });
    }
    state.books[u.prevKey] = u.prevBook;
    state.week = u.prevWeek;
    state.sessionId = u.prevSessionId;
    state.tab = "workout";
    ui.autoSaveUndo = null;
    sessionChanged();
    render();
    window.scrollTo(0, 0);
    return;
  }

  if(act === "settype"){
    var setElT = btn.closest("[data-set]");
    var rt = findSet(exEl.dataset.ex, setElT.dataset.set, true);
    if(!rt) return;
    var order = ["working","warmup","drop"];
    var kindNames = { working:"Working set", warmup:"Warm-up (W)", drop:"Drop set (D)" };
    var prevKind = rt.s.kind || "working";
    var curIdx = order.indexOf(prevKind);
    var nextKind = order[(curIdx + 1) % order.length];
    if(rt.s.done && !window.confirm("Change this completed set to "+kindNames[nextKind]+"?")) return;
    rt.s.kind = nextKind;
    var defT = defOf(rt.ex);
    var plannedTarget = defT && Number(defT.sets) ? Number(defT.sets) : 0;
    if(plannedTarget > 0){
      var workCount = rt.ex.sets.filter(function(s){ return !isWarmup(s); }).length;
      if(nextKind === "warmup" && prevKind !== "warmup" && workCount < plannedTarget){
        rt.ex.sets.push(emptySet());
      } else if(prevKind === "warmup" && nextKind !== "warmup" && workCount > plannedTarget){
        var lastS = rt.ex.sets[rt.ex.sets.length - 1];
        if(lastS && lastS !== rt.s && !isWarmup(lastS) && !lastS.done && !lastS.reps.trim() && !lastS.weight.trim()){
          rt.ex.sets.pop();
        }
      }
    }
    render();
    return;
  }

  if(act === "openform"){
    if(!exEl) return;
    var bF = book(false);
    var exF = bF.exercises.find(function(e){ return e.id === exEl.dataset.ex; });
    if(!exF) return;
    var clipF = formClipFor(exF.name);
    if(!clipF) return;
    var defF = defOf(exF);
    ui.formModal = {
      name: exF.name,
      clipId: clipF.id,
      similar: !!clipF.similar,
      form: formTextFor(exF, defF)
    };
    ui.modal = "form";
    renderModal();
    return;
  }

  if(act === "addwu"){
    var bWu = book(true);
    var exWu = bWu.exercises.find(function(e){ return e.id === exEl.dataset.ex; });
    if(!exWu) return;
    var wuSet = emptySet();
    wuSet.kind = "warmup";
    var insertAt = 0;
    while(insertAt < exWu.sets.length && isWarmup(exWu.sets[insertAt])) insertAt++;
    exWu.sets.splice(insertAt, 0, wuSet);
    if(!ui.activeSetByEx) ui.activeSetByEx = {};
    ui.activeSetByEx[exWu.id] = wuSet.id;
    render();
    return;
  }

  if(act === "repeatlast"){
    if(!exEl) return;
    if(!ui.repeatLastByEx) ui.repeatLastByEx = {};
    var exIdRep = exEl.dataset.ex;
    ui.repeatLastByEx[exIdRep] = !ui.repeatLastByEx[exIdRep];
    render(false);
    return;
  }

  if(act === "stepreps" || act === "stepwt"){
    var barEl = btn.closest("[data-set-step]");
    var targetSetId = barEl && barEl.dataset.setStep;
    var delta = Number(btn.dataset.delta) || 0;
    if(!exEl || !targetSetId || !delta) return;
    var rs = findSet(exEl.dataset.ex, targetSetId, true);
    if(!rs || rs.s.done) return;
    var defS = defOf(rs.ex);
    var lhS = lastFromHistoryLoose(rs.ex.name, rs.b);
    if(act === "stepreps") rs.s.reps = stepRepsValue(rs.ex, rs.s, defS, lhS, delta);
    else rs.s.weight = stepWeightValue(rs.ex, rs.s, defS, lhS, delta);
    if(!ui.activeSetByEx) ui.activeSetByEx = {};
    ui.activeSetByEx[rs.ex.id] = targetSetId;
    render();
    return;
  }

  if(act === "toggle"){
    var setEl = btn.closest("[data-set]");
    var setId = setEl.dataset.set;
    var nowPerf = performance.now();
    if(ui.lastToggle && ui.lastToggle.setId === setId && (ev.detail >= 2 || (nowPerf - ui.lastToggle.perf) < 280)){
      return;
    }
    var r = findSet(exEl.dataset.ex, setId, true);
    if(!r) return;
    var wasDone = r.s.done;
    if(!r.s.done){
      var defTgl = defOf(r.ex);
      var lhT = lastFromHistoryLoose(r.ex.name, r.b);
      var shown = asShown(r.ex, r.s, lhT, defTgl);
      var error = invalidSet(shown, defTgl);
      if(error){
        showError(setEl, error);
        setEl.querySelector('[data-f="'+error.field+'"]').focus();
        return;
      }
      r.s.reps = shown.reps;
      r.s.weight = shown.weight;
      var now = Date.now();
      var past = isPastWorkout(r.b) || !!(r.b.finishedAt && r.s.prevDoneAt);
      r.s.restStartAt = past ? (r.s.prevRestStartAt||null) : (r.b.restStart != null && r.b.lastDoneAt != null && r.b.restStart > r.b.lastDoneAt) ? r.b.restStart : null;
      r.s.done = true;
      r.s.doneAt = past && r.s.prevDoneAt ? r.s.prevDoneAt : now;
      if(!past){ r.b.finishedAt = null; primeAudio(); }
      if(!r.b.startedAt) r.b.startedAt = now;
      ui.restAlertedFor = null;
      if(ui.activeSetByEx && ui.activeSetByEx[r.ex.id] === setId) delete ui.activeSetByEx[r.ex.id];
    } else {
      r.s.done = false;
      r.s.prevDoneAt = r.s.doneAt;
      r.s.prevRestStartAt = r.s.restStartAt;
      r.s.doneAt = null;
      r.s.restBefore = null;
      r.s.restStartAt = null;
    }
    ui.lastToggle = { setId:setId, perf:nowPerf, x:ev.clientX || 0, y:ev.clientY || 0 };
    syncTiming(r.b);
    render();
    var restored = app.querySelector('[data-set="'+setId+'"] .chk');
    if(restored && (!wasDone || ev.detail > 0)){
      try { restored.focus({ preventScroll:true }); } catch(e){ restored.focus(); }
    }
    if(!wasDone && r.s.done) autoAdvanceAfterTick(r.b, r.ex.id);
    return;
  }

  if(act === "copylast"){
    var bLast = book(true);
    var exLast = bLast.exercises.find(function(e){ return e.id===exEl.dataset.ex; });
    if(!exLast) return;
    var lh = lastFromHistoryLoose(exLast.name, bLast);
    if(!lh || !lh.done.length) return;
    if(!ui.repeatLastByEx) ui.repeatLastByEx = {};
    ui.repeatLastByEx[exLast.id] = true;
    var workIdx = 0;
    exLast.sets.forEach(function(s){
      if(isWarmup(s)) return;
      var src = lh.done[Math.min(workIdx, lh.done.length - 1)];
      if(src && !s.done){
        if(!s.weight.trim() && src.weight != null) s.weight = src.weight;
        if(!s.reps.trim() && src.reps != null) s.reps = src.reps;
      }
      workIdx++;
    });
    render();
    return;
  }

  if(act === "openswap"){
    ui.swapExId = (ui.swapExId === exEl.dataset.ex) ? null : exEl.dataset.ex;
    render(false);
    return;
  }
  if(act === "closeswap"){ ui.swapExId = null; render(false); return; }
  if(act === "doswap"){
    var nextName = btn.dataset.val;
    var bSw = book(true);
    var exSw = bSw.exercises.find(function(e){ return e.id===exEl.dataset.ex; });
    if(!exSw || !nextName) return;
    swapExercise(bSw, exSw, nextName);
    ui.swapExId = null;
    render();
    return;
  }

  if(act === "fillwt" || act === "setw"){
    var val = btn.dataset.val || "";
    var bFill = book(true);
    var exFill = bFill.exercises.find(function(e){ return e.id===exEl.dataset.ex; });
    if(!exFill) return;
    if(act === "fillwt"){
      exFill.sets.forEach(function(s){ if(!s.done && !isWarmup(s) && !s.weight.trim()) s.weight = val; });
    } else {
      var targetSet = exFill.sets.find(function(s){ return !s.done && !s.weight.trim(); }) || exFill.sets.find(function(s){ return !s.done; });
      if(targetSet) targetSet.weight = val;
    }
    render();
    return;
  }

  if(act === "addset"){
    var b = book(true);
    b.exercises.forEach(function(e){ if(e.id===exEl.dataset.ex) e.sets.push(emptySet()); });
    render();
    return;
  }

  if(act === "rmset" || act === "rmex"){
    var current = book(true);
    var ex = current.exercises.find(function(x){ return x.id===exEl.dataset.ex; });
    if(!ex || (act==="rmex" ? !ex.custom : ex.sets.length<=1)) return;
    var removed = act==="rmex" ? ex.sets : ex.sets.slice(-1);
    if(removed.some(function(s){ return s.done || s.reps || s.weight; }) &&
       !window.confirm(act==="rmex"?"Remove "+ex.name+" and its logged sets?":"Remove the last set of "+ex.name+" and its entries?")) return;
    if(act==="rmex") current.exercises.splice(current.exercises.indexOf(ex), 1);
    else ex.sets.pop();
    syncTiming(current);
    render();
    return;
  }

  if(btn.id === "addExBtn"){
    var inp = document.getElementById("newEx");
    var name = (inp.value||"").trim();
    if(!name){ inp.focus(); return; }
    var b4 = book(true);
    b4.exercises.push({ id:uid("e"), name:name, defId:null, defName:null, def:null, custom:true, swappedFrom:null, sets:[emptySet(),emptySet()] });
    ui.newExDraft = "";
    render();
    return;
  }
  if(btn.id === "clearBtn"){ ui.clearAsk=true; render(false); return; }
  if(btn.id === "clearNo"){ ui.clearAsk=false; render(false); return; }
  if(btn.id === "saveOld"){
    var oldBook = book(true);
    if(totals(oldBook).done) finishBook(oldBook);
    state.tab = "summary";
    render(); window.scrollTo(0, 0);
    return;
  }
  if(btn.id === "clearOld"){
    ui.clearAsk = true; render(false);
    document.getElementById("clearNo").focus();
    return;
  }
  if(btn.id === "startFresh"){
    if(hasUnsavedWork(state.books[bkey()], bkey())) return;
    resetSession();
    render(); window.scrollTo(0, 0);
    return;
  }
  if(btn.id === "clearYes"){
    resetSession();
    ui.clearAsk = false;
    render();
    return;
  }

  if(btn.id === "mealPrev"){ ui.bwError=""; ui.mealDate = shiftDateKey(ui.mealDate || dateKey(), -1); render(false); return; }
  if(btn.id === "mealNext"){
    ui.bwError="";
    var nextDay = shiftDateKey(ui.mealDate || dateKey(), 1);
    if(nextDay <= dateKey()) ui.mealDate = nextDay;
    render(false);
    return;
  }
  if(btn.id === "mealToday"){ ui.bwError=""; ui.mealDate = dateKey(); render(false); return; }

  if(btn.id === "bwSaveBtn"){
    var bwEl = document.getElementById("bwInp");
    if(!bwEl.value.trim() && state.bodyweightByDate) delete state.bodyweightByDate[ui.mealDate || dateKey()];
    var bwOk = storeBodyweight(bwEl.value);
    render();
    if(!bwOk) document.getElementById("bwInp").focus();
    return;
  }

  if(btn.id === "mealAll" || btn.id === "mealAllUndo"){
    if(rollover()) return;
    // Undo appears under the same finger, so a double tap must not clear the meals.
    if(btn.id === "mealAllUndo" && (!ui.mealsUndo || performance.now() - ui.mealsUndo.perf < 600)) return;
    var dkAll = ui.mealDate || dateKey(), mAll = mealsForDate(dkAll, true), eat = btn.id === "mealAll";
    var ids = eat ? MEALS.map(function(x){ return x.id; }).filter(function(x){ return !mealOf(mAll, x).eaten; }) : ui.mealsUndo.ids;
    ids.forEach(function(x){ var cur = mealOf(mAll, x); mAll[x] = mealEntry(eat, cur.note, cur.option, x); });
    ui.mealsUndo = eat ? { day:dkAll, ids:ids, perf:performance.now() } : null;
    syncMealsToHistory(dkAll);
    render();
    return;
  }

  if(act === "meal"){
    if(rollover()) return;
    ui.mealsUndo = null;
    var dkMeal = ui.mealDate || dateKey();
    var m = mealsForDate(dkMeal, true);
    var id = btn.closest("[data-meal]").dataset.meal;
    var st = mealOf(m, id);
    m[id] = mealEntry(!st.eaten, st.note, st.option, id);
    syncMealsToHistory(dkMeal);
    render();
    return;
  }

  if(act === "mealswap"){
    if(rollover()) return;
    var dkSwap = ui.mealDate || dateKey();
    var mSwap = mealsForDate(dkSwap, true);
    var idSwap = btn.closest("[data-meal]").dataset.meal;
    var stSwap = mealOf(mSwap, idSwap);
    var nextOpt = btn.dataset.opt || "";
    mSwap[idSwap] = mealEntry(stSwap.eaten, stSwap.note, nextOpt ? nextOpt : !stSwap.swapped, idSwap);
    syncMealsToHistory(dkSwap);
    render();
    return;
  }

  if(btn.id === "reviewUnticked"){
    state.tab = "workout";
    render();
    window.scrollTo(0, 0);
    return;
  }

  if(btn.id === "saveHist"){
    if(!saveToHistory()) return;
    state.tab = "history";
    ui.histView = "sessions";
    render();
    ui.status = "";
    window.scrollTo(0, 0);
    return;
  }

  if(btn.id === "copyLog"){
    var txt = document.getElementById("logPre").textContent;
    copyText(txt, function(ok){
      var status = document.getElementById("copyStatus");
      if(status) status.textContent = ok ? "Copied. Paste it into Grok Bot chat." : "Copy did not work. Press and hold the log text to copy it.";
    });
    return;
  }

  if(act === "hview"){ ui.histView = btn.dataset.v; render(false); return; }
  if(act === "openmeal"){
    ui.mealDate = btn.dataset.d;
    state.tab = "meals";
    render();
    window.scrollTo(0, 0);
    return;
  }
  if(act === "copymeal"){
    var dkm = btn.dataset.d;
    copyText(mealsDayText(dkm, state.mealsByDate[dkm]||{}), function(ok){
      ui.status = ok ? "Copied meals for "+fmtDate(dkm) : "Copy did not work.";
      render(false);
      ui.status = "";
    });
    return;
  }

  if(act === "hcopy"){
    var hid = btn.closest("[data-h]").dataset.h;
    var hh = state.history.find(function(x){ return x.id===hid; });
    if(!hh) return;
    copyText(historyText(hh), function(ok){
      var st = btn.closest("[data-h]").querySelector(".status");
      st.textContent = ok ? "Copied" : "Copy did not work. Try again.";
    });
    return;
  }

  if(act === "hedit"){
    var eid = btn.closest("[data-h]").dataset.h;
    var eh = state.history.find(function(x){ return x.id===eid; });
    if(!eh) return;
    var ebook = state.books[eh.bookKey];
    var elinked = linkedEntryFor(ebook, eh.bookKey);
    if(!elinked || elinked.id !== eh.id){
      if(hasUnsavedWork(ebook, eh.bookKey)){
        ui.histStatus = {};
        ui.histStatus[eid] = "Week "+eh.week+" "+sessionById(eh.sessionId).label+" has an unsaved workout. Save or clear it first, then edit this one.";
        render(false);
        return;
      }
      state.books[eh.bookKey] = bookFromHistory(eh);
    }
    useSession(eh.bookKey);
    render(); window.scrollTo(0, 0);
    return;
  }

  if(act === "hdelask"){ ui.deleteHistId = btn.closest("[data-h]").dataset.h; render(false); return; }
  if(act === "hdelno"){ ui.deleteHistId = null; render(false); return; }
  if(act === "hdelyes"){
    var delId = btn.closest("[data-h]").dataset.h;
    state.history = state.history.filter(function(x){ return x.id !== delId; });
    Object.keys(state.books).forEach(function(k){
      if(state.books[k] && state.books[k].savedHistoryId === delId) state.books[k].savedHistoryId = null;
    });
    ui.deleteHistId = null;
    ui.status = "Deleted from History";
    save();
    render(false);
    ui.status = "";
    return;
  }

  if(btn.id === "syncOn"){
    var codeEl = document.getElementById("syncCode"), code = codeEl.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if(code.length < 16 || !save() || !setSync({ code:code, pending:true })){
      document.getElementById("syncErr").textContent = code.length < 16 ? "Enter the full 16-character code." : "This phone could not save the code.";
      codeEl.focus();
      return;
    }
    syncUnsupported = false;
    syncError = "";
    render(false);
    sendLog(true);
    return;
  }
  if(btn.id === "syncNow"){
    var toSend = getSync();
    syncUnsupported = false;
    delete toSend.unsupported;
    toSend.pending = true;
    setSync(toSend);
    sendLog(true);
    return;
  }
  if(btn.id === "syncOff"){
    clearTimeout(syncTimer);
    setSync(null);
    syncUnsupported = false;
    syncError = "";
    render(false);
    return;
  }

  if(btn.id === "exportBtn"){
    downloadBackup(JSON.stringify(state,null,2), "backup");
    document.getElementById("backupStatus").textContent = "Backup file created.";
    return;
  }
  if(btn.id === "exportCsvBtn"){
    downloadFile(exportHistoryCsv(), "rahul-set-logger-history-"+dateKey()+".csv", "text/csv;charset=utf-8");
    document.getElementById("backupStatus").textContent = "CSV file created.";
    return;
  }
  if(btn.id === "importBtn"){ document.getElementById("importFile").click(); return; }
  if(btn.id === "importNo"){ ui.importAsk=null; render(false); return; }
  if(btn.id === "importYes" && ui.importAsk){
    startPlan(ui.importAsk);
    if(save(ui.importAsk)){
      state = ui.importAsk;
      if(!state.bodyweightByDate) state.bodyweightByDate = {};
      if(!state.prefs) state.prefs = defaultPrefs();
      hydrateBookDefs(state);
      sessionChanged();
    } else ui.backupStatus = "Restore failed. The current log was kept.";
    render(false);
  }
});

// Modal interactions
modalBackdrop.addEventListener("click", function(ev){
  if(ev.target === modalBackdrop){ ui.modal = null; renderModal(); return; }
  var btn = ev.target.closest("button");
  if(!btn) return;
  var act = btn.dataset.act;
  if(act === "closemodal"){ ui.modal = null; renderModal(); return; }
  if(act === "f3dplay"){
    if(!formPlayer) return;
    if(formPlayer.playing) formPlayer.pause();
    else formPlayer.play();
    updateFormButtons();
    return;
  }
  if(act === "f3dspeed"){
    if(!formPlayer) return;
    formPlayer.speed = formPlayer.speed < 0.75 ? 1 : 0.5;
    updateFormButtons();
    return;
  }
  if(act === "f3dreset"){
    if(!formPlayer) return;
    formPlayer.resetView();
    return;
  }
  if(act === "pmode"){ ui.platePerSide = btn.dataset.v === "side"; renderModal(); return; }
  if(act === "pbar"){ ui.plateBar = Number(btn.dataset.v); renderModal(); return; }
  if(act === "pref"){
    var k = btn.dataset.k;
    if(!state.prefs) state.prefs = defaultPrefs();
    state.prefs[k] = !getPrefs()[k];
    if(k === "deload") applyDeloadToDrafts();
    save();
    render(false);
  }
});
modalBackdrop.addEventListener("input", function(ev){
  if(ev.target.id === "plateInp"){
    ui.plateTarget = ev.target.value;
    var targetVal = parseFloat(String(ui.plateTarget).replace(",",".")) || 0;
    var calc = calcPlatesPerSide(targetVal, ui.plateBar, ui.platePerSide);
    var viz = document.getElementById("plateViz");
    var sideTxt = document.getElementById("plateSideTxt");
    if(viz){
      viz.innerHTML = calc.plates.length
        ? calc.plates.map(function(p){ return '<span class="plate p'+String(p).replace(".","_")+'">'+p+'</span>'; }).join("")
        : '<span style="color:var(--muted);font-size:13.5px">Empty bar / no plates needed</span>';
    }
    if(sideTxt){
      sideTxt.textContent = calc.plates.length ? calc.plates.join(" + ") + " kg ("+calc.perSideLoaded+" kg/side)" : "0 kg";
    }
    var totalTxt = document.getElementById("plateTotalTxt");
    if(totalTxt){
      totalTxt.textContent = calc.loaded + " kg" + (calc.remainder>0 ? " (short "+calc.remainder+" kg/side)" : "");
    }
  }
});

document.getElementById("plateBtn").addEventListener("click", function(){
  ui.modal = ui.modal === "plates" ? null : "plates";
  renderModal();
});
document.getElementById("settingsBtn").addEventListener("click", function(){
  ui.modal = ui.modal === "settings" ? null : "settings";
  renderModal();
});
document.addEventListener("keydown", function(ev){
  if(ev.key === "Escape" && ui.modal){ ui.modal = null; renderModal(); }
});

document.getElementById("importFile").addEventListener("change",function(ev){
  var f=ev.target.files && ev.target.files[0];
  if(!f) return;
  ev.target.value="";
  ui.importAsk=null;
  ui.backupStatus="Checking backup…";
  var rd=new FileReader();
  ui.reader=rd;
  rd.onloadend=function(){
    if(ui.reader!==rd || state.tab!=="history") return;
    try {
      ui.importAsk=parseBackup(rd.result);
      ui.backupStatus="";
    } catch(e){
      ui.backupStatus="Invalid or unreadable backup. The current log was kept.";
    }
    render(false);
  };
  rd.readAsText(f);
});

document.getElementById("weekSel").addEventListener("change", function(e){
  state.week = e.target.value;
  if(!PLANNED.some(function(x){ return x.id===state.sessionId; })) state.sessionId = PLANNED[0].id;
  ui.autoSaveUndo = null;
  sessionChanged();
  render();
});
document.getElementById("sessSel").addEventListener("change", function(e){
  state.sessionId = e.target.value;
  ui.autoSaveUndo = null;
  sessionChanged();
  render();
});
document.getElementById("finishBtn").addEventListener("click", function(){
  if(state.tab === "summary"){
    state.tab = "workout";
    ui.status = "";
  } else {
    ui.status = "";
    var b = book(false);
    if(totals(b).done && (!b.finishedAt || hasUnsavedWork(b, bkey()))) saveToHistory();
    state.tab = "summary";
  }
  render();
  ui.status = "";
  window.scrollTo(0, 0);
});
document.getElementById("tabs").addEventListener("click", function(e){
  var b = e.target.closest("button");
  if(!b) return;
  ui.reader = null;
  ui.importAsk = null;
  ui.deleteHistId = null;
  ui.swapExId = null;
  ui.backupStatus = "";
  ui.bwError = "";
  ui.histStatus = {};
  state.tab = b.dataset.tab;
  ui.status = "";
  ui.clearAsk = false;
  render();
  window.scrollTo(0, 0);
});
document.getElementById("restStat").addEventListener("click", function(){
  var b = book(false);
  if(b.finishedAt) return;
  b = book(true);
  primeAudio();
  b.restStart = Date.now();
  ui.restAlertedFor = null;
  save();
  updateStats();
});

function onWake(){ if(!rollover()) updateStats(); syncWakeLock(); }
setInterval(onWake, 1000);
// Only a return to the app may change the session, never the clock alone.
function onReturn(){ if(!ui.modal && advanceToNext()) render(false); onWake(); }
document.addEventListener("visibilitychange", function(){
  if(document.visibilityState==="visible"){
    if(formPlayer && formWasPlaying && ui.modal === "form"){
      formPlayer.play();
      formWasPlaying = false;
      updateFormButtons();
    }
    onReturn();
    scheduleSync();
  } else {
    if(formPlayer && ui.modal === "form"){
      formWasPlaying = !!formPlayer.playing;
      formPlayer.pause();
      updateFormButtons();
    }
    syncWakeLock();
    sendLog();
  }
});
window.addEventListener("online", function(){ sendLog(); });
window.addEventListener("pageshow", onReturn);

function dataSignature(d){
  return JSON.stringify({ books:d.books, mealsByDate:d.mealsByDate, bodyweightByDate:d.bodyweightByDate||{}, prefs:d.prefs, history:d.history });
}
window.addEventListener("storage", function(e){
  if((e.key !== KEY && e.key !== null) || storageIssue) return;
  var prevSig = dataSignature(state);
  var next = load();
  var nextSig = dataSignature(next);
  if(prevSig === nextSig) return;
  state.books = next.books;
  state.mealsByDate = next.mealsByDate;
  state.bodyweightByDate = next.bodyweightByDate || {};
  state.history = next.history;
  state.plan = next.plan;
  state.prefs = next.prefs;
  var typing = document.activeElement && app.contains(document.activeElement) &&
    (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA");
  if(typing){
    ui.pendingSync = true;
    updateStats();
    showStorage();
  } else {
    render(false);
  }
});

if(navigator.storage && typeof navigator.storage.persist === "function"){
  navigator.storage.persist().catch(function(){});
}
advanceToNext();
render(false);
scheduleSync();
document.getElementById("updateBtn").addEventListener("click", function(){ location.reload(); });
if("serviceWorker" in navigator && window.isSecureContext && /^https?:$/.test(location.protocol)){
  navigator.serviceWorker.addEventListener("message", function(ev){
    if(ev.data && ev.data.type === "update-ready") document.getElementById("updateBar").hidden = false;
  });
  window.addEventListener("load", function(){
    navigator.serviceWorker.register("sw.js").then(function(reg){
      reg.update().catch(function(){});
    }).catch(function(){});
  });
}
})();
