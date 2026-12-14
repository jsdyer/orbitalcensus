"""Exercise the actual catalogue at a project subpath; no upstream browser requests."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import json
from datetime import datetime,timedelta
import tempfile
import threading
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def main():
    screenshots=ROOT/'browser-checks';screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT/'dist',Path(temporary)/'example-tool')
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=temporary));threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"));page=browser.new_page(viewport={'width':1440,'height':1050});errors=[]
                page.on('pageerror',lambda error:errors.append(str(error)))
                page.goto(f'http://127.0.0.1:{server.server_port}/example-tool/')
                page.locator('#rows tr').first.wait_for(timeout=30000)
                assert page.locator('#rows tr').count()>0
                page.select_option('#radio-object','48274')
                assert page.locator('#radio-pass').get_attribute('href').endswith('/satpasses/?norad=48274')
                assert page.locator('#radio-clip').get_attribute('src').endswith('15616373.mp3')
                assert page.locator('#radio-image img').count()==0
                page.locator('#radio-plot summary').click()
                page.wait_for_function("document.querySelector('#radio-image img')?.naturalWidth>0")
                page.locator('#radio-plot summary').click()
                for first,launch in [('ISS','1998-067'),('RADARSAT-1','2007-061'),('Hubble','2021-130'),('Alouette I','1965-098')]:
                    page.locator(f'[data-first="{first}"]').click()
                    assert launch in page.locator('#group-output').inner_text()
                page.locator('#launch-a').fill('Alouette')
                page.locator('#launch-b').fill('')
                assert not page.locator('#group-output').inner_text()
                page.locator('#group-submit').click()
                page.locator('.launch-options button').filter(has_text='1962-049').click()
                assert 'Browse 1962-049' in page.locator('#group-output').inner_text()
                page.locator('#query').fill('25544')
                assert page.locator('#rows tr').count()==1
                page.locator('.object-name').click()
                assert 'ISS' in page.locator('#object-title').inner_text()
                assert 'CATNR=25544' in page.locator('#official').get_attribute('href')
                with page.expect_download() as download:
                    page.locator('#save').click()
                assert download.value.suggested_filename.endswith('.json')
                saved=Path(temporary)/'receipt.json';download.value.save_as(saved)
                capture=json.loads(saved.read_text());assert len(capture['rows'])>1000
                # Independent expectations from the saved source, including differently named companions.
                fields=capture['fields']
                members=[[r for r in capture['rows'] if r[fields.index('OBJECT_ID')][:8]==launch]
                         for launch in ['1962-049','1965-098']]
                base=f'http://127.0.0.1:{server.server_port}/example-tool/'
                page.goto(base+'?launch=424&with=1965-098B')
                page.get_by_role('button',name='Browse 1965-098').wait_for(timeout=30000)
                comparison=page.locator('#group-output')
                assert comparison.locator('tr').nth(1).locator('td').all_text_contents()==[str(len(g)) for g in members]
                assert comparison.locator('tr').nth(2).locator('td').all_text_contents()==[str(sum(r[3]=='PAY' for r in g)) for g in members]
                assert 'launch=1962-049&with=1965-098' in comparison.get_by_role('link').get_attribute('href')
                comparison.get_by_role('button',name='Browse 1965-098').click()
                assert page.locator('#rows tr').count()==len(members[1])
                page.get_by_role('button',name='EXPLORER 31 (ISIS-X)').click()
                page.locator('#detail-launch').click()
                assert page.locator('#launch-a').input_value()=='1965-098'
                assert page.locator('#group-output thead th').count()==2
                page.locator('#launch-b').fill('1965-098A')
                page.locator('#group-submit').click()
                assert 'same launch' in page.locator('#group-status').inner_text()
                assert not comparison.inner_text()
                page.locator('#launch-b').fill('')
                page.locator('#launch-a').fill('1800-998')
                page.locator('#group-submit').click()
                assert 'No matching' in page.locator('#group-status').inner_text()
                with browser.new_context(java_script_enabled=False,viewport={'width':390,'height':844}) as context:
                    plain=context.new_page()
                    plain.goto(base+'launch-groups/alouette/')
                    assert plain.locator('h1').inner_text()=='The Alouette launch groups'
                    assert plain.get_by_text('EXPLORER 31 (ISIS-X) (1806)',exact=True).is_visible()
                    assert plain.locator('section tbody tr').count()==sum(map(len,members))
                    assert plain.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                capture['capturedAt']=(datetime.fromisoformat(capture['capturedAt'].replace('Z','+00:00'))-timedelta(days=2)).isoformat().replace('+00:00','Z')
                capture['sourceUpdatedAt']=(datetime.fromisoformat(capture['sourceUpdatedAt'].replace('Z','+00:00'))-timedelta(days=2)).isoformat().replace('+00:00','Z')
                capture['rows'][0][1]='TEST PRIOR OBJECT NAME'
                saved.write_text(json.dumps(capture))
                page.locator('#import').set_input_files(str(saved))
                page.get_by_text('Imported locally into this tab.',exact=False).wait_for()
                page.locator('#capture').select_option(index=0)
                page.locator('#compare').click()
                page.locator('.change-summary').wait_for()
                assert 'Changed' in page.locator('.change-summary').inner_text()
                page.locator('#query').fill('<img src=x onerror=alert(1)>')
                assert page.locator('#rows tr').count()==0
                assert page.locator('img').count()==0
                page.locator('#reset').click();page.get_by_role('button',name='Canadian objects',exact=True).click()
                assert page.locator('#owner').input_value()=='CA'
                assert page.locator('#rows tr').count()>0
                page.locator('#reset').click();page.locator('#next').click()
                assert 'Page 2' in page.locator('#page-label').inner_text()
                page.screenshot(path=str(screenshots/'desktop.png'),full_page=True)
                page.set_viewport_size({'width':390,'height':844})
                page.locator('[data-first="Hubble"]').click()
                assert page.locator('#group-output .table-wrap').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), 'Mobile page overflows'
                page.screenshot(path=str(screenshots/'mobile.png'),full_page=True)
                page.click('#period-tab')
                page.wait_for_selector('#clock-hours')
                assert page.locator('#catalogue').is_hidden()
                assert 'orbit' in page.inner_text('#laps-a')
                page.click('[data-pair=canada]')
                assert page.input_value('#a-owner')=='CA'
                assert page.input_value('#b-owner')==''
                page.fill('#clock-hours','12')
                page.dispatch_event('#clock-hours','input')
                link=page.get_attribute('#period-share','href')
                assert 'a-owner=CA' in link and 'hours=12' in link
                page.click('#catalogue-tab')
                assert 'Page 2' in page.inner_text('#page-label')
                page.click('#period-tab')
                assert page.input_value('#a-owner')=='CA'
                page.goto(base+link)
                page.wait_for_selector('#clock-hours')
                assert page.input_value('#a-owner')=='CA'
                assert page.input_value('#clock-hours')=='12'
                assert not page.locator('#rows tr').count()
                page.click('#clock-play')
                page.get_by_role('button',name='Pause',exact=True).click()
                page.click('#clock-reset')
                assert page.input_value('#clock-hours')=='8'
                with page.expect_download() as download:
                    page.click('#period-export')
                assert 'USSPACECOM' in download.value.path().read_text()
                page.select_option('#a-from',index=3)
                page.select_option('#a-to',index=1)
                assert 'No matching objects' in page.inner_text('#laps-a')
                page.click('[data-pair=day]')
                assert page.input_value('#b-duration')=='4'
                unfiltered=page.inner_text('#period-base')
                page.locator('.bin button').first.click()
                assert page.input_value('#b-duration')=='0'
                assert page.inner_text('#period-base')==unfiltered
                page.click('#all-periods')
                assert page.input_value('#b-duration')==''
                page.click('[data-pair=shuffle]')
                assert not page.locator('#period-export').is_disabled()
                page.click('[data-pair=canada]')
                for width in [320,390,880,1280]:
                    page.set_viewport_size({'width':width,'height':920})
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), width
                    if width in [390,1280]:
                        page.screenshot(path=str(screenshots/f'orbits-{width}.png'),full_page=True)
                assert 'Canada' in page.inner_text('#summary-a')
                assert 'Worldwide' in page.inner_text('#summary-b')
                assert 'per orbit' in page.inner_text('#about-a')
                page.click('#named-mode')
                page.wait_for_selector('#object-picker')
                assert 'International Space Station' in page.inner_text('#summary-a')
                assert 'NIMIQ 2' in page.inner_text('#summary-b')
                assert page.locator('#period-export').is_hidden()
                assert page.locator('#group-distribution').is_hidden()
                assert 'CelesTrak' in page.inner_text('#period-status')
                for width in [320,390,880,1280]:
                    page.set_viewport_size({'width':width,'height':920})
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), width
                    if width in [390,1280]:
                        page.screenshot(path=str(screenshots/f'named-{width}.png'),full_page=True)
                page.click('#objects-next')
                assert page.inner_text('#match-count').startswith('6–10')
                page.click('#objects-prev')
                page.fill('#object-search','unknown-test-123456789')
                assert 'No match' in page.inner_text('#match-count')
                page.fill('#object-search','Hubble')
                page.locator('.match-row button').first.click()
                assert 'Hubble' in page.inner_text('#summary-a')
                page.fill('#object-search','424')
                page.locator('.match-row button').nth(1).click()
                assert 'ALOUETTE' in page.inner_text('#summary-b')
                named=page.get_attribute('#period-share','href')
                assert 'objectA=20580' in named and 'objectB=424' in named
                assert 'a-owner' not in named and 'Hubble' not in named
                page.click('#catalogue-tab')
                page.click('#period-tab')
                assert 'CelesTrak' in page.inner_text('#edition-credit')
                page.click('#groups-mode')
                assert page.input_value('#a-owner')=='CA'
                assert page.locator('#period-export').is_visible()
                page.goto(base+named)
                page.wait_for_selector('#object-picker')
                assert 'Hubble' in page.inner_text('#summary-a')
                assert 'ALOUETTE' in page.inner_text('#summary-b')
                page.click('[data-objects="32382,27632"]')
                assert 'RADARSAT-2' in page.inner_text('#summary-a')
                page.goto(base+named.replace('20580','999999999'))
                page.wait_for_selector('#object-picker')
                assert 'Unavailable' in page.inner_text('#laps-a')
                assert page.locator('#pointer-a').is_hidden()
                assert not errors,errors
                browser.close()
            print('Browser passed: real snapshot, search/detail, export, safe text, launch comparison, share links, crawlable study, custom owner, pagination and mobile layout')
        finally:server.shutdown()
if __name__=='__main__':main()
