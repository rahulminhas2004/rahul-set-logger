// Run locally with node --test logger.test.cjs. Each case gets a fresh device.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const { chromium } = require("playwright");

const key = "rahul_set_logger_v1";
let server, browser, url;
let hold = false; // Leave requests unanswered, like one bar of gym signal.
const edited = {}; // File contents to serve in place of the ones on disk.
before(async () => {
  const types = {html:"text/html", js:"text/javascript", svg:"image/svg+xml", json:"application/json", png:"image/png"};
  server = http.createServer((req, res) => {
    if (hold) return;
    if (req.url === "/api/log") return answerLog(req, res);
    const name = req.url === "/" ? "index.html" : req.url.slice(1);
    if (!/^(index\.html|app\.js|form3d\.js|sw\.js|manifest\.json|icon\.svg|icon-(180|192|512)\.png)$/.test(name)) {
      return res.writeHead(404).end();
    }
    const ext = name.split(".").pop();
    res.setHeader("Content-Type", types[ext] + (ext === "png" ? "" : "; charset=utf-8"));
    res.end(edited[name] || fs.readFileSync(__dirname + "/" + name));
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  url = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
});
after(async () => { await browser?.close(); server?.closeAllConnections(); server?.close(); });

const read = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
const tab = (p, name) => p.click('[data-tab="'+name+'"]');
const row = (p, n=0) => p.locator(".set").nth(n);
async function log(p, reps="8", weight="50", n=0) {
  const r = row(p,n);
  await r.locator('[data-f="reps"]').fill(reps);
  if (weight) await r.locator('[data-f="weight"]').fill(weight);
  await r.locator(".chk").click();
}
function check(title, run) {
  test(title, async t => {
    const context = await browser.newContext({viewport:{width:375, height:812}, hasTouch:true});
    t.after(() => context.close());
    const p = await context.newPage();
    const errors = [];
    p.on("pageerror", error => errors.push(error.message));
    p.setDefaultTimeout(2500);
    await p.goto(url);
    await p.selectOption("#sessSel", "tue");
    await run(p, context);
    assert.deepEqual(errors, []);
  });
}

check("blank, negative and fractional reps cannot complete a set", async p => {
  // Blank reps on an exercise with no suggested target cannot complete a set
  const ext = exercise(p, "Two-leg extension").locator(".set").first();
  await ext.locator('[data-f="weight"]').fill("50");
  await ext.locator(".chk").click();
  assert.match(await p.innerText("#setsV"), /^0 /);

  for (const reps of ["-2", "2.5", "0"]) {
    await log(p,reps);
    assert.match(await p.innerText("#setsV"), /^0 /);
  }
  await log(p,"8","-20");
  assert.match(await p.innerText("#setsV"), /^0 /);
});
check("empty session cannot become a saved workout", async p => {
  await tab(p, "summary");
  assert.equal(await p.isEnabled("#saveHist"), false);
});
check("kg, decimal commas, corrections, reload and repeated saves", async p => {
  await log(p, "8", "12,5 kg");
  assert.equal(await p.innerText("#volV"), "100 kg");
  await row(p).locator('[data-f="reps"]').fill("10");
  await p.reload();
  assert.equal(await p.innerText("#volV"), "125 kg");
  await tab(p,"summary");
  await p.click("#saveHist");
  for (let i=0; i<2; i++) {
    await tab(p,"workout");
    await p.click("#finishBtn");
    assert.equal(await p.locator("#saveHist").count(),0);
  }
  assert.equal((await read(p)).history.length,1);
  assert.equal((await read(p)).history[0].totals.volume,125);
});
check("BW sets and timed carries exclude body mass and seconds from kg volume", async p => {
  await p.selectOption("#sessSel","pull1");
  await log(p,"4","");
  await log(p,"4","BW+2.5",1);
  assert.equal(await p.innerText("#volV"),"10 kg");
  await tab(p,"summary");
  assert.match(await p.innerText("#logPre"),/BW×4, BW\+2.5×4/);
  await tab(p,"workout");
  await p.selectOption("#sessSel","thu");
  await log(p,"30","20",13);
  assert.equal(await p.innerText("#volV"),"0 kg");
  await tab(p,"summary");
  assert.match(await p.innerText("#logPre"),/20 kg×30 s/);
});
check("the denominator follows edited set counts and survives reload", async p => {
  const total = await p.locator(".set").count();
  await p.locator('[data-act="addset"]').first().click();
  await p.reload();
  assert.equal(await p.innerText("#setsV"), "0 / "+(total+1));
  await p.locator('[data-act="rmset"]').first().click();
  assert.equal(await p.innerText("#setsV"), "0 / "+total);
});
check("undo resets the last timer and rebuilds rest intervals", async p => {
  const start = Date.parse("2026-01-01T10:00:00Z");
  await p.clock.setFixedTime(start);
  await log(p,"8","50",0);
  await p.clock.setFixedTime(start+60000);
  await log(p,"8","50",1);
  await p.clock.setFixedTime(start+150000);
  await log(p,"8","50",2);
  await row(p,1).locator(".chk").click();
  assert.equal((await read(p)).books["1:tue"].exercises[0].sets[2].restBefore,150); // within the 2-3 min rest window
  await row(p,2).locator(".chk").click();
  assert.equal(await p.innerText("#restV"), "2:30");
  await row(p,0).locator(".chk").click();
  assert.equal((await read(p)).books["1:tue"].lastDoneAt,null);
});
check("summary is a preview and continuing after Finish resumes timing", async p => {
  await log(p);
  await tab(p,"summary");
  assert.equal((await read(p)).books["1:tue"].finishedAt,null);
  await tab(p,"workout");
  await p.click("#finishBtn");
  assert.ok((await read(p)).books["1:tue"].finishedAt);
  await tab(p,"workout");
  await log(p,"8","50",1);
  assert.equal((await read(p)).books["1:tue"].finishedAt,null);
});
check("invalid nested backups are rejected before restore", async p => {
  await log(p);
  await tab(p,"history");
  const before = await read(p);
  const broken = structuredClone(before);
  broken.books["1:tue"].exercises[0].sets = null;
  await p.setInputFiles("#importFile",{name:"bad.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(broken))});
  await p.waitForFunction(() => document.querySelector("#importYes") || document.querySelector("#backupStatus").textContent);
  assert.equal(await p.locator("#importYes").count(),0);
  assert.deepEqual(await read(p),before);
});
check("a damaged device record is never overwritten with a blank workout", async p => {
  await p.evaluate(k => localStorage.setItem(k, "{broken"), key);
  await p.reload();
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),"{broken");
});

check("editing a checked row to an invalid value blocks a history overwrite", async p => {
  await log(p);
  await p.click("#finishBtn");
  await tab(p, "history");
  const original = (await read(p)).history;
  await tab(p,"workout");
  await row(p).locator('[data-f="reps"]').fill("");
  await tab(p,"summary");
  assert.equal(await p.isEnabled("#saveHist"),false);
  assert.equal(await p.isEnabled("#copyLog"),false);
  assert.deepEqual((await read(p)).history,original);
  await tab(p,"workout");
  await row(p).locator('[data-f="reps"]').fill("10");
  await tab(p,"summary");
  await p.click("#saveHist");
  const history=(await read(p)).history;
  assert.equal(history.length,1);
  assert.equal(history[0].id,original[0].id);
  assert.equal(history[0].totals.volume,500);
});
check("deleting logged sets asks first and updates rest and volume",async p=>{
  await log(p,"4","40",2);
  const remove=p.locator('[data-act="rmset"]').first();
  p.once("dialog", dialog=>dialog.dismiss());
  await remove.click();
  assert.equal(await p.innerText("#volV"),"160 kg");
  p.once("dialog", dialog=>dialog.accept());
  await remove.click();
  assert.equal(await p.innerText("#volV"),"0 kg");
  assert.equal((await read(p)).books["1:tue"].restStart,null);
});
check("new day resets meals and auto-saves yesterday's unfinished session with its meal notes",async p=>{
  await p.clock.setFixedTime(new Date("2026-02-10T12:00:00Z"));
  await tab(p,"meals");
  await p.locator(".mchk").first().click();
  await p.locator("textarea").first().fill("Extra oats");
  const day=Object.keys((await read(p)).mealsByDate)[0];
  await tab(p,"workout");
  await log(p);
  await p.clock.setFixedTime(new Date("2026-02-11T12:00:00Z"));
  await p.reload();
  assert.equal(await p.locator("#autoSaveToast").isVisible(), true);
  await tab(p,"meals");
  assert.equal(await p.locator(".meal.done").count(),0);
  const h=(await read(p)).history[0];
  assert.equal(h.dateKey,day);
  assert.equal(h.meals.breakfast.note,"Extra oats");
});
check("device export, clear, cancel, restore and reload retain custom sets and history",async p=>{
  await p.fill("#newEx","Extra press");
  await p.click("#addExBtn");
  await log(p,"10","12.5",-1);
  await p.click("#finishBtn");
  await tab(p, "history");
  const original=await read(p);
  const download=p.waitForEvent("download");
  await p.click("#exportBtn");
  const file=await (await download).path();
  assert.deepEqual(JSON.parse(fs.readFileSync(file,"utf8")),original);
  await tab(p,"workout");
  await p.click("#clearBtn");
  await p.click("#clearYes");
  await tab(p,"history");
  const cleared=await read(p);
  assert.equal(cleared.history.length,1);
  for(const action of ["#importNo","#importYes"]){
    await p.setInputFiles("#importFile",file);
    await p.click(action);
    assert.deepEqual(await read(p), action==="#importNo"?cleared:original);
  }
  await p.reload();
  assert.match(await p.innerText(".hitem"),/Extra press/);
  await tab(p,"workout");
  assert.equal(await p.innerText("#volV"),"125 kg");
});
check("failed restore on a full device keeps the original state",async p=>{
  await log(p);
  await tab(p,"history");
  const original=await read(p);
  const candidate=JSON.stringify({...original,week:"2"});
  await p.setInputFiles("#importFile",{name:"restore.json",mimeType:"application/json",buffer:Buffer.from(candidate)});
  await p.waitForSelector("#importYes");
  await p.evaluate(()=>{ Storage.prototype.setItem=()=>{throw new DOMException("Quota exceeded","QuotaExceededError")}; });
  await p.click("#importYes");
  assert.equal(await p.inputValue("#weekSel"),"1");
  assert.deepEqual(await read(p),original);
  assert.match(await p.innerText("#backupStatus"),/restore failed/i);
});
check("an offline reload from the app root restores the working log", async (p,c)=>{
  await log(p);
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await c.setOffline(true);
  await p.reload();
  assert.equal(await p.innerText("#volV"),"400 kg");
  await log(p,"6","25",1);
  await p.reload();
  assert.equal(await p.innerText("#volV"),"550 kg");
});
check("secondary tab receives an edit without resetting the draft",async (p,c)=>{
  const other=await c.newPage();
  await other.goto(url);
  await log(p,"8","25");
  await other.waitForFunction(()=>document.getElementById("volV").textContent==="200 kg",null,{timeout:2500});
  await other.close();
  await p.reload();
  assert.equal(await p.innerText("#volV"),"200 kg");
});
check("small screens fit all days and tabs, and open form notes survive completion",async p=>{
  await p.setViewportSize({width:320,height:680});
  await p.locator(".ex summary").first().click();
  await log(p);
  assert.equal(await p.locator(".ex details[open]").count(),1);
  for(const day of ["push1","pull1","tue","armback","thu","push2","pull2"]){
    await p.selectOption("#sessSel",day);
    assert.ok(await p.locator(".ex").count()>=3);
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
  }
  for(const name of ["meals","summary","history"]){
    await tab(p,name);
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
  }
});
check("assistance never subtracts from volume and separate weeks keep independent drafts",async p=>{
  await p.selectOption("#sessSel","armback");
  await log(p,"8","BW-10");
  await log(p,"4","+2,5",1);
  assert.equal(await p.innerText("#volV"),"10 kg");
  await p.selectOption("#weekSel","2");
  assert.equal(await p.innerText("#volV"),"0 kg");
  await p.selectOption("#weekSel","1");
  await tab(p,"summary");
  assert.match(await p.innerText("#logPre"),/BW-10×8, BW\+2.5×4/);
});
check("damaged log can be downloaded and a valid backup restored explicitly",async p=>{
  await log(p);
  await tab(p,"history");
  const original=await read(p);
  await p.evaluate(k=>localStorage.setItem(k,"bad record"),key);
  await p.reload();
  const download=p.waitForEvent("download");
  await p.click("#recoverBtn");
  assert.equal(fs.readFileSync(await (await download).path(),"utf8"),"bad record");
  await tab(p,"history");
  await p.setInputFiles("#importFile",{name:"restore.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(original))});
  await p.click("#importYes");
  await p.reload();
  assert.deepEqual(await read(p),original);
  assert.equal(await p.isVisible("#storageAlert"),false);
});

// ---------- Regression tests for audit flaws & redesign ----------

check("forgetting Finish overnight, pre-filling early, and next-day reticks keep accurate workout time", async p => {
  // 1a: Forgetting Finish overnight turns 50 min into 50 min, not 14:00:00
  const day1 = Date.parse("2026-03-01T18:00:00Z");
  await p.clock.setFixedTime(day1);
  await log(p, "10", "70", 0);
  await p.clock.setFixedTime(day1 + 25 * 60 * 1000);
  await log(p, "10", "70", 1);
  await p.clock.setFixedTime(day1 + 50 * 60 * 1000);
  await log(p, "10", "70", 2);
  // Save 14 hours later without ever tapping Finish
  await p.clock.setFixedTime(day1 + 14 * 60 * 60 * 1000);
  await tab(p, "summary");
  assert.equal(await p.innerText("#elapsedV"), "50:00");
  await p.click("#saveHist");
  assert.equal((await read(p)).history[0].totals.elapsedSec, 3000);

  // 1b: Typing a weight 2 days early doesn't start the workout clock
  await tab(p, "workout");
  await p.selectOption("#weekSel", "2");
  await row(p, 0).locator('[data-f="weight"]').fill("70");
  await p.clock.setFixedTime(day1 + 62 * 60 * 60 * 1000);
  await log(p, "8", "70", 0);
  await p.clock.setFixedTime(day1 + 62 * 60 * 60 * 1000 + 40 * 60 * 1000);
  await log(p, "8", "70", 1);
  await tab(p, "summary");
  assert.equal(await p.innerText("#elapsedV"), "40:00");

  // 1c: Unticking & reticking a set 15 hours later doesn't corrupt duration or avg rest
  await tab(p, "workout");
  await p.selectOption("#weekSel", "3");
  const t3 = Date.parse("2026-03-05T10:00:00Z");
  await p.clock.setFixedTime(t3);
  await log(p, "10", "60", 0);
  await p.clock.setFixedTime(t3 + 90 * 1000);
  await log(p, "10", "60", 1);
  await p.clock.setFixedTime(t3 + 180 * 1000);
  await log(p, "10", "60", 2);
  await p.clock.setFixedTime(t3 + 15 * 60 * 60 * 1000);
  await row(p, 1).locator(".chk").click();
  await p.waitForTimeout(320);
  await row(p, 1).locator(".chk").click();
  await tab(p, "summary");
  assert.equal(await p.innerText("#elapsedV"), "3:00");
  await p.click("#saveHist");
  const saved3 = (await read(p)).history.find(h => h.week === "3");
  assert.equal(saved3.totals.elapsedSec, 180);
  assert.equal(saved3.totals.avgRest, 90);
});

check("clearing and redoing a session on the same day keeps the earlier saved History entry", async p => {
  await log(p, "10", "60", 0);
  await p.click("#finishBtn");
  await tab(p, "history");
  assert.equal((await read(p)).history.length, 1);

  await tab(p, "workout");
  await p.click("#clearBtn");
  await p.click("#clearYes");
  await log(p, "8", "80", 0);
  await p.click("#finishBtn");
  assert.match(await p.innerText("#savedStatus"), /^Saved to History/);
  const hist = (await read(p)).history;
  assert.equal(hist.length, 2);
  assert.deepEqual(hist.map(h => h.totals.volume).sort((a,b) => a - b), [600, 640]);
});

check("meals ticked after saving update History and rest-day meals stay viewable the next day", async p => {
  await p.clock.setFixedTime(new Date("2026-04-01T18:00:00Z"));
  await tab(p, "meals");
  await p.locator(".mchk").nth(0).click();
  await tab(p, "workout");
  await log(p, "10", "50", 0);
  await p.click("#finishBtn");
  await tab(p, "history");
  assert.match(await p.innerText(".hitem .meta"), /meals 1\/4/);

  // Tick dinner at 8 pm after workout was saved
  await tab(p, "meals");
  await p.locator(".mchk").nth(3).click();
  await tab(p, "history");
  assert.match(await p.innerText(".hitem .meta"), /meals 2\/4/);
  assert.equal((await read(p)).history[0].meals.dinner.eaten, true);

  // Rest day meals on April 2, viewed on April 3
  await p.clock.setFixedTime(new Date("2026-04-02T12:00:00Z"));
  await p.reload();
  await tab(p, "meals");
  await p.locator(".mchk").nth(1).click();
  await p.locator("textarea").nth(1).fill("Rest day chicken bowl");

  await p.clock.setFixedTime(new Date("2026-04-03T12:00:00Z"));
  await p.reload();
  await tab(p, "history");
  assert.match(await p.innerText("#app"), /Rest-day meals/i);
  await p.locator('[data-act="openmeal"]').first().click();
  assert.equal(await p.locator(".meal.done").count(), 1);
  assert.equal(await p.locator("textarea").nth(1).inputValue(), "Rest day chicken bowl");
});

check("Last note excludes the current saved session and sorts chronologically instead of by edit time", async p => {
  await p.clock.setFixedTime(new Date("2026-04-01T10:00:00Z"));
  await log(p, "10", "60", 0);
  await p.click("#finishBtn");
  await tab(p, "history");

  // Staying on Week 1 Tue should NOT show Week 1 Tue as its own Last note
  await tab(p, "workout");
  assert.equal(await p.locator(".ex").first().locator(".note.hist").count(), 0);

  // Log Week 2 Tue on April 8 with 70 kg
  await p.clock.setFixedTime(new Date("2026-04-08T10:00:00Z"));
  await p.selectOption("#weekSel", "2");
  await log(p, "10", "70", 0);
  await p.click("#finishBtn");
  await tab(p, "history");

  // Edit Week 1 Tue on April 9 (newest savedAt, older dateKey)
  await p.clock.setFixedTime(new Date("2026-04-09T10:00:00Z"));
  await tab(p, "workout");
  await p.selectOption("#weekSel", "1");
  await row(p, 0).locator('[data-f="reps"]').fill("11");
  await tab(p, "summary");
  await p.click("#saveHist");

  // Week 3 Tue must show Week 2 (70 kg), NOT the older edited Week 1 (60 kg)
  await tab(p, "workout");
  await p.selectOption("#weekSel", "3");
  assert.match(await p.locator(".ex").first().locator(".note.hist").innerText(), /70 kg×10/);
});

check("viewing weeks does not lock drafts and renamed exercises keep BW and timed-carry metadata", async p => {
  await p.selectOption("#weekSel", "4");
  await p.selectOption("#sessSel", "thu");
  const st = await read(p);
  assert.equal(st?.books?.["4:thu"], undefined);

  // Log BW pull-up on Pull Day 1 and Farmer carry on Lower Day 2
  await p.selectOption("#weekSel", "1");
  await p.selectOption("#sessSel", "pull1");
  await log(p, "5", "", 0);
  await p.selectOption("#sessSel", "thu");
  await log(p, "30", "20", 13);

  // Simulate program renaming both exercises before reload
  await p.route("**/index.html", async route => {
    const resp = await route.fetch();
    const html = (await resp.text())
      .replace('"Bodyweight pull-up"', '"Strict dead-hang pull-up"')
      .replace('"Farmer carry"', '"DB farmer walk"');
    await route.fulfill({ response: resp, body: html });
  });
  await p.reload();
  // Lower Day 2 carry must still count 0 kg volume (not 600 kg)
  assert.equal(await p.innerText("#volV"), "0 kg");
  // Pull Day 1 pull-up must still be valid BW
  await p.selectOption("#sessSel", "pull1");
  assert.equal(await p.locator(".set.invalid").count(), 0);
  assert.match(await p.innerText("#setsV"), /^1 \//);
});

check("resetting the rest timer updates the recorded restBefore on the next set", async p => {
  const start = Date.parse("2026-05-01T10:00:00Z");
  await p.clock.setFixedTime(start);
  await log(p, "10", "50", 0);
  // Wait 5 min, tap rest timer to reset, then wait 1 min and complete Set 2
  await p.clock.setFixedTime(start + 5 * 60 * 1000);
  await p.click("#restStat");
  await p.clock.setFixedTime(start + 6 * 60 * 1000);
  await log(p, "10", "50", 1);
  assert.equal((await read(p)).books["1:tue"].exercises[0].sets[1].restBefore, 60);
  assert.match(await p.locator(".restrec").first().innerText(), /1:00/);
});

check("the rest timer alerts at the minimum target and stops at the upper target", async p => {
  const start = Date.parse("2026-05-01T10:00:00Z");
  const at = sec => p.clock.setFixedTime(start + sec * 1000);
  const shows = (time, label) => p.waitForFunction(([v, l]) =>
    document.querySelector("#restV").textContent === v && document.querySelector("#restL").textContent === l, [time, label]);
  const sets = async n => (await read(p)).books["1:tue"].exercises[n].sets;
  await at(0);
  await log(p, "10", "50", 0);
  await at(119);
  await shows("1:59", "Rest · tap to reset");
  await at(120);
  await shows("2:00", "Rest · ready");
  assert.equal(await p.locator("body.rest-flash").count(), 1);
  await at(165);
  await shows("2:45", "Rest · ready");
  await at(225);
  await p.waitForTimeout(1100);
  await shows("3:00", "Rest done · restart");
  await p.reload();
  await shows("3:00", "Rest done · restart");

  // Ticked 45 s after the upper target stopped: only the 3:00 rest is recorded.
  await log(p, "10", "50", 1);
  await shows("0:00", "Rest · tap to reset");
  assert.equal((await sets(0))[1].restBefore, 180);

  // Starting early keeps the shorter rest.
  await at(225 + 80);
  await log(p, "10", "50", 2);
  assert.equal((await sets(0))[2].restBefore, 80);

  // The leg curl rests 90-120 s, but the rest before it follows the hack squat (max 180 s).
  await at(305 + 200);
  await log(p, "12", "45", 5);
  assert.equal((await sets(2))[0].restBefore, 180);
  await at(505 + 90);
  await shows("1:30", "Rest · ready");
  await at(505 + 200);
  await shows("2:00", "Rest done · restart");

  // A tap after it stops gives a second rest, which stops at 2:00 the same way.
  await p.click("#restStat");
  await shows("0:00", "Rest · tap to reset");
  await at(705 + 300);
  await shows("2:00", "Rest done · restart");
  await log(p, "12", "45", 6);
  assert.equal((await sets(2))[1].restBefore, 120);

  // Lifting still counts towards the workout's active time.
  await tab(p, "summary");
  assert.equal(await p.innerText("#elapsedV"), "16:45");
});

check("unticked filled-in sets show a warning in Summary", async p => {
  await log(p, "10", "50", 0);
  await row(p, 1).locator('[data-f="reps"]').fill("10");
  await row(p, 1).locator('[data-f="weight"]').fill("50");
  await tab(p, "summary");
  assert.match(await p.locator(".banner.warn").innerText(), /1 filled-in set is not ticked/i);
});

check("History entries can be deleted with confirmation and Copy button stays single-line", async p => {
  await log(p, "10", "50", 0);
  await p.click("#finishBtn");
  await tab(p, "history");
  const copyBox = await p.locator('[data-act="hcopy"]').first().boundingBox();
  assert.ok(copyBox.height <= 44, "Copy button wrapped vertically: " + copyBox.height);

  await p.locator('[data-act="hdelask"]').first().click();
  await p.locator('[data-act="hdelno"]').first().click();
  assert.equal((await read(p)).history.length, 1);

  await p.locator('[data-act="hdelask"]').first().click();
  await p.locator('[data-act="hdelyes"]').first().click();
  assert.equal((await read(p)).history.length, 0);
});

check("1,000, 5000 and 308-digit weights are rejected while 50/side is accepted", async p => {
  for (const bad of ["1,000", "5000", "9".repeat(308)]) {
    await log(p, "8", bad, 0);
    assert.match(await p.innerText("#setsV"), /^0 \//);
  }
  await p.reload();
  assert.equal(await p.isVisible("#storageAlert"), false);

  await p.selectOption("#sessSel", "thu");
  await log(p, "8", "50/side", 3);
  assert.equal(await p.innerText("#volV"), "400 kg");
  await tab(p, "summary");
  assert.match(await p.innerText("#logPre"), /50\/side×8/);
});

check("unticking and reticking the only set of a saved session next day does not duplicate History", async p => {
  await p.clock.setFixedTime(new Date("2026-06-01T10:00:00Z"));
  await log(p, "10", "50", 0);
  await p.click("#finishBtn");
  await tab(p, "history");
  const origId = (await read(p)).history[0].id;
  const origDate = (await read(p)).history[0].dateKey;

  await p.clock.setFixedTime(new Date("2026-06-02T10:00:00Z"));
  await p.reload();
  await tab(p, "history");
  await p.click('[data-act="hedit"]');
  await row(p, 0).locator(".chk").click();
  await p.waitForTimeout(320);
  await row(p, 0).locator(".chk").click();
  await p.click("#finishBtn");
  const hist = (await read(p)).history;
  assert.equal(hist.length, 1);
  assert.equal(hist[0].id, origId);
  assert.equal(hist[0].dateKey, origDate);
});

check("secondary tab view changes do not hijack view or interrupt typing in another tab", async (p, c) => {
  const other = await c.newPage();
  await other.goto(url);
  await other.selectOption("#sessSel", "tue");

  const repsInput = row(other, 0).locator('[data-f="reps"]');
  await repsInput.focus();
  await repsInput.type("1");

  // Switch tab & week in Tab 1
  await p.selectOption("#weekSel", "3");
  await tab(p, "meals");
  await other.waitForTimeout(200);

  // Tab 2 must remain on Week 1 Workout with focus still on the reps input
  assert.equal(await other.inputValue("#weekSel"), "1");
  assert.equal(await other.locator('[data-tab="workout"]').getAttribute("aria-current"), "page");
  await other.keyboard.type("2");
  assert.equal(await repsInput.inputValue(), "12");
  await other.close();
});

check("Enter navigation, preserved custom exercise draft, double-tap guard, a11y rest label and compact header", async p => {
  // Compact sticky header on 375x667 iPhone SE
  await p.setViewportSize({ width: 375, height: 667 });
  const hdrHeight = await p.evaluate(() => document.querySelector("header.top").getBoundingClientRect().height);
  assert.ok(hdrHeight < 130, "Header too tall: " + hdrHeight);

  // Enter in reps moves to weight; half-typed custom exercise survives set tick; Enter in #newEx adds exercise
  await p.fill("#newEx", "Face pull");
  const reps0 = row(p, 0).locator('[data-f="reps"]');
  await reps0.fill("10");
  await reps0.press("Enter");
  const focusedField = await p.evaluate(() => document.activeElement?.dataset?.f);
  assert.equal(focusedField, "weight");
  await row(p, 0).locator('[data-f="weight"]').fill("60");
  await row(p, 0).locator(".chk").click();
  assert.equal(await p.inputValue("#newEx"), "Face pull");

  // Double-tap on .chk does not tick and immediately untick
  await row(p, 1).locator('[data-f="reps"]').fill("10");
  await row(p, 1).locator('[data-f="weight"]').fill("60");
  await row(p, 1).locator(".chk").dblclick();
  assert.match(await p.innerText("#setsV"), /^2 \//);

  // Enter in #newEx adds exercise
  await p.locator("#newEx").focus();
  await p.locator("#newEx").press("Enter");
  assert.match(await p.innerText("#app"), /Face pull/);

  // Screen reader label on rest timer includes the live time
  const aria = await p.locator("#restStat").getAttribute("aria-label");
  assert.match(aria, /Rest timer \d+:\d\d/);
});

test("fresh device opens on Push Day 1 whatever the weekday", async t => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true });
  t.after(() => context.close());
  const p = await context.newPage();
  await p.clock.setFixedTime(new Date("2026-04-08T12:00:00")); // Wednesday
  await p.goto(url);
  assert.equal(await p.inputValue("#sessSel"), "push1");
  assert.deepEqual(await p.locator("#sessSel option").allInnerTexts(),
    ["Push Day 1", "Pull Day 1", "Lower Day 1", "Arms & Demon Back", "Lower Day 2", "Push Day 2", "Pull Day 2"]);
});

check("quick-fill weight chip populates remaining sets and History Progress shows delta", async p => {
  await p.clock.setFixedTime(new Date("2026-07-01T10:00:00Z"));
  await log(p, "10", "70", 0);
  await p.locator('[data-act="fillwt"]').first().click();
  assert.equal(await row(p, 1).locator('[data-f="weight"]').inputValue(), "70");
  assert.equal(await row(p, 2).locator('[data-f="weight"]').inputValue(), "70");
  await p.click("#finishBtn");
  await tab(p, "history");

  await p.clock.setFixedTime(new Date("2026-07-08T10:00:00Z"));
  await tab(p, "workout");
  await p.selectOption("#weekSel", "2");
  await log(p, "10", "75", 0);
  await p.click("#finishBtn");
  await tab(p, "history");

  await p.locator('[data-act="hview"][data-v="progress"]').click();
  const progText = await p.innerText("#app");
  assert.match(progText, /Hack squat/);
  assert.match(progText, /\+5 kg/);
});

check("warm-up and drop set types and optional RIR column work accurately", async p => {
  // Tap set #1 to mark as Warm-up (W)
  await row(p, 0).locator(".n").click();
  assert.equal(await row(p, 0).locator(".n").innerText(), "W");
  await log(p, "10", "40", 0);
  // Warm-up set must NOT add to working volume or working set count
  assert.equal(await p.innerText("#volV"), "0 kg");
  assert.match(await p.innerText("#setsV"), /^0 \//);

  // Enable RIR column in Settings
  await p.click("#settingsBtn");
  await p.locator('[data-act="pref"][data-k="showRir"]').click();
  await p.locator('[data-act="closemodal"]').click();

  // Log Set 2 as Drop set (D) with RIR 1
  await row(p, 1).locator(".n").click();
  await row(p, 1).locator(".n").click();
  assert.equal(await row(p, 1).locator(".n").innerText(), "D");
  await row(p, 1).locator('[data-f="rir"]').selectOption("1");
  await log(p, "10", "70", 1);
  assert.equal(await p.innerText("#volV"), "700 kg");

  await tab(p, "summary");
  const pre = await p.innerText("#logPre");
  assert.match(pre, /40 kg×10 \(W\)/);
  assert.match(pre, /70 kg×10 \(D\) @RIR 1/);
});

check("double progression cue, Copy last, and live PR badge trigger accurately", async p => {
  await p.clock.setFixedTime(new Date("2026-08-01T10:00:00Z"));
  // Hit top of 8-12 rep range across all 3 sets of Hack squat at 70 kg
  await log(p, "12", "70", 0);
  await log(p, "12", "70", 1);
  await log(p, "12", "70", 2);
  await p.click("#finishBtn");
  await tab(p, "history");

  // Week 2 should suggest progressing to 72.5 kg and offer 1-tap Copy last
  await p.clock.setFixedTime(new Date("2026-08-08T10:00:00Z"));
  await tab(p, "workout");
  await p.selectOption("#weekSel", "2");
  assert.match(await p.locator(".prog-cue").first().innerText(), /progress to 72\.5 kg/i);

  await p.locator('[data-act="copylast"]').first().click();
  assert.equal(await row(p, 0).locator('[data-f="weight"]').inputValue(), "70");

  // Log a higher e1RM set (10 x 80 kg) to trigger live PR badge & Summary PR banner
  await log(p, "10", "80", 0);
  assert.match(await p.locator(".pr-pill").first().innerText(), /PR/);
  await tab(p, "summary");
  assert.match(await p.locator(".banner.gold").innerText(), /1 new personal record/i);
});

check("1-tap backup exercise swap preserves slot sets and can restore original", async p => {
  await exercise(p, "Hack squat").locator('[data-act="openswap"]').click();
  await p.locator('[data-act="doswap"]', { hasText: "Pendulum squat" }).click();
  assert.equal(await p.locator(".ex h2").nth(0).innerText(), "Pendulum squat");
  assert.equal(await p.locator(".ex").nth(0).locator(".set").count(), 3);

  await exercise(p, "Pendulum squat").locator('[data-act="openswap"]').click();
  await p.locator('[data-act="doswap"]', { hasText: /Restore Hack squat/ }).click();
  assert.equal(await p.locator(".ex h2").nth(0).innerText(), "Hack squat");
});

check("Plate calculator computes barbell total and per-side plates accurately", async p => {
  await p.click("#plateBtn");
  await p.fill("#plateInp", "100");
  assert.match(await p.innerText("#plateSideTxt"), /25 \+ 15 kg \(40 kg\/side\)/);
  assert.equal(await p.innerText("#plateTotalTxt"), "100 kg");

  await p.locator('[data-act="pmode"][data-v="side"]').click();
  await p.fill("#plateInp", "50");
  assert.match(await p.innerText("#plateSideTxt"), /25 \+ 25 kg \(50 kg\/side\)/);
  assert.equal(await p.innerText("#plateTotalTxt"), "50 kg");
  await p.locator('[data-act="closemodal"]').click();
  assert.equal(await p.isVisible("#modalBackdrop"), false);
});

check("bodyweight tracking, Progress analytics (heatmap, muscles, SVG charts) and CSV export work", async p => {
  await p.clock.setFixedTime(new Date("2026-09-01T10:00:00Z"));
  await tab(p, "meals");
  await p.fill("#bwInp", "75.4");
  await p.click("#bwSaveBtn");
  await tab(p, "workout");
  await log(p, "10", "70", 0);
  await p.click("#finishBtn");
  await tab(p, "history");

  await p.clock.setFixedTime(new Date("2026-09-08T10:00:00Z"));
  await p.reload();
  await tab(p, "meals");
  await p.fill("#bwInp", "74.8");
  await p.click("#bwSaveBtn");
  await tab(p, "workout");
  await p.selectOption("#weekSel", "2");
  await p.selectOption("#sessSel", "tue");
  await log(p, "10", "75", 0);
  await p.click("#finishBtn");
  await tab(p, "history");

  await p.locator('[data-act="hview"][data-v="progress"]').click();
  assert.equal(await p.locator(".heatmap .hcell").count(), 84);
  assert.match(await p.innerText("#app"), /Quads/);
  assert.ok(await p.locator("svg.spark").count() >= 2, "Expected bodyweight + exercise SVG sparklines");

  const dlPromise = p.waitForEvent("download");
  await p.click("#exportCsvBtn");
  const csvPath = await (await dlPromise).path();
  const csv = fs.readFileSync(csvPath, "utf8");
  assert.match(csv, /^\uFEFFdate,week,session,exercise,set_number,set_type,reps,weight,volume_kg,e1rm_kg,rir,rest_sec/);
  assert.match(csv, /Hack squat/);
});

const at = (p, time) => p.clock.setFixedTime(new Date(time));
const exercise = (p, name) => p.locator(".ex", { has: p.locator("h2", { hasText: name }) });
const names = p => p.locator(".ex h2").allInnerTexts();
async function finish(p) {
  await p.click("#finishBtn");
  await tab(p, "history");
}
async function pick(p, week, session) {
  await tab(p, "workout");
  // The list reaches four weeks past the latest one, so a far week takes a few steps.
  for (let last; (last = await p.locator("#weekSel option").count()) < week;) await p.selectOption("#weekSel", String(last));
  await p.selectOption("#weekSel", String(week));
  await p.selectOption("#sessSel", session);
}
async function sets(p, list, from=0) {
  for (let i=0; i<list.length; i++) await log(p, list[i][0], list[i][1], from + i);
}

check("assisted reps never beat strict ones, and weighted sets do", async p => {
  await at(p, "2026-06-01T10:00:00Z");
  await pick(p, 1, "pull1");
  await sets(p, [["5","BW"],["5","BW"],["5","BW"],["5","BW"]]);
  await finish(p);

  await at(p, "2026-06-08T10:00:00Z");
  await pick(p, 2, "pull1");
  await sets(p, [["8","BW-20"],["8","BW-20"],["8","BW-20"],["8","BW-20"]]);
  assert.equal(await p.locator(".pr-pill").count(), 0);
  await finish(p);

  await at(p, "2026-06-15T10:00:00Z");
  await pick(p, 3, "pull1");
  assert.match(await p.locator(".prog-cue").first().innerText(), /BW-17\.5 kg/);
  await sets(p, [["5","BW+5"],["5","BW+5"]]);
  assert.equal(await p.locator(".pr-pill").count(), 1, "one record per exercise, not one per set");
});

check("assisted machine numbers count as help, so less help is progress", async p => {
  await at(p, "2026-06-01T10:00:00Z");
  await pick(p, 1, "pull1");
  const swap = async () => {
    await p.locator('[data-act="openswap"]').first().click();
    await p.locator('[data-act="doswap"]', { hasText: "Assisted pull-up machine" }).click();
  };
  await swap();
  await sets(p, [["5","30"],["5","30"],["5","30"],["5","30"]]);
  assert.equal(await p.innerText("#volV"), "0 kg");
  await finish(p);
  assert.match(await p.innerText(".hitem"), /BW-30×5/);

  await at(p, "2026-06-08T10:00:00Z");
  await pick(p, 2, "pull1");
  await swap();
  assert.match(await p.locator(".prog-cue").first().innerText(), /BW-27\.5 kg/);
  await log(p, "5", "40", 0);
  assert.equal(await p.locator(".pr-pill").count(), 0);
  await log(p, "5", "20", 1);
  assert.equal(await p.locator(".pr-pill").count(), 1);
});

check("adding load is suggested only after every planned set earns it", async p => {
  await at(p, "2026-06-02T10:00:00Z");
  await log(p, "12", "70", 0);
  await finish(p);
  await at(p, "2026-06-09T10:00:00Z");
  await pick(p, 2, "tue");
  assert.match(await p.locator(".prog-cue").first().innerText(), /complete all 3 sets at 70 kg/i);
});

check("a mid-exercise swap keeps ticked sets under the exercise they were done on", async p => {
  await at(p, "2026-06-02T10:00:00Z");
  await log(p, "12", "70", 0);
  const swap = async (from, to) => {
    await exercise(p, from).locator('[data-act="openswap"]').click();
    await exercise(p, from).locator('[data-act="doswap"]', { hasText: to }).click();
  };
  await swap("Hack squat", "45-degree leg press");
  assert.deepEqual((await names(p)).slice(0, 2), ["Hack squat", "45-degree leg press"]);
  assert.equal(await p.innerText("#setsV"), "1 / 21");
  assert.equal(await row(p, 1).locator('[data-f="weight"]').inputValue(), "", "a new machine needs its own weight");
  await log(p, "10", "50/side", 1);
  await finish(p);
  const text = await p.innerText(".hitem");
  assert.match(text, /Hack squat: 70 kg×12/);
  assert.match(text, /45-degree leg press: 50\/side×10/);

  await pick(p, 1, "tue");
  await swap("45-degree leg press", "Restore Hack squat");
  assert.equal(await exercise(p, "Hack squat").locator(".set").count(), 2);
  assert.equal(await exercise(p, "45-degree leg press").locator(".set").count(), 1);
  p.once("dialog", d => d.accept());
  await swap("45-degree leg press", "Restore Hack squat");
  assert.equal((await names(p)).filter(n => n === "Hack squat").length, 1);
  assert.equal(await exercise(p, "Hack squat").locator(".set").count(), 3);

  await at(p, "2026-06-09T10:00:00Z");
  await pick(p, 2, "tue");
  assert.doesNotMatch(await p.locator(".prog-cue").first().innerText(), /progress to/);
});

check("weight shortcuts never change a ticked set", async p => {
  await pick(p, 1, "pull1");
  await sets(p, [["5","BW"],["5","BW"],["5","BW"]]);
  await exercise(p, "pull-up").getByRole("button", { name: "+5", exact: true }).click();
  assert.equal(await row(p, 0).locator('[data-f="weight"]').inputValue(), "BW");
  assert.equal(await row(p, 3).locator('[data-f="weight"]').inputValue(), "+5");
  await row(p, 3).locator('[data-f="reps"]').fill("4");
  await row(p, 3).locator(".chk").click();
  assert.equal(await exercise(p, "pull-up").getByRole("button", { name: "+5", exact: true }).count(), 0);
});

check("ticking a set with a blank weight logs the weight shown in the box", async p => {
  await log(p, "10", "70", 0);
  assert.equal(await row(p, 1).locator('[data-f="weight"]').getAttribute("placeholder"), "70");
  await log(p, "9", "", 1);
  assert.equal(await p.innerText("#volV"), "1,330 kg");
  await pick(p, 1, "pull1");
  await log(p, "5", "+5", 0);
  await log(p, "5", "", 1);
  await tab(p, "summary");
  assert.match(await p.innerText("#logPre"), /BW\+5×5, BW\+5×5/);
});

check("a warm-up weight is not offered for working sets", async p => {
  // Exercise without suggested weight: warm-up 40 kg never leaks into working set 1
  const ext = exercise(p, "Two-leg extension");
  await ext.locator(".set").nth(0).locator(".n").click();
  await ext.locator(".set").nth(0).locator('[data-f="reps"]').fill("10");
  await ext.locator(".set").nth(0).locator('[data-f="weight"]').fill("40");
  await ext.locator(".set").nth(0).locator(".chk").click();
  assert.equal(await ext.locator(".set").nth(1).locator('[data-f="weight"]').getAttribute("placeholder"), "kg");
  await ext.locator(".set").nth(1).locator('[data-f="reps"]').fill("10");
  await ext.locator(".set").nth(1).locator(".chk").click();
  assert.match(await p.innerText("#setsV"), /^0 /);

  // Exercise with suggested 70 kg: warm-up 40 kg still leaves working set 1 at suggested 70, not 40
  await row(p, 0).locator(".n").click();
  await log(p, "10", "40", 0);
  assert.equal(await row(p, 1).locator('[data-f="weight"]').getAttribute("placeholder"), "70");
});

check("going back to week 1 gives new week totals, and earlier workouts count as history", async p => {
  const press = (reps, kg) => log(p, reps, kg, 0);
  for (const [day, week, session, kg] of [["01", 1, "push1", "20"], ["20", 8, "push1", "30"], ["25", 8, "pull2", "40"]]) {
    await at(p, (week === 1 ? "2026-06-" : "2026-07-")+day+"T10:00:00Z");
    await pick(p, week, session);
    await press("10", kg);
    await finish(p);
  }
  await at(p, "2026-07-28T10:00:00Z");
  await p.reload();
  assert.equal(await where(p), "9push1");
  await pick(p, 1, "push1");
  assert.match(await p.innerText("#setsV"), /^0 \//);
  assert.match(await p.locator(".note.hist").first().innerText(), /30 kg×10/);
  await press("10", "25");
  assert.equal(await p.locator(".pr-pill").count(), 0);
  await tab(p, "summary");
  assert.match(await p.innerText("#app"), /Week 1 sessions saved\s*0 of 7/);
  await p.click("#saveHist");
  assert.equal((await read(p)).history.length, 4);
});

check("sessions done out of order still show the latest one as Last", async p => {
  await at(p, "2026-06-02T10:00:00Z");
  await pick(p, 2, "tue");
  await log(p, "10", "75", 0);
  await finish(p);
  await at(p, "2026-06-03T10:00:00Z");
  await pick(p, 1, "tue");
  assert.match(await p.locator(".note.hist").first().innerText(), /75 kg×10/);
});

check("a new day opens on the next session, auto-saves yesterday's unfinished workout, and supports Undo", async p => {
  await at(p, "2026-06-02T10:00:00Z");
  await log(p, "10", "70", 0);
  await finish(p);
  await at(p, "2026-06-03T10:00:00Z");
  await p.reload();
  assert.equal(await p.inputValue("#weekSel") + await p.inputValue("#sessSel"), "1armback");
  assert.equal(await p.isVisible("#sessionBar"), true);
  await log(p, "5", "BW", 0);

  await at(p, "2026-06-04T10:00:00Z");
  await p.reload();
  assert.equal(await p.inputValue("#weekSel") + await p.inputValue("#sessSel"), "1thu");
  assert.match(await p.innerText("#autoSaveToast"), /Arms & Demon Back/);
  assert.equal((await read(p)).history.length, 2);

  // Undo reverts the auto-save and restores yesterday's unfinished draft
  await p.click("#undoAutoSave");
  assert.equal(await p.inputValue("#sessSel"), "armback");
  assert.equal((await read(p)).history.length, 1);
  assert.match(await p.innerText(".banner.warn"), /not in History yet/);
  await p.click("#saveOld");
  await p.click("#saveHist");
  assert.match(await p.innerText(".hitem"), /Wed 3 Jun · Arms & Demon Back/);

  await at(p, "2026-06-09T10:00:00Z");
  await p.reload();
  assert.equal(await p.inputValue("#weekSel") + await p.inputValue("#sessSel"), "1thu", "missed days do not skip a session");
});

check("a session already done out of order is passed over, and Pull Day 2 leads to the next week", async p => {
  const now = () => Promise.all([p.inputValue("#weekSel"), p.inputValue("#sessSel")]).then(v => v.join(""));
  for (const [day, session] of [["01", "push2"], ["02", "thu"]]) {
    await at(p, "2026-06-"+day+"T10:00:00Z");
    await pick(p, 1, session);
    await log(p, "10", "20", 3);
    await finish(p);
  }
  await at(p, "2026-06-03T10:00:00Z");
  await p.reload();
  assert.equal(await now(), "1pull2");
  await log(p, "10", "20", 4);
  await finish(p);
  await at(p, "2026-06-07T10:00:00Z");
  await p.reload();
  assert.equal(await now(), "2push1");
});

check("an old saved workout can be edited from History or replaced with a new one", async p => {
  await at(p, "2026-06-02T10:00:00Z");
  await log(p, "10", "70", 0);
  await finish(p);
  await at(p, "2026-06-05T10:00:00Z");
  await tab(p, "history");
  await p.click('[data-act="hedit"]');
  await p.click("#startFresh");
  assert.match(await p.innerText("#setsV"), /^0 \//);
  await log(p, "10", "72.5", 0);

  await tab(p, "history");
  await p.click('[data-act="hedit"]');
  assert.match(await p.innerText(".hitem .status"), /unsaved workout/);
  await finish(p);
  await p.locator('.hitem', { hasText: "70 kg" }).locator('[data-act="hedit"]').click();
  await row(p, 0).locator('[data-f="reps"]').fill("11");
  await finish(p);
  const history = (await read(p)).history;
  assert.equal(history.length, 2);
  assert.deepEqual(history.map(h => h.dateKey+" "+h.totals.volume).sort(), ["2026-06-02 770", "2026-06-05 725"]);
});

check("finishing late does not add idle time", async p => {
  const start = Date.parse("2026-06-02T10:00:00Z");
  await p.clock.setFixedTime(start);
  await log(p, "10", "70", 0);
  await p.clock.setFixedTime(start + 3 * 60000);
  await log(p, "10", "70", 1);
  await p.clock.setFixedTime(start + 43 * 60000);
  await p.click("#finishBtn");
  assert.equal(await p.innerText("#elapsedV"), "3:00");
  await tab(p, "workout");
  await p.clock.setFixedTime(start + 44 * 60000);
  await row(p, 1).locator(".chk").click();
  await p.waitForTimeout(320);
  await row(p, 1).locator(".chk").click();
  await p.click("#finishBtn");
  assert.equal(await p.innerText("#elapsedV"), "3:00");
});

check("Finish saves the workout by itself, and finishing again updates the same entry", async p => {
  await at(p, "2026-06-02T10:00:00Z");
  await p.click("#finishBtn");
  assert.equal((await read(p)).history.length, 0, "an empty workout is not saved");
  assert.equal(await p.isEnabled("#saveHist"), false);
  await p.click("#finishBtn");

  await log(p, "10", "70", 0);
  await row(p, 1).locator('[data-f="reps"]').fill("9");
  await row(p, 1).locator('[data-f="weight"]').fill("70");
  await p.click("#finishBtn");
  assert.match(await p.innerText("#savedStatus"), /^Saved to History/);
  assert.match(await p.innerText(".banner.warn"), /1 filled-in set is not ticked/);
  assert.match(await p.innerText("#app"), /Week 1 sessions saved\s*1 of 7/);
  const first = (await read(p)).history;
  assert.equal(first.length, 1);
  assert.equal(first[0].totals.done, 1);

  // Carrying on after an early tap on Finish.
  await p.click("#finishBtn");
  await row(p, 1).locator(".chk").click();
  assert.equal((await read(p)).history[0].totals.done, 1);
  await p.reload();
  await p.click("#finishBtn");
  assert.match(await p.innerText("#savedStatus"), /^Updated in History/);
  const second = (await read(p)).history;
  assert.equal(second.length, 1);
  assert.equal(second[0].id, first[0].id);
  assert.equal(second[0].totals.done, 2);

  // A mistake in a ticked set never replaces the saved workout.
  await p.click("#finishBtn");
  await row(p, 1).locator('[data-f="reps"]').fill("");
  await p.click("#finishBtn");
  assert.equal(await p.isEnabled("#saveHist"), false);
  assert.equal((await read(p)).history[0].totals.done, 2);
});

check("one tap logs every meal, keeps notes, and undo only clears what it ticked", async p => {
  await at(p, "2026-06-02T10:00:00Z");
  await log(p, "10", "70");
  await finish(p);
  await tab(p, "meals");
  assert.equal(await p.innerText("#mealAll"), "Log all 4 meals");
  await p.locator('[data-meal="lunch"] .mchk').click();
  await p.locator('[data-meal="dinner"] textarea').fill("Extra rice");
  assert.equal(await p.innerText("#mealAll"), "Log the other 3 meals");
  const eaten = async () => {
    const s = await read(p), day = s.mealsByDate["2026-06-02"];
    assert.deepEqual(["breakfast", "lunch", "preworkout", "dinner"].map(m => !!day[m]?.eaten), ["breakfast", "lunch", "preworkout", "dinner"].map(m => s.history[0].meals[m].eaten), "History matches");
    return Object.keys(day).filter(m => day[m].eaten).sort();
  };
  await p.locator("#mealAll").dblclick();
  assert.deepEqual(await eaten(), ["breakfast", "dinner", "lunch", "preworkout"], "a double tap does not undo");
  assert.equal((await read(p)).mealsByDate["2026-06-02"].dinner.note, "Extra rice");
  await p.waitForTimeout(700);
  await p.click("#mealAllUndo");
  assert.deepEqual(await eaten(), ["lunch"]);
  assert.equal(await p.locator('[data-meal="dinner"] textarea').inputValue(), "Extra rice");

  // A single tick afterwards ends the undo, and past days work the same way.
  await p.click("#mealAll");
  await p.locator('[data-meal="dinner"] .mchk').click();
  assert.equal(await p.innerText("#mealAll"), "Log the other meal");
  await p.click("#mealPrev");
  await p.click("#mealAll");
  await p.reload();
  assert.equal(await p.locator("#mealAllUndo").count(), 0);
  const days = (await read(p)).mealsByDate;
  assert.equal(Object.values(days["2026-06-01"]).filter(m => m.eaten).length, 4);
  assert.equal(days["2026-06-02"].dinner.eaten, false);
});

check("bodyweight accepts common formats, explains mistakes and saves on leaving the box", async p => {
  await tab(p, "meals");
  for (const [text, kg] of [["74,2", 74.2], ["75.1 kg", 75.1]]) {
    await p.fill("#bwInp", text);
    await p.click("#bwSaveBtn");
    assert.equal(Object.values((await read(p)).bodyweightByDate)[0], kg);
  }
  await p.fill("#bwInp", "742");
  await p.click("#bwSaveBtn");
  assert.match(await p.innerText("#bwErr"), /20 to 350/);
  assert.equal(await p.inputValue("#bwInp"), "742");
  await p.fill("#bwInp", "76");
  await p.locator(".mchk").first().click();
  assert.equal(await p.locator(".mchk").first().getAttribute("aria-pressed"), "true");
  assert.equal(Object.values((await read(p)).bodyweightByDate)[0], 76);
});

check("a settings change reaches other tabs", async (p, c) => {
  const other = await c.newPage();
  await other.goto(url);
  await p.click("#settingsBtn");
  await p.click('[data-k="showRir"]');
  await other.waitForSelector("body.show-rir", { state: "attached" });
  await log(other, "8", "50", 0);
  assert.equal((await read(p)).prefs.showRir, true);
});

check("dialogs hold focus and return it", async p => {
  await p.focus("#settingsBtn");
  await p.keyboard.press("Enter");
  const inside = () => p.evaluate(() => document.getElementById("modalSheet").contains(document.activeElement));
  assert.equal(await inside(), true);
  await p.keyboard.press("Tab");
  await p.keyboard.press("Space");
  assert.equal(await p.evaluate(() => document.activeElement.dataset.k), "restSound");
  for (let i=0; i<8; i++) await p.keyboard.press("Tab");
  assert.equal(await p.evaluate(() => !!document.activeElement.closest("header,main,nav")), false);
  await p.keyboard.press("Escape");
  assert.equal(await p.evaluate(() => document.activeElement.id), "settingsBtn");
});

check("Netlify's badge never covers the navigation or a dialog", async p => {
  await p.evaluate(() => {
    const f = document.createElement("iframe");
    f.id = "nl-badge-frame";
    f.style.cssText = "position:fixed;right:0;bottom:0;width:201px;height:64px;border:0;z-index:2147483645";
    document.body.append(f);
  });
  for (const size of [{ width:320, height:568 }, { width:375, height:812 }, { width:812, height:375 }]) {
    await p.setViewportSize(size);
    for (const name of ["summary", "history", "meals", "workout"]) await tab(p, name);
    await p.click("#settingsBtn");
    await p.locator('.switch').last().click();
    await p.click('[data-act="closemodal"]');
  }
});

test("opens from the saved copy on a dead connection and offers new versions", async t => {
  const context = await browser.newContext();
  t.after(() => { hold = false; delete edited["app.js"]; return context.close(); });
  const p = await context.newPage();
  await p.goto(url);
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  await p.waitForFunction(async () => (await (await caches.open((await caches.keys())[0])).keys()).length === 7);
  hold = true;
  await p.goto(url, { waitUntil: "commit", timeout: 3000 });
  await p.waitForSelector(".set", { timeout: 3000 });
  hold = false;
  server.closeAllConnections();

  await p.waitForTimeout(2500);
  assert.equal(await p.isVisible("#updateBar"), false);
  edited["app.js"] = fs.readFileSync(__dirname + "/app.js", "utf8") + "\nwindow.newVersion = true;";
  await p.reload();
  await p.click("#updateBtn", { timeout: 8000 });
  await p.waitForFunction(() => window.newVersion);
});

check("returning the next morning logs meals to the new day", async p => {
  await at(p, "2026-06-02T10:00:00Z");
  await p.reload();
  await tab(p, "meals");
  await at(p, "2026-06-03T00:00:00Z");
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await tab(p, "meals");
  assert.match(await p.innerText(".day-nav-title"), /3 Jun/);
  await p.locator(".mchk").first().click();
  assert.deepEqual(Object.keys((await read(p)).mealsByDate), ["2026-06-03"]);
});

check("small phones show the whole title, and the activity grid fits", async p => {
  await p.setViewportSize({ width:320, height:568 });
  const fits = await p.evaluate(() => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector("h1"));
    return range.getBoundingClientRect().right <= document.getElementById("plateBtn").getBoundingClientRect().left;
  });
  assert.equal(fits, true);
  await tab(p, "history");
  await p.click('[data-act="hview"][data-v="progress"]');
  const cell = await p.locator(".hcell").first().boundingBox();
  assert.ok(cell.width < 30 && Math.abs(cell.width - cell.height) < 3);
});

check("arms get 28 sets and back 24 a week from week 1 on, with the versions he does as the main ones", async p => {
  const w = await p.evaluate(() => DATA.S.flatMap(s => s.exercises)
    .reduce((t, d) => ({ ...t, [d.muscles[0]]:(t[d.muscles[0]]||0) + d.sets }), {}));
  assert.deepEqual(w, { Biceps:28, Triceps:28, Back:24, Chest:13, Shoulders:14, Quads:10, Hamstrings:8, Glutes:2, Calves:6, Abs:10 });
  // His original 28 exercises only (zero new exercises), with his preferred mains and original swaps.
  const trained = await p.evaluate(() => [...new Set(DATA.S.flatMap(s => s.exercises).filter(d => d.sets).map(d => d.name))].sort());
  assert.deepEqual(trained, ["45-degree leg press", "Barbell Romanian deadlift", "Bodyweight chin-up", "Bodyweight dip", "Bodyweight dip (controlled)", "Bodyweight pull-up",
    "Close neutral chest-supported row", "Dumbbell hammer curl", "Dumbbell lateral raise", "Farmer carry", "Hack squat",
    "Incline dumbbell curl", "Incline dumbbell press (20–30°)", "Kneeling cable crunch", "Machine chest press", "Machine hip thrust",
    "Machine preacher curl", "Overhead rope extension", "Pec deck", "Reverse crunch", "Reverse pec deck",
    "Seated calf raise", "Seated shoulder press", "Seated two-leg curl", "Single-arm cable pushdown",
    "Supported reverse lunge (per leg) or light two-leg press", "Two-leg extension", "Wider chest-supported row"]);

  const swaps = await p.evaluate(() => Object.fromEntries(DATA.S.flatMap(s => s.exercises).filter(d => d.sets).map(d => [d.name, d.swaps[0]])));
  assert.equal(swaps["Dumbbell hammer curl"], "Rope hammer curl");
  assert.equal(swaps["Single-arm cable pushdown"], "Rope triceps pressdown");
  assert.equal(swaps["Barbell Romanian deadlift"], "Dumbbell Romanian deadlift");
  assert.equal(swaps["Seated calf raise"], "Standing calf raise");
  assert.equal(swaps["Dumbbell lateral raise"], "Cable lateral raise (per side)");

  for (const week of [1, 2, 9, 30]) {
    await pick(p, week, "pull1");
    assert.equal(await exercise(p, "Incline dumbbell curl").locator(".set").count(), 4);
    assert.match(await p.innerText("#weekNote"), /max sets from Week 1/i);
  }
});

check("quick taps at one spot on two different sets both count", async p => {
  await sets(p, [["10", "50"]]);
  await p.selectOption("#sessSel", "armback");
  await row(p).locator('[data-f="reps"]').fill("6");
  await row(p).locator('[data-f="weight"]').fill("BW");
  await row(p).locator(".chk").dispatchEvent("click", { detail:2 });
  assert.match(await p.innerText("#setsV"), /^1 \//);
  await row(p).locator(".chk").dispatchEvent("click", { detail:2 });
  assert.match(await p.innerText("#setsV"), /^1 \//, "a double tap on one set still leaves it ticked");
});

check("every session runs from big lifts to small ones, with arms at the end", async p => {
  const shown = {};
  for (const day of ["push1", "pull1", "tue", "armback", "thu", "push2", "pull2"]) {
    await pick(p, 1, day);
    shown[day] = await names(p);
  }
  const lift = n => shown[n].map(x => x.replace(/ \(.*|Bodyweight | or light.*/g, ""));
  assert.deepEqual(lift("push1"), ["Incline dumbbell press", "dip", "Seated shoulder press", "Dumbbell lateral raise", "Overhead rope extension", "Machine preacher curl"]);
  assert.deepEqual(lift("pull1"), ["pull-up", "Close neutral chest-supported row", "Reverse pec deck", "Reverse crunch", "Incline dumbbell curl", "Single-arm cable pushdown"]);
  assert.deepEqual(lift("tue"), ["Hack squat", "Supported reverse lunge", "Seated two-leg curl", "Two-leg extension", "Seated calf raise", "Dumbbell hammer curl", "Overhead rope extension"]);
  assert.deepEqual(lift("armback"), ["chin-up", "Wider chest-supported row", "Reverse pec deck", "Kneeling cable crunch", "Incline dumbbell curl", "Machine preacher curl", "Overhead rope extension", "Single-arm cable pushdown"]);
  assert.deepEqual(lift("thu"), ["Barbell Romanian deadlift", "45-degree leg press", "Machine hip thrust", "Seated two-leg curl", "Seated calf raise", "Farmer carry", "Dumbbell hammer curl", "Single-arm cable pushdown"]);
  assert.deepEqual(lift("push2"), ["Machine chest press", "dip", "Pec deck", "Dumbbell lateral raise", "Overhead rope extension", "Incline dumbbell curl"]);
  assert.deepEqual(lift("pull2"), ["pull-up", "Close neutral chest-supported row", "Reverse pec deck", "Kneeling cable crunch", "Machine preacher curl", "Single-arm cable pushdown"]);
});

check("weeks carry on past 8, survive a reload and restore from a backup", async p => {
  await at(p, "2026-06-01T10:00:00Z");
  await pick(p, 12, "pull2");
  await log(p, "10", "20", 4);
  await finish(p);
  await at(p, "2026-06-02T10:00:00Z");
  await p.reload();
  assert.equal(await where(p), "13push1");
  assert.equal(await p.innerText("#sessionSub"), "Wk 13 · Push Day 1");
  const log12 = JSON.stringify(await read(p));
  await p.evaluate(k => localStorage.removeItem(k), key);
  await p.reload();
  await tab(p, "history");
  await p.setInputFiles("#importFile", { name:"b.json", mimeType:"application/json", buffer:Buffer.from(log12) });
  await p.click("#importYes");
  assert.equal((await read(p)).history[0].bookKey, "12:pull2");
});

check("the stored log is plain ASCII and keeps every symbol", async p => {
  await exercise(p, "Hack squat").locator('[data-f="reps"]').first().fill("10");
  await tab(p, "meals");
  await p.locator('[data-meal="lunch"] textarea').fill("150 g – café 🍚");
  const raw = await p.evaluate(k => localStorage.getItem(k), key);
  assert.doesNotMatch(raw, /[^\x00-\x7f]/);
  await p.reload();
  assert.equal(Object.values((await read(p)).mealsByDate)[0].lunch.note, "150 g – café 🍚");
  assert.equal(await p.isVisible("#storageAlert"), false);
});

check("a saved workout's second copy goes after four weeks, and History can still edit it", async p => {
  await at(p, "2026-06-01T10:00:00Z");
  await log(p, "10", "70", 0);
  await finish(p);
  await at(p, "2026-06-28T10:00:00Z");
  await p.reload();
  assert.deepEqual(Object.keys((await read(p)).books), ["1:tue"]);
  await at(p, "2026-06-29T10:00:00Z");
  await p.reload();
  await log(p, "5", "BW", 0);
  assert.deepEqual(Object.keys((await read(p)).books), ["1:armback"], "unsaved sets always stay while 4-week-old saved book drops");

  await tab(p, "history");
  await p.click('[data-act="hedit"]');
  assert.equal(await row(p).locator('[data-f="reps"]').inputValue(), "10");
  await row(p).locator('[data-f="reps"]').fill("11");
  await finish(p);
  assert.equal((await read(p)).history.length, 1);
  assert.match(await p.innerText(".hitem"), /70 kg×11/);
});

check("all 7 permanent split days run in every week and Pull Day 2 leads into the next week", async p => {
  await at(p, "2026-06-01T10:00:00Z");
  await pick(p, 5, "pull2");
  await log(p, "10", "20", 4);
  await finish(p);
  await tab(p, "summary");
  assert.match(await p.innerText("#app"), /Week 5 sessions saved\s*1 of 7/);
  await at(p, "2026-06-02T10:00:00Z");
  await p.reload();
  assert.equal(await p.inputValue("#weekSel") + await p.inputValue("#sessSel"), "6push1");
});

// A log from the six-day program, as the app stored it.
function oldLog(change) {
  const day = d => Date.parse("2026-06-"+d+"T10:00:00Z");
  const book = (id, name, def, d, saved) => ({ startedAt:day(d), finishedAt:saved?day(d):null, restStart:day(d), lastDoneAt:day(d),
    logDate:"2026-06-"+d, savedHistoryId:saved, touched:true, exercises:[{ id:"e"+id, name, defId:id, defName:name, custom:false, swappedFrom:null, def,
      sets:[{ id:"s"+id, reps:"10", weight:"70", done:true, doneAt:day(d), restBefore:null, restStartAt:null, kind:"working", rir:"" }] }] });
  const hack = { id:"tue_hack", load:"kg", rest:"2–3 min", reps:"8–12", sets:3, kind:"compound", muscles:["Quads","Glutes"] };
  const curl = { id:"sat_leg_curl", load:"kg", rest:"90–120 s", reps:"10–15", sets:2, kind:"isolation", muscles:["Hamstrings"] };
  const saved = book("tue_hack", "Hack squat", hack, "02", "h1");
  const late = book("sat_leg_curl", "Seated two-leg curl", curl, "06", null);
  const state = { v:1, week:"1", sessionId:"tue", tab:"workout", openedDay:"2026-06-06", mealsByDate:{}, bodyweightByDate:{},
    prefs:{}, books:{ "1:tue":saved, "1:sat":late }, history:[
      { id:"h1", savedAt:day("02"), finishedAt:day("02"), dateKey:"2026-06-02", week:"1", sessionId:"tue", bookKey:"1:tue", meals:{},
        exercises:structuredClone(saved.exercises), totals:{ done:1, planned:13, volume:700, bwSets:0, elapsedSec:0, avgRest:null } }] };
  change?.(state);
  return state;
}
async function openWith(p, state) {
  await p.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(state)]);
  await p.reload();
}
const where = async p => await p.inputValue("#weekSel") + await p.inputValue("#sessSel");

check("the new program starts at week 1 and keeps old workouts", async p => {
  await at(p, "2026-06-07T10:00:00Z");
  await openWith(p, oldLog());
  assert.equal(await where(p), "1push1");
  await tab(p, "summary");
  assert.match(await p.innerText("#app"), /Week 1 sessions saved\s*0 of 7/);

  // The same session is new again, with the old numbers shown for reference.
  await pick(p, 1, "tue");
  assert.match(await p.innerText("#setsV"), /^0 \/ 21/);
  assert.match(await exercise(p, "Hack squat").locator(".note.hist").innerText(), /70 kg×10/);
  await log(p, "10", "75", 0);
  await finish(p);
  assert.equal((await read(p)).history.length, 2);
  await tab(p, "summary");
  assert.match(await p.innerText("#app"), /Week 1 sessions saved\s*1 of 7/);

  // It resets once only.
  await pick(p, 3, "armback");
  await log(p, "6", "BW", 0);
  await p.reload();
  assert.equal(await where(p), "3armback");
});

check("ticked sets left unsaved in a retired session can be saved, then the session goes away", async p => {
  await at(p, "2026-06-07T10:00:00Z");
  await openWith(p, oldLog(s => { s.sessionId = "sat"; }));
  assert.equal(await where(p), "1sat");
  assert.match(await p.innerText(".banner.warn"), /not in History yet/);
  await p.click("#saveOld");
  assert.match(await p.innerText("#app"), /Week 1 sessions saved\s*1 of 6/);
  await p.click("#saveHist");
  assert.match(await p.locator(".hitem").first().innerText(), /Lower Day 3[\s\S]*Seated two-leg curl: 70 kg×10/);
  await tab(p, "workout");
  await p.click("#startFresh");
  assert.equal(await where(p), "1push1");
  assert.equal(await p.locator('#sessSel option[value="sat"]').count(), 0);
  await p.reload();
  assert.equal(await p.isVisible("#storageAlert"), false);

  // The next day continues the new program, not the old one.
  await at(p, "2026-06-08T10:00:00Z");
  await p.reload();
  assert.equal(await where(p), "1push1");
});

check("clearing a retired session never leaves an empty workout behind", async p => {
  await at(p, "2026-06-06T11:00:00Z");
  await openWith(p, oldLog(s => { s.sessionId = "sat"; }));
  await p.click("#clearBtn");
  await p.click("#clearYes");
  assert.equal(await where(p), "1push1");
  await p.reload();
  assert.equal(await p.isVisible("#storageAlert"), false);
  assert.equal((await read(p)).history.length, 1);
});

check("old History can still be edited, and an old backup restores into the new program", async p => {
  await at(p, "2026-06-07T10:00:00Z");
  await openWith(p, oldLog(s => { delete s.books["1:sat"]; }));
  await tab(p, "history");
  await p.locator('[data-act="hedit"]').click();
  assert.equal(await p.locator(".ex").count(), 1);
  assert.match(await p.locator(".target").innerText(), /^3×8–12/);
  await row(p).locator('[data-f="reps"]').fill("11");
  await tab(p, "summary");
  await p.click("#saveHist");
  assert.match(await p.innerText(".hitem"), /70 kg×11/);
  assert.equal((await read(p)).history[0].plan, 1);

  await p.setInputFiles("#importFile", { name:"old.json", mimeType:"application/json", buffer:Buffer.from(JSON.stringify(oldLog())) });
  await p.click("#importYes");
  await tab(p, "workout");
  assert.equal(await where(p), "1push1");
  assert.equal((await read(p)).plan, 4);
  assert.equal((await read(p)).history.length, 1);
});

const CODE = "ABCDEFGHJKMNPQRS";
// The test server stands in for the online copy.
let api;
function answerLog(req, res) {
  if (api.down) return req.socket.destroy();
  let body = "";
  req.on("data", part => { body += part; });
  req.on("end", () => {
    api.got.push({ code:req.headers.authorization, log:JSON.parse(body) });
    res.writeHead(api.status, { "Content-Type":"application/json" }).end("{}");
  });
}
function online(p) {
  api = { status:200, down:false, got:[] };
  api.wait = async n => { for (let i=0; i<60 && api.got.length<n; i++) await p.waitForTimeout(50); assert.equal(api.got.length, n); };
}
async function connect(p) {
  await tab(p, "history");
  await p.fill("#syncCode", "abcd-efgh-jkmn-pqrs");
  await p.click("#syncOn");
}
const status = (p, text) => p.waitForFunction(t => new RegExp(t).test(document.querySelector("#syncStatus")?.textContent), text);

check("nothing leaves the phone until a code is entered, then workouts and meals are sent", async p => {
  online(p);
  await p.clock.install({ time:new Date("2026-06-02T10:00:00Z") });
  await p.reload();
  await log(p, "10", "70", 0);
  await p.clock.runFor(200000);
  assert.equal(api.got.length, 0);

  await tab(p, "history");
  await p.fill("#syncCode", "ABCD");
  await p.click("#syncOn");
  assert.match(await p.innerText("#syncErr"), /16-character/);
  await connect(p);
  await api.wait(1);
  await status(p, "Last sent");
  assert.equal(api.got[0].code, "Bearer "+CODE);
  assert.deepEqual(api.got[0].log, await read(p));

  // Several quick changes go together, no more than once every two minutes.
  await tab(p, "meals");
  await p.locator('[data-act="meal"]').first().click();
  await p.locator('[data-act="meal"]').nth(1).click();
  await p.clock.runFor(60000);
  assert.equal(api.got.length, 1);
  await p.clock.runFor(65000);
  await api.wait(2);
  assert.equal(Object.values(Object.values(api.got[1].log.mealsByDate)[0]).filter(m => m.eaten).length, 2);
  await p.clock.runFor(300000);
  assert.equal(api.got.length, 2, "nothing new, nothing sent");
});

check("changes made offline are sent later, and the code stays out of backups", async p => {
  online(p);
  await connect(p);
  await api.wait(1);
  await status(p, "Last sent");
  api.down = true;
  await tab(p, "workout");
  await log(p, "10", "70", 0);
  await tab(p, "history");
  await p.click("#syncNow");
  await status(p, "No connection");
  assert.match(await p.innerText("#savedInd"), /Saved on device/);
  await p.reload();
  api.down = false;
  await p.evaluate(() => dispatchEvent(new Event("online")));
  await api.wait(2);
  assert.equal(api.got[1].log.books["1:tue"].exercises[0].sets[0].reps, "10");

  await tab(p, "history");
  const dl = p.waitForEvent("download");
  await p.click("#exportBtn");
  assert.ok(!fs.readFileSync(await (await dl).path(), "utf8").includes(CODE));
});

check("locking the phone sends straight away, and a wrong code or disconnecting is clear", async p => {
  online(p);
  await connect(p);
  await api.wait(1);
  await status(p, "Last sent");
  await tab(p, "workout");
  await log(p, "10", "70", 0);
  await p.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value:"hidden", configurable:true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await api.wait(2);

  api.status = 401;
  await tab(p, "history");
  await p.click("#syncNow");
  await status(p, "not accepted");
  assert.equal(await p.locator("#syncStatus.bad").count(), 1);
  await p.click("#syncOff");
  assert.equal(await p.isVisible("#syncCode"), true);
  await tab(p, "workout");
  await log(p, "10", "70", 1);
  await p.evaluate(() => dispatchEvent(new Event("online")));
  await p.waitForTimeout(200);
  assert.equal(api.got.length, 3);
});

check("Deload week toggle reduces planned direct arm set rows and totals cleanly", async p => {
  await pick(p, 1, "push1");
  assert.equal(await p.locator("#deloadBanner").count(), 0);
  assert.equal(await p.innerText("#setsV"), "0 / 18");
  assert.equal(await exercise(p, "Overhead rope extension").locator(".set").count(), 4);

  await p.click("#settingsBtn");
  await p.locator('[data-act="pref"][data-k="deload"]').click();
  await p.locator('[data-act="closemodal"]').click();

  assert.equal(await p.locator("#deloadBanner").count(), 1);
  assert.equal(await p.innerText("#setsV"), "0 / 14");
  assert.equal(await exercise(p, "Overhead rope extension").locator(".set").count(), 2);
  assert.equal(await exercise(p, "Machine preacher curl").locator(".set").count(), 2);
  assert.equal(await exercise(p, "Incline dumbbell press").locator(".set").count(), 3);
  assert.match(await exercise(p, "Overhead rope extension").locator(".target").innerText(), /^2×10–15 .*Deload$/);
  assert.equal(await exercise(p, "Overhead rope extension").locator(".ex-badge").innerText(), "0 / 2");
  assert.doesNotMatch(await exercise(p, "Incline dumbbell press").locator(".target").innerText(), /Deload/);

  // Persists across reload and halves 2-set arm splits on Arms & Demon Back to 1 set each
  await p.reload();
  assert.equal(await p.locator("#deloadBanner").count(), 1);
  assert.equal(await p.innerText("#setsV"), "0 / 14");
  await pick(p, 1, "armback");
  assert.equal(await p.innerText("#setsV"), "0 / 17");
  assert.equal(await exercise(p, "Incline dumbbell curl").locator(".set").count(), 1);
  assert.match(await exercise(p, "Incline dumbbell curl").locator(".target").innerText(), /^1×10–15 .*Deload$/);

  // Turning Deload OFF restores full set rows and planned totals
  await p.click("#settingsBtn");
  await p.locator('[data-act="pref"][data-k="deload"]').click();
  await p.locator('[data-act="closemodal"]').click();
  assert.equal(await p.innerText("#setsV"), "0 / 21");
  assert.equal(await exercise(p, "Incline dumbbell curl").locator(".set").count(), 2);
});

check("tapping Finish with zero sets shows a clear helper banner in Summary", async p => {
  await p.click("#finishBtn");
  assert.equal(await p.locator("#emptyFinishNote").count(), 1);
  assert.match(await p.innerText("#emptyFinishNote"), /No working sets ticked yet/i);
  assert.equal(await p.isEnabled("#saveHist"), false);
});

check("Progress muscle coverage scales to the 7-day plan targets without falsely flagging high-volume arms", async p => {
  await pick(p, 1, "push1");
  // Log all 4 sets of Overhead rope extension (Triceps) and Machine preacher curl (Biceps)
  const ohSets = exercise(p, "Overhead rope extension").locator(".set");
  for (let i = 0; i < 4; i++) {
    await ohSets.nth(i).locator('[data-f="reps"]').fill("12");
    await ohSets.nth(i).locator('[data-f="weight"]').fill("15");
    await ohSets.nth(i).locator(".chk").click();
  }
  await finish(p);
  await p.locator('[data-act="hview"][data-v="progress"]').click();
  const text = await p.innerText("#app");
  // Triceps target = 28 direct + 0.5*(3+2+2+3+3) = 34.5 sets; bar shows val / target format
  assert.match(text, /Triceps\s*4 \/ 34\.5 sets/);
  assert.equal(await p.locator(".mbar-track i.high").count(), 0);
});

test("iPhone 14 Pro Max full real-user flow across all 7 days, meals, history, progress and modals", async t => {
  const context = await browser.newContext({
    viewport: { width: 430, height: 932 },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true
  });
  t.after(() => context.close());
  const p = await context.newPage();
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
  p.setDefaultTimeout(3000);

  await p.goto(url);
  assert.equal(await p.inputValue("#sessSel"), "push1");
  const hdrHeight = await p.evaluate(() => document.querySelector("header.top").getBoundingClientRect().height);
  assert.ok(hdrHeight < 130, "Header too tall on iPhone 14 Pro Max: " + hdrHeight);

  // Verify every single one of the 7 days renders cleanly with zero horizontal overflow
  for (const id of ["push1", "pull1", "tue", "armback", "thu", "push2", "pull2"]) {
    await p.selectOption("#sessSel", id);
    assert.ok(await p.locator(".ex").count() >= 6, "Expected >=6 exercises on " + id);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflow, false, "Horizontal overflow on " + id);
  }

  // Real-user session on Arms & Demon Back: open notes, tick Chin-up BW + Preacher curl, finish, log meals & BW
  await p.selectOption("#sessSel", "armback");
  await p.locator(".ex summary").first().click();
  await log(p, "6", "", 0);
  await log(p, "6", "+2.5", 1);
  await exercise(p, "Machine preacher curl").locator(".set").first().locator('[data-f="reps"]').fill("12");
  await exercise(p, "Machine preacher curl").locator(".set").first().locator('[data-f="weight"]').fill("20");
  await exercise(p, "Machine preacher curl").locator(".set").first().locator(".chk").click();
  await p.click("#finishBtn");
  assert.match(await p.innerText("#savedStatus"), /^Saved to History/);

  await tab(p, "meals");
  await p.fill("#bwInp", "74.5");
  await p.click("#bwSaveBtn");
  await p.click("#mealAll");
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);

  await tab(p, "history");
  assert.match(await p.innerText(".hitem"), /Arms & Demon Back/);
  assert.match(await p.innerText(".hitem .meta"), /meals 4\/4/);
  await p.locator('[data-act="hview"][data-v="progress"]').click();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);

  // Open Plate Calculator and Settings modals cleanly
  await p.click("#plateBtn");
  await p.fill("#plateInp", "80");
  assert.equal(await p.innerText("#plateTotalTxt"), "80 kg");
  await p.click('[data-act="closemodal"]');

  await p.click("#settingsBtn");
  assert.equal(await p.locator('.switch[data-k="deload"]').count(), 1);
  await p.click('[data-act="closemodal"]');

  assert.deepEqual(errors, []);
});

check("Meals tab shows per-meal macros and updates daily totals live as meals are ticked", async p => {
  await tab(p, "meals");
  const totals = () => p.innerText("#macroTotals");
  // Starts at 0 eaten vs full daily plan target (2,025 kcal, 131 g P, 239 g C, 59 g F)
  assert.match(await totals(), /0[\s\S]*\/ 2,025 kcal[\s\S]*0 g[\s\S]*\/ 131 g[\s\S]*0 g[\s\S]*\/ 239 g[\s\S]*0 g[\s\S]*\/ 59 g/);

  // Every meal card displays its calories, protein, carbs, and fats
  assert.match(await p.locator('[data-meal="breakfast"] .meal-macros').innerText(), /550 kcal[\s\S]*31 g P[\s\S]*71 g C[\s\S]*17 g F/);
  assert.match(await p.locator('[data-meal="lunch"] .meal-macros').innerText(), /670 kcal[\s\S]*44 g P[\s\S]*83 g C[\s\S]*17 g F/);
  assert.match(await p.locator('[data-meal="preworkout"] .meal-macros').innerText(), /315 kcal[\s\S]*24 g P[\s\S]*38 g C[\s\S]*7 g F/);
  assert.match(await p.locator('[data-meal="dinner"] .meal-macros').innerText(), /490 kcal[\s\S]*32 g P[\s\S]*47 g C[\s\S]*18 g F/);

  // Ticking Breakfast updates daily eaten macros immediately
  await p.locator('[data-meal="breakfast"] .mchk').click();
  assert.match(await totals(), /550[\s\S]*\/ 2,025 kcal[\s\S]*31 g[\s\S]*\/ 131 g[\s\S]*71 g[\s\S]*\/ 239 g[\s\S]*17 g[\s\S]*\/ 59 g/);

  // Tapping Log the other 3 meals brings daily totals to 100%
  await p.click("#mealAll");
  assert.match(await totals(), /2,025[\s\S]*\/ 2,025 kcal[\s\S]*131 g[\s\S]*\/ 131 g[\s\S]*239 g[\s\S]*\/ 239 g[\s\S]*59 g[\s\S]*\/ 59 g/);
});

check("Dinner chicken-and-rice swap toggle updates macros, daily totals, persistence per day, and logs", async p => {
  await at(p, "2026-06-10T12:00:00Z");
  await p.reload();
  await tab(p, "meals");
  const totals = () => p.innerText("#macroTotals");
  const dinnerMacros = () => p.locator('[data-meal="dinner"] .meal-macros').innerText();

  // Default egg dinner
  assert.match(await dinnerMacros(), /490 kcal[\s\S]*32 g P[\s\S]*47 g C[\s\S]*18 g F/);
  assert.match(await totals(), /0[\s\S]*\/ 2,025 kcal[\s\S]*0 g[\s\S]*\/ 131 g/);

  // Select Dinner Chicken & rice option (520 kcal, 39 g P, 45 g C, 19 g F; daily target 2,055 / 138 / 237 / 60)
  await p.locator('[data-meal="dinner"] [data-act="mealswap"][data-opt="chicken"]').click();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, "Dinner swap button must not overflow");
  assert.match(await dinnerMacros(), /520 kcal[\s\S]*39 g P[\s\S]*45 g C[\s\S]*19 g F/);
  assert.match(await p.locator('[data-meal="dinner"] .items').innerText(), /105 g cooked chicken breast/);
  assert.match(await totals(), /0[\s\S]*\/ 2,055 kcal[\s\S]*0 g[\s\S]*\/ 138 g[\s\S]*0 g[\s\S]*\/ 237 g[\s\S]*0 g[\s\S]*\/ 60 g/);

  // Tick all 4 meals -> eaten totals reflect chicken dinner and persist across reload
  await p.click("#mealAll");
  assert.match(await totals(), /2,055[\s\S]*\/ 2,055 kcal[\s\S]*138 g[\s\S]*\/ 138 g[\s\S]*237 g[\s\S]*\/ 237 g[\s\S]*60 g[\s\S]*\/ 60 g/);
  await p.reload();
  await tab(p, "meals");
  assert.equal((await read(p)).mealsByDate["2026-06-10"].dinner.swapped, true);
  assert.match(await totals(), /2,055[\s\S]*\/ 2,055 kcal[\s\S]*138 g[\s\S]*\/ 138 g/);

  // Previous day remains independent on the egg dinner
  await p.click("#mealPrev");
  assert.match(await dinnerMacros(), /490 kcal[\s\S]*32 g P[\s\S]*47 g C[\s\S]*18 g F/);
  assert.match(await totals(), /0[\s\S]*\/ 2,025 kcal[\s\S]*0 g[\s\S]*\/ 131 g/);

  // Exported Summary log mentions chicken & rice swap
  await p.click("#mealNext");
  await tab(p, "summary");
  assert.match(await p.innerText("#logPre"), /Dinner \(chicken & rice swap\): eaten/);
});

check("coach sync stops retrying automatically after HTTP 405 and shows a clear Netlify-only message", async p => {
  online(p);
  api.status = 405;
  await connect(p);
  await api.wait(1);
  await status(p, /only available on the Netlify URL/i);
  assert.equal(await p.locator("#syncStatus.bad").count(), 1);

  // Subsequent edits, blur/hide, online events, and reload must NOT retry /api/log automatically
  await tab(p, "workout");
  await log(p, "10", "70", 0);
  await p.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value:"hidden", configurable:true });
    document.dispatchEvent(new Event("visibilitychange"));
    dispatchEvent(new Event("online"));
  });
  await p.waitForTimeout(250);
  assert.equal(api.got.length, 1, "must not retry after HTTP 405");

  await p.reload();
  await tab(p, "history");
  await status(p, /only available on the Netlify URL/i);
  assert.equal(api.got.length, 1, "must not retry after reload");
});

