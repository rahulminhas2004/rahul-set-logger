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
function num(v){ var t=String(v||"").trim().replace(",","."); if(t==="") return null; var n=Number(t); return isFinite(n)?n:null; }
function sessionById(id){ for(var i=0;i<SESSIONS.length;i++) if(SESSIONS[i].id===id) return SESSIONS[i]; return SESSIONS[0]; }

// ---------- state ----------
function fresh(){ return { v:1, week:"1", sessionId:"tue", tab:"workout", books:{}, mealsByDate:{}, history:[] }; }
function load(){
  try { var raw = localStorage.getItem(KEY); if(!raw) return fresh(); var s = JSON.parse(raw); var f = fresh();
    for (var k in f) if (s[k]===undefined) s[k]=f[k];
    if(!Array.isArray(s.history)) s.history=[];
    if(["workout","meals","summary","history"].indexOf(s.tab)<0) s.tab="workout";
    return s; } catch(e){ return fresh(); }
}
var storageOk = true;
var state = load();
function save(){
  try { localStorage.setItem(KEY, JSON.stringify(state)); storageOk = true; } catch(e){ storageOk = false; }
  var el = document.getElementById("savedInd");
  if (el) el.innerHTML = storageOk ? '<span class="dot"></span>Saved on device' : '<span class="dot" style="background:#ff6b6b"></span>Could not save on this device';
}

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

// ---------- weight parsing ----------
function addedKg(row){ var w=String(row.weight||"").trim().toLowerCase().replace(/\s+/g,"").replace(",","."); var m=/^(?:bw)?\+(\d+(?:\.\d+)?)(?:kg)?$/.exec(w); if(!m) return null; var n=Number(m[1]); return isFinite(n)?n:null; }
function isBw(row, def){ var w=String(row.weight||"").trim().toLowerCase(); if(w==="bw"||w==="bodyweight") return true; if(addedKg(row)!==null) return true; if(w==="" && def && def.load==="bw") return true; return false; }
function weightLabel(row, def){ var w=String(row.weight||"").trim(); var a=addedKg(row); if(a!==null) return "BW+"+a; if(isBw(row,def)) return "BW"; if(w==="") return "? kg"; if(/kg$/i.test(w)) return w; return w+" kg"; }

function totals(b){
  var t={ volume:0, bwSets:0, done:0, planned:0, exercisesDone:0, rests:[], firstDone:null, lastDone:null };
  b.exercises.forEach(function(ex){ var def=defOf(ex); t.planned += def ? def.sets : ex.sets.length; var any=false;
    ex.sets.forEach(function(s){ if(!s.done) return; any=true; t.done++;
      if(s.restBefore!==null && s.restBefore!==undefined) t.rests.push(s.restBefore);
      if(s.doneAt){ if(t.firstDone===null||s.doneAt<t.firstDone) t.firstDone=s.doneAt; if(t.lastDone===null||s.doneAt>t.lastDone) t.lastDone=s.doneAt; }
      if(isBw(s,def)){ t.bwSets++; return; }
      var w=num(s.weight), rp=num(s.reps);
      if(w!==null && rp!==null && !(def && def.unit==="s")) t.volume += w*rp;
    });
    if(any) t.exercisesDone++;
  });
  return t;
}
function setText(s, ex, def){ var unit = def && def.unit==="s" ? " s" : ""; var reps = String(s.reps||"").trim()==="" ? "?" : String(s.reps).trim(); return weightLabel(s,def)+"×"+reps+unit; }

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
  txt += "\n\nSets: "+(t.done||0)+" / "+(t.planned||0)+" · Volume: "+Math.round(t.volume||0).toLocaleString("en-AU")+" kg"+(t.elapsedSec?" · Time: "+fmt(t.elapsedSec):"");
  return txt;
}

function copyText(text, cb){
  function fallback(){ try { var ta=document.createElement("textarea"); ta.value=text; ta.setAttribute("readonly",""); ta.style.position="fixed"; ta.style.opacity="0"; document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0,text.length); var ok=document.execCommand("copy"); document.body.removeChild(ta); cb(ok); } catch(e){ cb(false); } }
  if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(text).then(function(){cb(true);}, fallback); } else fallback();
}

// ---------- rendering ----------
var app = document.getElementById("app");
var ui = { clearAsk:false, importAsk:null, status:"", histStatus:{} };

