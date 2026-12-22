(function(){
"use strict";
var KEY = "rahul_set_logger_v1";
var SESSIONS = DATA.S, MEALS = DATA.M;
var DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
var SESSION_ORDER = { mon:1, tue:2, wed:3, thu:4, fri:5, sat:6 };
var MAX_REST_GAP_SEC = 45 * 60;
var MAX_WEIGHT_KG = 1000;
var MAX_REPS = 10000;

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
function todaySessionId(){ return ["mon","mon","tue","wed","thu","fri","sat"][new Date().getDay()] || "mon"; }

function parseRestTarget(restStr){
  if(!restStr) return { min:120, max:180 };
  var mMin = /(\d+)\s*(?:[–-]\s*(\d+))?\s*min/i.exec(restStr);
  if(mMin) return { min:Number(mMin[1])*60, max:Number(mMin[2]||mMin[1])*60 };
  var mSec = /(\d+)\s*(?:[–-]\s*(\d+))?\s*s/i.exec(restStr);
  if(mSec) return { min:Number(mSec[1]), max:Number(mSec[2]||mSec[1]) };
  return { min:120, max:180 };
}

function snapDef(def){
  if(!def) return null;
  return { id:def.id||null, load:def.load||"kg", unit:def.unit||null, rest:def.rest||null, reps:def.reps||null, sets:def.sets||null };
}

// ---------- state ----------
function fresh(){
  return { v:1, week:"1", sessionId:todaySessionId(), tab:"workout", books:{}, mealsByDate:{}, history:[] };
}

// Validate complete v1 structure before replacing any local data.
// Accepts both legacy v1 backups and extended v1 fields (defId, def, savedHistoryId, restStartAt, touched).
function parseBackup(raw){
  var data = JSON.parse(raw);
  function object(x){ return x !== null && typeof x === "object" && !Array.isArray(x); }
  function check(ok){ if(!ok) throw new Error("Invalid workout backup"); }
  function stamp(x){ return x == null || (Number.isFinite(x) && x >= 0 && x <= 8640000000000000); }
  function validDay(x){
    return typeof x === "string" && /^\d{4}-\d\d-\d\d$/.test(x) && dateKey(new Date(x+"T12:00:00"))===x;
  }
  function validKey(k){ return /^[1-8]:(mon|tue|wed|thu|fri|sat)$/.test(k); }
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
      check(Array.isArray(e.sets) && e.sets.length);
      if(draft) uniqueIds(e.sets);
      e.sets.forEach(function(row){
        check(object(row) && typeof row.done==="boolean" && typeof row.reps==="string" && typeof row.weight==="string");
        check(stamp(row.doneAt) && stamp(row.restBefore) && stamp(row.restStartAt));
      });
    });
  }
  function meals(m){
    check(object(m));
    Object.keys(m).forEach(function(k){
      check(object(m[k]) && typeof m[k].eaten==="boolean" && typeof m[k].note==="string");
    });
  }
  check(object(data) && data.v===1 && validKey(data.week+":"+data.sessionId));
  check(["workout","meals","history","summary"].includes(data.tab));
  check(object(data.books) && object(data.mealsByDate) && Array.isArray(data.history));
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
    hydrateBookDefs(parsed);
    return parsed;
  }
  catch(e){ storageIssue="damaged"; return fresh(); }
}

// Backfill defId and snapshotted def metadata on older drafts in memory so future program renames never break them.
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

function save(replacement){
  if(storageIssue==="damaged" && !replacement) return false;
  try {
    var next=JSON.stringify(replacement || state);
    if(localStorage.getItem(KEY)!==storedRaw) storageIssue="conflict";
    else {
      if(next!==storedRaw) localStorage.setItem(KEY,next);
      storedRaw=next;
      storageIssue="";
    }
  } catch(e){ if(storageIssue!=="damaged") storageIssue="unavailable"; }
  showStorage();
  return !storageIssue;
}

function downloadBackup(raw, label){
  var url=URL.createObjectURL(new Blob([raw],{type:"application/json"}));
  var a=document.createElement("a");
  a.href=url;
  a.download="rahul-set-logger-"+label+"-"+dateKey()+".json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function(){URL.revokeObjectURL(url);},2000);
}
document.getElementById("recoverBtn").addEventListener("click",function(){
  if(storageIssue==="damaged") downloadBackup(storedRaw,"original");
});