check("completed sets require confirmation before changing set type", async p => {
  await log(p, "10", "60", 0);
  assert.equal(await p.innerText("#volV"), "600 kg");

  // Dismissing confirmation keeps completed set as working (1) and preserves volume
  p.once("dialog", d => d.dismiss());
  await row(p, 0).locator(".n").click();
  assert.equal(await row(p, 0).locator(".n").innerText(), "1");
  assert.equal(await p.innerText("#volV"), "600 kg");

  // Accepting confirmation converts it to Warm-up (W) and excludes it from working volume
  p.once("dialog", d => d.accept());
  await row(p, 0).locator(".n").click();
  assert.equal(await row(p, 0).locator(".n").innerText(), "W");
  assert.equal(await p.innerText("#volV"), "0 kg");
});

check("CSV export leaves e1rm_kg blank for warm-up rows while exporting it for working sets", async p => {
  // Set 1 as Warm-up (10 x 40 kg), Set 2 as Working (10 x 70 kg)
  await row(p, 0).locator(".n").click();
  await log(p, "10", "40", 0);
  await log(p, "10", "70", 1);
  await finish(p);

  const dl = p.waitForEvent("download");
  await p.click("#exportCsvBtn");
  const csv = fs.readFileSync(await (await dl).path(), "utf8").replace(/^\uFEFF/, "");
  const lines = csv.trim().split(/\r?\n/);
  assert.equal(lines.length, 3);
  const cols = line => line.split(",");
  // Columns: date,week,session,exercise,set_number,set_type,reps,weight,volume_kg,e1rm_kg,rir,rest_sec
  const warmupCols = cols(lines[1]);
  const workingCols = cols(lines[2]);
  assert.equal(warmupCols[5], "warmup");
  assert.equal(warmupCols[8], "0");
  assert.equal(warmupCols[9], "", "warm-up row must have blank e1rm_kg");
  assert.equal(workingCols[5], "working");
  assert.equal(workingCols[8], "700");
  assert.equal(workingCols[9], "93.3");
});

