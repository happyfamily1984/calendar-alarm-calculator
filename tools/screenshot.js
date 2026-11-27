const {chromium} = require('playwright');
const fs = require('fs'), path = require('path');
// 사용법: node tools/screenshot.js <yahoo-json 폴더> app/src/main/assets/www(절대경로) <출력 폴더>
// <yahoo-json 폴더>에 y_1d.json, y_1mo.json (Yahoo chart API 응답)을 미리 curl로 받아둔다.
const S = process.argv[2], WWW = process.argv[3], OUT = process.argv[4];
(async () => {
  const b = await chromium.launch({args:['--allow-file-access-from-files']});
  const ctx = await b.newContext({viewport:{width:412,height:892}, deviceScaleFactor:2, timezoneId:'Asia/Seoul', locale:'ko-KR', isMobile:true, hasTouch:true});
  await ctx.route(/query1\.finance\.yahoo\.com/, r => {
    const u = new URL(r.request().url()); const f = path.join(S, 'y_' + u.searchParams.get('range') + '.json');
    r.fulfill({status:200, contentType:'application/json', headers:{'access-control-allow-origin':'*'}, body: fs.existsSync(f) ? fs.readFileSync(f) : '{}'});
  });
  const alarms = [
    {id:1,h:5,m:42,days:[1,0,0,0,0,0,1],label:'',on:true},
    {id:2,h:6,m:30,days:[0,1,1,1,1,1,0],label:'출근 준비',on:true},
    {id:3,h:7,m:0,days:[0,0,0,0,0,0,0],label:'소방설비산업기사 원서접수일',on:false},
    {id:4,h:21,m:0,days:[0,0,0,1,0,0,0],label:'기도회',on:true},
  ];
  let p;
  const mk=async()=>{p = await ctx.newPage();
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => console.log('LOG', m.text()));};
  await ctx.addInitScript(a => { localStorage.setItem('alarms', JSON.stringify(a)); localStorage.setItem('calcHist','[]'); }, alarms);
  const url = 'file://' + WWW + '/index.html';
  for (const [tab, fn] of [['cal'],['alarm'],['calc'],['fx'],['editor']]) {
    await mk(); await p.goto(url + '#' + (tab==='editor'?'alarm':tab)); await p.waitForTimeout(600);
    if (tab==='calc') for (const k of ['1','2','5','0','0','×','1','.','5','+','3','0','0']) await p.evaluate(k=>window.__app.calcKey(k), k);
    if (tab==='cal') await p.evaluate(()=>{ window.__app.goMonth(2026,9,9); });
    if (tab==='editor') { await p.evaluate(()=>window.__app.openEditor({id:2,h:6,m:30,days:[0,1,1,1,1,1,0],label:'출근 준비',on:true})); }
    await p.waitForTimeout(900);
    await p.screenshot({path: path.join(OUT, tab + '.png')});
  }
  await b.close();
})();