function emptySet(){ return { id:uid("s"), reps:"", weight:"", done:false, doneAt:null, restBefore:null, restStartAt:null }; }
function buildBook(session){
  return {
    startedAt:null, finishedAt:null, restStart:null, lastDoneAt:null,
    logDate:null, savedHistoryId:null, touched:false,
    exercises: session.exercises.map(function(def){
      var sets=[]; for(var i=0;i<def.sets;i++) sets.push(emptySet());
      return { id:uid("e"), name:def.name, defId:def.id||null, defName:def.name, def:snapDef(def), custom:false, sets:sets };
    })
  };
}
function hasAnyUserData(b){
  if(!b || !Array.isArray(b.exercises)) return false;
  if(b.startedAt || b.finishedAt || b.restStart || b.lastDoneAt || b.savedHistoryId) return true;
  return b.exercises.some(function(ex){
    if(ex.custom) return true;
    return (ex.sets||[]).some(function(s){ return s.done || s.reps.trim() || s.weight.trim(); });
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
  var sess = sessionById(state.sessionId);
  var existing = state.books[k];
  // If an old untouched blank draft exists from before non-mutating reads, refresh it to current program counts.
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

function defOf(ex, sessId){
  if(!ex || ex.custom) return null;
  var s = sessionById(sessId || state.sessionId);
  if(ex.defId){
    for(var i=0;i<s.exercises.length;i++) if(s.exercises[i].id===ex.defId) return s.exercises[i];
  }
  if(ex.defName){
    for(var j=0;j<s.exercises.length;j++) if(s.exercises[j].name===ex.defName) return s.exercises[j];
  }
  // Fallback to snapshotted definition if exercise was renamed or removed from DATA.S
  return ex.def || null;
}

function mealsForDate(dk, create){
  if(!state.mealsByDate[dk]){
    if(!create) return {};
    state.mealsByDate[dk] = {};
  }
  return state.mealsByDate[dk];
}
function mealOf(m,id){ return (m && m[id]) || { eaten:false, note:"" }; }
function mergedMealsForHistory(h){
  var live = state.mealsByDate[h.dateKey];
  if(!live) return h.meals || {};
  var out = {};
  MEALS.forEach(function(m){
    var st = live[m.id] || (h.meals && h.meals[m.id]) || { eaten:false, note:"" };
    out[m.id] = { eaten:!!st.eaten, note:String(st.note||"") };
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
      copy[m.id] = { eaten:!!st.eaten, note:String(st.note||"") };
    });
    h.meals = copy;
  });
}

// External load per recorded rep. Never multiply body mass, seconds or assistance.
// Supports kg, decimal comma (12,5), BW, BW+5 / +5, BW-5, and per-side (50/side, 50 / side, 50/hand).
function parseLoad(row, def){
  var raw = String(row.weight==null?"":row.weight).trim();
  if(raw.length > 24) return null;
  var w = raw.toLowerCase();
  if(!w && def && def.load==="bw") w="bw";
  if(w==="bw" || w==="bodyweight") return { label:"BW", kg:0, bw:true, perSide:false };

  // Detect per-side / per-hand notation (e.g. "50/side", "50 kg/side", "50 per side", "50/hand")
  var perSide = false;
  var sideMatch = /\s*(?:\/\s*(?:side|hand)|per\s+(?:side|hand)|each)\s*$/i;
  if(sideMatch.test(w)){
    perSide = true;
    w = w.replace(sideMatch, "").trim();
  }
  w = w.replace(/\s*kg$/i, "").trim();

  // Reject thousands commas like "1,000" so they are never misread as 1 kg.
  if(/,\d{3}(?:\D|$)/.test(w)) return null;
  // Allow single decimal comma with 1-2 decimal places (e.g. "12,5" or "+2,25")
  if(/,/.test(w)){
    if(!/^((?:bw\s*)?\+|bw\s*-)?\s*\d*,\d{1,2}$/.test(w)) return null;
    w = w.replace(",", ".");
  }

  var m = /^((?:bw\s*)?\+|bw\s*-)?\s*(\d+(?:\.\d{1,3})?|\.\d{1,3})$/.exec(w);
  if(!m) return null;
  var kg = Number(m[2]);
  if(!Number.isFinite(kg) || kg < 0 || kg > MAX_WEIGHT_KG) return null;
  if(perSide && m[1]) return null;
  if(!m[1]){
    return perSide
      ? { label:kg+"/side", kg:kg, bw:false, perSide:true }
      : { label:kg+" kg", kg:kg, bw:false, perSide:false };
  }
  if(m[1].endsWith("-")) return { label:"BW-"+kg, kg:0, bw:true, perSide:false };
  return { label:"BW+"+kg, kg:kg, bw:true, perSide:false };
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
    return { field:"weight", message:"Enter kg (e.g. 50 or 50/side), BW, BW+5 or BW-5." };
  }
  return null;
}

function volumeText(n){
  return Number.isFinite(n) ? n.toLocaleString("en-AU",{maximumFractionDigits:2}) : "0";
}