function renderHeader(){
  var w=document.getElementById("weekSel"), s=document.getElementById("sessSel");
  if(!w.options.length){ for(var i=1;i<=8;i++){ var o=document.createElement("option"); o.value=String(i); o.textContent="Week "+i; w.appendChild(o);} SESSIONS.forEach(function(x){ var o=document.createElement("option"); o.value=x.id; o.textContent=x.label.replace(" · "," "); s.appendChild(o); }); }
  w.value=state.week; s.value=state.sessionId;
  document.getElementById("finishBtn").textContent = state.tab==="summary" ? "Workout" : "Finish";
  Array.prototype.forEach.call(document.querySelectorAll("#tabs button"), function(b){ b.classList.toggle("on", b.dataset.tab===state.tab); });
  document.getElementById("dateInd").textContent = fmtDate(dateKey());
  updateStats();
}
function updateStats(){
  var b=book(true), t=totals(b), now=Date.now();
  document.getElementById("restV").textContent = b.restStart ? fmt((now-b.restStart)/1000) : "0:00";
  document.getElementById("volV").textContent = Math.round(t.volume).toLocaleString("en-AU")+" kg";
  document.getElementById("setsV").textContent = t.done+" / "+t.planned;
  var e=document.getElementById("elapsedV"); if(e) e.textContent = elapsedText(b,t);
}
function elapsedSec(b,t){ var start=b.startedAt || t.firstDone; if(!start) return null; var end=b.finishedAt || Date.now(); return Math.max(0,(end-start)/1000); }
function elapsedText(b,t){ var s=elapsedSec(b,t); return s===null ? "0:00" : fmt(s); }

function render(){
  renderHeader();
  if(state.tab==="workout") renderWorkout();
  else if(state.tab==="meals") renderMeals();
  else if(state.tab==="summary") renderSummary();
  else renderHistory();
  save();
}

function renderWorkout(){
  var b=book(true), sess=sessionById(state.sessionId), h="";
  h += '<p class="hint">Week '+esc(state.week)+' · '+esc(sess.label)+': full working sets as listed. Pull-ups, chin-ups and dips are bodyweight: log <b>BW</b>, or <b>BW+2.5</b> / <b>+5</b> once weighted.'+(sess.id==="mon"||sess.id==="wed"?' Optional warm-up: 1–2 crisp pull-up singles (not a working set).':'')+'</p>';
  b.exercises.forEach(function(ex){
    var def=defOf(ex);
    var target = def ? def.sets+"×"+def.reps+" · rest "+def.rest : "Added exercise · rest as needed";
    h += '<section class="ex" data-ex="'+ex.id+'"><h2>'+esc(ex.name)+'</h2><div class="target">'+esc(target)+'</div>';
    if(def && def.form) h += '<div class="form"><b>Form:</b> '+esc(def.form)+'</div>';
    var lh = lastFromHistoryLoose(ex.name);
    if(lh){ h += '<div class="note hist"><b>Last ('+esc(fmtDate(lh.h.dateKey))+', '+esc(sessionById(lh.h.sessionId).label.replace(" · "," "))+'):</b> '+esc(lh.done.map(function(s){return setText(s,lh.e,lh.e.def||null);}).join(", "))+'</div>';
      if(def && def.note) h += '<div class="note">'+esc(def.note)+'</div>'; }
    else if(def && def.note) h += '<div class="note">'+esc(def.note)+'</div>';
    var unit = def && def.unit==="s" ? "Seconds" : "Reps";
    h += '<div class="hdr"><div>Set</div><div>'+unit+'</div><div></div><div>Weight</div><div>✓</div></div>';
    ex.sets.forEach(function(s,i){
      h += '<div class="set'+(s.done?' done':'')+'" data-set="'+s.id+'">';
      h += '<div class="n">'+(i+1)+'</div>';
      h += '<input inputmode="numeric" enterkeyhint="next" aria-label="'+unit+' set '+(i+1)+'" data-f="reps" value="'+esc(s.reps)+'" placeholder="'+(def?esc(def.reps):'reps')+'">';
      h += '<div class="x">×</div>';
      h += '<input type="text" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Weight set '+(i+1)+'" data-f="weight" value="'+esc(s.weight)+'" placeholder="'+(def&&def.load==="bw"?'BW':'kg')+'">';
      h += '<button class="chk" data-act="toggle" aria-label="Complete set '+(i+1)+'">✓</button></div>';
      if(s.done && s.restBefore!==null && s.restBefore!==undefined) h += '<div class="restrec">Rest before this set: '+fmt(s.restBefore)+'</div>';
    });
    h += '<div class="exfoot"><button class="link" data-act="addset">+ Add set</button>'+(ex.sets.length>1?'<button class="link dim" data-act="rmset">− Remove last set</button>':'')+(ex.custom?'<button class="link dim" data-act="rmex">Remove exercise</button>':'')+'</div>';
    h += '</section>';
  });
  h += '<div class="addbox"><input id="newEx" placeholder="Exercise name" aria-label="New exercise name"><button class="btn" id="addExBtn">+ Add exercise</button></div>';
  h += '<div class="clear">';
  if(!ui.clearAsk) h += '<button class="btn danger block" id="clearBtn">Clear current session</button>';
  else h += '<div class="confirm">Clear all sets, reps, weights and timers for <b>Week '+esc(state.week)+' · '+esc(sess.label)+'</b>? Saved history and meals are kept.<div class="btns"><button class="btn" id="clearNo">Cancel</button><button class="btn danger" id="clearYes">Yes, clear session</button></div></div>';
  h += '<p class="foot-note">Everything you enter is saved on this phone automatically, so closing or reloading this page will not lose it. When you finish, tap Finish and save the session to History.</p></div>';
  app.innerHTML = h;
}