check("ghost reps and weight carry from previous completed set and last session for 1-tap tick", async p => {
  await at(p, "2026-06-01T10:00:00Z");
  await log(p, "10", "70", 0);

  // Set 2 immediately shows ghost placeholders 10 and 70 and commits with a single tap on ✓
  assert.equal(await row(p, 1).locator('[data-f="reps"]').getAttribute("placeholder"), "10");
  assert.equal(await row(p, 1).locator('[data-f="weight"]').getAttribute("placeholder"), "70");
  assert.equal(await row(p, 1).evaluate(el => el.classList.contains("ready")), true);
  await row(p, 1).locator(".chk").click();
  assert.equal(await p.innerText("#volV"), "1,400 kg");

  // Manual typing still overrides carried reps seamlessly
  await row(p, 2).locator('[data-f="reps"]').fill("9");
  await row(p, 2).locator(".chk").click();
  assert.equal(await p.innerText("#volV"), "2,030 kg");
  await finish(p);

  // Next week prefills progressed rep target (10 -> 11) at 70 kg, and Repeat last reverts to exact 10 at 70 kg
  await at(p, "2026-06-08T10:00:00Z");
  await pick(p, 2, "tue");
  assert.equal(await row(p, 0).locator('[data-f="reps"]').getAttribute("placeholder"), "11");
  assert.equal(await row(p, 0).locator('[data-f="weight"]').getAttribute("placeholder"), "70");
  await p.locator('[data-act="repeatlast"]').first().click();
  assert.equal(await row(p, 0).locator('[data-f="reps"]').getAttribute("placeholder"), "10");
  await row(p, 0).locator(".chk").click();
  assert.equal(await p.innerText("#volV"), "700 kg");
});

