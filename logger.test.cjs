// Run locally with node --test logger.test.cjs. Each case gets a fresh device.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const { chromium } = require("playwright");

const key = "rahul_set_logger_v1";
let server, browser, url;
before(async () => {
  const types = {html:"text/html", js:"text/javascript", svg:"image/svg+xml", json:"application/json"};
  server = http.createServer((req, res) => {
    const name = req.url === "/" ? "index.html" : req.url.slice(1);
    if (!/^(index\.html|app\.js|sw\.js|manifest\.json|icon\.svg)$/.test(name)) {
      return res.writeHead(404).end();
    }
    res.setHeader("Content-Type", types[name.split(".").pop()]+"; charset=utf-8");
    res.end(fs.readFileSync(__dirname + "/" + name));
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  url = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
});
after(async () => { await browser?.close(); server?.close(); });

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
  for (const reps of ["", "-2", "2.5", "0"]) {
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
  for (let i=0; i<2; i++) {
    await tab(p,"summary");
    await p.click("#saveHist");
  }
  assert.equal((await read(p)).history.length,1);
  assert.equal((await read(p)).history[0].totals.volume,125);
});
check("BW sets and timed carries exclude body mass and seconds from kg volume", async p => {
  await p.selectOption("#sessSel","mon");
  await log(p,"4","");
  await log(p,"4","BW+2.5",1);
  assert.equal(await p.innerText("#volV"),"10 kg");
  await tab(p,"summary");
  assert.match(await p.innerText("#logPre"),/BW×4, BW\+2.5×4/);
  await tab(p,"workout");
  await p.selectOption("#sessSel","sat");
  await log(p,"30","20",-1);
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
  await log(p);
  await p.clock.setFixedTime(start+60000);
  await log(p,"8","50",1);
  await p.clock.setFixedTime(start+150000);
  await log(p,"8","50",2);
  await row(p,1).locator(".chk").click();
  assert.equal((await read(p)).books["1:tue"].exercises[0].sets[2].restBefore,150);
  await row(p,2).locator(".chk").click();
  assert.equal(await p.innerText("#restV"), "2:30");
  await row(p).locator(".chk").click();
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
  await p.click("#saveHist");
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
check("new day resets meals without moving an unfinished session or its meal notes",async p=>{
  await p.clock.setFixedTime(new Date("2026-02-10T12:00:00Z"));
  await tab(p,"meals");
  await p.locator(".mchk").first().click();
  await p.locator("textarea").first().fill("Extra oats");
  const day=Object.keys((await read(p)).mealsByDate)[0];
  await tab(p,"workout");
  await log(p);
  await p.clock.setFixedTime(new Date("2026-02-11T12:00:00Z"));
  await p.reload();
  await tab(p,"meals");
  assert.equal(await p.locator(".meal.done").count(),0);
  await tab(p,"summary");
  assert.match(await p.innerText("#logPre"), /Extra oats/);
  await p.click("#saveHist");
  const h=(await read(p)).history[0];
  assert.equal(h.dateKey,day);
  assert.equal(h.meals.breakfast.note,"Extra oats");
});
check("device export, clear, cancel, restore and reload retain custom sets and history",async p=>{
  await p.fill("#newEx","Extra press");
  await p.click("#addExBtn");
  await log(p,"10","12.5",-1);
  await p.click("#finishBtn");
  await p.click("#saveHist");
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
  for(const day of ["mon","tue","wed","thu","fri","sat"]){
    await p.selectOption("#sessSel",day);
    assert.ok(await p.locator(".ex").count()>=5);
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
  }
  for(const name of ["meals","summary","history"]){
    await tab(p,name);
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
  }
});
check("assistance never subtracts from volume and separate weeks keep independent drafts",async p=>{
  await p.selectOption("#sessSel","fri");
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
