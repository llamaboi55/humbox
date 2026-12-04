import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv=subprocess.Popen(['python3','-m','http.server','8796','-d','/home/claude/hb2'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
lab=json.load(open('wizlab.json'))
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture=/home/claude/build/t/wizmic.wav%noloop','--autoplay-policy=no-user-gesture-required'])
    pg=await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror',lambda e:errs.append('PAGEERR '+str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    await pg.goto('http://localhost:8796/'); await pg.wait_for_timeout(500)
    await pg.click('text=Get started')
    await pg.click('text=Allow microphone'); t0=time.time()
    async def at(s): 
      d=s-(time.time()-t0)
      if d>0: await pg.wait_for_timeout(int(d*1000))
    await at(3.2); print('auto gate (room noise -56 dB):', await pg.evaluate('Math.round(humbox.UI.gate)'))
    await at(4.3); await pg.click('[data-act=singgo]')
    await at(8.5); await pg.screenshot(path='w_sing.png')
    await at(12.3); print('singing samples:', await pg.evaluate('humbox.TS[8].length'), '| mic boost', await pg.evaluate('humbox.S.gain'), '| auto gate', await pg.evaluate('Math.round(humbox.UI.gate)'))
    if await pg.is_visible('[data-act=next]'): await pg.click('[data-act=next]')
    await pg.wait_for_timeout(200); await pg.screenshot(path='w_drumsq.png'); await pg.click('[data-act=next]')
    for name,t in [('kick',13.4),('snare',20.4),('hat',27.4)]:
      await at(t); await pg.click('[data-act=wtrain]'); await at(t+3); await pg.screenshot(path=f'w_{name}.png'); await at(t+6.4)
      print(name,'samples:', await pg.evaluate("humbox.TS[humbox.S.pads.findIndex(p=>p.slot==={'kick':'kick','snare':'snare','hat':'hhc'}['%s'])].length"%name), '| hint:', await pg.evaluate("document.getElementById('whint')?.textContent"))
      await pg.click('[data-act=next]')
    await pg.click('[data-act=finish]'); print('setup done:', await pg.evaluate('humbox.S.setup'), '| drums turned on:', await pg.evaluate('humbox.S.trigOn'))
    await pg.evaluate("humbox.S.bars='free'; humbox.S.countIn=false; humbox.S.metro=false")
    await at(34.3); await pg.click('#recBtn'); await at(51); await pg.click('#recBtn'); await pg.wait_for_timeout(300)
    r=await pg.evaluate("(()=>{const l=humbox.L.layers[0];return l?{trig:l.events.filter(e=>e.type==='trig').map(e=>[e.t,e.pad]),on:l.events.filter(e=>e.type==='on').length}:null})()")
    recStart=34.3+0.12  # approx
    trig=r['trig'] if r else []; ok=0; used=set()
    # align by best offset
    best=(0,0)
    for off in [x/100 for x in range(-30,31)]:
      c=0;u=set()
      for t,cl in lab:
        for i,(tt,pp) in enumerate(trig):
          if i in u: continue
          if abs(tt+recStart+off-t)<0.06: u.add(i); c+= (pp==cl); break
      if c>best[0]: best=(c,off)
    print('extra hits at (s, pad):',[(round(tt+recStart+best[1],2),pp) for i,(tt,pp) in enumerate(trig) if not any(abs(tt+recStart+best[1]-t)<0.06 for t,_ in lab)])
    print(f'live beatbox: {len(trig)} hits detected for {len(lab)} played, {best[0]} correct class | sung notes: {r["on"] if r else 0}')
    await pg.screenshot(path='w_after.png'); print('errors', errs[:6]); await b.close()
asyncio.run(main()); srv.kill()