check("Copy last session fills both weights and reps into open sets without touching typed values", async p => {
  await at(p, "2026-06-01T10:00:00Z");
  await log(p, "10", "70", 0);
  await log(p, "9", "70", 1);
  await log(p, "8", "65", 2);
  await finish(p);

  await at(p, "2026-06-08T10:00:00Z");
  await pick(p, 2, "tue");
  const copyBtn = p.locator('[data-act="copylast"]').first();
  assert.match(await copyBtn.innerText(), /Copy last session/);
  // Pre-type reps on set 3 to make sure Copy last session respects existing input
  await row(p, 2).locator('[data-f="reps"]').fill("11");
  await copyBtn.click();

  assert.equal(await row(p, 0).locator('[data-f="reps"]').inputValue(), "10");
  assert.equal(await row(p, 0).locator('[data-f="weight"]').inputValue(), "70");
  assert.equal(await row(p, 1).locator('[data-f="reps"]').inputValue(), "9");
  assert.equal(await row(p, 1).locator('[data-f="weight"]').inputValue(), "70");
  assert.equal(await row(p, 2).locator('[data-f="reps"]').inputValue(), "11");
  assert.equal(await row(p, 2).locator('[data-f="weight"]').inputValue(), "65");
});

check("compact steppers adjust reps by 1 and weight by 2.5 kg (compounds) or 1.25 kg (isolations), BW, and /side", async p => {
  // Compound with suggestion (Hack squat: suggested 70 kg, 8 reps): ±1 reps, ±2.5 kg start from suggested values
  const hack = exercise(p, "Hack squat");
  await hack.locator('[data-act="stepreps"][data-delta="1"]').click();
  await hack.locator('[data-act="stepreps"][data-delta="1"]').click();
  assert.equal(await row(p, 0).locator('[data-f="reps"]').inputValue(), "10");
  await hack.locator('[data-act="stepreps"][data-delta="-1"]').click();
  assert.equal(await row(p, 0).locator('[data-f="reps"]').inputValue(), "9");

  await hack.locator('[data-act="stepwt"][data-delta="1"]').click();
  await hack.locator('[data-act="stepwt"][data-delta="1"]').click();
  assert.equal(await row(p, 0).locator('[data-f="weight"]').inputValue(), "75");
  await hack.locator('[data-act="stepwt"][data-delta="-1"]').click();
  assert.equal(await row(p, 0).locator('[data-f="weight"]').inputValue(), "72.5");

  // Isolation with no suggestion (Two-leg extension): starts from rep-range min & 0 kg + 1.25
  const ext = exercise(p, "Two-leg extension");
  await ext.locator('[data-act="stepreps"][data-delta="1"]').click();
  assert.equal(await ext.locator(".set").first().locator('[data-f="reps"]').inputValue(), "10");
  await ext.locator('[data-act="stepwt"][data-delta="1"]').click();
  assert.equal(await ext.locator(".set").first().locator('[data-f="weight"]').inputValue(), "1.25");

  // Isolation (Overhead rope extension on Push Day 1): ±1.25 kg from suggested 12.5 kg
  await pick(p, 1, "push1");
  const oh = exercise(p, "Overhead rope extension");
  assert.equal(await oh.locator('[data-act="stepwt"][data-delta="1"]').innerText(), "+1.25");
  await oh.locator('[data-act="stepwt"][data-delta="1"]').click();
  assert.equal(await oh.locator(".set").first().locator('[data-f="weight"]').inputValue(), "13.75");

  // Bodyweight (Pull-up on Pull Day 1): BW -> BW+2.5 -> BW -> BW-2.5
  await pick(p, 1, "pull1");
  const pu = exercise(p, "Bodyweight pull-up");
  await pu.locator('[data-act="stepwt"][data-delta="1"]').click();
  assert.equal(await pu.locator(".set").first().locator('[data-f="weight"]').inputValue(), "BW+2.5");
  await pu.locator('[data-act="stepwt"][data-delta="-1"]').click();
  assert.equal(await pu.locator(".set").first().locator('[data-f="weight"]').inputValue(), "BW");
  await pu.locator('[data-act="stepwt"][data-delta="-1"]').click();
  assert.equal(await pu.locator(".set").first().locator('[data-f="weight"]').inputValue(), "BW-2.5");

  // Per-side (45-degree leg press on Lower Day 2): starts from suggested 50/side and preserves /side suffix
  await pick(p, 1, "thu");
  const lp = exercise(p, "45-degree leg press");
  await lp.locator('[data-act="stepwt"][data-delta="1"]').click();
  assert.equal(await lp.locator(".set").first().locator('[data-f="weight"]').inputValue(), "52.5/side");
});