function totals(b, sessId){
  var t={ volume:0, bwSets:0, done:0, planned:0, exercisesDone:0, rests:[], firstDone:null, lastDone:null, invalid:0, unticked:0, untickedList:[] };
  b.exercises.forEach(function(ex){
    var def = defOf(ex, sessId), any=false;
    t.planned += ex.sets.length;
    ex.sets.forEach(function(s, idx){
      if(!s.done){
        if(s.reps.trim() || s.weight.trim()){
          t.unticked++;
          t.untickedList.push(ex.name+" (set "+(idx+1)+")");
        }
        return;
      }
      if(invalidSet(s,def)){ t.invalid++; return; }
      any=true;
      t.done++;
      if(s.restBefore!=null && s.restBefore<=MAX_REST_GAP_SEC) t.rests.push(s.restBefore);
      if(s.doneAt){
        if(t.firstDone===null || s.doneAt<t.firstDone) t.firstDone=s.doneAt;
        if(t.lastDone===null || s.doneAt>t.lastDone) t.lastDone=s.doneAt;
      }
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
  return (load ? load.label : s.weight.trim() || "? kg")+"×"+(s.reps.trim() || "?")+unit;
}

function linkedHistoryEntry(b){
  if(!b) return null;
  if(b.savedHistoryId){
    return state.history.find(function(h){ return h.id===b.savedHistoryId; }) || null;
  }
  // Legacy fallback only for pre-upgrade books that lack the savedHistoryId property
  if(!("savedHistoryId" in b)){
    var dk = workoutDate(b, totals(b));
    return state.history.find(function(h){ return h.bookKey===bkey() && h.dateKey===dk; }) || null;
  }
  return null;
}

// Completion order can differ from display order. Undo, removal, manual timer resets,
// and next-day edits must keep rest intervals and session dates accurate.
function syncTiming(b){
  var done = b.exercises.flatMap(function(e){ return e.sets; })
    .filter(function(s){ return s.done && s.doneAt!=null; })
    .sort(function(a,c){ return a.doneAt - c.doneAt; });
  var last = null;
  done.forEach(function(s){
    if(last===null){
      s.restBefore = null;
    } else {
      var base = (s.restStartAt!=null && s.restStartAt>=last && s.restStartAt<=s.doneAt) ? s.restStartAt : last;
      var gap = Math.round((s.doneAt - base)/1000);
      s.restBefore = gap > MAX_REST_GAP_SEC ? null : Math.max(0, gap);
    }
    last = s.doneAt;
  });
  if(last !== b.lastDoneAt) b.restStart = last;
  b.lastDoneAt = last;
  var linked = linkedHistoryEntry(b);
  if(last===null){
    b.startedAt = b.finishedAt = b.restStart = null;
    if(linked){
      b.logDate = linked.dateKey;
    } else {
      b.logDate = null;
    }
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

// Compute active elapsed workout time, ignoring long idle gaps (> 45 min) such as
// forgetting to tap Finish overnight or editing a set the next day.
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
  if(tail > 0 && tail <= MAX_REST_GAP_SEC) total += tail;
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

function weekSessionsSaved(week){
  var seen={};
  state.history.forEach(function(h){ if(String(h.week)===String(week)) seen[h.sessionId]=true; });
  return Object.keys(seen).length;
}

function compareHistoryChron(a, b){
  if(a.dateKey !== b.dateKey) return a.dateKey < b.dateKey ? -1 : 1;
  var wa = Number(a.week)||0, wb = Number(b.week)||0;
  if(wa !== wb) return wa - wb;
  var sa = SESSION_ORDER[a.sessionId]||0, sb = SESSION_ORDER[b.sessionId]||0;
  if(sa !== sb) return sa - sb;
  return (a.savedAt||0) - (b.savedAt||0);
}

// Find the most recent PRIOR performance in History (by workout chronology, not edit timestamp,
// and never showing the currently-viewed session or a strictly later week as "Last").
function normName(n){ return String(n||"").replace(/\s*\(.*?\)\s*/g," ").trim().toLowerCase(); }
function lastFromHistoryLoose(name, currentBook){
  var curWeek = Number(state.week)||1;
  var curOrd = SESSION_ORDER[state.sessionId]||1;
  var curLinked = linkedHistoryEntry(currentBook);
  var curLogDate = currentBook && currentBook.logDate ? currentBook.logDate : null;

  function find(exact){
    var best = null;
    state.history.forEach(function(h){
      if(curLinked && h.id === curLinked.id) return;
      if(h.bookKey === bkey() && curLogDate && h.dateKey === curLogDate) return;
      var hw = Number(h.week)||1;
      var ho = SESSION_ORDER[h.sessionId]||1;
      if(hw > curWeek) return;
      if(hw === curWeek && ho > curOrd) return;
      if(curLogDate && h.dateKey > curLogDate) return;
      (h.exercises||[]).forEach(function(e){
        var match = exact ? (e.name===name) : (normName(e.name)===normName(name));
        if(!match) return;
        var done = (e.sets||[]).filter(function(s){ return s.done; });
        if(!done.length) return;
        if(!best || compareHistoryChron(h, best.h) > 0) best = { h:h, e:e, done:done };
      });
    });
    return best;
  }
  return find(true) || find(false);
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
    var def = opts.defs ? (opts.defs[ex.defId] || opts.defs[ex.defName] || ex.def || null) : defOf(ex);
    var done = ex.sets.filter(function(s){ return s.done; });
    if(!done.length) return;
    lines.push("- "+ex.name+": "+done.map(function(s){ return setText(s,ex,def); }).join(", "));
  });
  var eaten = MEALS.filter(function(m){ return mealOf(meals,m.id).eaten; }).length;
  lines.push("");
  lines.push("Meals"+(opts.date?" ("+fmtDate(opts.date)+")":"")+": "+eaten+" / "+MEALS.length+" eaten");
  MEALS.forEach(function(m){
    var st = mealOf(meals,m.id);
    var note = String(st.note||"").trim();
    if(!st.eaten && note==="") return;
    lines.push("- "+m.name+": "+(st.eaten?"eaten":"not ticked")+(note!==""?" — "+note:""));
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
    lines.push("- "+m.name+": "+(st.eaten?"eaten":"not ticked")+(note!==""?" — "+note:""));
  });
  return lines.join("\n");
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

// ---------- rendering ----------
var app = document.getElementById("app");
var ui = {
  clearAsk:false,
  importAsk:null,
  deleteHistId:null,
  status:"",
  histStatus:{},
  expanded:new Set(),
  day:dateKey(),
  mealDate:dateKey(),
  histView:"sessions",
  newExDraft:"",
  lastToggle:null,
  pendingSync:false
};

function sessionChanged(){
  ui.clearAsk=false;
  ui.status="";
  ui.importAsk=null;
  ui.deleteHistId=null;
  ui.reader=null;
  ui.backupStatus="";
  ui.expanded.clear();
  ui.newExDraft="";
  ui.lastToggle=null;
}

function renderHeader(){
  var w=document.getElementById("weekSel"), s=document.getElementById("sessSel");
  if(!w.options.length){
    for(var i=1;i<=8;i++){
      var o=document.createElement("option"); o.value=String(i); o.textContent="Week "+i; w.appendChild(o);
    }
    SESSIONS.forEach(function(x){
      var o=document.createElement("option"); o.value=x.id; o.textContent=x.label.replace(" · "," "); s.appendChild(o);
    });
  }
  w.value=state.week; s.value=state.sessionId;
  document.getElementById("finishBtn").textContent = state.tab==="summary" ? "Workout" : "Finish";
  Array.prototype.forEach.call(document.querySelectorAll("#tabs button"), function(b){
    var active = b.dataset.tab===state.tab;
    b.classList.toggle("on", active);
    b.setAttribute("aria-current", active ? "page" : "false");
  });
  var today = dateKey();
  ui.day = today;
  if(!ui.mealDate || ui.mealDate > today) ui.mealDate = today;
  document.getElementById("dateInd").textContent = fmtDate(today);
  var sess = sessionById(state.sessionId);
  document.getElementById("sessionSub").textContent = "Wk "+state.week+" · "+sess.label.replace(" · "," ");
  updateStats();
}

function updateStats(){
  var b = book(false), t = totals(b), now = Date.now();
  var restBtn = document.getElementById("restStat");
  restBtn.disabled = !!b.finishedAt;
  var restSec = b.restStart ? Math.max(0, ((b.finishedAt || now) - b.restStart)/1000) : 0;
  var restTxt = b.restStart ? fmt(restSec) : "0:00";
  var target = lastRestTarget(b);
  var restReady = !!b.restStart && !b.finishedAt && restSec >= target.min;
  var restPct = b.restStart ? Math.min(100, (restSec / Math.max(1, target.min)) * 100) : 0;

  document.getElementById("restV").textContent = restTxt;
  var restL = document.getElementById("restL");
  restL.textContent = b.finishedAt ? "Rest · finished" : (restReady ? "Rest · ready ("+fmt(target.min)+"+)" : "Rest · tap to reset");
  restBtn.classList.toggle("rest-ready", restReady);
  restBtn.setAttribute("aria-label",
    "Rest timer " + restTxt +
    (restReady ? ", target rest reached" : "") +
    (b.finishedAt ? ", workout finished" : ", tap to reset")
  );
  var bar = document.getElementById("restBar");
  if(bar) bar.style.width = restPct + "%";

  document.getElementById("volV").textContent = volumeText(t.volume)+" kg";
  document.getElementById("setsV").textContent = t.done+" / "+t.planned;
  var topProg = document.getElementById("topProg");
  if(topProg) topProg.style.width = (t.planned ? Math.min(100, (t.done / t.planned) * 100) : 0) + "%";

  var e=document.getElementById("elapsedV");
  if(e) e.textContent = elapsedText(b,t);
}

function render(persist){
  renderHeader();
  if(state.tab==="workout") renderWorkout();
  else if(state.tab==="meals") renderMeals();
  else if(state.tab==="summary") renderSummary();
  else renderHistory();
  if(persist===false) showStorage();
  else save();
}

function renderWorkout(){
  var b = book(false), t = totals(b), sess = sessionById(state.sessionId), h = "";
  var logDay = workoutDate(b, t);
  if(b.logDate && logDay !== dateKey()){
    h += '<div class="banner info">Editing session from <b>'+esc(fmtDate(logDay))+'</b>. To start a fresh workout, save this one to History and clear it, or switch week/session.</div>';
  }
  var upper = ["mon","wed","fri"].includes(sess.id);
  h += '<p class="hint">'+(upper?'Bodyweight sets can leave weight blank. Use <b>+5</b> for added kg or <b>BW-5</b> for assistance.':'Log kg, <b>50/side</b> for plate-loaded per side, or <b>BW</b> for bodyweight.')+'</p>';
  if(sess.id==="mon"||sess.id==="wed") h += '<p class="hint">Optional warm-up · 1–2 easy pull-up singles, outside working sets.</p>';

  b.exercises.forEach(function(ex){
    var def = defOf(ex);
    var doneCount = ex.sets.filter(function(s){ return s.done && !invalidSet(s, def); }).length;
    var allDone = ex.sets.length > 0 && doneCount === ex.sets.length;
    var badgeCls = allDone ? "done" : (doneCount > 0 ? "active" : "");
    var target = def ? def.sets+"×"+def.reps+" · rest "+def.rest : "Added exercise · rest as needed";

    h += '<section class="ex'+(allDone?' ex-complete':'')+'" data-ex="'+esc(ex.id)+'">';
    h += '<div class="ex-head"><div class="ex-title"><h2>'+esc(ex.name)+'</h2><div class="target">'+esc(target)+'</div></div>';
    h += '<span class="ex-badge '+badgeCls+'">'+(allDone?'✓ ':'')+doneCount+' / '+ex.sets.length+'</span></div>';

    var lh = lastFromHistoryLoose(ex.name, b);
    if(lh){
      h += '<div class="note hist"><b>Last ('+esc(fmtDate(lh.h.dateKey))+', '+esc(sessionById(lh.h.sessionId).label.replace(" · "," "))+'):</b> '+esc(lh.done.map(function(s){return setText(s,lh.e,lh.e.def||null);}).join(", "))+'</div>';
    } else if(def && def.note){
      var sug = extractSuggestion(def.note);
      if(sug) h += '<div class="note suggest">'+esc(sug)+'</div>';
    }
    if(def && (def.form || def.note)){
      h += '<details'+(ui.expanded.has(ex.id)?' open':'')+'><summary>Form &amp; training notes</summary>';
      if(def.form) h += '<div class="form">'+esc(def.form)+'</div>';
      if(def.note) h += '<div class="note">'+esc(def.note)+'</div>';
      h += '</details>';
    }

    var unit = def && def.unit==="s" ? "Seconds" : "Reps";
    var isSideNote = !!(def && def.note && /\/side/i.test(def.note));
    var isBw = !!(def && def.load==="bw");
    var weightInputMode = (isBw || isSideNote || ex.custom) ? "text" : "decimal";

    h += '<div class="hdr"><div>Set</div><div>'+unit+'</div><div></div><div>Weight</div><div>✓</div></div>';
    var prevWeight = "";
    var hasBlankWeight = false;
    ex.sets.forEach(function(s, i){
      if(s.weight.trim()) prevWeight = s.weight.trim();
      else if(prevWeight) hasBlankWeight = true;
      var err = s.done ? invalidSet(s, def) : null;
      var ready = !s.done && (s.reps.trim() !== "") && !invalidSet(s, def);
      var wtPlaceholder = prevWeight && !s.weight.trim() ? prevWeight : (isBw ? "BW" : (isSideNote ? "50/side" : "kg"));
      h += '<div class="set'+(s.done?' done':'')+(err?' invalid':'')+(ready?' ready':'')+'" data-set="'+esc(s.id)+'">';
      h += '<div class="n">'+(i+1)+'</div>';
      h += '<input inputmode="numeric" enterkeyhint="next" aria-label="'+unit+' set '+(i+1)+'" data-f="reps" value="'+esc(s.reps)+'" placeholder="'+(def?esc(def.reps):'reps')+'">';
      h += '<div class="x">×</div>';
      h += '<input type="text" inputmode="'+weightInputMode+'" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Weight set '+(i+1)+'" data-f="weight" value="'+esc(s.weight)+'" placeholder="'+esc(wtPlaceholder)+'">';
      h += '<button class="chk" data-act="toggle" aria-label="Complete set '+(i+1)+'" aria-pressed="'+s.done+'">✓</button>';
      h += '<div class="set-error" role="alert">'+(err?esc(err.message):'')+'</div></div>';
      if(s.done && s.restBefore!==null && s.restBefore!==undefined){
        h += '<div class="restrec">Rest before this set: '+fmt(s.restBefore)+'</div>';
      }
    });

    // Quick gym-floor chips: carry weight across blank sets, or BW / per-side shortcuts
    var chips = [];
    if(prevWeight && hasBlankWeight){
      chips.push('<button type="button" class="chip" data-act="fillwt" data-val="'+esc(prevWeight)+'">↺ Fill '+esc(prevWeight)+'</button>');
    }
    if(isBw){
      ["BW","+2.5","+5","BW-5"].forEach(function(v){
        chips.push('<button type="button" class="chip" data-act="setw" data-val="'+v+'">'+v+'</button>');
      });
    } else if(isSideNote){
      chips.push('<button type="button" class="chip" data-act="setw" data-val="50/side">50/side</button>');
      chips.push('<button type="button" class="chip" data-act="setw" data-val="40/side">40/side</button>');
    }
    if(chips.length) h += '<div class="quick-chips">'+chips.join("")+'</div>';

    h += '<div class="exfoot"><button class="link" data-act="addset">+ Add set</button>'+(ex.sets.length>1?'<button class="link dim" data-act="rmset">− Remove last set</button>':'')+(ex.custom?'<button class="link dim" data-act="rmex">Remove exercise</button>':'')+'</div>';
    h += '</section>';
  });

  h += '<div class="addbox"><input id="newEx" placeholder="Add custom exercise" aria-label="New exercise name" value="'+esc(ui.newExDraft)+'"><button class="btn" id="addExBtn">+ Add exercise</button></div>';
  h += '<div class="clear">';
  if(!ui.clearAsk) h += '<button class="btn danger block" id="clearBtn">Clear current session</button>';
  else h += '<div class="confirm">Clear all sets, reps, weights and timers for <b>Week '+esc(state.week)+' · '+esc(sess.label)+'</b>? Saved history and meals are kept, and logging this session again will save as a new History entry.<div class="btns"><button class="btn" id="clearNo">Cancel</button><button class="btn danger" id="clearYes">Yes, clear session</button></div></div>';
  h += '<p class="foot-note">Drafts stay on this device. Tap Finish to review and save a snapshot to History. Export a backup before switching devices.</p></div>';
  app.innerHTML = h;
}

function renderMeals(){
  var today = dateKey();
  var dk = ui.mealDate || today;
  var isToday = dk === today;
  var m = mealsForDate(dk, false);
  var done = MEALS.filter(function(x){ return mealOf(m,x.id).eaten; }).length;

  var h = '<div class="day-nav">';
  h += '<button class="btn sm" id="mealPrev" aria-label="Previous day">‹ Prev</button>';
  h += '<div class="day-nav-mid"><div class="day-nav-title">'+esc(fmtDate(dk))+'</div><div class="day-nav-sub">'+(isToday?'Today':'Past day · editable')+'</div></div>';
  h += '<button class="btn sm" id="mealNext" aria-label="Next day"'+(isToday?' disabled':'')+'>Next ›</button>';
  h += '</div>';
  if(!isToday){
    h += '<div style="text-align:center;margin-top:8px"><button class="chip" id="mealToday">Jump back to today ('+esc(fmtDate(today))+')</button></div>';
  }

  h += '<div class="meal-prog">';
  h += '<div class="kv" style="padding:0"><span><b>Meals done</b> · '+esc(fmtDate(dk))+'</span><span>'+done+' / '+MEALS.length+'</span></div>';
  h += '<div class="bar"><i style="width:'+(done/MEALS.length*100)+'%"></i></div>';
  h += '<p class="foot-note" style="margin-top:8px">Daily plan: ~2,000 kcal, 130–140 g protein, 4 meals, no beef. Chicken &amp; rice cooked weight, oats dry, egg whites liquid, oil counted once.</p>';
  h += '</div>';

  MEALS.forEach(function(x){
    var st = mealOf(m, x.id);
    h += '<div class="meal'+(st.eaten?' done':'')+'" data-meal="'+x.id+'"><div><h2>'+esc(x.name)+'</h2><div class="items">'+esc(x.items)+'</div>'+(x.swap?'<div class="swap">'+esc(x.swap)+'</div>':'')+'</div>';
    h += '<button class="mchk" data-act="meal" aria-pressed="'+st.eaten+'" aria-label="Mark '+esc(x.name)+' eaten">✓</button>';
    h += '<textarea data-act="mealnote" placeholder="Optional note (what you actually ate)" aria-label="'+esc(x.name)+' note">'+esc(st.note)+'</textarea></div>';
  });
  h += '<p class="foot-note">Meals save per calendar day and stay synced with any History session from the same date. Use Prev/Next above to view rest days or past logs.</p>';
  app.innerHTML = h;
}

function renderSummary(){
  var b = book(false), t = totals(b), sess = sessionById(state.sessionId), dk = workoutDate(b, t), m = state.mealsByDate[dk] || {};
  var mealsDone = MEALS.filter(function(x){ return mealOf(m,x.id).eaten; }).length;
  var avg = t.rests.length ? t.rests.reduce(function(a,c){return a+c;},0)/t.rests.length : null;
  var wk = weekSessionsSaved(state.week);
  var text = logText(b, m, { date:dk });

  var h = '<p class="hint">Week '+esc(state.week)+' · '+esc(sess.label)+' · '+esc(fmtDate(dk))+'</p>';
  if(t.unticked > 0){
    var preview = t.untickedList.slice(0, 3).join(", ") + (t.untickedList.length > 3 ? " +"+(t.untickedList.length-3)+" more" : "");
    h += '<div class="banner warn" role="alert"><b>'+t.unticked+' filled-in set'+(t.unticked===1?' is':'s are')+' not ticked:</b> '+esc(preview)+'. Unticked sets are excluded from volume and History.<div class="banner-actions"><button class="btn sm" id="reviewUnticked">Review in Workout</button></div></div>';
  }
  if(t.invalid){
    h += '<div class="banner danger" role="alert">Correct or untick the highlighted sets in Workout before saving or copying.</div>';
  }

  h += '<div class="card"><div class="big3"><div><div class="v">'+t.done+'</div><div class="l">Working sets</div></div><div><div class="v" id="elapsedV">'+elapsedText(b,t)+'</div><div class="l">Active time</div></div><div><div class="v">'+volumeText(t.volume)+'</div><div class="l">Volume (kg)</div></div></div></div>';
  h += '<div class="card"><h3>This week</h3><div class="kv"><span>Week '+esc(state.week)+' sessions saved</span><span>'+wk+' of 6</span></div><div class="bar"><i style="width:'+Math.min(100,wk/6*100)+'%"></i></div></div>';
  h += '<div class="card"><h3>Key insights</h3>';
  h += '<div class="kv"><span>Average rest</span><span>'+(avg===null?'—':fmt(avg))+'</span></div>';
  h += '<div class="kv"><span>Working sets completed</span><span>'+t.done+' / '+t.planned+'</span></div>';
  h += '<div class="kv"><span>Exercises with sets</span><span>'+t.exercisesDone+' / '+b.exercises.length+'</span></div>';
  h += '<div class="kv"><span>Meals done ('+esc(fmtDate(dk))+')</span><span>'+mealsDone+' / '+MEALS.length+'</span></div>';
  if(t.bwSets) h += '<div class="kv"><span>Bodyweight sets</span><span>'+t.bwSets+'</span></div>';
  h += '<p class="foot-note">Volume counts entered kg × reps, including added weight. It excludes body mass, assistance and timed carries. Gaps over 45 min are excluded from active time and rest.</p></div>';

  h += '<div class="card"><h3>By exercise</h3>';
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

  var existing = linkedHistoryEntry(b);
  var blocked = !t.done || t.invalid;
  h += '<button class="btn primary block" id="saveHist"'+(blocked?' disabled':'')+'>'+(existing?'Update saved session in History':'Save session to History')+'</button>';
  h += '<div class="card"><h3>Workout and meals log</h3><pre class="log" id="logPre">'+esc(text)+'</pre><button class="btn block" id="copyLog"'+(t.invalid?' disabled':'')+'>Copy workout &amp; meals log</button><div class="status" id="copyStatus">'+esc(ui.status)+'</div><p class="foot-note">Paste the log into Grok Bot chat so your coach can record and review your sets and meals.</p></div>';
  app.innerHTML = h;
}

function renderProgressView(){
  var byEx = {};
  var sorted = state.history.slice().sort(compareHistoryChron);
  sorted.forEach(function(h){
    (h.exercises||[]).forEach(function(e){
      var done = (e.sets||[]).filter(function(s){ return s.done; });
      if(!done.length) return;
      var k = normName(e.name);
      if(!byEx[k]) byEx[k] = { name:e.name, entries:[] };
      byEx[k].name = e.name;
      var maxKg = 0, maxReps = 0;
      done.forEach(function(s){
        var ld = parseLoad(s, e.def||null);
        var r = Number(s.reps)||0;
        if(ld && ld.kg > maxKg) maxKg = ld.kg;
        if(r > maxReps) maxReps = r;
      });
      byEx[k].entries.push({
        dateKey:h.dateKey,
        week:h.week,
        maxKg:maxKg,
        maxReps:maxReps,
        summary:done.map(function(s){ return setText(s,e,e.def||null); }).join(", ")
      });
    });
  });
  var keys = Object.keys(byEx).sort(function(a,b){ return byEx[a].name.localeCompare(byEx[b].name); });
  if(!keys.length) return '<div class="empty">Save at least one workout to see exercise progression across weeks.</div>';
  var h = '<div class="card"><h3>Exercise progression</h3>';
  keys.forEach(function(k){
    var item = byEx[k], list = item.entries;
    var first = list[0], last = list[list.length - 1];
    var delta = "";
    var flat = true;
    if(list.length >= 2){
      if(last.maxKg !== first.maxKg){
        var diffKg = Math.round((last.maxKg - first.maxKg) * 100) / 100;
        delta = (diffKg > 0 ? "+" : "") + diffKg + " kg";
        flat = diffKg <= 0;
      } else if(last.maxReps !== first.maxReps){
        var diffR = last.maxReps - first.maxReps;
        delta = (diffR > 0 ? "+" : "") + diffR + " reps";
        flat = diffR <= 0;
      } else {
        delta = "Steady";
      }
    } else {
      delta = "1 log";
    }
    h += '<div class="prog-row"><div class="prog-head"><span class="prog-name">'+esc(item.name)+'</span><span class="prog-delta'+(flat?' flat':'')+'">'+esc(delta)+'</span></div>';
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
    if(!list.length) h += '<div class="empty">No saved sessions yet. After a workout, tap Finish, then <b>Save session to History</b>.</div>';
    list.forEach(function(x){
      var t = x.totals||{};
      var meals = mergedMealsForHistory(x);
      var md = MEALS.filter(function(mm){ return mealOf(meals,mm.id).eaten; }).length;
      h += '<div class="hitem" data-h="'+esc(x.id)+'"><div class="t"><div class="t-info"><h2>'+esc(fmtDate(x.dateKey))+' · '+esc(sessionById(x.sessionId).label.replace(" · "," "))+'</h2><div class="meta">Week '+esc(x.week)+' · '+t.done+'/'+t.planned+' sets · '+volumeText(t.volume||0)+' kg · meals '+md+'/'+MEALS.length+(t.elapsedSec?' · '+fmt(t.elapsedSec):'')+'</div></div>';
      h += '<div class="t-acts"><button class="btn sm" data-act="hcopy">Copy</button><button class="btn sm danger" data-act="hdelask" aria-label="Delete session">Delete</button></div></div>';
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

    // Show rest-day meals (days with meal entries that don't have a saved workout)
    var workoutDates = new Set(state.history.map(function(x){ return x.dateKey; }));
    var restMealDays = Object.keys(state.mealsByDate).filter(function(dk){
      if(workoutDates.has(dk)) return false;
      var m = state.mealsByDate[dk] || {};
      return MEALS.some(function(x){ var st = mealOf(m, x.id); return st.eaten || String(st.note||"").trim()!==""; });
    }).sort().reverse();
    if(restMealDays.length){
      h += '<div class="card"><h3>Rest-day meals</h3>';
      restMealDays.slice(0, 14).forEach(function(dk){
        var m = state.mealsByDate[dk];
        var md = MEALS.filter(function(mm){ return mealOf(m,mm.id).eaten; }).length;
        h += '<div class="kv"><span>'+esc(fmtDate(dk))+' · '+md+'/'+MEALS.length+' eaten</span><span style="display:flex;gap:6px"><button class="btn sm" data-act="openmeal" data-d="'+esc(dk)+'">View</button><button class="btn sm" data-act="copymeal" data-d="'+esc(dk)+'">Copy</button></span></div>';
      });
      h += '</div>';
    }
  }

  h += '<div class="card"><h3>Backup</h3><button class="btn block" id="exportBtn">Export backup (JSON)</button><button class="btn block" id="importBtn">Import backup (JSON)</button>';
  if(ui.importAsk) h += '<div class="confirm">Replace the data on this device with the backup file ('+ui.importAsk.history.length+' saved sessions)?<div class="btns"><button class="btn" id="importNo">Cancel</button><button class="btn danger" id="importYes">Yes, restore</button></div></div>';
  h += '<div class="status" id="backupStatus" role="status">'+esc(ui.backupStatus||"")+'</div><p class="foot-note">Export keeps a copy of all sessions, meals and history. If you clear Safari/Chrome website data, this app\'s saved data is cleared too, so export a backup now and then.</p></div>';
  app.innerHTML = h;
}

// ---------- actions ----------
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

app.addEventListener("input", function(ev){
  var el = ev.target;
  ui.lastToggle = null;
  if(el.id === "newEx"){
    ui.newExDraft = el.value;
    return;
  }
  if(el.dataset && el.dataset.f){
    var exEl = el.closest("[data-ex]"), setEl = el.closest("[data-set]");
    var r = findSet(exEl.dataset.ex, setEl.dataset.set, true);
    if(!r) return;
    r.s[el.dataset.f] = el.value;
    var def = defOf(r.ex);
    var err = invalidSet(r.s, def);
    if(r.s.done || setEl.classList.contains("invalid")) showError(setEl, err);
    setEl.classList.toggle("ready", !r.s.done && r.s.reps.trim()!=="" && !err);
    // Note: Do NOT start workout timer on typing alone (prevents 48h durations from pre-filling weights early).
    save();
    updateStats();
    return;
  }
  if(el.dataset && el.dataset.act==="mealnote"){
    var dk = ui.mealDate || dateKey();
    var m = mealsForDate(dk, true);
    var id = el.closest("[data-meal]").dataset.meal;
    var st = mealOf(m, id);
    m[id] = { eaten:st.eaten, note:el.value };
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
  if(act !== "toggle") ui.lastToggle = null;
  var exEl = btn.closest("[data-ex]");

  if(act === "toggle"){
    var setEl = btn.closest("[data-set]");
    var setId = setEl.dataset.set;
    var nowPerf = performance.now();
    // Prevent accidental double-tap from immediately ticking and unticking the same set.
    if(ev.detail >= 2 || (ui.lastToggle && ui.lastToggle.setId === setId && (nowPerf - ui.lastToggle.perf) < 280)){
      return;
    }
    var r = findSet(exEl.dataset.ex, setId, true);
    if(!r) return;
    var wasDone = r.s.done;
    if(!r.s.done){
      var error = invalidSet(r.s, defOf(r.ex));
      if(error){
        showError(setEl, error);
        setEl.querySelector('[data-f="'+error.field+'"]').focus();
        return;
      }
      var now = Date.now();
      // Preserve manual rest timer reset so recorded rest matches the displayed timer.
      r.s.restStartAt = (r.b.restStart != null && r.b.lastDoneAt != null && r.b.restStart > r.b.lastDoneAt) ? r.b.restStart : null;
      r.s.done = true;
      r.s.doneAt = now;
      r.b.finishedAt = null;
      if(!r.b.startedAt) r.b.startedAt = now;
    } else {
      r.s.done = false;
      r.s.doneAt = null;
      r.s.restBefore = null;
      r.s.restStartAt = null;
    }
    ui.lastToggle = { setId:setId, perf:nowPerf };
    syncTiming(r.b);
    render();
    // Restore focus cleanly without losing keyboard position or half-typed custom exercise.
    var restored = app.querySelector('[data-set="'+setId+'"] .chk');
    if(restored && (!wasDone || ev.detail > 0)){
      try { restored.focus({ preventScroll:true }); } catch(e){ restored.focus(); }
    }
    return;
  }

  if(act === "fillwt" || act === "setw"){
    var val = btn.dataset.val || "";
    var bFill = book(true);
    var exFill = bFill.exercises.find(function(e){ return e.id===exEl.dataset.ex; });
    if(!exFill) return;
    if(act === "fillwt"){
      exFill.sets.forEach(function(s){ if(!s.weight.trim()) s.weight = val; });
    } else {
      var targetSet = exFill.sets.find(function(s){ return !s.done && !s.weight.trim(); }) || exFill.sets.find(function(s){ return !s.done; }) || exFill.sets[0];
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
    b4.exercises.push({ id:uid("e"), name:name, defId:null, defName:null, def:null, custom:true, sets:[emptySet(),emptySet()] });
    ui.newExDraft = "";
    render();
    return;
  }
  if(btn.id === "clearBtn"){ ui.clearAsk=true; render(false); return; }
  if(btn.id === "clearNo"){ ui.clearAsk=false; render(false); return; }
  if(btn.id === "clearYes"){
    state.books[bkey()] = buildBook(sessionById(state.sessionId));
    ui.clearAsk = false;
    render();
    return;
  }

  if(btn.id === "mealPrev"){ ui.mealDate = shiftDateKey(ui.mealDate || dateKey(), -1); render(false); return; }
  if(btn.id === "mealNext"){
    var nextDay = shiftDateKey(ui.mealDate || dateKey(), 1);
    if(nextDay <= dateKey()) ui.mealDate = nextDay;
    render(false);
    return;
  }
  if(btn.id === "mealToday"){ ui.mealDate = dateKey(); render(false); return; }

  if(act === "meal"){
    if(rollover()) return;
    var dkMeal = ui.mealDate || dateKey();
    var m = mealsForDate(dkMeal, true);
    var id = btn.closest("[data-meal]").dataset.meal;
    var st = mealOf(m, id);
    m[id] = { eaten:!st.eaten, note:st.note||"" };
    syncMealsToHistory(dkMeal);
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
    var bk = book(true), t = totals(bk), dk = workoutDate(bk, t), mm = state.mealsByDate[dk] || {};
    if(!t.done || t.invalid || !Number.isFinite(t.volume)) return;
    var exs = bk.exercises.map(function(e){
      var d = defOf(e);
      return {
        name:e.name,
        defId:e.defId||null,
        defName:e.defName||null,
        custom:!!e.custom,
        def:d ? snapDef(d) : null,
        sets:e.sets.map(function(s){
          return { reps:s.reps, weight:s.weight, done:s.done, doneAt:s.doneAt, restBefore:s.restBefore, restStartAt:s.restStartAt||null };
        })
      };
    });
    var mealsCopy = {};
    MEALS.forEach(function(x){ var s = mealOf(mm, x.id); mealsCopy[x.id] = { eaten:s.eaten, note:s.note||"" }; });
    var es = elapsedSec(bk, t);
    var entry = {
      id:uid("h"),
      savedAt:Date.now(),
      dateKey:dk,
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
    if(!bk.finishedAt) bk.finishedAt = Date.now();
    state.tab = "history";
    ui.histView = "sessions";
    if(!save()) ui.status = "Session is in memory only. Export a backup before leaving.";
    render(false);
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

  if(act === "hdelask"){
    ui.deleteHistId = btn.closest("[data-h]").dataset.h;
    render(false);
    return;
  }
  if(act === "hdelno"){
    ui.deleteHistId = null;
    render(false);
    return;
  }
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

  if(btn.id === "exportBtn"){
    downloadBackup(JSON.stringify(state,null,2), "backup");
    document.getElementById("backupStatus").textContent = "Backup file created.";
    return;
  }
  if(btn.id === "importBtn"){ document.getElementById("importFile").click(); return; }
  if(btn.id === "importNo"){ ui.importAsk=null; render(false); return; }
  if(btn.id === "importYes" && ui.importAsk){
    // Write the replacement before swapping live state so a quota error preserves current data.
    if(save(ui.importAsk)){
      state = ui.importAsk;
      hydrateBookDefs(state);
      sessionChanged();
    } else ui.backupStatus = "Restore failed. The current log was kept.";
    render(false);
  }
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
  sessionChanged();
  render();
});
document.getElementById("sessSel").addEventListener("change", function(e){
  state.sessionId = e.target.value;
  sessionChanged();
  render();
});
document.getElementById("finishBtn").addEventListener("click", function(){
  if(state.tab === "summary"){
    state.tab = "workout";
  } else {
    var b = book(false), t = totals(b);
    if(t.done > 0 && !t.invalid && !b.finishedAt){
      b = book(true);
      b.finishedAt = Date.now();
    }
    state.tab = "summary";
  }
  ui.status = "";
  render();
  window.scrollTo(0, 0);
});
document.getElementById("tabs").addEventListener("click", function(e){
  var b = e.target.closest("button");
  if(!b) return;
  ui.reader = null;
  ui.importAsk = null;
  ui.deleteHistId = null;
  ui.backupStatus = "";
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
  b.restStart = Date.now();
  save();
  updateStats();
});

// Keep rest/elapsed accurate after phone lock, and roll meals over at midnight
function onWake(){ if(!rollover()) updateStats(); }
setInterval(onWake, 1000);
document.addEventListener("visibilitychange", function(){ if(document.visibilityState==="visible") onWake(); });
window.addEventListener("pageshow", onWake);

// Multi-tab sync: keep each tab's own view (week/session/tab) and never interrupt active typing.
function dataSignature(d){
  return JSON.stringify({ books:d.books, mealsByDate:d.mealsByDate, history:d.history });
}
window.addEventListener("storage", function(e){
  if((e.key !== KEY && e.key !== null) || storageIssue) return;
  var prevSig = dataSignature(state);
  var next = load();
  var nextSig = dataSignature(next);
  if(prevSig === nextSig){
    // Other tab only changed its view (tab/week/session); keep this tab untouched.
    return;
  }
  // Merge synced data while preserving this tab's current view.
  state.books = next.books;
  state.mealsByDate = next.mealsByDate;
  state.history = next.history;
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

render(false);
if("serviceWorker" in navigator && window.isSecureContext && /^https?:$/.test(location.protocol)){
  window.addEventListener("load", function(){
    navigator.serviceWorker.register("sw.js").then(function(reg){
      reg.update().catch(function(){});
    }).catch(function(){});
  });
}
})();