function renderMeals(){
  var m=todayMeals(false); var done=MEALS.filter(function(x){return mealOf(m,x.id).eaten;}).length;
  var h='<p class="hint"><b>Meals done: '+done+' / '+MEALS.length+'</b> · '+esc(fmtDate(dateKey()))+'. Daily plan: about 2,000 kcal, 130–140 g protein, 4 meals, no beef. Chicken and rice are cooked weight, oats dry, egg whites liquid, cooking oil counted once.</p>';
  MEALS.forEach(function(x){ var st=mealOf(m,x.id);
    h += '<div class="meal'+(st.eaten?' done':'')+'" data-meal="'+x.id+'"><div><h2>'+esc(x.name)+'</h2><div class="items">'+esc(x.items)+'</div>'+(x.swap?'<div class="swap">'+esc(x.swap)+'</div>':'')+'</div>';
    h += '<button class="mchk" data-act="meal" aria-label="Mark '+esc(x.name)+' eaten">✓</button>';
    h += '<textarea data-act="mealnote" placeholder="Optional note (what you actually ate)" aria-label="'+esc(x.name)+' note">'+esc(st.note)+'</textarea></div>';
  });
  h += '<p class="foot-note">Meal ticks and notes are saved for today only. Tomorrow starts fresh, and past days stay saved with any session you saved to History that day.</p>';
  app.innerHTML=h;
}