check("auto-advance smoothly brings the next unfinished exercise into view when an exercise finishes", async p => {
  await p.setViewportSize({ width: 390, height: 844 });
  await log(p, "10", "70", 0);
  await row(p, 1).locator(".chk").click();
  await row(p, 2).locator(".chk").click();
  await p.waitForTimeout(450);
  const inView = await p.evaluate(() => {
    const hdr = document.querySelector("header.top").getBoundingClientRect().bottom;
    const nav = document.querySelector("nav.tabs").getBoundingClientRect().top;
    const nextEx = document.querySelectorAll("section.ex")[1].getBoundingClientRect();
    return nextEx.top >= hdr - 5 && nextEx.top < nav - 60;
  });
  assert.equal(inView, true, "next unfinished exercise should be scrolled comfortably into view");
});

test("44px minimum touch targets and zero horizontal overflow across 375px, 390px, and 430px iPhones", async t => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  t.after(() => context.close());
  const p = await context.newPage();
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  await p.goto(url);

  for (const vp of [{ width: 375, height: 812 }, { width: 390, height: 844 }, { width: 430, height: 932 }]) {
    await p.setViewportSize(vp);
    await tab(p, "workout");
    // Check 44px minimum touch targets
    const boxes = {
      finish: await p.locator("#finishBtn").boundingBox(),
      plate: await p.locator("#plateBtn").boundingBox(),
      settings: await p.locator("#settingsBtn").boundingBox(),
      setNum: await p.locator(".set .n").first().boundingBox(),
      stepBtn: await p.locator(".step-btn").first().boundingBox()
    };
    assert.ok(boxes.finish.height >= 44, `Finish height ${boxes.finish.height} < 44 at ${vp.width}px`);
    assert.ok(boxes.plate.height >= 44 && boxes.plate.width >= 44, `Plate icon too small at ${vp.width}px`);
    assert.ok(boxes.settings.height >= 44 && boxes.settings.width >= 44, `Settings icon too small at ${vp.width}px`);
    assert.ok(boxes.setNum.height >= 44 && boxes.setNum.width >= 44, `Set number ${boxes.setNum.width}x${boxes.setNum.height} < 44 at ${vp.width}px`);
    assert.ok(boxes.stepBtn.height >= 44 && boxes.stepBtn.width >= 44, `Stepper ${boxes.stepBtn.width}x${boxes.stepBtn.height} < 44 at ${vp.width}px`);

    // Zero overflow on Workout (default + RIR column enabled)
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `Workout overflow at ${vp.width}px`);
    await p.click("#settingsBtn");
    await p.locator('[data-act="pref"][data-k="showRir"]').click();
    await p.click('[data-act="closemodal"]');
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `Workout+RIR overflow at ${vp.width}px`);
    await p.click("#settingsBtn");
    await p.locator('[data-act="pref"][data-k="showRir"]').click();
    await p.click('[data-act="closemodal"]');

    // Check all Lunch (2) and Dinner (3) meal option pills >= 44px and zero overflow on Meals
    await tab(p, "meals");
    const mealOptHeights = await p.evaluate(() =>
      [...document.querySelectorAll('[data-act="mealswap"]')].map(b => b.getBoundingClientRect().height)
    );
    assert.equal(mealOptHeights.length, 5, `Expected 5 meal option pills (2 Lunch + 3 Dinner), got ${mealOptHeights.length}`);
    assert.ok(mealOptHeights.every(h => h >= 44), `Meal option pill height < 44 at ${vp.width}px: ${mealOptHeights}`);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `Meals overflow at ${vp.width}px`);
  }
  assert.deepEqual(errors, []);
});

