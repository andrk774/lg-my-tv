const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  // Synthetic media state: no external video, audio or private library is loaded.
  await page.addInitScript(()=>{
   localStorage.setItem('items',JSON.stringify([{name:'Own video',url:'https://media.test/own',kind:'Видео',favorite:true},{name:'Live',url:'https://media.test/live',kind:'IPTV'}]));
   const proto=HTMLMediaElement.prototype;
   Object.defineProperty(proto,'duration',{configurable:true,get(){return this.src.includes('live')?Infinity:600;}});
   Object.defineProperty(proto,'currentTime',{configurable:true,get(){return this._time||0;},set(v){this._time=v;}});
   Object.defineProperty(proto,'audioTracks',{configurable:true,get(){return this._audio||(this._audio=[{label:'One',enabled:true},{language:'ru',enabled:false}]);}});
   Object.defineProperty(proto,'textTracks',{configurable:true,get(){return this._text||(this._text=[{language:'ru',mode:'disabled'}]);}});
   proto.play=function(){this._playing=true;return Promise.resolve();};proto.pause=function(){this._playing=false;this.dispatchEvent(new Event('pause'));};proto.load=function(){};
  });
  await page.route('https://media.test/**',r=>r.abort());
  await page.goto(pathToFileURL(path.resolve(__dirname,'../lg-home/index.html')).href);
  const btn=n=>page.getByRole('button',{name:n,exact:true});
  await btn('Видео').click();await btn('★ Own video').click();
  await page.evaluate(()=>{const v=document.querySelector('video');v.dispatchEvent(new Event('loadedmetadata'));v.currentTime=123;v.dispatchEvent(new Event('pause'));});
  await page.getByLabel('Звуковая дорожка').selectOption('1');await page.getByLabel('Субтитры').selectOption('0');
  assert.deepEqual(await page.evaluate(()=>{const v=document.querySelector('video');return [v.audioTracks[0].enabled,v.audioTracks[1].enabled,v.textTracks[0].mode];}),[false,true,'showing']);
  await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'★ Own video');
  await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Видео');
  assert.match(await page.innerText('#continue-viewing'),/2:03/);
  await page.reload();await page.getByRole('button',{name:'Own video · 2:03',exact:true}).click();
  await page.evaluate(()=>document.querySelector('video').dispatchEvent(new Event('loadedmetadata')));
  assert.equal(await page.evaluate(()=>document.querySelector('video').currentTime),123);
  await page.evaluate(()=>document.querySelector('video').dispatchEvent(new Event('error')));assert.match(await page.innerText('#status'),/Не удалось воспроизвести/);
  await btn('Повторить').click();await page.evaluate(()=>document.querySelector('video').dispatchEvent(new Event('loadedmetadata')));
  assert.equal(await page.evaluate(()=>document.querySelector('video').currentTime),123);
  await btn('С начала').click();assert.equal(await page.evaluate(()=>document.querySelector('video').currentTime),0);
  await page.evaluate(()=>{const v=document.querySelector('video');v.currentTime=600;v.dispatchEvent(new Event('ended'));});
  await btn('С начала').click();
  await page.evaluate(()=>{const v=document.querySelector('video');v.currentTime=30;v.dispatchEvent(new Event('pause'));});
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('videoHistory.v1'))[0]?.position),30,'replayed completed video saves its new position');
  await page.evaluate(()=>{const v=document.querySelector('video');v.currentTime=600;v.dispatchEvent(new Event('ended'));});
  await page.keyboard.press('Escape');await page.keyboard.press('Escape');assert.equal(await page.locator('#continue-viewing').count(),0);
  await btn('IPTV').click();await btn('Live').click();
  await page.evaluate(()=>{const v=document.querySelector('video');v.currentTime=300;v.dispatchEvent(new Event('pause'));});
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('videoHistory.v1')).length),0);
  await page.evaluate(()=>{const v=document.querySelector('video');v._playing=true;Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(await page.evaluate(()=>document.querySelector('video')._playing),false);
  await page.keyboard.press('Escape');await page.keyboard.press('Escape');
  await page.evaluate(()=>localStorage.setItem('videoHistory.v1','{broken'));await page.reload();await btn('Видео').click();await btn('★ Own video').click();
  const quotaMessage=await page.evaluate(()=>{Storage.prototype.setItem=function(){throw Error('quota');};const v=document.querySelector('video');v.currentTime=20;v.dispatchEvent(new Event('pause'));return document.querySelector('#status').textContent;});
  assert.match(quotaMessage,/не сохранено/);
  assert.deepEqual(errors,[]);console.log('PASS: resume/reload, ended/live exclusion, Back focus, available tracks, retry, background pause, corrupt/quota storage. Media is simulated, not a TV test.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
