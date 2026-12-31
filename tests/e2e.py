# Browser tests: real clicks, real storage, simulated phone / claude.ai / Supabase back ends.
import json,re,sys,threading,http.server,time,zipfile,io,os,subprocess
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));U='http://localhost:8124/';SEED=open(ROOT+'/tests/seed.js').read();ok=[];bad=[]
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=ROOT+'/www',**k)
    def log_message(s,*a): pass
threading.Thread(target=http.server.ThreadingHTTPServer(('',8124),H).serve_forever,daemon=True).start()
def t(n,c,x=''):
    (ok if c else bad).append(n); print(('PASS ' if c else 'FAIL ')+n,'' if c else x)
CLAUDE='''(()=>{const DB=JSON.parse(localStorage.getItem('_mockdb')||'{}'),L=[];window.__db=DB;const snap=(k,v,p)=>({id:k,exists:true,data:()=>v,metadata:{fromCache:false,hasPendingWrites:!!p}});window.__remote=(k,v)=>{DB[k]=v;L.forEach(f=>f({docChanges:()=>[{type:'modified',doc:snap(k,v)}],metadata:{fromCache:false}}))};
const col={doc:k=>({set:async v=>{if(window.__off)throw{code:'unavailable'};DB[k]=JSON.parse(JSON.stringify(v));localStorage.setItem('_mockdb',JSON.stringify(DB))},delete:async()=>{delete DB[k];localStorage.setItem('_mockdb',JSON.stringify(DB))}}),onSnapshot:f=>{L.push(f);setTimeout(()=>f({docChanges:()=>Object.entries(DB).map(([k,v])=>({type:'added',doc:snap(k,v)})),metadata:{fromCache:false}}),50);return()=>{}}};
const sample=async(i)=>{window.__ai=i;return{text:window.__reply||'{"reply":"ok","changes":[]}'}};
window.claude={use:async n=>({db:{collection:p=>{if(p.split('/').length%2!==1)throw new TypeError('path');return col}},user:{id:async()=>'u_1'},assets:null,sample,downloads:{save:async f=>{window.__dl=f}}})[n]??null}})()'''
CAP='''(()=>{let P=[];window.__N={sched:()=>P,ch:[]};const pr=x=>Promise.resolve(x);window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>window.__plat||'android',Plugins:{LocalNotifications:{checkPermissions:()=>pr({display:'granted'}),requestPermissions:()=>pr({display:'granted'}),checkExactNotificationSetting:()=>pr({exact_alarm:'granted'}),getPending:()=>pr({notifications:P.map(n=>({id:n.id}))}),cancel:o=>{const s=new Set(o.notifications.map(n=>n.id));P=P.filter(n=>!s.has(n.id));return pr()},schedule:o=>{P.push(...o.notifications);return pr({})},createChannel:c=>{__N.ch.push(c);return pr()},registerActionTypes:()=>pr(),addListener:(n,f)=>{__N[n]=f;return pr({})}},App:{addListener:()=>{}},Filesystem:{writeFile:async o=>{__N.file=o;return{uri:'file://'+o.path}}},Share:{share:async o=>{__N.share=o}}}}})()'''
with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]
    def page(w=1280,h=900,init=None,now=None,**k):
        c=b.new_context(viewport={'width':w,'height':h},timezone_id='Europe/Istanbul',accept_downloads=True,service_workers='block',**k)
        c.route('**/config.js',lambda r:r.fulfill(content_type='text/javascript',body="export const SUPABASE_URL='';export const SUPABASE_ANON_KEY='';"))
        if init: c.add_init_script(init)
        g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); g.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'Failed to load' not in m.text and 'ERR_' not in m.text else None)
        if now: g.clock.install(time=now)
        g.goto(U); g.wait_for_selector('.pg'); return g
    NOW='2027-01-04T08:00:00+03:00'
    g=page(now=NOW); D=g.evaluate("LifeOS.C.ds(new Date())"); J=lambda s:g.evaluate(s)
    go=lambda q:(g.evaluate(f"LifeOS.R.go('{q}')"),g.wait_for_timeout(80))
    acts=lambda:J("LifeOS.S.st.acts")
    # create through the form
    g.click('#fab');g.fill('#f-title','محاضرة');g.fill('#f-start','09:00');g.fill('#f-end','10:30');t('مدة تُحسب من البداية والنهاية',g.input_value('#f-dur')=='90');g.click('[data-a=fmSave]');g.wait_for_timeout(200);t('إضافة نشاط',len(acts())==1 and acts()[0]['dur']==90)
    # conflict requires confirmation
    g.click('#fab');g.fill('#f-title','متعارض');g.fill('#f-start','10:00');g.wait_for_timeout(50);t('تحذير تعارض فوري','محاضرة' in g.inner_text('.live'));g.click('[data-a=fmSave]');g.wait_for_selector('dialog.sm');g.click('dialog.sm [data-r="0"]');g.wait_for_timeout(100);t('لا حفظ دون موافقة عند التعارض',len(acts())==1)
    g.click('[data-a=sugT]');g.wait_for_timeout(50);s=g.input_value('#f-start');g.click('[data-a=fmSave]');g.wait_for_timeout(200);a=acts();t('اقتراح أقرب وقت بلا تعارض',len(a)==2 and s>='10:40',s)
    g.reload();g.wait_for_selector('.pg');t('البيانات تبقى بعد إعادة الفتح',len(acts())==2)
    # quick add
    go('home');g.fill('#quick-q','اتصال بالبنك غدًا 5م 20 دقيقة');g.press('#quick-q','Enter');g.wait_for_timeout(150);q=[x for x in acts() if x['title']=='اتصال بالبنك'];t('إضافة سريعة بالعربية',q and q[0]['date']=='2027-01-05' and q[0]['start']=='17:00' and q[0]['dur']==20,q)
    # tick / undo
    go('tasks');g.click('.row .tick >> nth=0');g.wait_for_timeout(100);t('تسجيل الإنجاز',any(x['status']=='done' for x in acts()));g.click('.toast button >> nth=-1');g.wait_for_timeout(100);t('تراجع',not any(x['status']=='done' for x in acts()))
    # drag in the day view
    go('day');e=g.locator('.ev',has_text='محاضرة').first;e.scroll_into_view_if_needed();r=e.bounding_box();g.mouse.move(r['x']+80,r['y']+20);g.mouse.down();g.mouse.move(r['x']+80,r['y']+60,steps=4);g.mouse.move(r['x']+80,r['y']+20+1.15*240,steps=8);g.mouse.up();g.wait_for_timeout(300)
    if g.locator('dialog.sm').count(): g.click('dialog.sm [data-r="1"]');g.wait_for_timeout(200)
    m=[x for x in acts() if x['title']=='محاضرة'][0];t('سحب وإفلات يغيّر الوقت',m['start']=='13:00',m['start'])
    e=g.locator('.ev',has_text='محاضرة').first;e.scroll_into_view_if_needed();r=e.bounding_box();g.mouse.move(r['x']+80,r['y']+r['height']-4);g.mouse.down();g.mouse.move(r['x']+80,r['y']+r['height']-4-34.5,steps=6);g.mouse.up();g.wait_for_timeout(300)
    if g.locator('dialog.sm').count(): g.click('dialog.sm [data-r="1"]');g.wait_for_timeout(200)
    m=[x for x in acts() if x['title']=='محاضرة'][0];t('سحب الحافة يغيّر المدة',m['dur']==60,m['dur'])
    # recurring: edit from one date onward keeps history
    J(f"LifeOS.S.put('acts',{{id:'rr',title:'ورد',cat:'quran',date:'2026-12-28',start:'07:30',dur:20,status:'todo',prio:2,rem:[],rep:{{type:'daily',every:1}},ex:{{'2026-12-30':{{status:'done'}}}}}})")
    J("LifeOS.U.editAct(LifeOS.S.get('acts','rr'),'2027-01-04')");g.fill('#f-dur','40');g.click('[data-a=fmSave]');g.wait_for_selector('[data-r=next]');g.click('[data-r=next]');g.wait_for_timeout(200);L=[x for x in acts() if x['title']=='ورد'];old=[x for x in L if x['id']=='rr'][0];new=[x for x in L if x['id']!='rr'][0];t('تعديل المتكرر من تاريخ مع حفظ السجل',old['dur']==20 and old['rep']['until']=='2027-01-03' and old['ex']['2026-12-30']['status']=='done' and new['dur']==40 and new['date']=='2027-01-04')
    J("LifeOS.U.delOcc('"+new['id']+"','2027-01-06')");t('حذف موعد واحد من المتكرر',J("[LifeOS.U.list('2027-01-06'),LifeOS.U.list('2027-01-07')].map(l=>l.filter(o=>o.title=='ورد').length)")==[0,1])
    # hijri entry in the form
    g.click('#fab');g.fill('#f-title','موعد هجري');g.select_option('[data-k=date] [data-hj=d]','1');g.select_option('[data-k=date] [data-hj=m]','9');g.wait_for_timeout(50);v=g.input_value('#f-date');h=J(f"LifeOS.C.hijri('{v}',LifeOS.S.cfg)");t('إدخال تاريخ هجري',h=={'y':1448,'m':9,'d':1},h);g.click('[data-a=fmSave]');g.wait_for_timeout(200)
    # calendars
    go('month');g.click('[data-a=calSw][data-v=h]');g.wait_for_timeout(150);t('شهر هجري','رجب 1448' in g.inner_text('.nav h1'));g.click('[data-a=monN][data-n="1"]');g.wait_for_timeout(100);t('تنقل هجري','شعبان' in g.inner_text('.nav h1') and g.locator('.mc').count() in(29,30));go('year');t('سنة هجرية',g.locator('.yr section').count()==12);J("LifeOS.S.setCfg({cal:'g'})")
    # health
    go('health');g.click('[data-a=medNew][data-k=med]');g.fill('#f-name','دواء');g.fill('#f-dose','قرص');g.click('[data-a=fmSave]');g.wait_for_timeout(150);go('home');g.click('.hc .dose .tick');g.wait_for_timeout(100);t('تسجيل الجرعة بضغطة من الرئيسية',J(f"Object.values(LifeOS.S.st.logs['{D}'].e)[0].v")=='taken')
    g.locator('.hc [data-a=habAdd][data-id=fruit]').click();g.wait_for_selector('dialog');g.click('dialog [data-r="تمر"]');g.wait_for_timeout(100);t('تسجيل الفاكهة ونوعها',J(f"LifeOS.S.st.logs['{D}'].e['h:fruit'].kinds")==['تمر'])
    [ (g.locator('.hc [data-a=habAdd][data-id=water]').click(),g.wait_for_timeout(40)) for _ in range(2)];t('الماء',J(f"LifeOS.C.hv(LifeOS.S.st.logs,'{D}',{{id:'water'}})")==500)
    # habit target edit keeps history
    J("LifeOS.S.put('habits',{id:'hx',name:'قراءة',per:'day',tg:[{from:'2026-12-20',n:1}],times:[],step:1})");go('habits');g.click('[data-a=habOpen][data-id=hx] >> nth=0');g.fill('#f-n','3');g.click('[data-a=fmSave]');g.wait_for_timeout(100);t('سجل العادة يبقى عند تعديل الهدف',J("LifeOS.S.get('habits','hx').tg")==[{'from':'2026-12-20','n':1},{'from':D,'n':3}])
    # goals, plan, template, review, notes, category
    go('goals');g.click('[data-a=goalNew] >> nth=0');g.fill('#f-title','هدف');g.click('[data-a=liAdd]');g.keyboard.type('مرحلة 1');g.click('[data-a=fmSave]');g.wait_for_timeout(100);g.check('[data-ms]');g.wait_for_timeout(100);t('نسبة الهدف من مراحله',J("LifeOS.C.goalPct(LifeOS.S.st.goals[0],LifeOS.S.st.acts)")==100)
    go('plan');g.click('[data-a=planG] >> nth=0');g.fill('#f-title','هدف شهري');g.fill('#f-w0','جزء أول');g.click('[data-a=fmSave]');g.wait_for_timeout(100);n0=len(acts());g.click('[data-a=planD]');g.wait_for_selector('[data-a=pApply]');nc=g.locator('dialog .warnc,dialog .badc').count();g.click('[data-a=pApply]');g.wait_for_timeout(200);t('توزيع الهدف الشهري على الأيام بلا تعارض',len(acts())-n0>=10 and nc==0,(len(acts())-n0,nc))
    go('tpl');g.click('[data-a=useTplF][data-id=t-study]');g.fill('#f-a','2027-02-07');g.wait_for_timeout(60);g.fill('#f-b','2027-02-07');g.click('[data-a=fmSave]');g.wait_for_selector('[data-a=pApply]');g.click('[data-a=pApply]');g.wait_for_timeout(200);t('تطبيق قالب',len(J("LifeOS.U.list('2027-02-07')"))>=4)
    go('review');g.fill('#rv-t','يوم جيد');g.click('[data-a=rvSave]');g.wait_for_timeout(100);t('مراجعة اليوم',J(f"LifeOS.S.get('reviews','{D}').saved")==True)
    go('notes');g.click('[data-a=noteEd] >> nth=0');g.fill('#f-title','ملاحظة أولى');g.fill('#f-body','<b>نص</b>');g.set_input_files('.fls input[type=file]',{'name':'a.txt','mimeType':'text/plain','buffer':b'hi'});g.wait_for_timeout(200);g.click('[data-a=fmSave]');g.wait_for_timeout(100);n=J("LifeOS.S.st.notes[0]");t('ملاحظة بمرفق ونص آمن',len(n['files'])==1 and '<b>نص</b>' in g.inner_text('.note'));t('قراءة المرفق المحفوظ',J("LifeOS.S.files.url(LifeOS.S.st.notes[0].files[0]).then(u=>fetch(u)).then(r=>r.text())")=='hi')
    go('settings');g.click('[data-a=cEd] >> nth=-1');g.fill('#f-name','تطوع');g.click('[data-a=fmSave]');g.wait_for_timeout(100);t('قسم جديد',J("LifeOS.S.st.cats.length")==18)
    g.keyboard.press('Control+k');g.fill('#gs','ملاحظه اولي');g.wait_for_timeout(60);t('بحث شامل يتجاهل الهمزات',g.locator('#gr button').count()>=1);g.click('dialog [data-a=dlgx]')
    # emergency
    J(f"LifeOS.S.tx(()=>{{LifeOS.S.put('acts',{{title:'ثابت',date:'{D}',start:'18:30',dur:30,fixed:true,status:'todo',cat:'work',rem:[]}})}})");R0=J(f"LifeOS.C.emergency(LifeOS.S.st.acts,LifeOS.S.cfg,Date.now(),720)");t('الطوارئ لا تمس الثابت',all(c['id']!=x['id'] for c in R0['ch'] for x in acts() if x['title']=='ثابت'))
    # exports
    go('stats')
    def exp(k):
        g.click('[data-a=expo]')
        with g.expect_download() as d: g.click(f'dialog [data-r={k}]')
        f=f'/tmp/exp.{k}';d.value.save_as(f);return f
    f=exp('csv');t('تصدير CSV','محاضرة' in open(f,encoding='utf-8-sig').read())
    f=exp('xlsx')
    try:
        import openpyxl;wb=openpyxl.load_workbook(f);t('تصدير Excel يفتح',len(wb.sheetnames)==3 and wb.worksheets[0].max_row>1)
    except ImportError: t('تصدير Excel صالح',zipfile.ZipFile(f).testzip() is None)
    f=exp('pdf');r=subprocess.run(['pdftoppm','-r','50','-png',f,'/tmp/rep'],capture_output=True);t('تصدير PDF صالح',r.returncode==0 and not r.stderr,r.stderr)
    # backup → wipe → restore
    go('settings')
    with g.expect_download() as d: g.click('[data-a=bk]')
    d.value.save_as('/tmp/bk.json');cnt=len(acts());g.click('[data-a=wipe]');g.wait_for_selector('dialog');g.click('dialog [data-r="1"]');g.wait_for_timeout(900);g.wait_for_selector('.pg');t('حذف كل البيانات بعد تأكيد',len(acts())==0);go('settings');g.set_input_files('[data-restore]','/tmp/bk.json');g.wait_for_selector('dialog [data-r=m]');g.click('dialog [data-r=m]');g.wait_for_timeout(300);t('استعادة النسخة كاملة',len(acts())==cnt,(len(acts()),cnt))
    go('settings');open('/tmp/x.ics','w').write('BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:g1\r\nDTSTART:20270110T070000Z\r\nDTEND:20270110T080000Z\r\nSUMMARY:Google event\r\nEND:VEVENT\r\nEND:VCALENDAR');g.set_input_files('[data-import]','/tmp/x.ics');g.wait_for_selector('dialog [data-r="1"]');g.click('dialog [data-r="1"]');g.wait_for_timeout(200);z=[x for x in acts() if x['title']=='Google event'];t('استيراد تقويم Google (ICS)',z and z[0]['start']=='10:00',z)
    # in-page reminder fires on time
    J(f"LifeOS.S.put('acts',{{title:'تنبيه قريب',date:'{D}',start:LifeOS.C.hm(LifeOS.U.nowM()+3),dur:15,status:'todo',cat:'work',rem:[0]}})");g.clock.run_for(200000);g.wait_for_timeout(100);t('تنبيه داخل الصفحة في موعده','تنبيه قريب' in g.inner_text('#bans'));g.click('#bans .ban:has-text("تنبيه قريب") .pri');g.wait_for_timeout(100);t('زر «تم» من التنبيه يسجل الإنجاز',[x for x in acts() if x['title']=='تنبيه قريب'][0]['status']=='done')
    # every button on every page has a handler
    miss=set()
    for lang in('en','ar'):
        J(f"LifeOS.S.setCfg({{lang:'{lang}'}})")
        for q in J("['home','day','week','month','year','plan','tasks','goals','habits','health','prayer','review','stats','notes','ai','tpl','notifs','settings']"):
            go(q);miss|=set(J("[...document.querySelectorAll('[data-a]')].map(x=>x.dataset.a).filter(a=>!LifeOS.U.on[a])"))
            if lang=='en':
                ar=J("(document.querySelector('.pg').innerText.match(/[\\u0600-\\u06ff]{3,}/g)||[]).slice(0,6)")
                if q in('stats','year','tpl','settings') and ar: print('  (en) Arabic text left on',q,ar)
    t('كل زر له وظيفة',not miss,miss)
    # rtl/ltr
    J("LifeOS.S.setCfg({lang:'en'})");t('الإنجليزية LTR',J("document.documentElement.dir")=='ltr');g.close()

    # phone build: reminders handed to the system
    g=page(390,844,CAP,NOW,has_touch=True);J=lambda s:g.evaluate(s);J(SEED);g.clock.run_for(3000);g.wait_for_timeout(300);P=J("__N.sched().map(n=>({id:n.id,at:+n.schedule.at,t:n.extra.type,k:n.extra.key,c:n.channelId,w:n.schedule.allowWhileIdle}))");ty={x['t'] for x in P}
    t('الهاتف: جدولة التذكيرات لدى النظام',{'act','study','sport','prayer','med','vit','health','habit','late','brief'}<=ty and len({x['id'] for x in P})==len(P) and all(x['w'] for x in P),ty);t('الهاتف: الحد 200 والمدة تتجاوز يومًا',len(P)<=201 and max(x['at'] for x in P)-min(x['at'] for x in P)>864e5)
    k=[x for x in P if x['k'].startswith('m:')][0];J("__N.localNotificationActionPerformed({actionId:'done',notification:{extra:__N.sched().find(n=>n.extra.key==='%s').extra}})"%k['k']);g.clock.run_for(2000);g.wait_for_timeout(200);t('الهاتف: زر «تم» يسجل الجرعة ويلغي تكرارها',not any(q['k'].startswith(k['k']) for q in J("__N.sched().map(n=>({k:n.extra.key}))")))
    J("LifeOS.S.setCfg({nOff:['prayer']})");g.clock.run_for(2000);g.wait_for_timeout(200);t('الهاتف: إيقاف نوع يزيله من النظام',not J("__N.sched().some(n=>n.extra.type==='prayer')"))
    ov=[]
    for q in J("['home','day','week','month','year','plan','tasks','goals','habits','health','prayer','review','stats','notes','ai','tpl','notifs','settings']"):
        J(f"LifeOS.R.go('{q}')");g.wait_for_timeout(40)
        if J("Math.max(document.querySelector('#main').scrollWidth-document.querySelector('#main').clientWidth,document.documentElement.scrollWidth-innerWidth)")>0: ov.append(q)
    t('لا تمرير أفقي على الهاتف',not ov,ov);g.close()
    g=page(390,844,"window.__plat='ios';"+CAP,NOW);g.evaluate(SEED);g.clock.run_for(3000);g.wait_for_timeout(300);t('iOS: حد 64 مع تذكير بالتجديد',g.evaluate("[__N.sched().length,__N.sched().at(-1).id]")==[64,7],g.evaluate("__N.sched().length"));g.close()

    # claude.ai storage: two devices, offline, merge
    g=page(init=CLAUDE);J=lambda s:g.evaluate(s);g.wait_for_timeout(400);J("LifeOS.S.put('acts',{id:'c1',title:'سحابي',date:LifeOS.C.ds(new Date()),status:'todo',dur:30})");g.wait_for_timeout(300);t('مزامنة: يصل السجل للحساب',J("__db['acts~c1']?.title")=='سحابي');t('مزامنة: الافتراضيات لا تُرفع',J("!Object.keys(__db).some(k=>k.startsWith('cats~'))"))
    d=J("LifeOS.C.ds(new Date())");J(f"LifeOS.S.log('{d}','h:water',500)");J(f"__remote('logs~{d}',{{id:'{d}',_t:Date.now()+5,e:{{'h:fruit':{{v:1,t:Date.now()+5}}}}}})");g.wait_for_timeout(300);t('مزامنة: دمج جهازين في اليوم نفسه',J(f"[LifeOS.S.st.logs['{d}'].e['h:water'].v,LifeOS.S.st.logs['{d}'].e['h:fruit'].v,__db['logs~{d}'].e['h:water']?.v]")==[500,1,500])
    J("__off=1;LifeOS.S.put('acts',{id:'c2',title:'دون اتصال',status:'todo',dur:30})");g.wait_for_timeout(200);t('مزامنة: دون اتصال يبقى محفوظًا',J("LifeOS.S.sync().status!=='synced'&&!!LifeOS.S.get('acts','c2')"));J("__off=0;LifeOS.S.put('acts',{id:'c3',title:'x',status:'todo',dur:30})");g.wait_for_timeout(300);t('مزامنة: يُرفع بعد العودة',J("!!__db['acts~c2']"))
    J("indexedDB.deleteDatabase('lifeos')");J("localStorage.removeItem('lifeos-first')");g.close()
    # assistant: proposal only, clash flagged, applied on approval
    g=page(init=CLAUDE);J=lambda s:g.evaluate(s);g.wait_for_timeout(300);d=J("LifeOS.C.addDays(LifeOS.C.ds(new Date()),1)");J(f"LifeOS.S.put('acts',{{id:'fx',title:'ثابت',date:'{d}',start:'10:00',dur:60,fixed:true,status:'todo'}})");J("window.__reply="+json.dumps(json.dumps({'reply':'أقترح جلستين','changes':[{'op':'add','act':{'title':'مذاكرة','cat':'study','date':d,'start':'08:45','dur':45}},{'op':'add','act':{'title':'رياضة','cat':'sport','date':d,'start':'10:30','dur':45}},{'op':'move','id':'fx','from':d,'to':{'date':d,'start':'20:00','dur':60}},{'op':'evil'}]})))
    J("LifeOS.R.go('ai')");g.fill('#ai-q','خطط');g.press('#ai-q','Enter');g.wait_for_selector('.chg');t('المساعد: لا تغيير قبل الموافقة',J("LifeOS.S.st.acts.length")==1);t('المساعد: كشف التعارض والثابت',[g.locator('.chg li').count(),g.locator('.warnc').count(),g.locator('.badc').count()]==[3,1,1]);t('المساعد: يرسل بيانات فعلية','ثابت' in J("__ai[0].content"));g.click('[data-a=aiOk]');g.wait_for_timeout(200);t('المساعد: تطبيق المحدد فقط',sorted(x['title'] for x in J("LifeOS.S.st.acts"))==['ثابت','مذاكرة']);J("LifeOS.R.go('settings')");g.click('[data-a=bk]');g.wait_for_timeout(200);t('تنزيل عبر Claude',J("!!__dl.data"));g.close()

    # Supabase accounts (mock server speaking its REST protocol)
    DB={};seq=[0]
    def api(rt):
        r=rt.request;u=r.url.split('x.supabase.co')[1];H0={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
        if r.method=='OPTIONS': return rt.fulfill(status=200,headers=H0)
        J0=lambda o,s=200:rt.fulfill(status=s,headers=H0,content_type='application/json',body=json.dumps(o))
        if '/signup' in u: DB['_redir']=u
        if '/auth/v1/token' in u or '/signup' in u:
            z=json.loads(r.post_data)
            if z.get('password')=='wrongpass': return J0({'error_description':'Invalid login credentials'},400)
            return J0({'access_token':'tok','refresh_token':'r','expires_in':3600,'user':{'id':'U','email':z.get('email')}})
        if r.headers.get('authorization')!='Bearer tok': return J0({'message':'jwt'},401)
        if '/rest/v1/records' in u and r.method=='POST':
            z=json.loads(r.post_data);o=DB.get(z['key'])
            if not o or o['t']<=z['t']: seq[0]+=1;DB[z['key']]={**z,'seq':seq[0]}
            return rt.fulfill(status=201,headers=H0)
        if '/rest/v1/records' in u and r.method=='GET':
            c=int(re.search(r'seq=gt\.(\d+)',u)[1]);return J0([{'key':x['key'],'data':x['data'],'seq':x['seq']} for x in sorted((v for k,v in DB.items() if k!='_redir'),key=lambda x:x['seq']) if x['seq']>c][:500])
        if '/auth/v1/user' in u: return J0({'id':'U','email':'a@b.co'})
        return J0(None)
    def dev():
        c=b.new_context(viewport={'width':1000,'height':800},service_workers='block');c.route('**/config.js',lambda r:r.fulfill(content_type='text/javascript',body="export const SUPABASE_URL='https://x.supabase.co';export const SUPABASE_ANON_KEY='k';export const WEB_URL='https://web.example/app/lifeos/';"));c.route('https://x.supabase.co/**',api);g=c.new_page();g.on('pageerror',lambda e:errs.append(str(e)));g.goto(U);g.wait_for_selector('.pg');return g
    def login(g,m,pw):
        g.evaluate("LifeOS.R.go('settings')");g.click('[data-a=signIn]');g.locator(f'dialog input[value={m}]').check(force=True);g.fill('#f-e','a@b.co');g.fill('#f-p',pw);g.click('[data-a=fmSave]');g.wait_for_timeout(500)
    A=dev();A.evaluate("LifeOS.S.put('acts',{id:'s1',title:'من الضيف',status:'todo',dur:30})");login(A,'up','password1');redir=DB.pop('_redir','');t('الحساب: رابط البريد يعود إلى صفحة التطبيق','redirect_to=https%3A%2F%2Fweb.example%2Fapp%2Flifeos%2F' in redir,redir);t('الحساب: بيانات الضيف تنتقل إليه','acts~s1' in DB)
    B=dev();login(B,'in','wrongpass');t('الحساب: كلمة مرور خاطئة تُرفض',B.locator('dialog').count()==1);B.fill('#f-p','password1');B.click('[data-a=fmSave]');B.wait_for_timeout(500);t('الحساب: جهاز ثانٍ يستلم البيانات',B.evaluate("LifeOS.S.get('acts','s1')?.title")=='من الضيف');B.evaluate("LifeOS.S.del('acts','s1')");B.wait_for_timeout(300);A.evaluate("LifeOS.R.go('settings')");A.click('[data-a=syncN]');A.wait_for_timeout(400);t('الحساب: الحذف يصل للجهاز الأول',A.evaluate("LifeOS.S.get('acts','s1')") is None)
    B.evaluate("LifeOS.S.put('acts',{id:'s2',title:'من اللابتوب',status:'todo',dur:30})");B.wait_for_timeout(300);A.evaluate("document.dispatchEvent(new Event('visibilitychange'))");A.wait_for_timeout(400);t('الحساب: يصل الجديد عند العودة للتطبيق',A.evaluate("LifeOS.S.get('acts','s2')?.title")=='من اللابتوب')
    C2=dev();t('بطاقة الدخول تظهر للضيف',C2.locator('.acc').count()==1);C2.goto('about:blank');C2.goto(U+'#access_token=tok&refresh_token=r&expires_in=3600&type=recovery');C2.wait_for_selector('#f-p');t('رابط استعادة كلمة المرور',C2.evaluate("location.hash").find('tok')<0);C2.fill('#f-p','newpassword');C2.click('[data-a=fmSave]');C2.wait_for_timeout(300);t('حفظ كلمة المرور الجديدة',C2.locator('dialog').count()==0 and C2.evaluate("LifeOS.S.get('acts','s2')?.title")=='من اللابتوب')
    b.close()
print('\nerrors:',errs);print(len(ok),'passed,',len(bad),'failed',bad);sys.exit(1 if bad or errs else 0)