check("new day always opens on today's Workout tab while same-day reloads keep the active tab", async p => {
  await at(p, "2026-06-10T10:00:00Z");
  await log(p, "10", "70", 0);
  await finish(p);
  await tab(p, "meals");
  await p.locator(".mchk").first().click();

  // Same-day reload stays on Meals tab
  await p.reload();
  assert.equal(await p.locator('[data-tab="meals"]').getAttribute("aria-current"), "page");

  // Next calendar day opens directly on Workout tab for today's next session (armback after tue)
  await at(p, "2026-06-11T08:00:00Z");
  await p.reload();
  assert.equal(await p.locator('[data-tab="workout"]').getAttribute("aria-current"), "page");
  assert.equal(await where(p), "1armback");

  // Also test new day via visibilitychange when user left app on Meals without finishing a new workout
  await tab(p, "meals");
  await p.locator(".mchk").first().click();
  await at(p, "2026-06-12T08:00:00Z");
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  assert.equal(await p.locator('[data-tab="workout"]').getAttribute("aria-current"), "page");
});

check("progressionCue prefills progressed weight and reps into grey placeholders with Repeat last toggle", async p => {
  await at(p, "2026-06-01T10:00:00Z");
  await pick(p, 1, "push1");
  // Hit top of 8-12 rep range on all 3 sets of Incline DB press at 18 kg, and 8 strict BW dips on both sets
  const inc = exercise(p, "Incline dumbbell press");
  for (let i = 0; i < 3; i++) {
    await inc.locator(".set").nth(i).locator('[data-f="reps"]').fill("12");
    await inc.locator(".set").nth(i).locator('[data-f="weight"]').fill("18");
    await inc.locator(".set").nth(i).locator(".chk").click();
  }
  const dip = exercise(p, "Bodyweight dip");
  for (let i = 0; i < 2; i++) {
    await dip.locator(".set").nth(i).locator('[data-f="reps"]').fill("8");
    await dip.locator(".set").nth(i).locator('[data-f="weight"]').fill("BW");
    await dip.locator(".set").nth(i).locator(".chk").click();
  }
  await finish(p);

  // Week 2: Incline DB press prefills 20.5 kg and 8 reps; Dip prefills BW+2.5 and 4 reps
  await at(p, "2026-06-08T10:00:00Z");
  await pick(p, 2, "push1");
  const inc2 = exercise(p, "Incline dumbbell press");
  assert.equal(await inc2.locator(".set").nth(0).locator('[data-f="weight"]').getAttribute("placeholder"), "20.5");
  assert.equal(await inc2.locator(".set").nth(0).locator('[data-f="reps"]').getAttribute("placeholder"), "8");

  // Repeat last chip switches placeholders back to 18 kg × 12, and toggling back restores 20.5 kg × 8
  const repBtn = inc2.locator('[data-act="repeatlast"]');
  assert.match(await repBtn.innerText(), /Repeat last \(18 kg\)/);
  await repBtn.click();
  assert.equal(await inc2.locator(".set").nth(0).locator('[data-f="weight"]').getAttribute("placeholder"), "18");
  assert.equal(await inc2.locator(".set").nth(0).locator('[data-f="reps"]').getAttribute("placeholder"), "12");
  await repBtn.click();
  assert.equal(await inc2.locator(".set").nth(0).locator('[data-f="weight"]').getAttribute("placeholder"), "20.5");
  await inc2.locator(".set").nth(0).locator(".chk").click();
  assert.equal(await inc2.locator(".set").nth(0).locator('[data-f="weight"]').inputValue(), "20.5");
  assert.equal(await inc2.locator(".set").nth(0).locator('[data-f="reps"]').inputValue(), "8");

  // Bodyweight dip prefills BW+2.5 × 4 and logs in 1 tap
  const dip2 = exercise(p, "Bodyweight dip");
  assert.equal(await dip2.locator(".set").nth(0).locator('[data-f="weight"]').getAttribute("placeholder"), "BW+2.5");
  assert.equal(await dip2.locator(".set").nth(0).locator('[data-f="reps"]').getAttribute("placeholder"), "4");
  await dip2.locator(".set").nth(0).locator(".chk").click();
  assert.equal(await dip2.locator(".set").nth(0).locator('[data-f="weight"]').inputValue(), "BW+2.5");
  assert.equal(await dip2.locator(".set").nth(0).locator('[data-f="reps"]').inputValue(), "4");
});

