import sys,json
from playwright.sync_api import sync_playwright
W=int(sys.argv[1]);H=int(sys.argv[2]);pages=sys.argv[3].split(',');th=sys.argv[4] if len(sys.argv)>4 else 'light';lang=sys.argv[5] if len(sys.argv)>5 else 'ar'
SEED=open('/home/claude/lifeos/tests/seed.js').read()
with sync_playwright() as p:
    b=p.chromium.launch();c=b.new_context(viewport={'width':W,'height':H},timezone_id='Europe/Istanbul',color_scheme=th,has_touch=W<700)
    g=c.new_page();er=[];g.on('pageerror',lambda e:er.append(str(e)));g.on('console',lambda m:er.append(m.text) if m.type=='error' else None)
    g.goto('http://localhost:8123/');g.wait_for_selector('.pg');g.evaluate(SEED);g.evaluate(f"LifeOS.S.setCfg({{lang:'{lang}'}})")
    for q in pages:
        g.evaluate(f"LifeOS.R.go('{q}')");g.wait_for_timeout(350)
        o=g.evaluate("()=>{const m=document.querySelector('#main');return [m.scrollWidth-m.clientWidth,document.documentElement.scrollWidth-innerWidth]}")
        if max(o)>0: print('OVERFLOW',q,o)
        g.screenshot(path=f'/tmp/{q}-{W}-{th}.png')
    print('errors',er);b.close()
