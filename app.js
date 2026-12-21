(function(){
"use strict";
var KEY = "rahul_set_logger_v1";
var SESSIONS = DATA.S, MEALS = DATA.M;
var DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

function uid(p){ return p + Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
function pad(n){ return (n<10?"0":"")+n; }
function dateKey(d){ d = d || new Date(); return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate()); }
function fmtDate(k){ var p=k.split("-"); var d=new Date(+p[0],+p[1]-1,+p[2]); var mon=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]; return DAYS[d.getDay()]+" "+d.getDate()+" "+mon[d.getMonth()]; }
function fmt(sec){ sec=Math.max(0,Math.floor(sec)); var h=Math.floor(sec/3600), m=Math.floor((sec%3600)/60), s=sec%60; return h>0 ? h+":"+pad(m)+":"+pad(s) : m+":"+pad(s); }
function fmtMin(sec){ sec=Math.round(sec); var m=Math.floor(sec/60), s=sec%60; return m>0 ? m+" min "+pad(s)+" s" : s+" s"; }
function sessionById(id){ for(var i=0;i<SESSIONS.length;i++) if(SESSIONS[i].id===id) return SESSIONS[i]; return SESSIONS[0]; }

// ---------- state ----------
function fresh(){ return { v:1, week:"1", sessionId:"tue", tab:"workout", books:{}, mealsByDate:{}, history:[] }; }
// Check the complete v1 structure before replacing any local data. Old drafts
// can contain incomplete inputs, so validate their values at completion time.
function parseBackup(raw){
  var data = JSON.parse(raw);
  function object(x){ return x !== null && typeof x === "object" && !Array.isArray(x); }
  function check(ok){ if(!ok) throw new Error("Invalid workout backup"); }
  function stamp(x){ return x == null || (Number.isFinite(x) && x >= 0 && x <= 8640000000000000); }
  function validDay(x){
    return typeof x === "string" && /^\d{4}-\d\d-\d\d$/.test(x) && dateKey(new Date(x+"T12:00:00"))===x;
  }
  function validKey(k){ return /^[1-8]:(mon|tue|wed|thu|fri|sat)$/.test(k); }
  function uniqueIds(list){
    var seen = new Set();
    list.forEach(function(item){
      check(object(item) && typeof item.id==="string" && /^[a-zA-Z0-9_-]+$/.test(item.id) && !seen.has(item.id));
      seen.add(item.id);
    });
  }
  function exercises(list, draft){
    check(Array.isArray(list) && list.length);
    if(draft) uniqueIds(list);
    list.forEach(function(e){
      check(object(e) && typeof e.name==="string" && (e.defName==null || typeof e.defName==="string"));
      check(Array.isArray(e.sets) && e.sets.length);
      if(draft) uniqueIds(e.sets);
      e.sets.forEach(function(row){
        check(object(row) && typeof row.done==="boolean" && typeof row.reps==="string" && typeof row.weight==="string");
        check(stamp(row.doneAt) && stamp(row.restBefore));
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
  try { return storedRaw===null ? fresh() : parseBackup(storedRaw); }
  catch(e){ storageIssue="damaged"; return fresh(); }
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

function emptySet(){ return { id:uid("s"), reps:"", weight:"", done:false, doneAt:null, restBefore:null }; }
function buildBook(session){
  return { startedAt:null, finishedAt:null, restStart:null, lastDoneAt:null, exercises: session.exercises.map(function(def){
    var sets=[]; for(var i=0;i<def.sets;i++) sets.push(emptySet());
    return { id:uid("e"), name:def.name, defName:def.name, custom:false, sets:sets };
  }) };
}
function bkey(){ return state.week + ":" + state.sessionId; }
function book(create){
  var k = bkey();
  if(!state.books[k]){ if(!create) return buildBook(sessionById(state.sessionId)); state.books[k] = buildBook(sessionById(state.sessionId)); }
  return state.books[k];
}
function defOf(ex){ if(ex.custom) return null; var s=sessionById(state.sessionId); for(var i=0;i<s.exercises.length;i++) if(s.exercises[i].name===ex.defName) return s.exercises[i]; return null; }

function todayMeals(create){
  var k = dateKey();
  if(!state.mealsByDate[k]){ if(!create) return {}; state.mealsByDate[k] = {}; }
  return state.mealsByDate[k];
}
function mealOf(m,id){ return m[id] || { eaten:false, note:"" }; }

// External load per recorded rep. Never multiply body mass, seconds or assistance.
function parseLoad(row, def){
  var w=String(row.weight).trim().toLowerCase().replace(",",".");
  if(!w && def && def.load==="bw") w="bw";
  if(w==="bw" || w==="bodyweight") return {label:"BW",kg:0,bw:true};
  w=w.replace(/\s*kg$/, "");
  var m=/^((?:bw\s*)?\+|bw\s*-)?\s*(\d+(?:\.\d+)?|\.\d+)$/.exec(w);
  if(!m || !Number.isFinite(+m[2])) return null;
  var kg=+m[2];
  if(!m[1]) return {label:kg+" kg",kg:kg,bw:false};
  if(m[1].endsWith("-")) return {label:"BW-"+kg,kg:0,bw:true};
  return {label:"BW+"+kg,kg:kg,bw:true};
}
function invalidSet(s, def){
  var reps=s.reps.trim();
  if(!/^\d+$/.test(reps) || !Number.isSafeInteger(+reps) || +reps<1)
    return {field:"reps", message:"Enter a whole number of "+(def && def.unit==="s"?"seconds":"reps")+" above zero."};
  var load=parseLoad(s,def);
  if(!load || !Number.isFinite(load.kg * Number(reps)))
    return {field:"weight", message:"Enter kg, BW, BW+5 for added load or BW-5 for assistance."};
  return null;
}
function volumeText(n){
  return n.toLocaleString("en-AU",{maximumFractionDigits:2});
}
function totals(b){
  var t={ volume:0, bwSets:0, done:0, planned:0, exercisesDone:0, rests:[], firstDone:null, lastDone:null, invalid:0 };
  b.exercises.forEach(function(ex){
    var def=defOf(ex), any=false;
    t.planned+=ex.sets.length;
    ex.sets.forEach(function(s){
      if(!s.done) return;
      if(invalidSet(s,def)){ t.invalid++; return; }
      any=true;
      t.done++;
      if(s.restBefore!=null) t.rests.push(s.restBefore);
      if(s.doneAt){
        if(t.firstDone===null||s.doneAt<t.firstDone) t.firstDone=s.doneAt;
        if(t.lastDone===null||s.doneAt>t.lastDone) t.lastDone=s.doneAt;
      }
      var load=parseLoad(s,def);
      if(load.bw) t.bwSets++;
      if(!def || def.unit!=="s") t.volume+=load.kg*Number(s.reps);
    });
    if(any) t.exercisesDone++;
  });
  return t;
}
function setText(s, ex, def){
  var unit=def && def.unit==="s" ? " s" : "";
  var load=parseLoad(s,def);
  return (load ? load.label : s.weight.trim() || "? kg")+"×"+(s.reps.trim() || "?")+unit;
}

// Completion order can differ from the display order. Undo and removal
// must also repair the next set's rest interval and the running timer.
function syncTiming(b){
  var done=b.exercises.flatMap(function(e){return e.sets;})
    .filter(function(s){return s.done && s.doneAt!=null;})
    .sort(function(a,c){return a.doneAt-c.doneAt;});
  var last=null;
  done.forEach(function(s){
    s.restBefore=last===null ? null : Math.round((s.doneAt-last)/1000);
    last=s.doneAt;
  });
  if(last!==b.lastDoneAt) b.restStart=last;
  b.lastDoneAt=last;
  if(last===null){
    b.startedAt=b.finishedAt=b.restStart=b.logDate=null;
  } else if(!b.logDate){
    b.logDate=dateKey(new Date(done[0].doneAt));
  }
}
function workoutDate(b,t){
  return b.logDate || (t.firstDone ? dateKey(new Date(t.firstDone)) : dateKey());
}

function weekSessionsSaved(week){ var seen={}; state.history.forEach(function(h){ if(String(h.week)===String(week)) seen[h.sessionId]=true; }); return Object.keys(seen).length; }

// last performance from history
function lastFromHistory(name){
  var best=null;
  state.history.forEach(function(h){ (h.exercises||[]).forEach(function(e){ if(e.name!==name) return; var done=(e.sets||[]).filter(function(s){return s.done;}); if(!done.length) return; if(!best || h.savedAt>best.h.savedAt) best={h:h,e:e,done:done}; }); });
  return best;
}
function normName(n){ return n.replace(/\s*\(.*?\)\s*/g," ").trim().toLowerCase(); }
function lastFromHistoryLoose(name){ var r=lastFromHistory(name); if(r) return r; var best=null; state.history.forEach(function(h){ (h.exercises||[]).forEach(function(e){ if(normName(e.name)!==normName(name)) return; var done=(e.sets||[]).filter(function(s){return s.done;}); if(!done.length) return; if(!best||h.savedAt>best.h.savedAt) best={h:h,e:e,done:done}; }); }); return best; }

function logText(b, meals, opts){
  opts = opts||{};
  var sess = opts.session || sessionById(state.sessionId);
  var lines = ["Log this workout: Week "+(opts.week||state.week)+" · "+sess.label+(opts.date?" · "+fmtDate(opts.date):"")];
  b.exercises.forEach(function(ex){ var def = opts.defs ? (opts.defs[ex.defName]||null) : defOf(ex); var done=ex.sets.filter(function(s){return s.done;}); if(!done.length) return;
    lines.push("- "+ex.name+": "+done.map(function(s){return setText(s,ex,def);}).join(", ")); });
  var eaten = MEALS.filter(function(m){return mealOf(meals,m.id).eaten;}).length;
  lines.push(""); lines.push("Meals"+(opts.date?" ("+fmtDate(opts.date)+")":"")+": "+eaten+" / "+MEALS.length+" eaten");
  MEALS.forEach(function(m){ var st=mealOf(meals,m.id); var note=String(st.note||"").trim(); if(!st.eaten && note==="") return; lines.push("- "+m.name+": "+(st.eaten?"eaten":"not ticked")+(note!==""?" — "+note:"")); });
  return lines.join("\n");
}
function historyText(h){
  var sess = sessionById(h.sessionId);
  var defs={}; sess.exercises.forEach(function(d){ defs[d.name]=d; });
  (h.exercises||[]).forEach(function(e){ if(e.def && !defs[e.defName]) defs[e.defName]=e.def; });
  var txt = logText({exercises:h.exercises}, h.meals||{}, {session:sess, week:h.week, date:h.dateKey, defs:defs});
  txt = txt.replace("Log this workout:", "Workout log:");
  var t=h.totals||{};
  txt += "\n\nSets: "+(t.done||0)+" / "+(t.planned||0)+" · Volume: "+volumeText(t.volume||0)+" kg"+(t.elapsedSec?" · Time: "+fmt(t.elapsedSec):"");
  return txt;
}

function copyText(text, cb){
  function fallback(){ try { var ta=document.createElement("textarea"); ta.value=text; ta.setAttribute("readonly",""); ta.style.position="fixed"; ta.style.opacity="0"; document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0,text.length); var ok=document.execCommand("copy"); document.body.removeChild(ta); cb(ok); } catch(e){ cb(false); } }
  if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(text).then(function(){cb(true);}, fallback); } else fallback();
}

// ---------- rendering ----------
var app = document.getElementById("app");
var ui = { clearAsk:false, importAsk:null, status:"", histStatus:{}, expanded:new Set() };
function sessionChanged(){
  ui.clearAsk=false;
  ui.status="";
  ui.importAsk=null;
  ui.reader=null;
  ui.backupStatus="";
  ui.expanded.clear();
}

function renderHeader(){
  var w=document.getElementById("weekSel"), s=document.getElementById("sessSel");
  if(!w.options.length){ for(var i=1;i<=8;i++){ var o=document.createElement("option"); o.value=String(i); o.textContent="Week "+i; w.appendChild(o);} SESSIONS.forEach(function(x){ var o=document.createElement("option"); o.value=x.id; o.textContent=x.label.replace(" · "," "); s.appendChild(o); }); }
  w.value=state.week; s.value=state.sessionId;
  document.getElementById("finishBtn").textContent = state.tab==="summary" ? "Workout" : "Finish";
  Array.prototype.forEach.call(document.querySelectorAll("#tabs button"), function(b){ b.classList.toggle("on", b.dataset.tab===state.tab); });
  ui.day=dateKey();
  document.getElementById("dateInd").textContent = fmtDate(ui.day);
  updateStats();
}
function updateStats(){
  var b=book(true), t=totals(b), now=Date.now();
  document.getElementById("restStat").disabled=!!b.finishedAt;
  document.getElementById("restV").textContent = b.restStart ? fmt(((b.finishedAt || now)-b.restStart)/1000) : "0:00";
  document.getElementById("volV").textContent = volumeText(t.volume)+" kg";
  document.getElementById("setsV").textContent = t.done+" / "+t.planned;
  var e=document.getElementById("elapsedV"); if(e) e.textContent = elapsedText(b,t);
}
function elapsedSec(b,t){ var start=b.startedAt || t.firstDone; if(!start) return null; var end=b.finishedAt || Date.now(); return Math.max(0,(end-start)/1000); }
function elapsedText(b,t){ var s=elapsedSec(b,t); return s===null ? "0:00" : fmt(s); }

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
  var b=book(true), sess=sessionById(state.sessionId), h="";
  var logDay=workoutDate(b,totals(b));
  if(logDay!==dateKey()) h+='<p class="confirm">Editing '+esc(fmtDate(logDay))+'. To start a new workout, choose another session or save this one to History before clearing it.</p>';
  var upper=["mon","wed","fri"].includes(sess.id);
  h+='<p class="hint">'+(upper?'Bodyweight sets can leave weight blank. Use <b>+5</b> for added kg or <b>BW-5</b> for assistance.':'Log the weight in kg or enter <b>BW</b> for bodyweight.')+'</p>';
  if(sess.id==="mon"||sess.id==="wed") h+='<p class="hint">Optional warm-up · 1–2 easy pull-up singles, outside the working sets.</p>';
  b.exercises.forEach(function(ex){
    var def=defOf(ex);
    var target = def ? def.sets+"×"+def.reps+" · rest "+def.rest : "Added exercise · rest as needed";
    h += '<section class="ex" data-ex="'+esc(ex.id)+'"><h2>'+esc(ex.name)+'</h2><div class="target">'+esc(target)+'</div>';
    var lh=lastFromHistoryLoose(ex.name);
    if(lh) h+='<div class="note hist"><b>Last ('+esc(fmtDate(lh.h.dateKey))+', '+esc(sessionById(lh.h.sessionId).label.replace(" · "," "))+'):</b> '+esc(lh.done.map(function(s){return setText(s,lh.e,lh.e.def||null);}).join(", "))+'</div>';
    if(def && (def.form || def.note)){
      h+='<details'+(ui.expanded.has(ex.id)?' open':'')+'><summary>Form &amp; training notes</summary>';
      if(def.form) h+='<div class="form">'+esc(def.form)+'</div>';
      if(def.note) h+='<div class="note">'+esc(def.note)+'</div>';
      h+='</details>';
    }
    var unit = def && def.unit==="s" ? "Seconds" : "Reps";
    h += '<div class="hdr"><div>Set</div><div>'+unit+'</div><div></div><div>Weight</div><div>✓</div></div>';
    ex.sets.forEach(function(s,i){
      var error=s.done && invalidSet(s,def);
      h += '<div class="set'+(s.done?' done':'')+(error?' invalid':'')+'" data-set="'+esc(s.id)+'">';
      h += '<div class="n">'+(i+1)+'</div>';
      h += '<input inputmode="numeric" enterkeyhint="next" aria-label="'+unit+' set '+(i+1)+'" data-f="reps" value="'+esc(s.reps)+'" placeholder="'+(def?esc(def.reps):'reps')+'">';
      h += '<div class="x">×</div>';
      h += '<input type="text" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Weight set '+(i+1)+'" data-f="weight" value="'+esc(s.weight)+'" placeholder="'+(def&&def.load==="bw"?'BW':'kg')+'">';
      h += '<button class="chk" data-act="toggle" aria-label="Complete set '+(i+1)+'" aria-pressed="'+s.done+'">✓</button>';
      h += '<div class="set-error" role="alert">'+(error?esc(error.message):'')+'</div></div>';
      if(s.done && s.restBefore!==null && s.restBefore!==undefined) h += '<div class="restrec">Rest before this set: '+fmt(s.restBefore)+'</div>';
    });
    h += '<div class="exfoot"><button class="link" data-act="addset">+ Add set</button>'+(ex.sets.length>1?'<button class="link dim" data-act="rmset">− Remove last set</button>':'')+(ex.custom?'<button class="link dim" data-act="rmex">Remove exercise</button>':'')+'</div>';
    h += '</section>';
  });
  h += '<div class="addbox"><input id="newEx" placeholder="Exercise name" aria-label="New exercise name"><button class="btn" id="addExBtn">+ Add exercise</button></div>';
  h += '<div class="clear">';
  if(!ui.clearAsk) h += '<button class="btn danger block" id="clearBtn">Clear current session</button>';
  else h += '<div class="confirm">Clear all sets, reps, weights and timers for <b>Week '+esc(state.week)+' · '+esc(sess.label)+'</b>? Saved history and meals are kept.<div class="btns"><button class="btn" id="clearNo">Cancel</button><button class="btn danger" id="clearYes">Yes, clear session</button></div></div>';
  h += '<p class="foot-note">This browser stores drafts on this device. Tap Finish to save a snapshot in History. Export a backup before changing devices.</p></div>';
  app.innerHTML = h;
}

function renderMeals(){
  var m=todayMeals(false); var done=MEALS.filter(function(x){return mealOf(m,x.id).eaten;}).length;
  var h='<p class="hint"><b>Meals done: '+done+' / '+MEALS.length+'</b> · '+esc(fmtDate(dateKey()))+'. Daily plan: about 2,000 kcal, 130–140 g protein, 4 meals, no beef. Chicken and rice are cooked weight, oats dry, egg whites liquid, cooking oil counted once.</p>';
  MEALS.forEach(function(x){ var st=mealOf(m,x.id);
    h += '<div class="meal'+(st.eaten?' done':'')+'" data-meal="'+x.id+'"><div><h2>'+esc(x.name)+'</h2><div class="items">'+esc(x.items)+'</div>'+(x.swap?'<div class="swap">'+esc(x.swap)+'</div>':'')+'</div>';
    h += '<button class="mchk" data-act="meal" aria-pressed="'+st.eaten+'" aria-label="Mark '+esc(x.name)+' eaten">✓</button>';
    h += '<textarea data-act="mealnote" placeholder="Optional note (what you actually ate)" aria-label="'+esc(x.name)+' note">'+esc(st.note)+'</textarea></div>';
  });
  h += '<p class="foot-note">Meal ticks and notes are saved for today only. Tomorrow starts fresh, and past days stay saved with any session you saved to History that day.</p>';
  app.innerHTML=h;
}

function renderSummary(){
  var b=book(true), t=totals(b), sess=sessionById(state.sessionId), dk=workoutDate(b,t), m=state.mealsByDate[dk] || {};
  var mealsDone=MEALS.filter(function(x){return mealOf(m,x.id).eaten;}).length;
  var avg = t.rests.length ? t.rests.reduce(function(a,c){return a+c;},0)/t.rests.length : null;
  var wk = weekSessionsSaved(state.week);
  var text = logText(b,m,{date:dk});
  var h='<p class="hint">Week '+esc(state.week)+' · '+esc(sess.label)+' · '+esc(fmtDate(dk))+'</p>';
  h += '<div class="card"><div class="big3"><div><div class="v">'+t.done+'</div><div class="l">Working sets</div></div><div><div class="v" id="elapsedV">'+elapsedText(b,t)+'</div><div class="l">Elapsed time</div></div><div><div class="v">'+volumeText(t.volume)+'</div><div class="l">Volume (kg)</div></div></div></div>';
  h += '<div class="card"><h3>This week</h3><div class="kv"><span>Week '+esc(state.week)+' sessions saved</span><span>'+wk+' of 6</span></div><div class="bar"><i style="width:'+Math.min(100,wk/6*100)+'%"></i></div></div>';
  h += '<div class="card"><h3>Key insights</h3>';
  h += '<div class="kv"><span>Average rest</span><span>'+(avg===null?'—':fmt(avg))+'</span></div>';
  h += '<div class="kv"><span>Working sets completed</span><span>'+t.done+' / '+t.planned+'</span></div>';
  h += '<div class="kv"><span>Exercises with sets</span><span>'+t.exercisesDone+' / '+b.exercises.length+'</span></div>';
  h += '<div class="kv"><span>Meals done</span><span>'+mealsDone+' / '+MEALS.length+'</span></div>';
  if(t.bwSets) h += '<div class="kv"><span>Bodyweight sets</span><span>'+t.bwSets+'</span></div>';
  h += '<p class="foot-note">Volume counts entered kg × reps, including added weight. It excludes body mass, assistance and timed carries.</p></div>';
  h += '<div class="card"><h3>By exercise</h3>';
  var any=false;
  b.exercises.forEach(function(ex){ var def=defOf(ex); var done=ex.sets.filter(function(s){return s.done;}); if(!done.length) return; any=true; h += '<div class="kv"><span>'+esc(ex.name)+'</span><span style="text-align:right;font-weight:500">'+esc(done.map(function(s){return setText(s,ex,def);}).join(", "))+'</span></div>'; });
  if(!any) h += '<div class="empty" style="padding:12px">No sets ticked yet.</div>';
  h += '</div>';
  var already = state.history.filter(function(x){ return x.bookKey===bkey() && x.dateKey===dk; })[0];
  var blocked = !t.done || t.invalid;
  if(t.invalid) h+='<p class="confirm">Correct or untick the highlighted sets in Workout before saving or copying.</p>';
  h += '<button class="btn primary block" id="saveHist"'+(blocked?' disabled':'')+'>'+(already?'Update saved session in History':'Save session to History')+'</button>';
  h += '<div class="card"><h3>Workout and meals log</h3><pre class="log" id="logPre">'+esc(text)+'</pre><button class="btn block" id="copyLog"'+(t.invalid?' disabled':'')+'>Copy workout &amp; meals log</button><div class="status" id="copyStatus">'+esc(ui.status)+'</div><p class="foot-note">Paste the log into Grok Bot chat so your coach can record and review your sets and meals.</p></div>';
  app.innerHTML=h;
}

function renderHistory(){
  var h=ui.status?'<p role="status" class="status">'+esc(ui.status)+'</p>':'';
  var list = state.history.slice().sort(function(a,b){return b.savedAt-a.savedAt;});
  h += '<p class="hint">'+list.length+' session'+(list.length===1?'':'s')+' in History</p>';
  if(!list.length) h += '<div class="empty">No saved sessions yet. After a workout, tap Finish, then <b>Save session to History</b>.</div>';
  list.forEach(function(x){ var t=x.totals||{}; var md = MEALS.filter(function(mm){return mealOf(x.meals||{},mm.id).eaten;}).length;
    h += '<div class="hitem" data-h="'+esc(x.id)+'"><div class="t"><div><h2>'+esc(fmtDate(x.dateKey))+' · '+esc(sessionById(x.sessionId).label.replace(" · "," "))+'</h2><div class="meta">Week '+esc(x.week)+' · '+t.done+'/'+t.planned+' sets · '+volumeText(t.volume||0)+' kg · meals '+md+'/4'+(t.elapsedSec?' · '+fmt(t.elapsedSec):'')+'</div></div><button class="btn" data-act="hcopy">Copy</button></div>';
    h += '<ul>';
    (x.exercises||[]).forEach(function(e){ var done=(e.sets||[]).filter(function(s){return s.done;}); if(!done.length) return; h += '<li>'+esc(e.name)+': '+esc(done.map(function(s){return setText(s,e,e.def||null);}).join(", "))+'</li>'; });
    h += '</ul><div class="status" style="text-align:left">'+esc(ui.histStatus[x.id]||'')+'</div></div>';
  });
  h += '<div class="card"><h3>Backup</h3><button class="btn block" id="exportBtn">Export backup (JSON)</button><button class="btn block" id="importBtn">Import backup (JSON)</button>';
  if(ui.importAsk) h += '<div class="confirm">Replace the data on this device with the backup file ('+ui.importAsk.history.length+' saved sessions)?<div class="btns"><button class="btn" id="importNo">Cancel</button><button class="btn danger" id="importYes">Yes, restore</button></div></div>';
  h += '<div class="status" id="backupStatus" role="status">'+esc(ui.backupStatus||"")+'</div><p class="foot-note">Export keeps a copy of all sessions, meals and history. If you clear Safari/Chrome website data, this app\'s saved data is cleared too, so export a backup now and then.</p></div>';
  app.innerHTML=h;
}

// ---------- actions ----------
function findSet(exId, setId){ var b=book(true); var ex=b.exercises.filter(function(e){return e.id===exId;})[0]; if(!ex) return null; var s=ex.sets.filter(function(q){return q.id===setId;})[0]; return s?{b:b,ex:ex,s:s}:null; }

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
  var today=dateKey();
  if(ui.day && ui.day!==today){
    render(false);
    return true;
  }
  return false;
}

app.addEventListener("input", function(ev){
  var el=ev.target;
  if(el.dataset && el.dataset.f){
    var exEl=el.closest("[data-ex]"), setEl=el.closest("[data-set]");
    var r=findSet(exEl.dataset.ex, setEl.dataset.set); if(!r) return;
    r.s[el.dataset.f]=el.value;
    if(r.s.done || setEl.classList.contains("invalid")) showError(setEl,invalidSet(r.s,defOf(r.ex)));
    if(!r.b.startedAt && el.value.trim()) r.b.startedAt=Date.now();
    save(); updateStats();
    return;
  }
  if(el.dataset && el.dataset.act==="mealnote"){
    var m=state.mealsByDate[ui.day] || (state.mealsByDate[ui.day]={}), id=el.closest("[data-meal]").dataset.meal; var st=mealOf(m,id); m[id]={eaten:st.eaten, note:el.value}; save(); return;
  }
});

app.addEventListener("click", function(ev){
  var btn=ev.target.closest("button"); if(!btn) return;
  var act=btn.dataset.act;
  var exEl=btn.closest("[data-ex]");
  if(act==="toggle"){
    var setEl=btn.closest("[data-set]"); var r=findSet(exEl.dataset.ex, setEl.dataset.set); if(!r) return;
    if(!r.s.done){
      var error=invalidSet(r.s,defOf(r.ex));
      if(error){
        showError(setEl,error);
        setEl.querySelector('[data-f="'+error.field+'"]').focus();
        return;
      }
      r.s.done=true;
      r.s.doneAt=Date.now();
      r.b.finishedAt=null;
      if(!r.b.startedAt) r.b.startedAt=r.s.doneAt;
    } else {
      r.s.done=false;
      r.s.doneAt=null;
      r.s.restBefore=null;
    }
    syncTiming(r.b);
    render();
    return;
  }
  if(act==="addset"){ var b=book(true); b.exercises.forEach(function(e){ if(e.id===exEl.dataset.ex) e.sets.push(emptySet()); }); render(); return; }
  if(act==="rmset" || act==="rmex"){
    var current=book(true);
    var ex=current.exercises.find(function(x){return x.id===exEl.dataset.ex;});
    if(!ex || (act==="rmex" ? !ex.custom : ex.sets.length<=1)) return;
    var removed=act==="rmex" ? ex.sets : ex.sets.slice(-1);
    if(removed.some(function(s){return s.done || s.reps || s.weight;}) &&
       !window.confirm(act==="rmex"?"Remove "+ex.name+" and its logged sets?":"Remove the last set of "+ex.name+" and its entries?")) return;
    if(act==="rmex") current.exercises.splice(current.exercises.indexOf(ex),1);
    else ex.sets.pop();
    syncTiming(current);
    render();
    return;
  }
  if(btn.id==="addExBtn"){ var inp=document.getElementById("newEx"); var name=(inp.value||"").trim(); if(!name) { inp.focus(); return; } var b4=book(true); b4.exercises.push({id:uid("e"), name:name, defName:null, custom:true, sets:[emptySet(),emptySet()]}); render(); return; }
  if(btn.id==="clearBtn"){ ui.clearAsk=true; render(); return; }
  if(btn.id==="clearNo"){ ui.clearAsk=false; render(); return; }
  if(btn.id==="clearYes"){ state.books[bkey()]=buildBook(sessionById(state.sessionId)); ui.clearAsk=false; render(); return; }
  if(act==="meal"){ if(rollover()) return; var m=todayMeals(true), id=btn.closest("[data-meal]").dataset.meal; var st=mealOf(m,id); m[id]={eaten:!st.eaten, note:st.note||""}; render(); return; }
  if(btn.id==="saveHist"){
    var bk=book(true), t=totals(bk), dk=workoutDate(bk,t), mm=state.mealsByDate[dk] || {};
    if(!t.done || t.invalid) return;
    var sess=sessionById(state.sessionId);
    var exs = bk.exercises.map(function(e){ var d=defOf(e); return { name:e.name, defName:e.defName, custom:e.custom, def: d?{load:d.load, unit:d.unit||null, sets:d.sets}:null, sets:e.sets.map(function(s){return {reps:s.reps, weight:s.weight, done:s.done, doneAt:s.doneAt, restBefore:s.restBefore};}) }; });
    var mealsCopy={}; MEALS.forEach(function(x){ var s=mealOf(mm,x.id); mealsCopy[x.id]={eaten:s.eaten, note:s.note||""}; });
    var es=elapsedSec(bk,t);
    var entry={ id:uid("h"), savedAt:Date.now(), dateKey:dk, week:state.week, sessionId:state.sessionId, bookKey:bkey(), exercises:exs, meals:mealsCopy,
      totals:{ done:t.done, planned:t.planned, volume:t.volume, bwSets:t.bwSets, elapsedSec: es===null?null:Math.round(es), avgRest: t.rests.length? Math.round(t.rests.reduce(function(a,c){return a+c;},0)/t.rests.length):null } };
    var idx=-1; state.history.forEach(function(x,i){ if(x.bookKey===bkey() && x.dateKey===dk) idx=i; });
    if(idx>=0){ entry.id=state.history[idx].id; state.history[idx]=entry; ui.status="Updated in History"; } else { state.history.push(entry); ui.status="Saved to History"; }
    if(!bk.finishedAt) bk.finishedAt=Date.now();
    state.tab="history";
    if(!save()) ui.status="Session is in memory only. Export a backup before leaving.";
    render(false);
    ui.status="";
    return;
  }
  if(btn.id==="copyLog"){ var txt=document.getElementById("logPre").textContent; copyText(txt, function(ok){ var status=document.getElementById("copyStatus"); if(status) status.textContent = ok?"Copied. Paste it into Grok Bot chat.":"Copy did not work. Press and hold the log text to copy it."; }); return; }
  if(act==="hcopy"){ var hid=btn.closest("[data-h]").dataset.h; var hh=state.history.filter(function(x){return x.id===hid;})[0]; if(!hh) return; copyText(historyText(hh), function(ok){ var st=btn.closest("[data-h]").querySelector(".status"); st.textContent = ok?"Copied":"Copy did not work. Try again."; }); return; }
  if(btn.id==="exportBtn"){
    downloadBackup(JSON.stringify(state,null,2),"backup");
    document.getElementById("backupStatus").textContent="Backup file created.";
    return;
  }
  if(btn.id==="importBtn"){ document.getElementById("importFile").click(); return; }
  if(btn.id==="importNo"){ ui.importAsk=null; render(false); return; }
  if(btn.id==="importYes" && ui.importAsk){
    // Write the replacement before swapping the live state. A full device
    // must leave both the active log and its persisted copy intact.
    if(save(ui.importAsk)){
      state=ui.importAsk;
      sessionChanged();
    } else ui.backupStatus="Restore failed. The current log was kept.";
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

document.getElementById("weekSel").addEventListener("change", function(e){ state.week=e.target.value; sessionChanged(); render(); });
document.getElementById("sessSel").addEventListener("change", function(e){ state.sessionId=e.target.value; sessionChanged(); render(); });
document.getElementById("finishBtn").addEventListener("click", function(){
  if(state.tab==="summary"){ state.tab="workout"; }
  else { var b=book(true), t=totals(b); if(t.done>0 && !t.invalid && !b.finishedAt) b.finishedAt=Date.now(); state.tab="summary"; }
  ui.status=""; render(); window.scrollTo(0,0);
});
document.getElementById("tabs").addEventListener("click", function(e){ var b=e.target.closest("button"); if(!b) return; var tab=b.dataset.tab;
  ui.reader=null;
  ui.importAsk=null;
  ui.backupStatus="";
  state.tab=tab; ui.status=""; ui.clearAsk=false; render(); window.scrollTo(0,0); });
document.getElementById("restStat").addEventListener("click", function(){ var b=book(true); if(b.finishedAt) return; b.restStart=Date.now(); save(); updateStats(); });

// keep rest/elapsed accurate after phone lock, and roll meals over at midnight
function onWake(){ if(!rollover()) updateStats(); }
setInterval(onWake, 1000);
document.addEventListener("visibilitychange", function(){ if(document.visibilityState==="visible") onWake(); });
window.addEventListener("pageshow", onWake);
window.addEventListener("storage",function(e){
  if((e.key!==KEY && e.key!==null) || storageIssue) return;
  state=load();
  sessionChanged();
  render(false);
});

render(false);
if("serviceWorker" in navigator && window.isSecureContext && /^https?:$/.test(location.protocol)){ window.addEventListener("load", function(){ navigator.serviceWorker.register("sw.js").catch(function(){}); }); }
})();