check("ticking a later set never shifts earlier rows or lets a quick second tap hit the stepper bar", async p => {
  const hack = exercise(p, "Hack squat");
  const pos = () => p.evaluate(() => {
    const sets = Array.from(document.querySelectorAll("section.ex")[0].querySelectorAll(".set"));
    return sets.map(el => el.getBoundingClientRect().top + window.scrollY);
  });
  const beforeY = await pos();
  const chk1Box = await hack.locator(".set").nth(1).locator(".chk").boundingBox();

  // Tick set 2 while set 1 is still open
  await p.mouse.click(chk1Box.x + chk1Box.width / 2, chk1Box.y + chk1Box.height / 2);
  const afterY = await pos();
  assert.ok(Math.abs(afterY[0] - beforeY[0]) < 1, `Set 1 shifted by ${afterY[0] - beforeY[0]}px`);
  assert.ok(Math.abs(afterY[1] - beforeY[1]) < 1, `Set 2 shifted by ${afterY[1] - beforeY[1]}px`);

  // Stepper bar stays anchored below all 3 set rows (never jumps between set 1 and set 2)
  const belowAll = await hack.evaluate(el => {
    const set2 = el.querySelectorAll(".set")[2].getBoundingClientRect();
    const step = el.querySelector(".step-bar").getBoundingClientRect();
    return step.top >= set2.bottom - 1;
  });
  assert.ok(belowAll, "stepper bar must stay anchored below all set rows");

  // Rapid second tap (~100 ms later) at the same coordinates cannot write anything into set 1
  await p.waitForTimeout(100);
  await p.mouse.click(chk1Box.x + chk1Box.width / 2, chk1Box.y + chk1Box.height / 2);
  assert.equal(await hack.locator(".set").nth(0).locator('[data-f="weight"]').inputValue(), "");
  assert.equal(await hack.locator(".set").nth(0).locator('[data-f="reps"]').inputValue(), "");
});

check("first-session suggested weights and reps prefill into grey placeholders and seed steppers", async p => {
  await pick(p, 1, "push1");
  const inc = exercise(p, "Incline dumbbell press");
  assert.equal(await inc.locator(".set").nth(0).locator('[data-f="weight"]').getAttribute("placeholder"), "18");
  assert.equal(await inc.locator(".set").nth(0).locator('[data-f="reps"]').getAttribute("placeholder"), "10");
  // Single tap on ✓ logs 18 kg × 10 with zero typing
  await inc.locator(".set").nth(0).locator(".chk").click();
  assert.equal(await p.innerText("#volV"), "180 kg");

  const oh = exercise(p, "Overhead rope extension");
  assert.equal(await oh.locator(".set").nth(0).locator('[data-f="weight"]').getAttribute("placeholder"), "12.5");
  assert.equal(await oh.locator(".set").nth(0).locator('[data-f="reps"]').getAttribute("placeholder"), "15");

  await pick(p, 1, "pull1");
  const sa = exercise(p, "Single-arm cable pushdown");
  assert.equal(await sa.locator(".set").nth(0).locator('[data-f="weight"]').getAttribute("placeholder"), "7.5");
  assert.equal(await sa.locator(".set").nth(0).locator('[data-f="reps"]').getAttribute("placeholder"), "10");
  const rc = exercise(p, "Reverse crunch");
  assert.equal(await rc.locator(".set").nth(0).locator('[data-f="weight"]').getAttribute("placeholder"), "BW");
  assert.equal(await rc.locator(".set").nth(0).locator('[data-f="reps"]').getAttribute("placeholder"), "15");

  await pick(p, 1, "thu");
  const lp = exercise(p, "45-degree leg press");
  assert.equal(await lp.locator(".set").nth(0).locator('[data-f="weight"]').getAttribute("placeholder"), "50/side");
  assert.equal(await lp.locator(".set").nth(0).locator('[data-f="reps"]').getAttribute("placeholder"), "8");
});

test("rest-done flash triggers even when returning >10 s late and Wake Lock stays active across full workout", async t => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  t.after(() => context.close());
  const p = await context.newPage();
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  await p.clock.install({ time: new Date("2026-06-01T10:00:00Z") });
  await p.addInitScript(() => {
    window.__wl = { requests: 0, releases: 0, active: false };
    window.__vis = "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => window.__vis
    });
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: {
        request: () => {
          window.__wl.requests++;
          window.__wl.active = true;
          const listeners = [];
          return Promise.resolve({
            addEventListener: (ev, fn) => { if (ev === "release") listeners.push(fn); },
            release: () => {
              window.__wl.releases++;
              window.__wl.active = false;
              listeners.forEach(fn => fn());
              return Promise.resolve();
            }
          });
        }
      }
    });
  });

  await p.goto(url);
  await p.waitForFunction(() => window.__wl.requests >= 1 && window.__wl.active === true);
  assert.equal(await p.evaluate(() => window.__wl.active), true, "Wake Lock should activate for entire active workout before any rest timer");

  // Log set 1 (2-3 min rest target -> min 120s, max 180s), then background the app
  await row(p, 0).locator(".chk").click();
  await p.evaluate(() => { window.__vis = "hidden"; document.dispatchEvent(new Event("visibilitychange")); });
  await p.waitForFunction(() => window.__wl.active === false);

  // Advance 160 s (40 s past 120 s min rest — well past the old +10 s cutoff!) and return
  await p.clock.setFixedTime(new Date("2026-06-01T10:02:40Z"));
  await p.evaluate(() => { window.__vis = "visible"; document.dispatchEvent(new Event("visibilitychange")); });
  await p.waitForFunction(() => window.__wl.active === true && window.__wl.requests >= 2);
  assert.equal(await p.locator("body.rest-flash").count(), 1, "rest-done flash must fire even when returning >10s past min rest");
  assert.equal(await p.innerText("#restL"), "Rest · ready");

  // Advance past max rest (180 s): clear "Rest done · restart" label
  await p.clock.setFixedTime(new Date("2026-06-01T10:03:02Z"));
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  assert.equal(await p.innerText("#restL"), "Rest done · restart");
  assert.deepEqual(errors, []);
});

check("warm-up adds a dedicated extra row above working sets without reducing planned working sets", async p => {
  await pick(p, 1, "push1");
  assert.equal(await p.innerText("#setsV"), "0 / 18");
  const inc = exercise(p, "Incline dumbbell press");
  assert.equal(await inc.locator(".ex-badge").innerText(), "0 / 3");

  // Explicit + Warm-up inserts a W row above the 3 planned working sets
  await inc.locator('[data-act="addwu"]').click();
  assert.equal(await inc.locator(".set").count(), 4);
  assert.equal(await inc.locator(".set").nth(0).locator(".n").innerText(), "W");
  assert.equal(await inc.locator(".set").nth(1).locator(".n").innerText(), "1");
  assert.equal(await inc.locator(".ex-badge").innerText(), "0 / 3");
  assert.equal(await p.innerText("#setsV"), "0 / 18");

  // Tapping set number on Seated shoulder press (2 planned sets) to mark W preserves 2 planned working sets & 18 total
  const sp = exercise(p, "Seated shoulder press");
  assert.equal(await sp.locator(".ex-badge").innerText(), "0 / 2");
  await sp.locator(".set").nth(0).locator(".n").click();
  assert.equal(await sp.locator(".set").nth(0).locator(".n").innerText(), "W");
  assert.equal(await sp.locator(".set").count(), 3);
  assert.equal(await sp.locator(".ex-badge").innerText(), "0 / 2");
  assert.equal(await p.innerText("#setsV"), "0 / 18");

  // Cycling W -> D -> 1 cleans up the untouched replacement working row cleanly
  await sp.locator(".set").nth(0).locator(".n").click();
  assert.equal(await sp.locator(".set").nth(0).locator(".n").innerText(), "D");
  assert.equal(await sp.locator(".set").count(), 2);
  await sp.locator(".set").nth(0).locator(".n").click();
  assert.equal(await sp.locator(".set").nth(0).locator(".n").innerText(), "1");
  assert.equal(await sp.locator(".set").count(), 2);
});

check("auto-save yesterday's unfinished workout on a new day opens today immediately with Undo and Dismiss", async p => {
  await at(p, "2026-06-01T10:00:00Z");
  await pick(p, 1, "push1");
  await row(p, 0).locator(".chk").click();
  await row(p, 1).locator(".chk").click();

  // Open next day without having tapped Finish
  await at(p, "2026-06-02T09:00:00Z");
  await p.reload();
  assert.equal(await p.locator('[data-tab="workout"]').getAttribute("aria-current"), "page");
  assert.equal(await where(p), "1pull1");
  assert.match(await p.innerText("#autoSaveToast"), /Saved yesterday.*Push Day 1/);
  assert.equal((await read(p)).history.length, 1);
  assert.equal((await read(p)).history[0].totals.done, 2);

  // Dismiss button hides toast while keeping auto-saved History
  await p.click("#dismissAutoSave");
  assert.equal(await p.locator("#autoSaveToast").count(), 0);
  assert.equal((await read(p)).history.length, 1);
});

test("iPhone Safari polish: 16px selects/textareas, >=44px secondary tap targets, empty History copy, and storage.persist()", async t => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  t.after(() => context.close());
  const p = await context.newPage();
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await p.addInitScript(() => {
    window.__persistCalls = 0;
    Object.defineProperty(navigator, "storage", {
      configurable: true,
      value: { persist: () => { window.__persistCalls++; return Promise.resolve(true); } }
    });
  });

  await p.goto(url);
  assert.equal(await p.evaluate(() => window.__persistCalls), 1, "navigator.storage.persist() should be called once on startup");

  // Updated empty History copy reflects direct save on Finish
  await tab(p, "history");
  const emptyTxt = await p.innerText(".empty");
  assert.match(emptyTxt, /tap Finish to save it directly to History/i);

  // Create history on Push Day 1 so Week 2 has Copy last session + Repeat last chips alongside BW chips
  await tab(p, "workout");
  await pick(p, 1, "push1");
  const inc1 = exercise(p, "Incline dumbbell press");
  for (let i = 0; i < 3; i++) {
    await inc1.locator(".set").nth(i).locator('[data-f="reps"]').fill("12");
    await inc1.locator(".set").nth(i).locator('[data-f="weight"]').fill("18");
    await inc1.locator(".set").nth(i).locator(".chk").click();
  }
  await finish(p);
  await tab(p, "workout");
  await pick(p, 2, "push1");

  // Enable RIR to check .rir-sel font-size too
  await p.click("#settingsBtn");
  await p.locator('[data-act="pref"][data-k="showRir"]').click();
  await p.click('[data-act="closemodal"]');

  for (const vp of [{ width: 375, height: 812 }, { width: 390, height: 844 }, { width: 430, height: 932 }]) {
    await p.setViewportSize(vp);
    await tab(p, "workout");
    const wkCheck = await p.evaluate(() => {
      const fs = sel => getComputedStyle(document.querySelector(sel)).fontSize;
      const h = sel => document.querySelector(sel)?.getBoundingClientRect().height || 0;
      return {
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        weekFs: fs("#weekSel"),
        sessFs: fs("#sessSel"),
        rirFs: fs(".rir-sel"),
        copyH: h('[data-act="copylast"]'),
        repeatH: h('[data-act="repeatlast"]'),
        bwChipH: h('[data-act="setw"]'),
        addWuH: h('[data-act="addwu"]'),
        addSetH: h('[data-act="addset"]'),
        swapH: h('[data-act="openswap"]'),
        rmSetH: h('[data-act="rmset"]'),
        summaryH: h(".ex summary")
      };
    });
    assert.equal(wkCheck.overflow, false, `Workout overflow at ${vp.width}px`);
    assert.equal(wkCheck.weekFs, "16px");
    assert.equal(wkCheck.sessFs, "16px");
    assert.equal(wkCheck.rirFs, "16px");
    for (const [k, v] of Object.entries(wkCheck)) {
      if (k.endsWith("H")) assert.ok(v >= 44, `${k} = ${v} < 44 at ${vp.width}px`);
    }

    await tab(p, "meals");
    const mealCheck = await p.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      taFs: getComputedStyle(document.querySelector(".meal textarea")).fontSize,
      prevH: document.querySelector("#mealPrev").getBoundingClientRect().height,
      nextH: document.querySelector("#mealNext").getBoundingClientRect().height,
      bwSaveH: document.querySelector("#bwSaveBtn").getBoundingClientRect().height
    }));
    assert.equal(mealCheck.overflow, false, `Meals overflow at ${vp.width}px`);
    assert.equal(mealCheck.taFs, "16px");
    assert.ok(mealCheck.prevH >= 44 && mealCheck.nextH >= 44 && mealCheck.bwSaveH >= 44, `Meals button < 44 at ${vp.width}px`);
  }
  assert.deepEqual(errors, []);
});

test("v11 3D form mapping covers all 78 Plan 4 exercises and swaps with zero eager 3D network loads", async t => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  t.after(() => context.close());
  const p = await context.newPage();
  const requests = [];
  const errors = [];
  p.on("request", req => requests.push(req.url()));
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", m => { if (m.type() === "error") errors.push(m.text()); });

  await p.goto(url);

  // Lazy load guarantee: zero requests to form3d.js or jsDelivr before tapping Form
  assert.equal(requests.some(u => u.includes("form3d.js") || u.includes("jsdelivr.net")), false,
    "3D player and Three.js must not load on initial page open");

  // Every Plan 4 exercise + swap must map cleanly to a valid clipId with MIT shares in form3d.js
  const form3dSrc = fs.readFileSync(__dirname + "/form3d.js", "utf8");
  const swSrc = fs.readFileSync(__dirname + "/sw.js", "utf8");
  assert.match(swSrc, /CACHE\s*=\s*PREFIX\s*\+\s*"v12"/);
  assert.match(swSrc, /MEDIA_CACHE\s*=\s*PREFIX\s*\+\s*"3d-v2\.0\.0"/);
  assert.match(swSrc, /"\.\/form3d\.js"/);
  assert.match(swSrc, /talktofit-3d-exercises@v2\.0\.0\/data\//);
  assert.match(swSrc, /three@0\.188\.0\//);
  assert.match(form3dSrc, /Mustafa Cihat Aykaş/);
  assert.match(form3dSrc, /devteamdrew/);

  const summary = await p.evaluate(() => {
    const names = new Set();
    for (const s of DATA.S) {
      if (!s.exercises.some(e => e.sets > 0)) continue;
      for (const e of s.exercises) {
        if (e.sets <= 0) continue;
        names.add(e.name);
        for (const sw of (e.swaps || [])) names.add(sw);
      }
    }
    const map = window.FORM_CLIPS || {};
    const missing = [...names].filter(n => !map[n] || !map[n].id);
    const extra = Object.keys(map).filter(n => !names.has(n));
    const similar = Object.entries(map).filter(([, v]) => v.similar).map(([k]) => k);
    const clipIds = [...new Set(Object.values(map).map(v => v.id))];
    return { total: names.size, mapCount: Object.keys(map).length, missing, extra, similarCount: similar.length, clipIds };
  });

  assert.equal(summary.total, 78);
  assert.equal(summary.mapCount, 78);
  assert.deepEqual(summary.missing, []);
  assert.deepEqual(summary.extra, []);
  assert.equal(summary.similarCount, 14);
  for (const clipId of summary.clipIds) {
    assert.ok(form3dSrc.includes(`'${clipId}':`), `CLIP_SHARES missing ${clipId} in form3d.js`);
  }
  assert.deepEqual(errors, []);
});

test("v11 Form button renders >=44px on planned + swapped exercises, omitted on custom, and modal controls/cleanup work", async t => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  t.after(() => context.close());
  const p = await context.newPage();
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", m => { if (m.type() === "error") errors.push(m.text()); });

  // Serve deterministic mock form3d.js so player lifecycle, controls, and disposal are verified offline
  await p.route("**/form3d.js", route => route.fulfill({
    status: 200,
    contentType: "text/javascript; charset=utf-8",
    body: `
      window.__f3dLog = [];
      export function createFormPlayer(canvas, opts) {
        window.__f3dLog.push({ op: "create", hasCanvas: canvas instanceof HTMLCanvasElement, opts });
        const inst = {
          running: true,
          speed: 1,
          get playing() { return this.running; },
          async load(clipId) {
            window.__f3dLog.push({ op: "load", clipId });
            return true;
          },
          play() { this.running = true; window.__f3dLog.push({ op: "play" }); },
          pause() { this.running = false; window.__f3dLog.push({ op: "pause" }); },
          resetView() { window.__f3dLog.push({ op: "reset" }); },
          dispose() { this.running = false; window.__f3dLog.push({ op: "dispose" }); }
        };
        window.__f3dInst = inst;
        return inst;
      }
    `
  }));

  await p.goto(url);
  await pick(p, 1, "push1");

  // Planned exercise has >=44px Form button
  const incCard = exercise(p, "Incline dumbbell press");
  const formBtn = incCard.locator('[data-act="openform"]');
  assert.equal(await formBtn.count(), 1);
  const btnBox = await formBtn.boundingBox();
  assert.ok(btnBox.height >= 44 && btnBox.width >= 44, `Form button ${btnBox.width}x${btnBox.height} < 44px`);

  // Open Form modal on primary exercise (exact mapping -> no Similar badge, text form cues visible)
  await formBtn.click();
  await p.waitForSelector("#form3dCanvas");
  await p.waitForFunction(() => !document.getElementById("f3dPlay")?.disabled);

  assert.equal(await p.locator(".similar-pill").count(), 0);
  assert.match(await p.innerText("#modalTitle"), /Incline dumbbell press/);
  assert.match(await p.innerText(".form3d-cues"), /20–30° incline/);
  assert.equal(await p.locator("#form3dSpinner").isHidden(), true);

  // Test Play/Pause, 0.5x/1x speed toggle, and Reset view controls (>=44px)
  const ctrlHeights = await p.evaluate(() =>
    [...document.querySelectorAll("#form3dCtrls button")].map(b => b.getBoundingClientRect().height)
  );
  assert.ok(ctrlHeights.every(h => h >= 44), `Form modal control < 44px: ${ctrlHeights}`);

  assert.equal(await p.innerText("#f3dPlay"), "Pause");
  await p.click("#f3dPlay");
  assert.equal(await p.innerText("#f3dPlay"), "Play");
  await p.click("#f3dPlay");
  assert.equal(await p.innerText("#f3dPlay"), "Pause");

  assert.equal(await p.innerText("#f3dSpeed"), "1x");
  await p.click("#f3dSpeed");
  assert.equal(await p.innerText("#f3dSpeed"), "0.5x");
  assert.equal(await p.evaluate(() => window.__f3dInst.speed), 0.5);
  await p.click("#f3dSpeed");
  assert.equal(await p.innerText("#f3dSpeed"), "1x");

  await p.click("#f3dReset");

  // Close modal -> disposes WebGL player cleanly
  await p.click('[data-act="closemodal"]');
  assert.equal(await p.locator("#modalBackdrop").isHidden(), true);

  // Swap Incline dumbbell press -> Incline machine chest press (has no def.form, still gets its own Form button + clipId)
  await incCard.locator('[data-act="openswap"]').click();
  await incCard.locator('[data-act="doswap"][data-val="Incline machine chest press"]').click();
  const swappedCard = exercise(p, "Incline machine chest press");
  assert.equal(await swappedCard.locator('[data-act="openform"]').count(), 1);
  await swappedCard.locator('[data-act="openform"]').click();
  await p.waitForFunction(() => !document.getElementById("f3dPlay")?.disabled);
  assert.equal(await p.locator(".form3d-cues").count(), 0);
  await p.click('[data-act="closemodal"]');

  // Open a substitute/similar exercise ("Seated shoulder press") -> shows "Similar movement" badge
  await exercise(p, "Seated shoulder press").locator('[data-act="openform"]').click();
  await p.waitForFunction(() => !document.getElementById("f3dPlay")?.disabled);
  assert.equal(await p.innerText(".similar-pill"), "Similar movement");
  await p.click('[data-act="closemodal"]');

  // Custom unmapped exercise omits Form button
  await p.fill("#newEx", "My custom banded stretch");
  await p.click("#addExBtn");
  const customCard = exercise(p, "My custom banded stretch");
  assert.equal(await customCard.locator('[data-act="openform"]').count(), 0);

  const ops = await p.evaluate(() => window.__f3dLog);
  assert.deepEqual(ops.filter(x => x.op === "load").map(x => x.clipId), [
    "dumbbell-incline-bench-press",
    "incline-machine-chest-press",
    "selectorized-overhead-press-machine"
  ]);
  assert.equal(ops.filter(x => x.op === "dispose").length, 3);
  assert.ok(ops.some(x => x.op === "pause") && ops.some(x => x.op === "play") && ops.some(x => x.op === "reset"));
  assert.deepEqual(errors, []);
});

