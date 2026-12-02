const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const context=await browser.newContext({viewport:{width:1920,height:1080}});
let page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
const url=pathToFileURL(path.resolve(__dirname,'../lg-home/index.html')).href;
const passed=[];function ok(name){passed.push(name);console.log('PASS '+name);}
const btn=name=>page.getByRole('button',{name,exact:true});
const setting=()=>btn('Настройки').click();
const order=()=>page.locator('#menu button span').allTextContents();
try{
await page.goto(url);assert.equal(await page.locator('#menu svg').count(),6);ok('six icons');
await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'IPTV');await page.keyboard.press('ArrowDown');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Сайты');ok('arrow navigation');
await setting();await btn('Позже').first().click();await btn('← Главная').click();assert.deepEqual((await order()).slice(0,2),['IPTV','Избранное']);await page.reload();assert.deepEqual((await order()).slice(0,2),['IPTV','Избранное']);ok('tile order persists after reload');
await setting();assert(await btn('Раньше').first().isDisabled());assert(await btn('Позже').last().isDisabled());ok('reordering boundaries');
await btn('Океан').click();await page.reload();assert(await page.locator('body').evaluate(e=>e.classList.contains('ocean')));ok('preset persists');
await setting();await page.getByLabel('Адрес обоев').fill('invalid');await btn('Применить ссылку').click();assert.match(await page.locator('#status').textContent(),/HTTP/);ok('invalid URL rejected');
await page.route('https://wall.test/**',route=>route.request().url().endsWith('bad.png')?route.fulfill({status:404,body:'missing'}):route.fulfill({path:path.resolve(__dirname,'../lg-home/icon.png'),contentType:'image/png'}));
await page.getByLabel('Адрес обоев').fill('https://wall.test/good.png');await btn('Применить ссылку').click();await page.waitForFunction(()=>document.body.classList.contains('photo-wall'));assert.match(await page.locator('#wallpaper').evaluate(e=>e.style.backgroundImage),/good.png/);ok('URL wallpaper applied');
await page.reload();await page.waitForFunction(()=>document.body.classList.contains('photo-wall'));ok('URL wallpaper persists');
await setting();await btn('Затемнение: изменить').click();await page.reload();await page.waitForFunction(()=>document.body.classList.contains('photo-wall'));assert.match(await page.locator('#wallpaper').evaluate(e=>e.style.backgroundImage),/0.6/);ok('dimming persists');
await setting();await page.getByLabel('Адрес обоев').fill('https://wall.test/bad.png');await btn('Применить ссылку').click();await page.waitForFunction(()=>document.getElementById('status').textContent.indexOf('Не удалось загрузить')>=0);assert.match(await page.locator('#wallpaper').evaluate(e=>e.style.backgroundImage),/good.png/);ok('failed image preserves prior wallpaper');
await page.getByLabel('Выбрать файл обоев').setInputFiles(path.resolve(__dirname,'../lg-home/icon.png'));await page.waitForFunction(()=>document.getElementById('wallpaper').style.backgroundImage.indexOf('data:image/jpeg')>=0);await page.reload();await page.waitForFunction(()=>document.getElementById('wallpaper').style.backgroundImage.indexOf('data:image/jpeg')>=0);ok('file wallpaper persists');
await setting();await btn('Закат').click();assert(await page.locator('body').evaluate(e=>e.classList.contains('photo-wall')));ok('preset selection preserves active photo');
await btn('Убрать свои обои').click();await page.reload();assert.equal(await page.locator('#wallpaper').evaluate(e=>e.style.backgroundImage),'');ok('wallpaper removal persists');
await setting();await page.getByLabel('Адрес обоев').focus();await page.keyboard.press('ArrowDown');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Применить ссылку');ok('remote leaves input without skipping');
await page.evaluate(()=>{localStorage.setItem('tileOrder','["bad"]');localStorage.setItem('wallpaperDim','999');});await page.reload();assert.equal((await order())[0],'Избранное');ok('corrupt settings recover');
await setting();for(var i=0;i<8;i++){await btn('Затемнение: изменить').click();var d=await page.evaluate(()=>JSON.parse(localStorage.getItem('wallpaperDim')));assert(d>=20&&d<=80);}ok('dimming stays within bounds');
await page.getByLabel('Выбрать файл обоев').setInputFiles({name:'broken.png',mimeType:'image/png',buffer:Buffer.from('broken')});await page.waitForFunction(()=>document.getElementById('status').textContent.indexOf('Формат изображения')>=0);ok('invalid image file handled');
await page.evaluate(()=>{Storage.prototype.setItem=function(){throw new Error('quota');};});await btn('Позже').first().click();assert.match(await page.locator('#status').textContent(),/Не удалось сохранить/);assert.match(await page.locator('.order-label').first().textContent(),/Избранное/);await btn('Затемнение: изменить').click();assert.match(await page.locator('#status').textContent(),/Не удалось сохранить/);ok('storage failure reported without reordering');
await page.reload();await setting();await btn('Позже').first().click();await btn('Космос').click();await page.close();page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(url);assert.equal((await order())[0],'IPTV');assert(await page.locator('body').evaluate(e=>e.classList.contains('space')));ok('settings survive close and reopen');
await page.screenshot({path:path.resolve(__dirname,'verified-home.png')});
assert.deepEqual(errors,[]);ok('no runtime exceptions');
console.log(JSON.stringify({passed:passed.length}));
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
