// File guide panel against a stand-in File Analyzer (analyzer/demo_fixture.py): no model, no real files.
// Checks: token refusal, linked files, decisions, suggestions with source and quote, help when unreachable,
// file content shown as text only (one sample holds HTML), and no horizontal overflow at 1280 and 400 px.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..'),mount='/worksurface-platform/';
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.mjs':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};
(async()=>{
  const server=http.createServer((req,res)=>{
    const raw=new URL(req.url,'http://localhost').pathname;
    if(!raw.startsWith(mount)){res.writeHead(404);return res.end()}
    let target=path.resolve(root,decodeURIComponent(raw.slice(mount.length))||'index.html');
    if(!target.startsWith(root+path.sep)||!fs.existsSync(target)){res.writeHead(404);return res.end()}
    if(fs.statSync(target).isDirectory())target=path.join(target,'index.html');
    res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fs.readFileSync(target));
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,base=origin+mount;
  const fx=spawn(process.env.PYTHON||'python3',[path.join(root,'analyzer/demo_fixture.py'),'--origin',origin],{stdio:['ignore','pipe','inherit']});
  const info=await new Promise((ok,bad)=>{let buf='';fx.stdout.on('data',d=>{buf+=d;if(buf.includes('\n'))ok(JSON.parse(buf.split('\n')[0]))});fx.on('exit',c=>bad(new Error('fixture exited '+c)))});
  let browser;
  try{
    browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
    for(const width of [1280,400]){
      const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
      await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin});
      const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
      const noOverflow=async(what)=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' '+what+' overflow');
      await page.goto(base+'guide/library/index.html');
      const fg=page.locator('[data-file-guide]');
      await fg.locator('[name=fg-token]').waitFor();
      // A wrong token is refused with a way to fix it.
      await fg.locator('[name=fg-url]').fill(info.url);await fg.locator('[name=fg-token]').fill('wrong');
      await fg.getByRole('button',{name:'Connect'}).click();
      await fg.getByText('The token was refused').waitFor();
      // The right token connects and lists the linked files.
      await fg.locator('[name=fg-token]').fill(info.token);await fg.getByRole('button',{name:'Connect'}).click();
      await fg.locator('[data-fg-status]',{hasText:/files read/}).waitFor();
      const row=n=>fg.locator('li[data-file]',{hasText:n});
      await fg.locator('[name=fg-project]').selectOption({label:'Buffalo Hotel (project)'});
      await row('hotel-brief.md').getByText('Candidate').waitFor();
      assert.match(await row('hotel-brief.md').textContent(),/Candidate/);
      assert.match(await row('bridge.txt').textContent(),/Outside/);
      // File content is text: the HTML sample shows as characters and never becomes an element.
      assert.match(await row('hotel-notes.md').textContent(),/<img src=x onerror/);
      assert.equal(await fg.locator('img').count(),0);
      await noOverflow('orbit');
      // A file holding a password is flagged, the password is not shown, and its facts are held back.
      assert.match(await row('hotel-wifi.md').locator('[data-fg-sensitive]').textContent(),/password or secret/);
      assert.ok(!(await row('hotel-wifi.md').textContent()).includes('not-a-real-one'));
      // Suggestions carry their source and quote; unrelated files offer nothing.
      await fg.locator('[name=fg-field]').fill('client');await fg.getByRole('button',{name:'Suggest'}).click();
      const sug=fg.locator('ol li');await sug.first().waitFor();
      const all=await sug.allTextContents();
      assert.ok(all.some(t=>t.includes('Buffalo Hotel')&&t.includes('from hotel-brief.md')&&t.includes('client: Buffalo Hotel')),all.join('|'));
      assert.ok(!all.some(t=>t.includes('Roads Office')));
      assert.ok(!all.some(t=>t.includes('Buffalo Hotel Wifi')),'sensitive file held back');
      assert.equal(await fg.locator('img').count(),0);
      await sug.filter({hasText:'Buffalo Hotel'}).getByRole('button',{name:'Copy'}).click();
      assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'Buffalo Hotel');
      // A rejected file stays out of suggestions until the decision is undone.
      await row('hotel-brief.md').getByRole('button',{name:'Reject'}).click();
      await row('hotel-brief.md').getByText('Rejected').waitFor();
      await fg.getByRole('button',{name:'Suggest'}).click();await page.waitForTimeout(300);
      assert.ok(!(await fg.locator('ol').textContent().catch(()=>'')).includes('Buffalo Hotel'));
      await row('hotel-brief.md').getByRole('button',{name:'Undo'}).click();
      await row('hotel-brief.md').getByText('Candidate').waitFor();
      // A file added here is analysed automatically: no button to press, the list updates by itself.
      await fg.locator('[name=fg-files]').setInputFiles({name:'arrival-'+width+'.md',mimeType:'text/markdown',buffer:Buffer.from('hotel rooms guests Hoima buffalo\nclient: Arrival Client '+width+'\n')});
      await fg.locator('[data-fg-uploads]').getByText('received as arrival-'+width+'.md').waitFor();
      await row('arrival-'+width+'.md').getByText('Candidate').waitFor({timeout:20000});
      assert.match(await row('arrival-'+width+'.md').textContent(),/Arrival Client/);
      // Every file read shows its summary in Recently read files, even one that matches no project.
      await fg.locator('[name=fg-files]').setInputFiles({name:'minutes-'+width+'.md',mimeType:'text/markdown',buffer:Buffer.from('board meeting minutes about rainfall '+width+'\n')});
      const rec=fg.locator('[data-fg-recent] li',{hasText:'minutes-'+width+'.md'});
      await rec.locator('[data-fg-summary]').waitFor({timeout:20000});
      assert.match(await rec.textContent(),/rainfall/);assert.match(await rec.textContent(),/Not linked to a project yet/);
      assert.match(await fg.locator('[data-fg-recent] li',{hasText:'hotel-brief.md'}).textContent(),/Linked to/);
      await noOverflow('upload');
      // Add a task; then a reload reconnects from this tab's memory.
      await fg.getByText('Add a project or task',{exact:true}).click();
      await fg.locator('[name=fg-pname]').fill('Bridge works '+width);await fg.locator('[name=fg-pdesc]').fill('bridge steel concrete beams');
      await fg.locator('[name=fg-pkind]').selectOption('task');await fg.getByRole('button',{name:'Add',exact:true}).click();
      await fg.locator('[name=fg-project]').filter({hasText:'Bridge works '+width+' (task)'}).waitFor();
      await row('bridge.txt').getByText('Candidate').waitFor();
      await page.reload();await fg.locator('[data-fg-status]',{hasText:/files read/}).waitFor();
      await fg.getByRole('button',{name:'Forget token'}).click();
      assert.equal(await page.evaluate(()=>sessionStorage.getItem('ws-file-guide')),null);
      // Unreachable: the panel says how to start the File guide for this page's own address.
      await fg.locator('[name=fg-url]').fill('http://127.0.0.1:9');await fg.locator('[name=fg-token]').fill('x');
      await fg.getByRole('button',{name:'Connect'}).click();
      await fg.getByText('Could not reach the File guide').waitFor();
      assert.match(await fg.locator('pre').textContent(),new RegExp('--origin '+origin.replace(/[.:]/g,'\\$&')));
      await noOverflow('help');
      // The working app's Library view carries the same panel.
      await page.goto(base+'index.html');
      await page.locator('#guxAll').click();await page.locator('[data-tab="library"]').click();
      const app=page.locator('#fileGuide [data-file-guide]');
      await page.locator('#libFiles').setInputFiles({name:'unsent-'+width+'.md',mimeType:'text/markdown',buffer:Buffer.from('nothing\n')});
      await page.getByText('Added to the library only, not summarised').first().waitFor();
      await app.locator('[name=fg-url]').fill(info.url);await app.locator('[name=fg-token]').fill(info.token);
      await app.getByRole('button',{name:'Connect'}).click();
      await app.locator('[data-fg-status]',{hasText:/files read/}).waitFor();
      await app.locator('[name=fg-project]').selectOption({label:'Buffalo Hotel (project)'});
      // The Library's own "Add local files" also sends the file to the File guide, which reads it at once.
      // Before connecting, the app says plainly that a Library file is not summarised.
      await page.locator('#libFiles').setInputFiles({name:'library-'+width+'.md',mimeType:'text/markdown',buffer:Buffer.from('hotel rooms guests buffalo\nclient: Library Client '+width+'\n')});
      await app.locator('li[data-file]',{hasText:'library-'+width+'.md'}).getByText('Candidate').waitFor({timeout:20000});
      await page.getByText('Added to the library and sent to the File guide').first().waitFor();
      assert.match(await page.locator('#libList').textContent(),new RegExp('library-'+width));   // still listed in the Library too
      await noOverflow('app library');
      assert.equal(await page.evaluate(()=>window.__xss),undefined);
      assert.deepEqual(errors,[]);
      if(process.env.FILE_GUIDE_SCREENSHOTS){await page.goto(base+'guide/library/index.html');await page.locator('#file-guide').scrollIntoViewIfNeeded();await page.locator('[data-file-guide]').locator('[name=fg-url]').fill(info.url);await page.locator('[name=fg-token]').fill(info.token);await page.getByRole('button',{name:'Connect'}).click();await page.locator('[data-fg-status]',{hasText:/files read/}).waitFor();await page.locator('#file-guide').screenshot({path:path.join(process.env.FILE_GUIDE_SCREENSHOTS,'file-guide-'+width+'.png')})}
      await ctx.close();
    }
    console.log('File guide browser test passed at 1280 and 400 px.');
  }finally{if(browser)await browser.close();fx.kill();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