test("v11 Form modal offline fallback and zero horizontal overflow at 375/390/430px", async t => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  t.after(() => context.close());
  const p = await context.newPage();
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", m => { if (m.type() === "error") errors.push(m.text()); });

  await p.route("**/form3d.js", route => route.fulfill({
    status: 200,
    contentType: "text/javascript; charset=utf-8",
    body: `
      export function createFormPlayer() {
        return {
          load() { return Promise.reject(new Error("offline")); },
          dispose() {}
        };
      }
    `
  }));

  await p.goto(url);
  await pick(p, 1, "push1");

  // Open Form -> offline rejection shows clean fallback + keeps text cues with zero console/page errors
  await exercise(p, "Incline dumbbell press").locator('[data-act="openform"]').click();
  await p.waitForSelector("#form3dFallback:not([hidden])");
  assert.match(await p.innerText("#form3dFallback"), /3D form animation unavailable offline/i);
  assert.equal(await p.locator("#form3dStage").isHidden(), true);
  assert.match(await p.innerText(".form3d-cues"), /20–30° incline/);

  // Zero horizontal overflow at 375, 390, 430px with modal open and on Workout cards
  for (const vp of [{ width: 375, height: 812 }, { width: 390, height: 844 }, { width: 430, height: 932 }]) {
    await p.setViewportSize(vp);
    const modalOverflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(modalOverflow, false, `Form modal overflow at ${vp.width}px`);
  }
  await p.click('[data-act="closemodal"]');
  for (const vp of [{ width: 375, height: 812 }, { width: 390, height: 844 }, { width: 430, height: 932 }]) {
    await p.setViewportSize(vp);
    const cardCheck = await p.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      minBtnH: Math.min(...[...document.querySelectorAll(".form-btn")].map(b => b.getBoundingClientRect().height))
    }));
    assert.equal(cardCheck.overflow, false, `Workout overflow with Form buttons at ${vp.width}px`);
    assert.ok(cardCheck.minBtnH >= 44, `Form button height ${cardCheck.minBtnH} < 44 at ${vp.width}px`);
  }
  assert.deepEqual(errors, []);
});

test("v12 Lunch (2 options) and Dinner (3 options) whole-egg alternatives update ingredients, macros, totals, persistence, and exports", async t => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  t.after(() => context.close());
  const p = await context.newPage();
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", m => { if (m.type() === "error") errors.push(m.text()); });

  await p.addInitScript(() => {
    window.__copied = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: txt => { window.__copied.push(txt); return Promise.resolve(); } }
    });
  });

  await p.goto(url);
  await at(p, "2026-06-15T12:00:00Z");
  await p.reload();
  await tab(p, "meals");

  const totals = () => p.innerText("#macroTotals");
  const lunchItems = () => p.locator('[data-meal="lunch"] .items').innerText();
  const lunchMacros = () => p.locator('[data-meal="lunch"] .meal-macros').innerText();
  const dinnerItems = () => p.locator('[data-meal="dinner"] .items').innerText();
  const dinnerMacros = () => p.locator('[data-meal="dinner"] .meal-macros').innerText();

  // Default state: Lunch = Chicken & rice (670/44/83/17), Dinner = Eggs + whites (490/32/47/18), Daily = 2,025/131/239/59
  assert.equal(await p.locator('[data-meal="lunch"] [data-act="mealswap"]').count(), 2);
  assert.equal(await p.locator('[data-meal="dinner"] [data-act="mealswap"]').count(), 3);
  assert.equal(await p.locator('[data-meal="lunch"] [data-opt="chicken"]').getAttribute("aria-pressed"), "true");
  assert.equal(await p.locator('[data-meal="dinner"] [data-opt="eggs_whites"]').getAttribute("aria-pressed"), "true");
  assert.match(await lunchMacros(), /670 kcal[\s\S]*44 g P[\s\S]*83 g C[\s\S]*17 g F/);
  assert.match(await dinnerMacros(), /490 kcal[\s\S]*32 g P[\s\S]*47 g C[\s\S]*18 g F/);
  assert.match(await totals(), /0[\s\S]*\/ 2,025 kcal[\s\S]*0 g[\s\S]*\/ 131 g[\s\S]*0 g[\s\S]*\/ 239 g[\s\S]*0 g[\s\S]*\/ 59 g/);

  // Switch Dinner -> Whole eggs only (530/32/47/22 -> Daily 2,065/131/239/63)
  await p.locator('[data-meal="dinner"] [data-opt="whole_eggs"]').click();
  assert.equal(await p.locator('[data-meal="dinner"] [data-opt="whole_eggs"]').getAttribute("aria-pressed"), "true");
  assert.equal(await p.locator('[data-meal="dinner"] [data-opt="eggs_whites"]').getAttribute("aria-pressed"), "false");
  assert.match(await dinnerItems(), /4 whole eggs, light spray \/ non-stick pan \(no oil needed\)/);
  assert.match(await dinnerMacros(), /530 kcal[\s\S]*32 g P[\s\S]*47 g C[\s\S]*22 g F/);
  assert.match(await totals(), /0[\s\S]*\/ 2,065 kcal[\s\S]*0 g[\s\S]*\/ 131 g[\s\S]*0 g[\s\S]*\/ 239 g[\s\S]*0 g[\s\S]*\/ 63 g/);
  assert.match(await p.locator(".meal-prog .foot-note").innerText(), /non-stick spray/);

  // Switch Dinner -> Chicken & rice (520/39/45/19 -> Daily 2,055/138/237/60)
  await p.locator('[data-meal="dinner"] [data-opt="chicken"]').click();
  assert.equal(await p.locator('[data-meal="dinner"] [data-opt="chicken"]').getAttribute("aria-pressed"), "true");
  assert.match(await dinnerItems(), /105 g cooked chicken breast/);
  assert.match(await dinnerMacros(), /520 kcal[\s\S]*39 g P[\s\S]*45 g C[\s\S]*19 g F/);
  assert.match(await totals(), /0[\s\S]*\/ 2,055 kcal[\s\S]*0 g[\s\S]*\/ 138 g[\s\S]*0 g[\s\S]*\/ 237 g[\s\S]*0 g[\s\S]*\/ 60 g/);

  // Switch Dinner back -> Eggs + whites, then switch Lunch -> Whole eggs only (695/36/85/22 -> Daily 2,050/123/241/64)
  await p.locator('[data-meal="dinner"] [data-opt="eggs_whites"]').click();
  await p.locator('[data-meal="lunch"] [data-opt="whole_eggs"]').click();
  assert.equal(await p.locator('[data-meal="lunch"] [data-opt="whole_eggs"]').getAttribute("aria-pressed"), "true");
  assert.match(await lunchItems(), /120 g cooked rice, 4 whole eggs, 250 g vegetables \(200 g if McCain peas & carrots\), light spray \/ non-stick pan \(no oil needed\), 140 g peeled banana/);
  assert.match(await lunchMacros(), /695 kcal[\s\S]*36 g P[\s\S]*85 g C[\s\S]*22 g F/);
  assert.match(await totals(), /0[\s\S]*\/ 2,050 kcal[\s\S]*0 g[\s\S]*\/ 123 g[\s\S]*0 g[\s\S]*\/ 241 g[\s\S]*0 g[\s\S]*\/ 64 g/);

  // Switch BOTH Lunch and Dinner -> Whole eggs only (Daily 2,090/123/241/68)
  await p.locator('[data-meal="dinner"] [data-opt="whole_eggs"]').click();
  assert.match(await totals(), /0[\s\S]*\/ 2,090 kcal[\s\S]*0 g[\s\S]*\/ 123 g[\s\S]*0 g[\s\S]*\/ 241 g[\s\S]*0 g[\s\S]*\/ 68 g/);

  // Tick all 4 meals -> eaten totals match 2,090/123/241/68 and persist across reload
  await p.click("#mealAll");
  assert.match(await totals(), /2,090[\s\S]*\/ 2,090 kcal[\s\S]*123 g[\s\S]*\/ 123 g[\s\S]*241 g[\s\S]*\/ 241 g[\s\S]*68 g[\s\S]*\/ 68 g/);

  await p.reload();
  await tab(p, "meals");
  const savedDay = (await read(p)).mealsByDate["2026-06-15"];
  assert.equal(savedDay.lunch.option, "whole_eggs");
  assert.equal(savedDay.dinner.option, "whole_eggs");
  assert.equal(await p.locator('[data-meal="lunch"] [data-opt="whole_eggs"]').getAttribute("aria-pressed"), "true");
  assert.equal(await p.locator('[data-meal="dinner"] [data-opt="whole_eggs"]').getAttribute("aria-pressed"), "true");
  assert.match(await totals(), /2,090[\s\S]*\/ 2,090 kcal[\s\S]*123 g[\s\S]*\/ 123 g[\s\S]*241 g[\s\S]*\/ 241 g[\s\S]*68 g[\s\S]*\/ 68 g/);

  // Previous day stays independent on default options
  await p.click("#mealPrev");
  assert.equal(await p.locator('[data-meal="lunch"] [data-opt="chicken"]').getAttribute("aria-pressed"), "true");
  assert.equal(await p.locator('[data-meal="dinner"] [data-opt="eggs_whites"]').getAttribute("aria-pressed"), "true");
  assert.match(await totals(), /0[\s\S]*\/ 2,025 kcal/);
  await p.click("#mealNext");

  // Exported Summary text includes "(whole eggs only)" for BOTH Lunch and Dinner
  await tab(p, "summary");
  const summaryTxt = await p.innerText("#logPre");
  assert.match(summaryTxt, /- Lunch \(whole eggs only\): eaten/);
  assert.match(summaryTxt, /- Dinner \(whole eggs only\): eaten/);

  // Exported mealsDayText via History rest-day Copy button also includes "(whole eggs only)"
  await tab(p, "history");
  await p.locator('[data-act="copymeal"][data-d="2026-06-15"]').click();
  const copied = await p.evaluate(() => window.__copied[window.__copied.length - 1] || "");
  assert.match(copied, /- Lunch \(whole eggs only\): eaten/);
  assert.match(copied, /- Dinner \(whole eggs only\): eaten/);

  // Zero horizontal overflow and >=44px pills at 375px, 390px, and 430px
  await tab(p, "meals");
  for (const vp of [{ width: 375, height: 812 }, { width: 390, height: 844 }, { width: 430, height: 932 }]) {
    await p.setViewportSize(vp);
    const checkVp = await p.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      heights: [...document.querySelectorAll('[data-act="mealswap"]')].map(b => b.getBoundingClientRect().height)
    }));
    assert.equal(checkVp.overflow, false, `Meals overflow at ${vp.width}px`);
    assert.equal(checkVp.heights.length, 5);
    assert.ok(checkVp.heights.every(h => h >= 44), `Meal option button < 44px at ${vp.width}px: ${checkVp.heights}`);
  }

  assert.deepEqual(errors, []);
});

test("v12 backward compatibility maps legacy swapped:true to chicken and swapped:false/unset to default, including backup restore", async t => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  t.after(() => context.close());
  const p = await context.newPage();
  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", m => { if (m.type() === "error") errors.push(m.text()); });

  await p.goto(url);
  await at(p, "2026-06-16T12:00:00Z");
  await p.reload();
  await tab(p, "meals");

  // Seed legacy localStorage state (swapped: true on 2026-06-16, swapped: false on 2026-06-15)
  await p.evaluate(k => {
    const cur = JSON.parse(localStorage.getItem(k));
    cur.mealsByDate = {
      "2026-06-16": { dinner: { eaten: true, note: "crispy", swapped: true } },
      "2026-06-15": { dinner: { eaten: true, note: "", swapped: false } }
    };
    localStorage.setItem(k, JSON.stringify(cur));
  }, key);

  await p.reload();
  await tab(p, "meals");

  // 2026-06-16: legacy swapped:true -> Dinner Chicken & rice active (520 kcal, 39 g P)
  assert.equal(await p.locator('[data-meal="dinner"] [data-opt="chicken"]').getAttribute("aria-pressed"), "true");
  assert.match(await p.locator('[data-meal="dinner"] .meal-macros').innerText(), /520 kcal[\s\S]*39 g P[\s\S]*45 g C[\s\S]*19 g F/);
  assert.match(await p.innerText("#macroTotals"), /520[\s\S]*\/ 2,055 kcal[\s\S]*39 g[\s\S]*\/ 138 g/);

  // Summary log still formats legacy swapped:true as "(chicken & rice swap)"
  await tab(p, "summary");
  assert.match(await p.innerText("#logPre"), /- Dinner \(chicken & rice swap\): eaten — crispy/);

  // 2026-06-15: legacy swapped:false -> Dinner Eggs + whites active (490 kcal, 32 g P)
  await tab(p, "meals");
  await p.click("#mealPrev");
  assert.equal(await p.locator('[data-meal="dinner"] [data-opt="eggs_whites"]').getAttribute("aria-pressed"), "true");
  assert.match(await p.locator('[data-meal="dinner"] .meal-macros').innerText(), /490 kcal[\s\S]*32 g P[\s\S]*47 g C[\s\S]*18 g F/);
  assert.match(await p.innerText("#macroTotals"), /490[\s\S]*\/ 2,025 kcal/);

  // Backup import accepts both legacy swapped:true and new option:"whole_eggs"
  const backupJson = await p.evaluate(k => {
    const d = JSON.parse(localStorage.getItem(k));
    d.mealsByDate["2026-06-16"].lunch = { eaten: true, note: "", option: "whole_eggs" };
    return JSON.stringify(d);
  }, key);
  await tab(p, "history");
  await p.setInputFiles("#importFile", { name: "backup.json", mimeType: "application/json", buffer: Buffer.from(backupJson) });
  await p.click("#importYes");
  await tab(p, "meals");
  await p.click("#mealToday");
  assert.equal(await p.locator('[data-meal="lunch"] [data-opt="whole_eggs"]').getAttribute("aria-pressed"), "true");
  assert.equal(await p.locator('[data-meal="dinner"] [data-opt="chicken"]').getAttribute("aria-pressed"), "true");
  assert.match(await p.innerText("#macroTotals"), /1,215[\s\S]*\/ 2,080 kcal/);

  assert.deepEqual(errors, []);
});