function renderSummary(){
  var b=book(true), t=totals(b), sess=sessionById(state.sessionId), m=todayMeals(false);
  var mealsDone=MEALS.filter(function(x){return mealOf(m,x.id).eaten;}).length;
  var avg = t.rests.length ? t.rests.reduce(function(a,c){return a+c;},0)/t.rests.length : null;
  var wk = weekSessionsSaved(state.week);
  var text = logText(b,m);
  var h='<p class="hint">Week '+esc(state.week)+' · '+esc(sess.label)+' · '+esc(fmtDate(dateKey()))+'</p>';
  h += '<div class="card"><div class="big3"><div><div class="v">'+t.done+'</div><div class="l">Working sets</div></div><div><div class="v" id="elapsedV">'+elapsedText(b,t)+'</div><div class="l">Elapsed time</div></div><div><div class="v">'+Math.round(t.volume).toLocaleString("en-AU")+'</div><div class="l">Volume (kg)</div></div></div></div>';
  h += '<div class="card"><h3>This week</h3><div class="kv"><span>Week '+esc(state.week)+' sessions saved</span><span>'+wk+' of 6</span></div><div class="bar"><i style="width:'+Math.min(100,wk/6*100)+'%"></i></div></div>';
  h += '<div class="card"><h3>Key insights</h3>';
  h += '<div class="kv"><span>Average rest</span><span>'+(avg===null?'—':fmt(avg))+'</span></div>';
  h += '<div class="kv"><span>Working sets completed</span><span>'+t.done+' / '+t.planned+'</span></div>';
  h += '<div class="kv"><span>Exercises with sets</span><span>'+t.exercisesDone+' / '+b.exercises.length+'</span></div>';
  h += '<div class="kv"><span>Meals done</span><span>'+mealsDone+' / '+MEALS.length+'</span></div>';
  if(t.bwSets) h += '<div class="kv"><span>Bodyweight sets (not in kg volume)</span><span>'+t.bwSets+'</span></div>';
  h += '</div>';
  h += '<div class="card"><h3>By exercise</h3>';
  var any=false;
  b.exercises.forEach(function(ex){ var def=defOf(ex); var done=ex.sets.filter(function(s){return s.done;}); if(!done.length) return; any=true; h += '<div class="kv"><span>'+esc(ex.name)+'</span><span style="text-align:right;font-weight:500">'+esc(done.map(function(s){return setText(s,ex,def);}).join(", "))+'</span></div>'; });
  if(!any) h += '<div class="empty" style="padding:12px">No sets ticked yet.</div>';
  h += '</div>';
  var already = state.history.filter(function(x){ return x.bookKey===bkey() && x.dateKey===dateKey(); })[0];
  h += '<button class="btn primary block" id="saveHist">'+(already?'Update saved session in History':'Save session to History')+'</button>';
  h += '<div class="card"><h3>Workout and meals log</h3><pre class="log" id="logPre">'+esc(text)+'</pre><button class="btn block" id="copyLog">Copy workout &amp; meals log</button><div class="status" id="copyStatus">'+esc(ui.status)+'</div><p class="foot-note">Paste the log into Grok Bot chat so your coach can record and review your sets and meals.</p></div>';
  app.innerHTML=h;
}

function renderHistory(){
  var h='';
  var list = state.history.slice().sort(function(a,b){return b.savedAt-a.savedAt;});
  h += '<p class="hint">'+list.length+' saved session'+(list.length===1?'':'s')+'. Saved on this device.</p>';
  if(!list.length) h += '<div class="empty">No saved sessions yet. After a workout, tap Finish, then <b>Save session to History</b>.</div>';
  list.forEach(function(x){ var t=x.totals||{}; var md = MEALS.filter(function(mm){return mealOf(x.meals||{},mm.id).eaten;}).length;
    h += '<div class="hitem" data-h="'+x.id+'"><div class="t"><div><h2>'+esc(fmtDate(x.dateKey))+' · '+esc(sessionById(x.sessionId).label.replace(" · "," "))+'</h2><div class="meta">Week '+esc(x.week)+' · '+t.done+'/'+t.planned+' sets · '+Math.round(t.volume||0).toLocaleString("en-AU")+' kg · meals '+md+'/4'+(t.elapsedSec?' · '+fmt(t.elapsedSec):'')+'</div></div><button class="btn" data-act="hcopy">Copy</button></div>';
    h += '<ul>';
    (x.exercises||[]).forEach(function(e){ var done=(e.sets||[]).filter(function(s){return s.done;}); if(!done.length) return; h += '<li>'+esc(e.name)+': '+esc(done.map(function(s){return setText(s,e,e.def||null);}).join(", "))+'</li>'; });
    h += '</ul><div class="status" style="text-align:left">'+esc(ui.histStatus[x.id]||'')+'</div></div>';
  });
  h += '<div class="card"><h3>Backup</h3><button class="btn block" id="exportBtn">Export backup (JSON)</button><button class="btn block" id="importBtn">Import backup (JSON)</button>';
  if(ui.importAsk) h += '<div class="confirm">Replace the data on this device with the backup file ('+ui.importAsk.history.length+' saved sessions)?<div class="btns"><button class="btn" id="importNo">Cancel</button><button class="btn danger" id="importYes">Yes, restore</button></div></div>';
  h += '<div class="status" id="backupStatus">'+esc(ui.status)+'</div><p class="foot-note">Export keeps a copy of all sessions, meals and history. If you clear Safari/Chrome website data, this app\'s saved data is cleared too, so export a backup now and then.</p></div>';
  app.innerHTML=h;
}

// ---------- actions ----------
function findSet(exId, setId){ var b=book(true); var ex=b.exercises.filter(function(e){return e.id===exId;})[0]; if(!ex) return null; var s=ex.sets.filter(function(q){return q.id===setId;})[0]; return s?{b:b,ex:ex,s:s}:null; }

