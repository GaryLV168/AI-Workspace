const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const root=path.resolve(__dirname,'..');

async function test() {
  const browser=await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH||undefined});
  try {
    const page=await browser.newPage();
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url())});
    for (const source of ['public/index.html','index.html']) {
      await page.goto(pathToFileURL(path.join(root,source)).href);
      await page.waitForSelector('#main .results');
      assert.deepEqual(await page.locator('.ribbon').allTextContents(), ['工作总览','项目推进','资料管理','成果复盘']);
      for(const [width,height] of [[390,844],[1280,720],[1366,768],[1920,1080],[1440,900]]){
        await page.setViewportSize({width,height});
        await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
        const bounds=await page.evaluate(()=>({
          right:document.documentElement.scrollWidth,
          bottom:document.querySelector('#main').getBoundingClientRect().bottom
        }));
        assert.ok(bounds.right<=width+1,source+' horizontal scroll at '+width);
        if(width>=1280)assert.ok(bounds.bottom<=height,source+' panels exceed screen at '+width);
        if(width===390){
          for(const id of ['projects','files','results','overview']){
            await page.locator('.jump a[href="#'+id+'"]').click();
            const box=await page.locator('#'+id+' .ribbon').boundingBox();
            assert.ok(box.y>=45&&box.y<height,source+' jump '+id);
          }
        }
      }
      if(process.argv.includes('--capture')&&source==='index.html'){
        fs.mkdirSync(path.join(root,'docs'),{recursive:true});
        await page.screenshot({path:path.join(root,'docs/dashboard.png')});
      }
      const click=name=>page.locator('[data-action="'+name+'"]:visible').first().click();
      const before=await page.locator('.files .metric b').first().textContent();
      await click('focus:1');
      assert.notEqual(await page.locator('.files .metric b').first().textContent(),before);
      const rate=await page.locator('.projects .pct em').first().textContent();
      await page.locator('.overview input[type=checkbox]:not(:checked)').first().click();
      assert.notEqual(await page.locator('.projects .pct em').first().textContent(),rate);
      for(const key of ['pt:1','pt:2','pt:3','pt:0','ft:1','ft:2','ft:3','ft:0','calendar','close','search','close','list:wNotes','close','exitDemo'])await click(key);
      assert.equal(await page.locator('.files .metric b').first().textContent(),before);
      console.log('OK',source);
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
