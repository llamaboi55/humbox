import asyncio, subprocess, time, json
from playwright.async_api import async_playwright
srv=subprocess.Popen(['python3','-m','http.server','8795','-d','/home/claude/hb2'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture=/home/claude/build/t/songmic.wav%noloop','--autoplay-policy=no-user-gesture-required'])
    pg=await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror',lambda e:errs.append('PAGEERR '+str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    await pg.goto('http://localhost:8795/'); await pg.wait_for_timeout(500); await pg.click('text=Skip setup'); await pg.wait_for_timeout(200)
    print('defaults: mode', await pg.evaluate('humbox.S.bars'), '| drums on', await pg.evaluate('humbox.S.trigOn'), '| instrument', await pg.evaluate('humbox.S.inst'))
    await pg.screenshot(path='s2_empty.png')
    t0=time.time(); await pg.click('.bigrec')     # one tap: opens the mic and starts recording a song
    await pg.wait_for_timeout(4000); await pg.screenshot(path='s2_recording.png')
    print('room noise floor / auto gate:', await pg.evaluate('[Math.round(humbox.UI.nf),Math.round(humbox.UI.gate)]'))
    await pg.wait_for_timeout(int((15.8-(time.time()-t0))*1000)); await pg.click('#recBtn'); await pg.wait_for_timeout(700)
    r=await pg.evaluate("""(()=>{const l=humbox.L.layers[0];const n=l.raw.filter(e=>e.type==='on');const first=n.slice(0,12).map(e=>e.n);
      const durs=[];const on=new Map();for(const e of l.raw){if(e.type==='on')on.set(e.n,e.t);else if(e.type==='off'&&on.has(e.n)){durs.push(+(e.t-on.get(e.n)).toFixed(2));on.delete(e.n)}}
      return {rawNotes:n.length,firstPitches:first,firstDurations:durs.slice(0,11),tuned:l.events.filter(e=>e.type==='on').length,bpm:humbox.S.bpm,playing:humbox.L.playing,len:+l.len.toFixed(1)}})()""")
    print('song take:', json.dumps(r))
    print('toast:', await pg.text_content('#toast'))
    await pg.wait_for_timeout(1500); await pg.screenshot(path='s2_playback.png')
    await pg.click('#bandBtn'); await pg.click('[data-style=pop]'); await pg.click('[data-act=makeband]'); await pg.wait_for_timeout(2500)
    print('after band:', await pg.evaluate("humbox.L.layers.map(l=>l.name+(l.free?' (song)':'')+':'+l.events.length)"), '| playing', await pg.evaluate('humbox.L.playing'))
    await pg.click('[data-act=close]'); await pg.wait_for_timeout(1500); await pg.screenshot(path='s2_band.png')
    print('midi bytes', await pg.evaluate('humbox.buildMidi().length'))
    await pg.click('#tuneBtn'); await pg.wait_for_timeout(300); await pg.click('#tuneBtn')
    for w,h,n in [(820,1180,'ipad_portrait'),(1180,820,'ipad_land'),(390,844,'phone')]:
      await pg.set_viewport_size({'width':w,'height':h}); await pg.wait_for_timeout(400); await pg.screenshot(path=f's2_{n}.png',full_page=True); print(n,'scrollWidth',await pg.evaluate('document.documentElement.scrollWidth'))
    print('errors', errs[:6]); await b.close()
asyncio.run(main()); srv.kill()
