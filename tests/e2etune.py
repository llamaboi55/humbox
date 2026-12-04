import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv=subprocess.Popen(['python3','-m','http.server','8794','-d','/home/claude/hb2'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
GRID="(()=>{const l=humbox.L.layers[0],g=60/humbox.S.bpm/4;const on=l.events.filter(e=>e.type==='on');return {notes:on.length,ongrid:on.filter(e=>Math.abs(e.t/g-Math.round(e.t/g))<1e-6).length,raw:l.raw.filter(e=>e.type==='on').length,same:l.events===l.raw,bends:l.events.filter(e=>e.type==='bend').length,rawBends:l.raw.filter(e=>e.type==='bend').length}})()"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture=/home/claude/build/t/fakemic.wav%noloop','--autoplay-policy=no-user-gesture-required'])
    pg=await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror',lambda e:errs.append('PAGEERR '+str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    await pg.goto('http://localhost:8794/'); await pg.wait_for_timeout(400); await pg.click('text=Skip setup')
    print('switch default:', await pg.text_content('#tuneBtn'))
    await pg.evaluate("humbox.S.countIn=false; humbox.S.metro=false; humbox.S.bars=2; humbox.S.trigOn=false")
    t0=time.time(); await pg.click('#micBtn'); await pg.wait_for_timeout(9300-int((time.time()-t0)*1000))
    await pg.click('#recBtn'); await pg.wait_for_timeout(5900)
    print('ON :', await pg.evaluate(GRID))
    m_on=await pg.evaluate("Array.from(humbox.buildMidi()).join(',')")
    await pg.click('#tuneBtn'); await pg.wait_for_timeout(1200)
    print('OFF:', await pg.evaluate(GRID), '| label', await pg.text_content('#tuneBtn'))
    m_off=await pg.evaluate("Array.from(humbox.buildMidi()).join(',')")
    print('MIDI differs on vs off:', m_on!=m_off)
    await pg.click('#tuneBtn'); await pg.wait_for_timeout(1500)
    print('ON again:', await pg.evaluate(GRID))
    st=await pg.evaluate("(()=>{const ctx=humbox;return true})()")
    await pg.screenshot(path='t_tune.png', clip={'x':0,'y':640,'width':1180,'height':180})
    await pg.click('#setBtn'); await pg.wait_for_timeout(200); await pg.click('[data-tune="1"]'); await pg.wait_for_timeout(300)
    print('strength now', await pg.evaluate("humbox.S.tuneStrength"), 'after strong:', await pg.evaluate(GRID)); await pg.click('[data-act=close]')
    await pg.click('#playBtn'); await pg.wait_for_timeout(500)
    print('errors', errs[:6]); await b.close()
asyncio.run(main()); srv.kill()