app.addEventListener("input", function(ev){
  var el=ev.target;
  if(el.dataset && el.dataset.f){
    var exEl=el.closest("[data-ex]"), setEl=el.closest("[data-set]");
    var r=findSet(exEl.dataset.ex, setEl.dataset.set); if(!r) return;
    r.s[el.dataset.f]=el.value;
    if(!r.b.startedAt) r.b.startedAt=Date.now();
    save(); updateStats();
    return;
  }
  if(el.dataset && el.dataset.act==="mealnote"){
    var m=todayMeals(true), id=el.closest("[data-meal]").dataset.meal; var st=mealOf(m,id); m[id]={eaten:st.eaten, note:el.value}; save(); return;
  }
});

app.addEventListener("click", function(ev){
  var btn=ev.target.closest("button"); if(!btn) return;
  var act=btn.dataset.act;
  var exEl=btn.closest("[data-ex]");
  if(act==="toggle"){
    var setEl=btn.closest("[data-set]"); var r=findSet(exEl.dataset.ex, setEl.dataset.set); if(!r) return;
    var now=Date.now();
    if(r.s.done){ r.s.done=false; r.s.doneAt=null; r.s.restBefore=null; }
    else {
      r.s.done=true; r.s.doneAt=now;
      r.s.restBefore = r.b.lastDoneAt ? Math.round((now-r.b.lastDoneAt)/1000) : null;
      r.b.lastDoneAt=now; r.b.restStart=now;
      if(!r.b.startedAt) r.b.startedAt=now;
    }
    render(); return;
  }
  if(act==="addset"){ var b=book(true); b.exercises.forEach(function(e){ if(e.id===exEl.dataset.ex) e.sets.push(emptySet()); }); render(); return; }
  if(act==="rmset"){ var b2=book(true); b2.exercises.forEach(function(e){ if(e.id===exEl.dataset.ex && e.sets.length>1) e.sets.pop(); }); render(); return; }
  if(act==="rmex"){ var b3=book(true); b3.exercises=b3.exercises.filter(function(e){ return !(e.id===exEl.dataset.ex && e.custom); }); render(); return; }
  if(btn.id==="addExBtn"){ var inp=document.getElementById("newEx"); var name=(inp.value||"").trim(); if(!name) { inp.focus(); return; } var b4=book(true); b4.exercises.push({id:uid("e"), name:name, defName:null, custom:true, sets:[emptySet(),emptySet()]}); render(); return; }
  if(btn.id==="clearBtn"){ ui.clearAsk=true; render(); return; }
  if(btn.id==="clearNo"){ ui.clearAsk=false; render(); return; }
  if(btn.id==="clearYes"){ state.books[bkey()]=buildBook(sessionById(state.sessionId)); ui.clearAsk=false; render(); return; }
  if(act==="meal"){ var m=todayMeals(true), id=btn.closest("[data-meal]").dataset.meal; var st=mealOf(m,id); m[id]={eaten:!st.eaten, note:st.note||""}; render(); return; }
  if(btn.id==="saveHist"){
    var bk=book(true), t=totals(bk), mm=todayMeals(false), dk=dateKey();
    var sess=sessionById(state.sessionId);
    var exs = bk.exercises.map(function(e){ var d=defOf(e); return { name:e.name, defName:e.defName, custom:e.custom, def: d?{load:d.load, unit:d.unit||null, sets:d.sets}:null, sets:e.sets.map(function(s){return {reps:s.reps, weight:s.weight, done:s.done, doneAt:s.doneAt, restBefore:s.restBefore};}) }; });
    var mealsCopy={}; MEALS.forEach(function(x){ var s=mealOf(mm,x.id); mealsCopy[x.id]={eaten:s.eaten, note:s.note||""}; });
    var es=elapsedSec(bk,t);
    var entry={ id:uid("h"), savedAt:Date.now(), dateKey:dk, week:state.week, sessionId:state.sessionId, bookKey:bkey(), exercises:exs, meals:mealsCopy,
      totals:{ done:t.done, planned:t.planned, volume:t.volume, bwSets:t.bwSets, elapsedSec: es===null?null:Math.round(es), avgRest: t.rests.length? Math.round(t.rests.reduce(function(a,c){return a+c;},0)/t.rests.length):null } };
    var idx=-1; state.history.forEach(function(x,i){ if(x.bookKey===bkey() && x.dateKey===dk) idx=i; });
    if(idx>=0){ entry.id=state.history[idx].id; state.history[idx]=entry; ui.status="Updated in History"; } else { state.history.push(entry); ui.status="Saved to History"; }
    if(!bk.finishedAt) bk.finishedAt=Date.now();
    state.tab="history"; render(); ui.status=""; return;
  }
  if(btn.id==="copyLog"){ var txt=document.getElementById("logPre").textContent; copyText(txt, function(ok){ document.getElementById("copyStatus").textContent = ok?"Copied. Paste it into Grok Bot chat.":"Copy did not work. Press and hold the log text to copy it."; }); return; }
  if(act==="hcopy"){ var hid=btn.closest("[data-h]").dataset.h; var hh=state.history.filter(function(x){return x.id===hid;})[0]; if(!hh) return; copyText(historyText(hh), function(ok){ var st=btn.closest("[data-h]").querySelector(".status"); st.textContent = ok?"Copied":"Copy did not work. Try again."; }); return; }
  if(btn.id==="exportBtn"){
    var blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"}); var url=URL.createObjectURL(blob);
    var a=document.createElement("a"); a.href=url; a.download="rahul-set-logger-backup-"+dateKey()+".json"; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function(){URL.revokeObjectURL(url);},2000);
    document.getElementById("backupStatus").textContent="Backup file created."; return;
  }
  if(btn.id==="importBtn"){ document.getElementById("importFile").click(); return; }
  if(btn.id==="importNo"){ ui.importAsk=null; render(); return; }
  if(btn.id==="importYes"){ if(ui.importAsk){ state=ui.importAsk; ui.importAsk=null; save(); } render(); return; }
});

document.getElementById("importFile").addEventListener("change", function(ev){
  var f=ev.target.files && ev.target.files[0]; if(!f) return;
  var rd=new FileReader();
  rd.onload=function(){ try { var s=JSON.parse(rd.result); if(!s || typeof s!=="object" || !s.books) throw new Error("bad"); var fr=fresh(); for(var k in fr) if(s[k]===undefined) s[k]=fr[k]; if(!Array.isArray(s.history)) s.history=[]; ui.importAsk=s; } catch(e){ ui.status="That file is not a set logger backup."; } render(); };
  rd.readAsText(f); ev.target.value="";
});

document.getElementById("weekSel").addEventListener("change", function(e){ state.week=e.target.value; ui.clearAsk=false; render(); });
document.getElementById("sessSel").addEventListener("change", function(e){ state.sessionId=e.target.value; ui.clearAsk=false; render(); });
document.getElementById("finishBtn").addEventListener("click", function(){
  if(state.tab==="summary"){ state.tab="workout"; }
  else { var b=book(true); if(totals(b).done>0 && !b.finishedAt) b.finishedAt=Date.now(); state.tab="summary"; }
  ui.status=""; render(); window.scrollTo(0,0);
});
document.getElementById("tabs").addEventListener("click", function(e){ var b=e.target.closest("button"); if(!b) return; var tab=b.dataset.tab;
  if(tab==="summary"){ var bk=book(true); if(totals(bk).done>0 && !bk.finishedAt) bk.finishedAt=Date.now(); }
  state.tab=tab; ui.status=""; ui.clearAsk=false; render(); window.scrollTo(0,0); });
document.getElementById("restStat").addEventListener("click", function(){ var b=book(true); b.restStart=Date.now(); save(); updateStats(); });

// keep rest/elapsed accurate after phone lock, and roll meals over at midnight
setInterval(updateStats, 500);
function onWake(){ updateStats(); var d=document.getElementById("dateInd"); if(d && d.textContent!==fmtDate(dateKey())) render(); }
document.addEventListener("visibilitychange", function(){ if(document.visibilityState==="visible") onWake(); else save(); });
window.addEventListener("pageshow", onWake);
window.addEventListener("pagehide", save);
window.addEventListener("storage", function(e){ if(e.key===KEY){ state=load(); render(); } });

render();
if("serviceWorker" in navigator && location.protocol==="https:"){ window.addEventListener("load", function(){ navigator.serviceWorker.register("sw.js").catch(function(){}); }); }
})();
