/* ═══════════ STATE ═══════════ */
let B={دينار:0,'ذهب 730':0,'ذهب 24':0,دولار:0,vg730:0,vg24:0};
let ops=[],invoices=[],debts=[],loans=[],rafInvoices=[],dollInvoices=[],dubaiInvoices=[];
let goldPrice=12500,dollarRate=24800,dollarSellRate=0,dollarBuyRate=0,liveSpotPrice=0;
let euroRate=26500,euroSellRate=0,euroBuyRate=0;
let g24=[],g730=[];
let invItems=[],currentRafBars=[];
let targetBar=null,targetBarType=null;
let invType='24',gtType='give',darkMode=false;
/* ── نطاق المستخدم الحالي (يُعيَّن بعد تسجيل الدخول) ── */
let _currentUser='',_LSKEY='gp12',_LSDRAFT='gp12_draft',_SITE='';

/* ═══════════ UTILS ═══════════ */
/* ── تنسيق حي للأرقام أثناء الكتابة ── */
function liveNum(el){
    const raw=el.value.replace(/\s/g,'').replace(/,/g,'.');
    if(raw===''||raw==='-'||raw==='.')return;
    const neg=raw.startsWith('-');
    const abs=neg?raw.slice(1):raw;
    const dotIdx=abs.indexOf('.');
    const intPart=dotIdx>=0?abs.slice(0,dotIdx):abs;
    const decPart=dotIdx>=0?abs.slice(dotIdx+1):null;
    const intFmt=intPart.replace(/\B(?=(\d{3})+(?!\d))/g,' ');
    el.value=(neg?'-':'')+intFmt+(decPart!==null?','+decPart:'');
}
/* إدخال بدون فاصلة — آخر رقمين هما الكسر (÷100) */
function liveNum2(el){
    const sel=el.selectionStart;
    const digits=el.value.replace(/[^\d]/g,'');
    if(!digits){el.value='';return;}
    const num=parseInt(digits,10)/100;
    const intPart=Math.floor(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g,' ');
    const decPart=(num%1).toFixed(2).slice(2);
    const prev=el.value;
    el.value=intPart+','+decPart;
    /* حافظ على موضع المؤشر تقريباً */
    const diff=el.value.length-prev.length;
    try{el.setSelectionRange(sel+diff,sel+diff);}catch(e){}
}
function readNum(id){
    const el=document.getElementById(id);
    if(!el)return 0;
    return parseFloat(el.value.replace(/\s/g,'').replace(/,/g,'.').replace(/[−–]/g,'-'))||0;
}
function liveSet(id,val){
    const el=document.getElementById(id);if(!el)return;
    el.value=String(val);liveNum(el);
}
function fmt(n,d=2){
    if(typeof n!=='number')return n;
    const neg=n<0;
    const abs=Math.abs(n);
    const fixed=abs.toFixed(d);
    const [int,dec]=fixed.split('.');
    const intFmt=int.replace(/\B(?=(\d{3})+(?!\d))/g,'\u202F');
    return (neg?'−':'')+intFmt+(d>0?','+dec:'');
}
/* FIX: uid() غير قابل للاستخدام في onclick بدون quotes — نستخدم base36 نظيف */
function uid(){return '_'+Math.random().toString(36).slice(2,9)+Date.now().toString(36)}


/* ═══════════ VOICE INPUT ═══════════ */
let _voiceActive=false;
window.startVoice=function(target){
    if(!('webkitSpeechRecognition' in window||'SpeechRecognition' in window))
        return toast('⚠️ المتصفح لا يدعم الإدخال الصوتي (جرّب Chrome)','error');
    if(_voiceActive)return;
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    const r=new SR();
    r.lang='ar-DZ';
    r.continuous=false;
    r.interimResults=false;
    const btn=document.getElementById(target==='inv'?'voiceBtnInv':'voiceBtnRaf');
    const origStyle=btn?btn.style.cssText:'';
    function setListening(on){
        _voiceActive=on;
        if(!btn)return;
        if(on){btn.textContent='🔴';btn.style.borderColor='#ef4444';btn.style.color='#ef4444';}
        else{btn.textContent='🎙️';btn.style.cssText=origStyle;}
    }
    r.onstart=()=>{setListening(true);toast('🎙️ استمع... تكلم الآن','info');};
    r.onend=()=>setListening(false);
    r.onerror=()=>{setListening(false);toast('⚠️ لم يتم التعرف على الصوت — حاول مجدداً','error');};
    r.onresult=(e)=>{
        const txt=e.results[0][0].transcript||'';
        _applyVoice(txt,target);
    };
    r.start();
};
/* ═══════════ محرّك الأرقام العربية المنطوقة ═══════════
   يحوّل: الأرقام الهندية (٣٤٥→345)، الكلمات (ثلاثة، خمسمية، تمنطاش)،
   المضاعفات (ألف/مليون/مليار + جموعها ملاير/ملايين/آلاف)، والأرقام المركّبة
   المعطوفة بـ"و" (3 ملاير و650 مليون و400 ألف → 3650400000 بالجمع الصحيح). */
function _arNormTok(t){
    return t.replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/ء/g,'');
}
const _AR_ONES={'صفر':0,'واحد':1,'واحده':1,'وحد':1,'وحده':1,'اثنان':2,'اثنين':2,'اثنتين':2,'ثنين':2,'اتنين':2,'زوج':2,'جوج':2,'ثلاثه':3,'ثلاث':3,'تلاته':3,'تلات':3,'تلاث':3,'اربعه':4,'اربع':4,'ربعه':4,'خمسه':5,'خمس':5,'سته':6,'ست':6,'سبعه':7,'سبع':7,'ثمانيه':8,'ثمان':8,'تمنيه':8,'تمن':8,'تسعه':9,'تسع':9};
const _AR_TEENS={'عشره':10,'عشر':10,'احدعشر':11,'حداش':11,'احداش':11,'اثناعشر':12,'طناش':12,'اثناش':12,'تلطاش':13,'ربعطاش':14,'اربعطاش':14,'خمسطاش':15,'ستطاش':16,'سبعطاش':17,'تمنطاش':18,'ثمنطاش':18,'تسعطاش':19};
const _AR_TENS={'عشرين':20,'ثلاثين':30,'تلاتين':30,'اربعين':40,'ربعين':40,'خمسين':50,'ستين':60,'سبعين':70,'ثمانين':80,'تمانين':80,'تسعين':90};
const _AR_HUND={'ميتين':200,'مياتين':200,'ثلاثميه':300,'تلاتميه':300,'اربعميه':400,'ربعميه':400,'خمسميه':500,'ستميه':600,'سبعميه':700,'تمنميه':800,'ثمنميه':800,'تسعميه':900};
const _AR_HUNDRED_WORD=new Set(['ميه','مايه','مئه']); /* تضرب ما قبلها ×100 */
const _AR_FRAC={'نص':0.5,'نصف':0.5,'ربع':0.25,'ثلث':1/3};
const _AR_DUAL={'الفين':2000,'الفان':2000,'مليونين':2000000,'مليارين':2000000000};
const _AR_MULT={'الف':1e3,'الاف':1e3,'اله':1e3,'مليون':1e6,'ملاين':1e6,'ملايين':1e6,'مليار':1e9,'مليارد':1e9,'ملاير':1e9,'ملايير':1e9};
function _arClass(raw){
    if(/^\d+(?:\.\d+)?$/.test(raw)) return {t:'num',v:parseFloat(raw)};
    const w=_arNormTok(raw);
    if(w in _AR_DUAL) return {t:'num',v:_AR_DUAL[w]};
    if(w in _AR_FRAC) return {t:'add',v:_AR_FRAC[w]};
    if(w in _AR_ONES) return {t:'add',v:_AR_ONES[w]};
    if(w in _AR_TEENS) return {t:'add',v:_AR_TEENS[w]};
    if(w in _AR_TENS) return {t:'add',v:_AR_TENS[w]};
    if(_AR_HUNDRED_WORD.has(w)) return {t:'hund'};
    if(w in _AR_HUND) return {t:'add',v:_AR_HUND[w]};
    if(w in _AR_MULT) return {t:'mult',v:_AR_MULT[w]};
    return null;
}
function _arIsNumTok(raw){ return raw!=='و'&&raw!==''&&_arClass(raw)!==null; }
function _arEvalRun(toks){
    let total=0,current=0;
    for(const tok of toks){
        if(tok==='و'||tok==='') continue;
        const c=_arClass(tok); if(!c) continue;
        if(c.t==='num'||c.t==='add'){ current+=c.v; }
        else if(c.t==='hund'){ current=(current||1)*100; }
        else if(c.t==='mult'){ if(current===0)current=1; current*=c.v; total+=current; current=0; }
    }
    return total+current;
}
function _arNumberize(s){
    /* فاصل الآلاف: 600,000 → 600000 و 1,234,567 → 1234567 (لا يمسّ الكسور مثل 3,5) */
    s=s.replace(/[,،](?=\d{3}(?:\D|$))/g,'');
    /* كسور بصيغة عبارة قبل التقطيع */
    s=s.replace(/نص\s*مليار/g,'500000000').replace(/ربع\s*مليار/g,'250000000')
       .replace(/نص\s*مليون/g,'500000').replace(/ربع\s*مليون/g,'250000').replace(/ثلث\s*مليون/g,'333333')
       .replace(/مليار\s*ونص/g,'1500000000').replace(/مليون\s*ونص/g,'1500000').replace(/مليون\s*وربع/g,'1250000');
    /* فصل "و" الملتصقة بعدد أو كلمة-عدد دون لمس "واحد/وحد" */
    const parts=s.split(/\s+/), expanded=[];
    for(const p of parts){
        if(p.length>1&&p[0]==='و'){
            const rest=p.slice(1);
            if(/^\d/.test(rest)||_arIsNumTok(rest)){ expanded.push('و'); expanded.push(rest); continue; }
        }
        expanded.push(p);
    }
    /* اجمع مقاطع الأرقام المتتالية (عدد و عدد ...) في رقم واحد */
    const out=[]; let i=0;
    while(i<expanded.length){
        if(_arIsNumTok(expanded[i])){
            const run=[expanded[i]]; let j=i+1;
            while(j<expanded.length){
                if(_arIsNumTok(expanded[j])){ run.push(expanded[j]); j++; }
                else if(expanded[j]==='و'&&j+1<expanded.length&&_arIsNumTok(expanded[j+1])){ run.push('و'); j++; }
                else break;
            }
            out.push(String(Math.round(_arEvalRun(run)*1000)/1000)); i=j;
        }else{ out.push(expanded[i]); i++; }
    }
    return out.join(' ');
}
function _parseArabicNum(s){
    /* أرقام هندية/فارسية → لاتينية */
    s=(s||'').replace(/[٠-٩]/g,d=>d.charCodeAt(0)-0x0660).replace(/[۰-۹]/g,d=>d.charCodeAt(0)-0x06F0);
    /* فصل الرقم عن الحرف الملتصق: "100غ"→"100 غ" ، "عيار750"→"عيار 750" */
    s=s.replace(/(\d)([\u0621-\u064A])/g,'$1 $2').replace(/([\u0621-\u064A])(\d)/g,'$1 $2');
    return _arNumberize(s).replace(/\s+/g,' ').trim();
}
function _extractVoice(txt){
    const t=_parseArabicNum(txt);
    /* وزن: رقم قبل "غ"/"غرام" أو رقم بعد "ميزان"/"وزن"/"يزن" */
    let wm=t.match(/([\d]+(?:[.,][\d]+)?)\s*(?:غ\b|غرام)/i);
    if(!wm) wm=t.match(/(?:الميزان|ميزان|الوزن|وزن|يزن)\s*([\d]+(?:[.,][\d]+)?)/i);
    /* عيار: رقم بعد "عيار" أو "قيراط" أو "عير" */
    const km=t.match(/(?:عيار|قيراط|عير)\s*([\d]+)/i);
    /* سعر: رقم بعد "سعر" أو "بـ" (يسمح بمسافة) */
    const pm=t.match(/(?:سعر|بـ)\s*([\d]+(?:[.,][\d]+)?)/i);
    /* fallback: أول عددين في النص */
    const nums=(t.match(/[\d]+(?:[.,][\d]+)?/g)||[]).map(n=>parseFloat(n.replace(',','.')));
    const w=wm?parseFloat(wm[1].replace(',','.')):nums[0]||null;
    const k=km?parseInt(km[1]):nums[1]||null;
    const p=pm?parseFloat(pm[1].replace(',','.')):null;
    return{w,k,p,raw:txt};
}
function _applyVoice(txt,target){
    const{w,k,p,raw}=_extractVoice(txt);
    if(!w&&!k)return toast(`⚠️ لم أفهم: "${raw}"  — قل مثلاً: 100 غ عيار 750`,'error');
    if(target==='raf'){
        /* أجد أول سطر فارغ في الرافيناج */
        let placed=false;
        for(let i=1;i<=rafRows;i++){
            const wEl=document.getElementById('rafW_'+i);
            if(wEl&&!wEl.value){
                if(w!=null)wEl.value=w;
                const kEl=document.getElementById('rafK_'+i);
                if(kEl&&k!=null)kEl.value=k;
                calcRaf();
                placed=true;
                toast(`✅ ${w??''}غ عيار ${k??''}`,'info');
                break;
            }
        }
        if(!placed){addRafRow();setTimeout(()=>_applyVoice(txt,target),150);}
    }else{
        /* أجد أول سطر فارغ في الفاتورة */
        let placed=false;
        for(let i=1;i<=invRows;i++){
            const wEl=document.getElementById('inv_w_'+i);
            if(wEl&&!wEl.value){
                if(w!=null)wEl.value=w;
                const kEl=document.getElementById('inv_k_'+i);
                if(kEl&&k!=null)kEl.value=k;
                const pEl=document.getElementById('inv_p_'+i);
                if(pEl&&p!=null)pEl.value=p;
                calcInvRow(i);
                placed=true;
                toast(`✅ ${w??''}غ عيار ${k??''}${p?' سعر '+p:''}`,'info');
                break;
            }
        }
        if(!placed){addInvRow();setTimeout(()=>_applyVoice(txt,target),150);}
    }
}
/* ═══════════ VOICE — HOME ═══════════ */
window.startHomeVoice=function(){
    if(!('webkitSpeechRecognition' in window||'SpeechRecognition' in window))
        return toast('⚠️ المتصفح لا يدعم الإدخال الصوتي (جرّب Chrome)','error');
    if(_voiceActive)return;
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    const r=new SR();
    r.lang='ar-DZ';r.continuous=false;r.interimResults=false;
    const btn=document.getElementById('voiceBtnHome');
    const origText=btn?btn.innerHTML:'';
    function setListening(on){
        _voiceActive=on;
        if(!btn)return;
        if(on){
            btn.innerHTML='<span style="font-size:1.15rem">🔴</span><span>يستمع... تكلم الآن</span>';
            btn.style.borderColor='#ef4444';btn.style.color='#fca5a5';
        }else{
            btn.innerHTML=origText;
            btn.style.borderColor='#8b5cf6';btn.style.color='#c4b5fd';
        }
    }
    r.onstart=()=>setListening(true);
    r.onend=()=>setListening(false);
    r.onerror=()=>{setListening(false);toast('⚠️ لم يتم التعرف على الصوت — حاول مجدداً','error');};
    r.onresult=(e)=>{const txt=e.results[0][0].transcript||'';console.log('🎙️ Chrome قال:',txt);toast(`🎙️ سمع: "${txt}"`,'info');_applyHomeVoice(txt);};
    r.start();
};

/* تحويل الأعداد المكتوبة بكلمات إلى أرقام (عربي + درجة جزائرية) */
function _wordToNum(txt){
    /* نفصل "و" المُلصقة بأرقام أو وحيدة بين كلمات (‌\bو\b لا يعمل مع عربي) */
    const T=_parseArabicNum(txt)
        .replace(/و(\d)/g,' $1')   /* و4  →  4  */
        .replace(/(\d)و/g,'$1 ')   /* 4و  →  4  */
        .replace(/\s+و\s+|\sو$|^و\s/g,' ');
    const W={
        'صفر':0,'واحد':1,'وحدة':1,'اثنين':2,'اثنان':2,'جوج':2,'ثلاثة':3,'ثلاث':3,
        'أربعة':4,'أربع':4,'خمسة':5,'خمس':5,'ستة':6,'ست':6,'سبعة':7,'سبع':7,
        'ثمانية':8,'ثماني':8,'تسعة':9,'تسع':9,
        'عشرة':10,'عشر':10,
        'عشرين':20,'ثلاثين':30,'أربعين':40,'خمسين':50,
        'ستين':60,'سبعين':70,'ثمانين':80,'تسعين':90,
        'مية':100,'مئة':100,'مائة':100,
        'ميتين':200,'مئتين':200,'مئتان':200,'ويتين':200,'مياتين':200,'ميتان':200,
        'ثلاثمية':300,'ثلاثمائة':300,'ثلثمية':300,
        'أربعمية':400,'أربعمائة':400,'ربعمية':400,
        'خمسمية':500,'خمسمائة':500,
        'ستمية':600,'ستمائة':600,
        'سبعمية':700,'سبعمائة':700,
        'ثمانمية':800,'ثمانمائة':800,
        'تسعمية':900,'تسعمائة':900,
        'ألف':1000,'آلاف':1000,'الف':1000,
        /* كيلو = مضاعف ×1000 مثل ألف */
        'كيلو':1000,'كيلوغرام':1000,'كغ':1000,
        'مليون':1000000,'مليار':1000000000
    };
    /* نقرأ التوكنات بالترتيب — كل توكن قد يكون رقماً أو كلمة */
    let total=0,cur=0;
    const tokens=T.split(/\s+/).filter(Boolean);
    for(const w of tokens){
        /* رقم مباشر (Chrome غالباً يعيد الأعداد الكبيرة بالأرقام) */
        const dv=parseFloat(w.replace(',','.'));
        if(!isNaN(dv)&&/^\d/.test(w)){
            /* إن كان cur مُجمَّع (مثل ميتين) نعطيه الرقم المباشر كمضاعف */
            if(cur>0)cur+=dv; else cur=dv;
            continue;
        }
        const v=W[w];
        if(v===undefined)continue;
        if(v===1000){
            /* ألف: تضاعف cur أو تبدأ من 1 */
            cur=cur===0?1000:cur*1000;
        }else if(v>=1000000){
            /* مليون/مليار: cur×مقياس → يُضاف لـtotal */
            if(cur===0)cur=1;
            cur*=v;total+=cur;cur=0;
        }else{
            cur+=v;
        }
    }
    total+=cur;
    return total>0?total:null;
}

/* يصحّح اسم الزبون المنطوق بمقارنته مع دفتر الأسماء في VA */
function _normCust(spoken){
    if(!spoken||!window.VA?.matchName)return spoken;
    const res=VA.matchName(spoken);
    if(res.ok&&res.name!==spoken){
        toast(`🔁 صُحِّح الاسم: "${spoken}" ← "${res.name}"`,'info');
        return res.name;
    }
    return spoken;
}
/* ═══════════ حصيلة الفترة (تقديرية) — اليوم/الشهر ═══════════ */
function _periodSummary(fromTs,toTs){
    const inR=o=>(o._ts||0)>=fromTs&&(o._ts||0)<=toTs;
    let buyG=0,sellGlocal=0,dubaiUSD=0,dubaiDZD=0,expDZD=0,expUSD=0,shipW=0,dubaiCount=0,buyCount=0;
    (ops||[]).forEach(o=>{
        if(!inR(o))return;
        const a=Number(o.a)||0;
        switch(o.t){
            case 'شراء': buyG+=a; buyCount++; break;
            case 'بيع': sellGlocal+=a; break;
            case 'بيع دبي': dubaiUSD+=a; dubaiDZD+=a*(Number(o.rate)||dollarRate||0); dubaiCount++; break;
            case 'شحن': shipW+=a; break;
            case 'مصاريف': if(o.m==='دولار')expUSD+=a; else expDZD+=a; break;
        }
    });
    const expUSDtoDZD=expUSD*(dollarRate||0);
    const net=(dubaiDZD+sellGlocal)-(buyG+expDZD+expUSDtoDZD);
    return {buyG,sellGlocal,dubaiUSD,dubaiDZD,expDZD,expUSD,expUSDtoDZD,shipW,dubaiCount,buyCount,net};
}
function _dayRange(d){const s=new Date(d);s.setHours(0,0,0,0);const e=new Date(d);e.setHours(23,59,59,999);return [s.getTime(),e.getTime()];}
function _monthRange(d){const s=new Date(d.getFullYear(),d.getMonth(),1,0,0,0,0);const e=new Date(d.getFullYear(),d.getMonth()+1,0,23,59,59,999);return [s.getTime(),e.getTime()];}
window.showPeriodSummary=(scope)=>{
    const now=new Date();
    const [from,to]=scope==='month'?_monthRange(now):_dayRange(now);
    const r=_periodSummary(from,to);
    const lbl=scope==='month'?'هذا الشهر':'اليوم';
    const f0=n=>Math.round(n).toLocaleString('fr-FR');
    let m=document.getElementById('periodSumModal');
    if(!m){m=document.createElement('div');m.id='periodSumModal';m.className='modal-overlay';document.body.appendChild(m);}
    m.innerHTML=`<div class="modal-box" style="max-width:430px">
        <div class="modal-header"><h3 style="font-size:.95rem">📊 حصيلة ${lbl}</h3><button class="close-btn" onclick="closeModal('periodSumModal')">✕</button></div>
        <div style="padding:.9rem;font-family:Tajawal,sans-serif;text-align:right;direction:rtl">
          <table style="width:100%;border-collapse:collapse;font-size:.84rem">
            <tr><td style="padding:.35rem 0">🏙️ مبيعات دبي${r.dubaiCount?` (${r.dubaiCount})`:''}</td><td style="text-align:left;font-weight:800">${f0(r.dubaiDZD)} دج <span style="color:var(--t3);font-size:.74rem">(${f0(r.dubaiUSD)} $)</span></td></tr>
            ${r.sellGlocal?`<tr><td style="padding:.35rem 0">🟡 مبيعات محلية</td><td style="text-align:left;font-weight:800">${f0(r.sellGlocal)} دج</td></tr>`:''}
            <tr><td style="padding:.35rem 0">🛒 مشتريات الذهب${r.buyCount?` (${r.buyCount})`:''}</td><td style="text-align:left;font-weight:800;color:#dc2626">− ${f0(r.buyG)} دج</td></tr>
            ${(r.expDZD||r.expUSD)?`<tr><td style="padding:.35rem 0">💸 مصاريف</td><td style="text-align:left;font-weight:800;color:#dc2626">− ${f0(r.expDZD+r.expUSDtoDZD)} دج</td></tr>`:''}
            ${r.shipW?`<tr><td style="padding:.35rem 0;color:var(--t3)">🚢 وزن مشحون</td><td style="text-align:left;color:var(--t3)">${fmt(r.shipW,2)} غ</td></tr>`:''}
            <tr><td colspan="2"><hr style="border:none;border-top:1px solid var(--border);margin:.45rem 0"></td></tr>
            <tr><td style="padding:.35rem 0;font-weight:800">📊 صافي تقديري</td><td style="text-align:left;font-weight:900;font-size:1.05rem;color:${r.net>=0?'#16a34a':'#dc2626'}">${f0(r.net)} دج</td></tr>
          </table>
          <div style="font-size:.66rem;color:var(--t3);margin-top:.7rem;line-height:1.6">⚠️ رقم تقديري يجمع حركات ${lbl} فقط. قد يتأثّر إن اشتريت في فترة وبِعت في أخرى — الشهري أدقّ من اليومي. مبيعات دبي محوّلة بسعر صرف كل فاتورة وقت بيعها.</div>
        </div></div>`;
    m.classList.add('active');
};

function _applyHomeVoice(rawTxt){
    const txt=_parseArabicNum(rawTxt);

    /* ══════════════════════════════════════════════════════
       📊  الفائدة/الحصيلة — يومية أو شهرية
       أمثلة: "الفائدة اليوم" · "حصيلة الشهر" · "كم ربحت اليوم"
    ══════════════════════════════════════════════════════ */
    if(/(فايده|حصيله|ربح|ارباح|مربوح|الربح)/.test(txt.replace(/[إأآٱ]/g,'ا').replace(/[ؤئ]/g,'ي').replace(/ء/g,'').replace(/ى/g,'ي').replace(/ة/g,'ه'))||/مد ?لي الفا/.test(txt)){
        const _nt=txt.replace(/ة/g,'ه');
        const isMonth=/(شهر|شهري)/.test(_nt)||/مد ?لي الفا/.test(txt);
        if(isMonth)showMonthlyProfit(); else showPeriodSummary('day');
        return;
    }

    /* ══════════════════════════════════════════════════════
       🚢  شحن — مثال: "شحن 4004 سعر 3.1 مكتب خليل"
    ══════════════════════════════════════════════════════ */
    if(/^شحن|^ارسل|^أرسل|^بعثت\b|شحنة/.test(txt)){
        /* الوزن: أول رقم في الجملة */
        const allNums=(txt.match(/\d+(?:[.,]\d+)?/g)||[]).map(n=>parseFloat(n.replace(',','.')));
        const weight=allNums[0]||null;
        /* السعر: الرقم بعد كلمة "سعر" */
        let price=0;
        const sM=txt.match(/سعر\s*(\d+(?:[.,]\d+)?)/);
        if(sM)price=parseFloat(sM[1].replace(',','.'));
        /* المكتب: النص بعد "مكتب" أو ما تبقى بعد حذف الكلمات المعروفة */
        let office='';
        const oM=txt.match(/مكتب\s+([\u0600-\u06FF][^\d\n]*?)(?:\s*\d|$)/);
        if(oM)office=oM[1].trim();
        if(!office){
            office=txt.replace(/شحن|ارسل|أرسل|سعر/g,'')
                       .replace(/\d+(?:[.,]\d+)?/g,'')
                       .replace(/\s+/g,' ').trim();
        }
        if(!weight)return toast('⚠️ لم أفهم الوزن — قل: شحن 4000 سعر 3.1 مكتب خليل','error');
        if(!office)return toast('⚠️ لم أفهم اسم المكتب','error');
        openShipping();
        setTimeout(()=>{
            document.getElementById('shipWeight').value=weight;
            document.getElementById('shipPrice').value=price||'';
            document.getElementById('shipOffice').value=office;
            toast(`🚢 شحن ${weight} غ — سعر ${price} — مكتب ${office} | اضغط حفظ للتأكيد`,'info');
        },400);
        return;
    }

    /* ══════════════════════════════════════════════════════
       💲  بيع / شراء دولار
       مثال بيع : "بيع دولار طاهر لعلمة 150000 سعر 24800"
       مثال شراء: "شراء دولار علي 500 سعر 24500"
    ══════════════════════════════════════════════════════ */
    const isBuyDoll =/(?:شراء|اشتريت|اشتري|جبت|جيبي)\s+دولار/.test(txt);
    const isSellDoll=/(?:بيع|بعت|بيعت)\s+دولار/.test(txt);
    if(isBuyDoll||isSellDoll){
        /* السعر: الرقم بعد "سعر" */
        let rate=dollarRate;
        const sM=txt.match(/سعر\s*(\d+(?:[.,]\d+)?)/);
        if(sM)rate=parseFloat(sM[1].replace(',','.'));
        /* المبلغ: آخر رقم قبل كلمة "سعر" (أو آخر رقم في الجملة) */
        const txtBeforeSeur=sM?txt.slice(0,txt.indexOf('سعر')):txt;
        const amNums=(txtBeforeSeur.match(/\d+(?:[.,]\d+)?/g)||[]).map(n=>parseFloat(n.replace(',','.')));
        const amount=amNums.length?amNums[amNums.length-1]:null;
        /* الزبون: النص العربي بين "دولار" وأول رقم */
        let customer='';
        const dollPos=txt.search(/دولار/);
        if(dollPos>-1){
            const afterDollar=txt.slice(dollPos+5).trim();
            const cM=afterDollar.match(/^([\u0600-\u06FF][^\d]*?)(?=\d)/);
            if(cM)customer=cM[1].replace(/سعر|شراء|بيع|من|إلى/g,'').trim();
        }
        customer=_normCust(customer);
        if(!customer||!amount)
            return toast('⚠️ قل مثلاً: بيع دولار طاهر 150000 سعر 24800','error');
        openDollar(isBuyDoll?'buy':'sell');
        setTimeout(()=>{
            document.getElementById('dollarCustomer').value=customer;
            liveSet('dollarAmount',amount);
            liveSet('dollarRate',rate);
            document.getElementById('dinarEq').textContent='= '+fmt(amount*rate,0)+' DZD';
            toast(`💲 ${isBuyDoll?'شراء':'بيع'} دولار — ${customer}: ${amount.toLocaleString('ar-DZ')}$ × ${rate.toLocaleString('ar-DZ')} = ${fmt(amount*rate,0)} دج | اضغط حفظ للتأكيد`,'info');
        },420);
        return;
    }

    /* ── اتجاه العملية (أخذ / إعطاء) ── */
    const giveRe=/أعطيت|سلّمت|سلمت|دفعت|أدفعت|وزّعت|أخذ|اخذ|خذ|ياخذ|يأخذ|آخذ/;
    const recvRe=/دفع|سلّم|سلم|أعطى|أعطا|أرسل|ارسل|جاب|ودع|أودع/;
    let action=giveRe.test(txt)?'give':recvRe.test(txt)?'receive':null;
    if(!action)action='receive'; /* افتراضي */
    /* ── نوع المعدن ── */
    const typeMap=[
        /* لانقو / لانكو / لانجو / لينجو / لانغو + langou/lango/lanjo (نطق STT) */
        {re:/ل[اي]?ن[قكغجءأ][وى]|لن[قكغجء][وى]|لانق|لانك|لانجو|لينجو|لانغو|langou?|lanjo|lanko|langu|lingot|سبيكة|سبائك|ذهب.?24|عيار.?ألف|عيار.?1000/i,val:'ذهب 24'},
        /* طرونط / سات طرونط / sept trente = كلها تعني ذهب 730 */
        {re:/مكسر|730|ذهب.?730|ذهب.?مكسر|طرونط|ترونط|ترونت|tront|trente|سبعمية.?ثلاثين/i,val:'ذهب 730'},
        {re:/دولار|دلار|\$/,val:'دولار'},
        {re:/دينار|دج|فلوس/,val:'دينار'},
        {re:/ذهب/,val:'ذهب 730'},
    ];
    let metal='دينار';
    for(const{re,val}of typeMap){if(re.test(txt)){metal=val;break;}}
    /* ── المبلغ ── */
    const amount=_wordToNum(txt);
    /* ── اسم الزبون ── */
    /* جملة من نوع: "[اسم] دفع X" أو "دفعت/سلّمت [اسم] X" */
    let customer='';
    const custBefore=txt.match(/^([\u0600-\u06FF ]+?)\s+(?:دفع|سلّم|سلم|أعطى|أعطا|أرسل|جاب|ودع|أخذ|اخذ|خذ|ياخذ|يأخذ)/);
    const custAfter=txt.match(/(?:أعطيت|سلّمت|سلمت|دفعت|أدفعت)\s+([\u0600-\u06FF ]+?)\s+\d/);
    if(custBefore) customer=custBefore[1].trim();
    else if(custAfter) customer=custAfter[1].trim();
    /* تنظيف الكلمات غير الاسمية */
    const stripWords=/\b(دينار|ذهب|دولار|لانقو|لينقو|لانجو|لينجو|لانغو|مكسر|سبيكة|كيلو|فلوس|دج)\b/g;
    customer=customer.replace(stripWords,'').replace(/\s+/g,' ').trim();
    /* fallback: أول كلمة عربية في النص إن لم نجد */
    if(!customer){
        const firstWord=txt.match(/^([\u0600-\u06FF]+)/);
        if(firstWord)customer=firstWord[1];
    }
    /* تصحيح الاسم من دفتر الأسماء */
    customer=_normCust(customer);
    if(!customer||!amount){
        return toast(`⚠️ لم أفهم جيداً: "${rawTxt}" — قل مثلاً: عثمان دفع 5000 دينار`,'error');
    }
    /* ── فتح المودال وملء الحقول ── */
    openGiveTake(action);
    setTimeout(()=>{
        document.getElementById('gtCustomer').value=customer;
        document.getElementById('gtMetal').value=metal;
        liveSet('gtAmount',amount);
        showGTBalance&&showGTBalance();
        window.toggleGTKarat&&window.toggleGTKarat();  /* يضبط التسمية والعرض */
        toast(`✅ ${action==='give'?'تسليم':'استلام'} — ${customer}: ${amount.toLocaleString('ar-DZ')} ${metal}`,'info');
    },420);
}
/* ═══════════ EXPORT / IMPORT — مُعرَّف في firebase.js ═══════════ */
/* exportData و importData مُعرَّفتان في firebase.js وتعملان على متجر الأحداث */
/* ═══════════ DARK MODE ═══════════ */
function applyDark(){
    document.body.classList.toggle('dark',darkMode);
    document.getElementById('darkBtn').innerHTML=darkMode?'<i class="fas fa-sun"></i>':'<i class="fas fa-moon"></i>';
}
function toggleDark(){darkMode=!darkMode;applyDark();save()}
function toggleFullscreen(){
    const btn=document.getElementById('fsBtn');
    if(!document.fullscreenElement){
        document.documentElement.requestFullscreen().catch(()=>{});
        if(btn)btn.innerHTML='<i class="fas fa-compress"></i>';
    }else{
        document.exitFullscreen().catch(()=>{});
        if(btn)btn.innerHTML='<i class="fas fa-expand"></i>';
    }
}
document.addEventListener('fullscreenchange',()=>{
    const btn=document.getElementById('fsBtn');
    if(btn)btn.innerHTML=document.fullscreenElement
        ?'<i class="fas fa-compress"></i>'
        :'<i class="fas fa-expand"></i>';
});

/* ═══════════ SETTINGS ═══════════ */
function openSettings(){
    document.getElementById('settingGoldPrice').value=goldPrice;
    document.getElementById('settingDollarRate').value=dollarRate;
    /* لوحة الأدمن */
    const isAdmin=_usersCache[_currentUser]?.isAdmin;
    const ap=document.getElementById('adminPanel');
    if(ap)ap.style.display=isAdmin?'block':'none';
    if(isAdmin)renderUsersList();
    try{ const vi=document.getElementById('visionKeyInput'); if(vi)vi.value=_getVisionKey(); }catch(e){}
    try{ const _tc=document.getElementById('tbTrashCount'); if(_tc){ const n=(window._tarbahTrash||[]).length; _tc.textContent=n?'('+n+')':''; } }catch(e){}
    try{ const sw=document.getElementById('spotWorkerInput'); if(sw)sw.value=_spotWorkerUrl(); }catch(e){}
    /* إعدادات تلغرام */
    try{
        const tt=document.getElementById('tgToken'), tc=document.getElementById('tgChat'), ta=document.getElementById('tgAuto');
        if(tt)tt.value=localStorage.getItem('gp_tg_token')||'';
        if(tc)tc.value=localStorage.getItem('gp_tg_chat')||'';
        if(ta)ta.checked=localStorage.getItem('gp_tg_auto')==='1';
    }catch(e){}
    document.getElementById('settingsModal').classList.add('active');
    setTimeout(()=>document.getElementById('settingGoldPrice').focus(),320);
}
function saveSettings(){
    const gp=parseFloat(document.getElementById('settingGoldPrice').value);
    const dr=parseFloat(document.getElementById('settingDollarRate').value);
    if(!isNaN(gp)&&gp>0)goldPrice=gp;
    if(!isNaN(dr)&&dr>0)dollarRate=dr;
    closeModal('settingsModal');updAll();save();toast('✅ تم حفظ الإعدادات');
}

/* ═══════════ OPENING BALANCES (مرة واحدة فقط) ═══════════ */
const _liqKey=()=>'gp12_liq_set_'+(typeof _SITE!=='undefined'&&_SITE?_SITE+'_':'')+(_currentUser||'_');
let _liqDebtCnt=0;
let _liq730Cnt=0;
window._add730BarRow=(w,k)=>{
    _liq730Cnt++; const i=_liq730Cnt;
    const box=document.getElementById('liq730Bars'); if(!box)return;
    const row=document.createElement('div'); row.id='liq730Row_'+i;
    row.style.cssText='display:flex;gap:.35rem;margin-bottom:.3rem;align-items:center';
    row.innerHTML=`
        <input type="text" inputmode="decimal" id="liq730W_${i}" placeholder="الوزن (غ)" value="${w!=null?w:''}" dir="ltr" oninput="liveNum(this)"
            style="flex:2;padding:.4rem;border-radius:7px;border:1px solid var(--border);background:var(--card2);color:var(--t);font-family:Tajawal,sans-serif;font-size:.74rem;font-weight:800;text-align:right">
        <input type="text" inputmode="numeric" id="liq730K_${i}" placeholder="العيار" value="${k!=null?k:730}" dir="ltr"
            style="flex:1;padding:.4rem;border-radius:7px;border:1px solid var(--border);background:var(--card2);color:var(--t);font-family:Tajawal,sans-serif;font-size:.74rem;font-weight:800;text-align:center">
        <button type="button" onclick="document.getElementById('liq730Row_${i}').remove()"
            style="border:none;background:transparent;color:var(--rd);cursor:pointer;font-size:.9rem;padding:.1rem .3rem">🗑️</button>`;
    box.appendChild(row);
    const wEl=document.getElementById('liq730W_'+i); if(wEl)wEl.focus();
};

window.openLiqEdit=()=>{
    /* إدخال الأرصدة الافتتاحية متاح دائماً (بطلب المستخدم) */
    /* تصفير الحقول */
    ['liqDinar','liqDollar','liqG24'].forEach(id=>{
        const el=document.getElementById(id);if(el)el.value='';
    });
    /* تصفير قائمة سبائك 730 وإضافة صفّ فارغ */
    _liq730Cnt=0;
    const b730=document.getElementById('liq730Bars'); if(b730)b730.innerHTML='';
    if(typeof _add730BarRow==='function')_add730BarRow();
    /* تصفير جدول الديون */
    _liqDebtCnt=0;
    const tbody=document.getElementById('liqDebtRows');
    if(tbody)tbody.innerHTML='';
    document.getElementById('liqModal').classList.add('active');
    setTimeout(()=>document.getElementById('liqDinar').focus(),320);
};

window._addLiqDebtRow=()=>{
    _liqDebtCnt++;
    const i=_liqDebtCnt;
    const tbody=document.getElementById('liqDebtRows');
    if(!tbody)return;
    const tr=document.createElement('tr');
    tr.id='liqRow_'+i;
    tr.style.cssText='border-bottom:1px solid var(--brd)';
    tr.innerHTML=`
        <td style="padding:.25rem .3rem">
            <input type="text" id="liqDC_${i}" placeholder="اسم الزبون"
                style="width:100%;min-width:90px;padding:.3rem .4rem;border-radius:6px;border:1px solid var(--border);background:var(--card2);color:var(--t);font-family:Tajawal,sans-serif;font-size:.72rem;font-weight:700">
        </td>
        <td style="padding:.25rem .3rem">
            <select id="liqDT_${i}"
                style="width:100%;padding:.3rem .2rem;border-radius:6px;border:1px solid var(--border);background:var(--card2);color:var(--t);font-family:Tajawal,sans-serif;font-size:.72rem;font-weight:700">
                <option value="دينار">دينار</option>
                <option value="دولار">دولار</option>
                <option value="ذهب 730">ذهب 730</option>
                <option value="ذهب 24">ذهب 24</option>
            </select>
        </td>
        <td style="padding:.25rem .3rem">
            <input type="text" inputmode="decimal" id="liqDA_${i}" placeholder="0"
                dir="ltr"
                style="width:100%;min-width:80px;padding:.3rem .4rem;border-radius:6px;border:1px solid var(--border);background:var(--card2);color:var(--t);font-family:Tajawal,sans-serif;font-size:.72rem;font-weight:800;text-align:right"
                oninput="liveNum(this)">
        </td>
        <td style="padding:.25rem .3rem;text-align:center">
            <select id="liqDD_${i}"
                style="padding:.3rem .2rem;border-radius:6px;border:1px solid var(--border);background:var(--card2);color:var(--t);font-family:Tajawal,sans-serif;font-size:.72rem;font-weight:700;width:100%">
                <option value="لنا" style="color:#16a34a">💚 لنا (يدفع)</option>
                <option value="علينا" style="color:#dc2626">❤️ علينا (نـدفع)</option>
            </select>
        </td>
        <td style="padding:.25rem;text-align:center">
            <button onclick="document.getElementById('liqRow_${i}').remove()"
                style="border:none;background:transparent;color:var(--rd);cursor:pointer;font-size:.9rem;padding:.1rem .3rem">🗑️</button>
        </td>`;
    tbody.appendChild(tr);
    document.getElementById('liqDC_'+i).focus();
};

window.confirmLiqEdit=()=>{
    /* متاح دائماً — لا منع للتكرار */
    const dinar  = readNum('liqDinar');
    const dollar = readNum('liqDollar');
    /* جمع سبائك 730 المتعددة (وزن + عيار لكل سبيكة) */
    const bars730=[];
    document.querySelectorAll('#liq730Bars [id^="liq730Row_"]').forEach(row=>{
        const i=row.id.replace('liq730Row_','');
        const w=readNum('liq730W_'+i);
        const k=parseFloat(String(document.getElementById('liq730K_'+i)?.value||'730').replace(',','.'))||730;
        if(w>0)bars730.push({w,k});
    });
    const g730raw = bars730.reduce((s,b)=>s+b.w,0);
    const g730v   = bars730.reduce((s,b)=>s+b.w*(b.k/730),0);
    if(dinar<0||dollar<0)
        return toast('القيم يجب أن تكون موجبة أو صفراً','error');

    const debtRows=[];
    document.querySelectorAll('#liqDebtRows tr[id^="liqRow_"]').forEach(tr=>{
        const i=tr.id.replace('liqRow_','');
        const c=(document.getElementById('liqDC_'+i)?.value||'').trim();
        const type=document.getElementById('liqDT_'+i)?.value||'دينار';
        const amt=readNum('liqDA_'+i);
        const dir=document.getElementById('liqDD_'+i)?.value||'لنا';
        if(!c||!amt)return;
        debtRows.push({c,type,amt,dir});
    });

    const sumLines=[];
    if(dinar >0) sumLines.push(`💵 دينار: ${fmt(dinar,0)} دج`);
    if(dollar>0) sumLines.push(`💲 دولار: ${fmt(dollar,2)} $`);
    if(g730v >0) sumLines.push(`👑 ذهب 730: ${bars730.length} سبيكة — ${fmt(g730raw,2)} غ`);
    if(debtRows.length){
        sumLines.push('');sumLines.push('ديون الزبائن:');
        debtRows.forEach(r=>sumLines.push(
            `  ${r.dir==='لنا'?'🟢':'🔴'} ${r.c}: ${fmt(r.amt,2)} ${r.type} (${r.dir})`
        ));
    }
    if(!sumLines.length) return toast('أدخل رصيداً أو ديناً واحداً على الأقل','error');
    if(!confirm(`سيتم اعتماد الأرصدة الافتتاحية التالية:\n\n${sumLines.join('\n')}\n\nهل أنت متأكد؟`))return;

    const dt=new Date().toLocaleDateString('fr-FR');
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    const barsAdd=[];
    const dispBars={};
    bars730.forEach(b=>{
        const bid=uid();
        barsAdd.push({id:bid,pool:'730',w:b.w,k:b.k});
        dispBars[bid]={desc:'رصيد افتتاحي',dt,src:'افتتاحي'};
    });
    emitEvent('OPENING',
        {dinar,dollar,g730v,debtRows,barsAdd},
        {
            bars:Object.keys(dispBars).length?dispBars:undefined,
            op:{c:'النظام',t:'رصيد افتتاحي',m:'متعدد',a:dinar||dollar||g730v,
                _ts:Date.now(),dt:nowStr}
        }
    );

    /* تبقى الأزرار متاحة دائماً */
    closeModal('liqModal');
    toast(`✅ تم اعتماد الأرصدة الافتتاحية${debtRows.length?' مع '+debtRows.length+' دين':''}`);
};

/* ═══════════ BALANCE ═══════════ */
function syncBal(){
    B['ذهب 24'] =g24.reduce((s,b)=>s+(b.w||0),0);
    /* المخزون 730 = مجموع (وزن × عيار ÷ 730) لكل قطعة */
    B['ذهب 730']=g730.reduce((s,b)=>s+(b.w||0)*((b.k||730)/730),0);
}
function _netBuckets(){
    const d_din =debts.reduce((s,d)=>d.type==='دينار'  ?s+(d.a||0):s,0);
    const d_dol =debts.reduce((s,d)=>d.type==='دولار'  ?s+(d.a||0):s,0);
    const d_730 =debts.reduce((s,d)=>d.type==='ذهب 730'?s+(d.a||0):s,0);
    /* ذهب 24 = مخزون + ما نسالو (موجب) − ما يسالوني (سالب) */
    const d_24  =debts.reduce((s,d)=>d.type==='ذهب 24' ?s+(d.a||0):s,0);
    const raw_din  = B.دينار      + d_din;
    const raw_dol  = B.دولار      + d_dol;
    const raw_730  = B['ذهب 730'] + (B.vg730||0) + d_730;
    const raw_24   = B['ذهب 24']  + (B.vg24||0)  + d_24;
    const din  = raw_din;
    const dol  = raw_dol  * dollarRate / 100;
    const g730 = raw_730  * goldPrice;
    const g24  = raw_24   * (1000/730) * goldPrice;            /* يُضاف مثل ذهب 730 */
    return{din,dol,g730,g24, raw_din,raw_dol,raw_730,raw_24};
}
function net(){
    const{din,dol,g730,g24}=_netBuckets();
    return din+dol+g730+g24;
}
function getCustBal(c,metal){return debts.filter(d=>d.c===c&&d.type===metal).reduce((s,d)=>s+(d.a||0),0)}

/* ═══════════ UI ═══════════ */
function upd(){
    document.getElementById('dinarBal').innerHTML=fmt(B.دينار,0)+'<small> DZD</small>';
    document.getElementById('g730Bal').innerHTML=fmt(B['ذهب 730']+(B.vg730||0),2)+'<small> g</small>';
    document.getElementById('g24Bal').innerHTML=fmt(B['ذهب 24']+(B.vg24||0),2)+'<small> g</small>';
    document.getElementById('usdBal').innerHTML=fmt(B.دولار,0)+'<small> USD</small>';
    /* بطاقة اليورو: تظهر فقط إن كان الرصيد غير صفر */
    const _euEl=document.getElementById('eurBal'), _euCard=document.getElementById('euroCard');
    if(_euEl)_euEl.innerHTML=fmt(B['أورو']||0,0)+'<small> EUR</small>';
    if(_euCard)_euCard.style.display=(Math.abs(B['أورو']||0)>0.001)?'':'none';
    const _bk=_netBuckets();
    /* ذهب البيع: مجموع 730 + 24 محوّل لعيار 730 */
    const _gst=document.getElementById('goldSaleTotal');
    if(_gst){
        const _tbW=(typeof _tarbahTotalW==='function')?_tarbahTotalW():0;
        const _total730=_bk.raw_730 + _bk.raw_24*(1000/730) + _tbW;   /* + ذهب الترباح */
        _gst.textContent=fmt(_total730,2)+' غ';
        const _sub=document.getElementById('goldSaleSub');
        if(_sub)_sub.textContent=_tbW>0?('عيار 730 · منها ترباح '+fmt(_tbW,2)+' غ'):'عيار 730';
    }
    const _nv=net();
    const _nwEl=document.getElementById('netWorth');
    _nwEl.textContent=fmt(_nv,0)+' DZD';
    _nwEl.style.color=_nv<0?'var(--rd)':'var(--g400)';
    /* تفاصيل كل وعاء بالدينار */
    const _parts=[];
    if(Math.abs(_bk.din )>0.001) _parts.push(`💵 ${fmt(_bk.din,0)} دج`);
    if(Math.abs(_bk.dol )>0.001) _parts.push(`💲 ${fmt(_bk.dol,0)} دج (${fmt(_bk.raw_dol,2)}$)`);
    if(Math.abs(_bk.g730)>0.001) _parts.push(`🏅 ${fmt(_bk.g730,0)} دج (${fmt(_bk.raw_730,3)}غ)`);
    if(Math.abs(_bk.g24 )>0.001) _parts.push(`💎 ${fmt(_bk.g24,0)} دج (${fmt(_bk.raw_24,3)}غ24)`);
    document.getElementById('netWorthDetails').textContent=_parts.length?_parts.join(' | '):'—';
    document.getElementById('goldPriceDisplay').textContent=fmt(goldPrice,0);
}
function addOp(c,t,m,a,ex={}){
    /* no-op — الكتابة تتم عبر emitEvent() فقط */
}
function updDebt(c,m,a){
    const x=debts.find(d=>d.c===c&&d.type===m);
    if(x){x.a+=a;if(Math.abs(x.a)<0.001)debts=debts.filter(d=>d!==x)}
    else if(Math.abs(a)>0.001)debts.push({c,type:m,a});
}
function updAll(){
    upd(); updDL();                 /* لوحة الأرقام وقائمة الأسماء — خفيفة ودائماً مفيدة */
    const act=(document.querySelector('.page.active')||{}).id||'';
    if(act==='page-log') renderLog();
    else if(act==='page-archive') renderArchive();
    else if(act==='page-debts') renderDebts();
    /* الصفحات غير النشطة تُرسَم عند التبديل إليها عبر switchPage — فلا داعي لرسمها هنا */
}
function updDL(){
    const names=[...new Set([...debts.map(d=>d.c),...loans.map(l=>l.c)])].filter(Boolean);
    document.getElementById('customersDatalist').innerHTML=names.map(n=>`<option value="${n}">`).join('');
}
function toast(m,t='success'){
    const el=document.getElementById('toast');
    const icon=t==='success'?'check-circle':t==='error'?'exclamation-circle':'info-circle';
    el.innerHTML=`<i class="fas fa-${icon}"></i> ${m}`;
    el.className=`toast ${t} show`;
    clearTimeout(el._t);
    el._t=setTimeout(()=>el.classList.remove('show'),2800);
}
function closeModal(id){
    const er=window._editRestore;
    if(er&&er.modalId===id){ window._editRestore=null; if(typeof _reemitSnapshot==='function')_reemitSnapshot(er.snap); toast('↩️ أُلغي التعديل واستُعيدت الفاتورة','info'); }
    document.getElementById(id).classList.remove('active');
}
/* window.resetAllData مُعرَّفة في firebase.js */


/* ═══════════ GIVE / TAKE ═══════════ */
window.toggleGTKarat=()=>{
    const m=document.getElementById('gtMetal').value;
    const l=document.getElementById('gtAmountLabel');
    const eq=document.getElementById('gtEqBox');
    const kr=document.getElementById('gtKaratRow');
    const ex=document.getElementById('gt730Extra');
    /* «من أخذه»: يظهر عند الاستلام (قبضت) لكل الأنواع (دينار/دولار/أورو/ذهب 24/ذهب 730) */
    const tb=document.getElementById('gtTakenBy'), tbh=document.getElementById('gtTakenByHint');
    const showTB=(gtType==='take');
    if(tb)tb.style.display=showTB?'block':'none';
    if(tbh)tbh.style.display=showTB?'block':'none';
    if(!showTB&&tb)tb.value='';
    if(m==='ذهب 730'){
        l.textContent='الوزن (غ)';
        if(kr)kr.style.display='';
        eq.style.display='block';
        /* قائمة سبائك إضافية تظهر فقط عند الاستلام (قبضت) */
        if(ex)ex.style.display=(gtType==='take')?'block':'none';
        calcGTEq();
    }else{
        l.textContent='الكمية / المبلغ';
        if(kr)kr.style.display='none';
        eq.style.display='none';
        if(ex)ex.style.display='none';
    }
};
let _gt730Cnt=0;
window._addGT730Bar=(w,k,focusIt)=>{
    _gt730Cnt++; const i=_gt730Cnt;
    const box=document.getElementById('gt730Bars'); if(!box)return;
    const row=document.createElement('div'); row.id='gt730Row_'+i;
    row.style.cssText='display:flex;gap:.35rem;margin-bottom:.3rem;align-items:center';
    row.innerHTML=`
        <input type="text" inputmode="decimal" id="gt730W_${i}" placeholder="وزن إضافي (غ)" value="${w!=null?w:''}" dir="ltr" oninput="liveNum(this);window.calcGTEq()" onkeydown="window._gt730Nav(event,${i},'W')"
            style="flex:2;padding:.4rem;border-radius:7px;border:1px solid var(--border);background:var(--card2);color:var(--t);font-family:Tajawal,sans-serif;font-size:.74rem;font-weight:800;text-align:right">
        <input type="text" inputmode="decimal" id="gt730K_${i}" placeholder="العيار" value="${k!=null?k:''}" dir="ltr" oninput="window.calcGTEq()" onkeydown="window._gt730Nav(event,${i},'K')"
            style="flex:1;padding:.4rem;border-radius:7px;border:1px solid var(--border);background:var(--card2);color:var(--t);font-family:Tajawal,sans-serif;font-size:.74rem;font-weight:800;text-align:center">
        <button type="button" onclick="document.getElementById('gt730Row_${i}').remove();window.calcGTEq()"
            style="border:none;background:transparent;color:var(--rd);cursor:pointer;font-size:.9rem;padding:.1rem .3rem">🗑️</button>`;
    box.appendChild(row);
    if(focusIt){ const wEl=document.getElementById('gt730W_'+i); if(wEl)wEl.focus(); }
    return i;
};
/* لا إضافة تلقائية عند الوزن — تبقى الدالة للتوافق لكنها لا تسرق التركيز */
window._gt730Auto=()=>{};
/* التنقّل بالأسهم + الإضافة عند إكمال العيار (Enter أو سهم أسفل من خانة العيار) */
window._gt730Nav=(e,i,field)=>{
    const key=e.key;
    const rows=[...document.querySelectorAll('#gt730Bars [id^="gt730Row_"]')];
    const idx=rows.findIndex(r=>r.id==='gt730Row_'+i);
    const focus=(id)=>{const el=document.getElementById(id);if(el){el.focus();el.select&&el.select();}};
    if(key==='Enter'||key==='ArrowDown'){
        e.preventDefault();
        if(field==='W'){ focus('gt730K_'+i); return; }      /* من الوزن → العيار */
        /* من العيار: انتقل للسطر التالي أو أضف جديداً (بلا سرقة تركيز إن Enter فقط عند الإكمال) */
        if(idx>=0&&idx<rows.length-1){ const ni=rows[idx+1].id.replace('gt730Row_',''); focus('gt730W_'+ni); }
        else { const ni=_addGT730Bar(null,null,true); }       /* آخر سطر → أضف جديداً وانتقل له */
        return;
    }
    if(key==='ArrowUp'){
        e.preventDefault();
        if(field==='K'){ focus('gt730W_'+i); return; }        /* من العيار → الوزن */
        if(idx>0){ const pi=rows[idx-1].id.replace('gt730Row_',''); focus('gt730K_'+pi); }  /* لأعلى */
        else { focus('gtKarat'); }                             /* أول سطر → الحقل الرئيسي */
        return;
    }
    if(key==='ArrowRight'&&field==='K'){ e.preventDefault(); focus('gt730W_'+i); }
    if(key==='ArrowLeft'&&field==='W'){ e.preventDefault(); focus('gt730K_'+i); }
};
/* يجمع كل سبائك 730 المُدخَلة: الحقل الرئيسي + الصفوف الإضافية */
function _collectGT730Bars(){
    const bars=[];
    const aw=readNum('gtAmount');
    const ak=parseFloat(document.getElementById('gtKarat')?.value)||730;
    if(aw>0)bars.push({w:aw,k:ak});
    document.querySelectorAll('#gt730Bars [id^="gt730Row_"]').forEach(row=>{
        const i=row.id.replace('gt730Row_','');
        const w=readNum('gt730W_'+i);
        const k=parseFloat(String(document.getElementById('gt730K_'+i)?.value||'730').replace(',','.'))||730;
        if(w>0)bars.push({w,k});
    });
    return bars;
}
window.calcGTEq=()=>{
    if(document.getElementById('gtMetal').value!=='ذهب 730')return;
    /* عند الاستلام: اجمع كل السبائك (الرئيسي + الإضافية) */
    if(gtType==='take'){
        const bars=_collectGT730Bars();
        if(bars.length>1){
            const tw=bars.reduce((s,b)=>s+b.w,0);
            const pure=bars.reduce((s,b)=>s+b.w*b.k/1000,0);
            const eq730=bars.reduce((s,b)=>s+b.w*b.k/730,0);
            document.getElementById('gtEqBox').innerHTML=
                `${bars.length} سبيكة | الوزن الكلي: <strong>${fmt(tw,2)} غ</strong> | خالص م.24: <strong>${fmt(pure,3)} غ</strong> | مكافئ 730: <strong>${fmt(eq730,3)} غ</strong>`;
            return;
        }
    }
    const w=readNum('gtAmount');
    const k=parseFloat(String(document.getElementById('gtKarat')?.value||'').replace(',','.'))||730;
    const pure=w*k/1000;
    document.getElementById('gtEqBox').innerHTML=
        `الوزن: <strong>${fmt(w,2)} غ</strong> | عيار: <strong>${k}</strong> | خالص م.24: <strong>${fmt(pure,3)} غ</strong>`;
};
document.getElementById('gtAmount').addEventListener('input',window.calcGTEq);
window.showGTBalance=()=>{
    const c=document.getElementById('gtCustomer').value.trim();
    const m=document.getElementById('gtMetal').value;
    const box=document.getElementById('gtBalBox');
    if(!c){box.style.display='none';return}
    const b=getCustBal(c,m),unit=m==='دينار'?'دج':m==='دولار'?'USD':'غ';
    box.innerHTML=`👤 رصيد ${m}: <strong style="color:${b>=0?'var(--gr)':'var(--rd)'}">${fmt(b,2)} ${unit}</strong>`;
    box.style.display='block';
};
window.openGiveTake=(t)=>{
    gtType=(t==='give')?'give':'take';
    document.getElementById('gtTitle').textContent=(t==='give'?'🟢 تسليم (أعطيت)':'🔴 استلام (قبضت)')+' • v158';
    document.getElementById('gtSaveBtn').className=t==='give'?'bg':'br';
    document.getElementById('gtCustomer').value='';
    document.getElementById('gtAmount').value='';
    document.getElementById('gtMetal').value='دينار';
    document.getElementById('gtNote').value='';var _tb=document.getElementById('gtTakenBy');if(_tb)_tb.value='';
    const kEl=document.getElementById('gtKarat');if(kEl)kEl.value='730';
    /* تصفير قائمة سبائك 730 الإضافية */
    _gt730Cnt=0; const gb=document.getElementById('gt730Bars'); if(gb)gb.innerHTML='';
    window.toggleGTKarat();
    document.getElementById('gtBalBox').style.display='none';
    document.getElementById('gtModal').classList.add('active');
    setTimeout(()=>document.getElementById('gtCustomer').focus(),350);
};
window.saveGT=()=>{
    const c=document.getElementById('gtCustomer').value.trim();
    const m=document.getElementById('gtMetal').value;
    const a=readNum('gtAmount');
    const k=m==='ذهب 730'?(parseFloat(String(document.getElementById('gtKarat')?.value||'').replace(',','.'))||730):730;
    const isG730=m==='ذهب 730',isG24=m==='ذهب 24';
    /* استلام ذهب 730: قد يكون عدّة سبائك */
    let gt730Bars=null;
    if(isG730&&gtType==='take'){
        gt730Bars=_collectGT730Bars();
        if(!c||!gt730Bars.length)return toast('أدخل الاسم ووزن سبيكة واحدة على الأقل','error');
    }else{
        if(!c||isNaN(a)||a<=0)return toast('تأكد من البيانات','error');
    }
    const totW = gt730Bars?gt730Bars.reduce((s,b)=>s+b.w,0):a;
    const uniformK = gt730Bars?(gt730Bars.every(b=>b.k===gt730Bars[0].k)?gt730Bars[0].k:0):k;
    const finalAmount = gt730Bars
        ? gt730Bars.reduce((s,b)=>s+b.w*b.k/730,0)
        : (isG730?(a*k)/730:a);
    const note=document.getElementById('gtNote').value.trim();
    /* «من أخذه»: اسم زبون آخر (استلام أي نوع: دينار/دولار/أورو/ذهب 24/ذهب 730) */
    const _tbEl=document.getElementById('gtTakenBy');
    const takenBy=(gtType==='take'&&_tbEl&&_tbEl.style.display!=='none')?(_tbEl.value||'').trim():'';
    if(takenBy&&takenBy===c)return toast('«من أخذه» يجب أن يكون زبوناً مختلفاً عن الدافع','error');
    const dt=new Date().toLocaleDateString('fr-FR');
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});

    let barsAdd=[],barsRemove=[],barUpdates=[];
    if(gtType==='give'){
        if((B[m]||0)<finalAmount-0.001)return toast('⚠️ رصيد غير كافٍ','error');
        if(isG730||isG24){
            /* حارس صارم: الوزن الخام يجب أن يكون موجوداً فعلاً في الكوفر */
            const _pool=isG730?'730':'24';
            const _bars=isG730?g730:g24;
            const _avail=_bars.reduce((s,b)=>s+(Number(b.w)||0),0);
            if(_avail<a-0.001){
                return toast(`🚫 لا توجد سبائك كافية في الكوفر (متاح: ${fmt(_avail,2)} غ · مطلوب: ${fmt(a,2)} غ)`,'error');
            }
            const r=_pickBarsToRemove(_pool,a);
            /* تحقّق أن الاقتطاع غطّى الوزن كاملاً */
            const _covered=(r.barsRemove||[]).reduce((s,id)=>{const b=_bars.find(x=>x.id===id);return s+(b?Number(b.w)||0:0);},0)
                          +(r.barUpdates||[]).reduce((s,u)=>{const b=_bars.find(x=>x.id===u.id);return s+(b?(Number(b.w)||0)-(Number(u.newW)||0):0);},0);
            if(_covered<a-0.01){
                return toast('🚫 تعذّر تغطية الوزن من سبائك الكوفر — راجع المخزون','error');
            }
            barsRemove=r.barsRemove;barUpdates=r.barUpdates;
        }
    }else{
        /* مع «من أخذه»: الذهب لا يدخل الكوفر — مجرّد تحويل دَين بين زبونين، فلا نضيف سبائك */
        if(!takenBy){
            if(isG730){ gt730Bars.forEach(b=>{ barsAdd.push({id:uid(),pool:'730',w:b.w,k:b.k}); }); }
            else if(isG24){const bid=uid();barsAdd.push({id:bid,pool:'24',w:a,k:1000});}
        }
    }
    const dispBars={};
    barsAdd.forEach(b=>{
        dispBars[b.id]={
            desc:gtType==='take'?`استلام من ${c} (عيار ${b.k})`:`تسليم لـ ${c}`,
            dt,src:gtType==='take'?'استلام':'تسليم'
        };
    });
    /* فاتورة قبض 730 للأرشيف (قابلة للتعديل) */
    const gt730Inv=(gtType==='take'&&isG730&&gt730Bars&&gt730Bars.length)?{
        id:'GT730-'+uid(), t:'gt730', c, dt:new Date().toLocaleDateString('fr-FR'),
        items:gt730Bars.map(b=>({w:b.w,k:b.k,eq730:b.w*b.k/730})),
        tw:totW, eq730:finalAmount, note
    }:null;
    emitEvent('GT',
        {gtType,c,m,finalAmount,realW:isG730?totW:undefined,realK:isG730?(uniformK||730):undefined,note,barsAdd,barsRemove,barUpdates,takenBy:takenBy||undefined},
        {
            bars:Object.keys(dispBars).length?dispBars:undefined,
            invoice:gt730Inv||undefined,
            op:{c,t:gtType==='give'?'أعطيت':'استلمت',m,a:finalAmount,
                _ts:Date.now(),dt:nowStr,
                note:(takenBy?('أخذه: '+takenBy)+(note?(' · '+note):''):note),
                ...(isG730?{realW:totW,realK:(uniformK||'متعدد'),bars730:gt730Bars||undefined}:{})}
        }
    );
    document.getElementById('gtCustomer').value='';
    document.getElementById('gtAmount').value='';
    document.getElementById('gtNote').value='';var _tb=document.getElementById('gtTakenBy');if(_tb)_tb.value='';
    const gb=document.getElementById('gt730Bars'); if(gb)gb.innerHTML=''; _gt730Cnt=0;
    document.getElementById('gtBalBox').style.display='none';
    closeModal('gtModal');
    toast(gt730Bars&&gt730Bars.length>1?`✅ تم استلام ${gt730Bars.length} سبيكة`:'✅ تم الحفظ بنجاح');
};

/* ═══════════ DOLLAR ═══════════ */
/* ── حالة خالص/غير خالص للدولار ── */
let _dollPaid=true; /* افتراضي: خالص */
window.setDollPaid=(v)=>{
    _dollPaid=v;
    const isBuy=document.getElementById('dollarTitle').textContent.includes('شراء');
    document.getElementById('dollPaidBtn').style.background   =v?'var(--gr)':'transparent';
    document.getElementById('dollPaidBtn').style.color        =v?'#fff':'var(--t2)';
    document.getElementById('dollPaidBtn').style.borderColor  =v?'var(--gr)':'var(--border)';
    document.getElementById('dollUnpaidBtn').style.background =v?'transparent':'var(--rd)';
    document.getElementById('dollUnpaidBtn').style.color      =v?'var(--t2)':'#fff';
    document.getElementById('dollUnpaidBtn').style.borderColor=v?'var(--border)':'var(--rd)';
    const info=document.getElementById('dollPaidInfo');
    if(v){
        info.style.display='none';
    } else {
        if(isBuy){
            info.textContent='📋 غير خالص: الدولار يضاف لمخزونك والدينار يُسجَّل دَيناً على الزبون';
        } else {
            info.textContent='📋 غير خالص: الدينار يضاف لمخزونك والدولار يُسجَّل دَيناً على الزبون';
        }
        info.style.display='block';
    }
};
function _updDollarEq(){
    document.getElementById('dinarEq').textContent='= '+fmt(readNum('dollarAmount')*readNum('dollarRate')/100,2)+' DZD';
}
window.showDollarBalance=()=>{
    const c=document.getElementById('dollarCustomer').value.trim(),box=document.getElementById('dollarBalBox');
    if(!c){box.style.display='none';return}
    const bd=getCustBal(c,'دينار');
    const bu=getCustBal(c,'دولار');
    let html=`👤 `;
    if(Math.abs(bd)>0.001) html+=`دينار: <strong style="color:${bd>=0?'var(--gr)':'var(--rd)'}">${fmt(bd,0)} دج</strong>  `;
    if(Math.abs(bu)>0.001) html+=`دولار: <strong style="color:${bu>=0?'var(--gr)':'var(--rd)'}">${fmt(bu,2)} $</strong>`;
    if(Math.abs(bd)<0.001&&Math.abs(bu)<0.001) html+='لا يوجد رصيد سابق';
    box.innerHTML=html;
    box.style.display='block';
};
let _curCur='دولار';   /* العملة الحالية في نافذة العملة: دولار أو أورو */
window.openDollar=(t,prefillCust,cur)=>{
    _curCur=(cur==='أورو')?'أورو':'دولار';
    const sym=_curCur==='أورو'?'€':'$';
    const rate=_curCur==='أورو'?(euroRate||0):(dollarRate||0);
    document.getElementById('dollarTitle').textContent=(t==='buy'?'شراء ':'بيع ')+_curCur+' '+sym;
    document.getElementById('dollarCustomer').value=prefillCust||'';
    document.getElementById('dollarAmount').value='';
    document.getElementById('dollarRate').value=rate;
    document.getElementById('dollarParty').value='';
    document.getElementById('dollarParty').placeholder=t==='buy'?'👤 من أخذه (اختياري)':('👤 المسلم — من أعطاك '+_curCur+' (اختياري)');
    document.getElementById('dollarBalBox').style.display='none';
    document.getElementById('dinarEq').textContent='= 0 DZD';
    document.getElementById('dollPaidInfo').style.display='none';
    _dollPaid=true;
    setDollPaid(true);
    document.getElementById('dollarModal').classList.add('active');
    if(prefillCust&&typeof showDollarBalance==='function'){try{showDollarBalance();}catch(e){}}
    setTimeout(()=>document.getElementById(prefillCust?'dollarAmount':'dollarCustomer').focus(),350);
};
window.saveDollar=()=>{
    const c=document.getElementById('dollarCustomer').value.trim();
    const a=readNum('dollarAmount');
    const _defRate=_curCur==='أورو'?(euroRate||0):(dollarRate||0);
    const r=readNum('dollarRate')||_defRate;
    const party=document.getElementById('dollarParty').value.trim();
    if(!c||isNaN(a)||a<=0)return toast('تأكد من البيانات','error');
    const isBuy=document.getElementById('dollarTitle').textContent.includes('شراء');
    const paid=_dollPaid;
    const dinarVal=a*r/100;
    if(isBuy&&paid&&B.دينار<dinarVal-0.001)return toast('⚠️ رصيد الدينار غير كافٍ','error');
    if(!isBuy&&(B[_curCur]||0)<a-0.001&&!party)return toast('⚠️ رصيد '+_curCur+' غير كافٍ','error');
    /* حدّث سعر العملة المناسبة */
    if(_curCur==='أورو'){ euroRate=r; if(!isBuy)euroSellRate=r; else euroBuyRate=r; }
    else { dollarRate=r; if(!isBuy)dollarSellRate=r; else dollarBuyRate=r; }
    save();
    const did='DOLL-'+uid();
    const dt=new Date().toLocaleDateString('fr-FR');
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    const _di={id:did,c,party,isBuy,paid,a,r,dinar:dinarVal,dt,cur:_curCur};
    emitEvent('DOLLAR',
        {c,isBuy,paid,a,r,dinarVal,party,cur:_curCur},
        {dollInvoice:_di,op:{c,t:(isBuy?'شراء ':'بيع ')+_curCur,m:_curCur,a,_ts:Date.now(),dt:nowStr,dr:r,party,paid,did,cur:_curCur}}
    );
    window._editRestore=null;
    document.getElementById('dollarCustomer').value='';
    document.getElementById('dollarAmount').value='';
    document.getElementById('dollarParty').value='';
    document.getElementById('dollarBalBox').style.display='none';
    closeModal('dollarModal');
    toast(paid?('✅ تمت عملية '+_curCur+' (خالص)'):('📋 تمت عملية '+_curCur+' (غير خالص — أُضيفت للديون)'));
};
window.openEuro=(t,prefillCust)=>openDollar(t,prefillCust,'أورو');
document.getElementById('dollarAmount').addEventListener('input',_updDollarEq);
document.getElementById('dollarRate').addEventListener('input',_updDollarEq);

/* ═══════════ تعديل الفواتير (دولار/دبي/رافيناج) — إبطال ثم فتح معبّأ، مع استرجاع عند الإلغاء ═══════════ */
window._editRestore=null;
window._flushPendingEdit=()=>{
    const er=window._editRestore; if(!er)return;
    window._editRestore=null;
    if(typeof _reemitSnapshot==='function')_reemitSnapshot(er.snap);
    if(typeof _hideRafEditBanner==='function')_hideRafEditBanner();
};
window.editDoll=(id)=>{
    _flushPendingEdit();
    const d=dollInvoices.find(x=>x.id===id); if(!d)return;
    if(!confirm('تعديل عملية الدولار؟ ستُحذف القديمة وتُفتح للتعديل، ثم احفظ.'))return;
    const snap=_invSnapshot('dollInvoice',id); if(!snap){toast('تعذّر التعديل','error');return;}
    _voidByInvId('dollInvoice',id);
    openDollar(d.isBuy?'buy':'sell');
    document.getElementById('dollarCustomer').value=d.c||'';
    document.getElementById('dollarAmount').value=d.a!=null?d.a:'';
    document.getElementById('dollarRate').value=d.r!=null?d.r:dollarRate;
    document.getElementById('dollarParty').value=d.party||'';
    if(typeof setDollPaid==='function')setDollPaid(d.paid!==false);
    if(typeof _updDollarEq==='function')_updDollarEq();
    window._editRestore={modalId:'dollarModal',snap};
    toast('✏️ عدّل ثم احفظ','info');
};
window.editDubInv=(id)=>{
    _flushPendingEdit();
    const d=dubaiInvoices.find(x=>x.id===id); if(!d)return;
    if(!confirm('تعديل عملية دبي؟ ستُحذف القديمة وتُفتح للتعديل، ثم احفظ.'))return;
    const snap=_invSnapshot('dubaiInvoice',id); if(!snap){toast('تعذّر التعديل','error');return;}
    _voidByInvId('dubaiInvoice',id);
    openDubai(d.buy?'buy':'sell');
    document.getElementById('dubaiOffice').value=d.c||'';
    document.getElementById('dubaiWeight').value=d.w!=null?d.w:'';
    document.getElementById('dubaiPrice').value=d.sp!=null?d.sp:'';
    document.getElementById('dubaiDisc').value=d.disc!=null?d.disc:'0';
    try{const _rf=document.getElementById('dubaiRate'); if(_rf)_rf.value=(d.rate!=null?d.rate:'');}catch(e){}
    try{document.getElementById('dubaiWeight').dispatchEvent(new Event('input'));}catch(e){}
    window._editRestore={modalId:'dubaiModal',snap};
    toast('✏️ عدّل ثم احفظ','info');
};
window.editRafInv=(id)=>{
    _flushPendingEdit();
    const r=rafInvoices.find(x=>x.id===id); if(!r)return;
    if(typeof _invBarsConsumedF==='function' && _invBarsConsumedF('rafInvoice',id)){
        toast('🚫 لا يمكن تعديل رافيناج خرج اللانقو المستلَم منه من الكوفر حتى لا تتلخبط الحسابات','error');
        return;
    }
    if(!confirm('تعديل عملية الرافيناج؟ ستُحذف القديمة وتُفتح للتعديل، ثم احفظ.'))return;
    const snap=_invSnapshot('rafInvoice',id); if(!snap){toast('تعذّر التعديل','error');return;}
    _voidByInvId('rafInvoice',id);
    switchPage('raffinage');
    document.getElementById('rafCustomer').value=r.c||'';
    const rows=r.rows||[];
    if(typeof rafRows!=='undefined'){ rafRows=Math.max(rafRows||5,rows.length); }
    if(typeof initRafTable==='function')initRafTable();
    rows.forEach((row,idx)=>{
        const i=idx+1;
        const we=document.getElementById('rafW_'+i), ke=document.getElementById('rafK_'+i);
        if(we)we.value=row.w!=null?row.w:'';
        if(ke)ke.value=row.k!=null?row.k:'';
    });
    const setV=(id,v)=>{const el=document.getElementById(id);if(el)el.value=(v!=null?v:'0');};
    setV('rafFee',r.feeRate); setV('rafSawared',r.sawared); setV('rafLanqo',r.lanqo);
    if(typeof calcRaf==='function')calcRaf();
    window._editRestore={page:'raffinage',snap};
    _showRafEditBanner();
    toast('✏️ عدّل ثم احفظ','info');
};
function _showRafEditBanner(){
    let b=document.getElementById('rafEditBanner');
    if(!b){
        b=document.createElement('div');
        b.id='rafEditBanner';
        b.style.cssText='position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:9999;background:#c2410c;color:#fff;border-radius:10px;padding:.45rem .8rem;display:flex;align-items:center;gap:.7rem;box-shadow:0 4px 16px rgba(194,65,12,.4);font-family:Tajawal,sans-serif;font-size:.82rem';
        document.body.appendChild(b);
    }
    b.innerHTML=`✏️ وضع تعديل الرافيناج <button onclick="cancelRafEdit()" style="background:rgba(255,255,255,.25);border:none;color:#fff;border-radius:6px;padding:.2rem .65rem;font-weight:800;cursor:pointer;font-family:inherit">إلغاء</button>`;
    b.style.display='flex';
}
window._hideRafEditBanner=()=>{ const b=document.getElementById('rafEditBanner'); if(b)b.style.display='none'; };
window.cancelRafEdit=()=>{ _flushPendingEdit(); if(typeof resetRafForm==='function')resetRafForm(); toast('↩️ أُلغي التعديل واستُعيدت الفاتورة','info'); };

/* ═══════════ SHIPPING ═══════════ */
window.openShipping=()=>{
    document.getElementById('shipWeight').value='';document.getElementById('shipPrice').value='';document.getElementById('shipOffice').value='';
    var _sn=document.getElementById('shipName');if(_sn)_sn.value='';
    document.getElementById('shipModal').classList.add('active');
    if(window._acAttach)_acAttach('shipName');
    setTimeout(()=>document.getElementById('shipWeight').focus(),350);
};
window.saveShip=()=>{
    const w=parseFloat(document.getElementById('shipWeight').value);
    const p=parseFloat(document.getElementById('shipPrice').value)||0;
    const o=document.getElementById('shipOffice').value.trim();
    const name=(document.getElementById('shipName')?document.getElementById('shipName').value:'').trim();
    if(isNaN(w)||w<=0||!o)return toast('تأكد من البيانات','error');
    const rc=Math.round(w*999/1000*100)/100;
    /* سطر تكلفة الشحن: «الاسم شحن» بدل «شحن» فقط */
    const costCust=name?(name+' شحن'):'شحن';
    /* إن لم يكفِ مخزون 24: لا نخصم من المخزون، ونسجّل الوزن على اسم الشاحن */
    const enough=(B['ذهب 24']>=w-0.001);
    let barsRemove=[],barUpdates=[],shipperName;
    if(enough){
        const r=_pickBarsToRemove('24',w);barsRemove=r.barsRemove;barUpdates=r.barUpdates;
    }else{
        if(!name)return toast('⚠️ مخزون 24 لا يكفي — أدخل اسم الشاحن لتسجيل الوزن عليه','error');
        shipperName=name;   /* الوزن يُسجَّل على اسم الشاحن، والمخزون يبقى كما هو */
    }
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    emitEvent('SHIP',
        {o,w,rc,p,barsRemove,barUpdates,costCust,shipperName,name:name||undefined},
        {op:{c:o,t:'شحن',m:'ذهب 24',a:w,_ts:Date.now(),dt:nowStr,sp:p,rc,
             ...(name?{note:'الشاحن: '+name+(shipperName?' · على حسابه (مخزون غير كافٍ)':'')}:{})}}
    );
    closeModal('shipModal');
    toast(shipperName?`🚢 تم الشحن — سُجّل ${fmt(w,2)} غ على «${name} شحن»`:'🚢 تم إرسال الشحنة');
    printShipPDF({office:o,weight:w,received:rc,price:p});
};

function printShipPDF({office,weight,received,price}){
    const now=new Date();
    const dateStr=now.toLocaleDateString('ar-DZ',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
    const timeStr=now.toLocaleTimeString('ar-DZ',{hour:'2-digit',minute:'2-digit'});
    const user=document.getElementById('currentUserDisplay').textContent||'—';
    const totalUSD=price>0?(received*price).toFixed(2):null;
    const invoiceNum='SH-'+Date.now().toString().slice(-6);

    const html=`<!doctype html>
<html dir="rtl" lang="ar">
<head>
<meta charset="utf-8">
<title>فاتورة شحن ${invoiceNum}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Segoe UI',Arial,sans-serif;background:#fff;color:#111;padding:2cm;font-size:14px}
.logo{text-align:center;margin-bottom:1.5rem}
.logo h1{font-size:2rem;color:#b8860b;letter-spacing:1px}
.logo p{color:#666;font-size:.9rem}
.title{text-align:center;font-size:1.4rem;font-weight:700;color:#b8860b;margin:1rem 0;
       border-top:2px solid #b8860b;border-bottom:2px solid #b8860b;padding:.5rem}
.meta{display:flex;justify-content:space-between;margin-bottom:1.5rem;color:#555;font-size:.85rem}
table{width:100%;border-collapse:collapse;margin:1rem 0}
th{background:#b8860b;color:#fff;padding:.6rem 1rem;text-align:right;font-size:.95rem}
td{padding:.6rem 1rem;border-bottom:1px solid #e5e0d0;font-size:.95rem}
tr:last-child td{border-bottom:none}
.total-row td{font-weight:700;font-size:1.1rem;color:#b8860b;border-top:2px solid #b8860b}
.footer{margin-top:2rem;text-align:center;color:#999;font-size:.8rem;border-top:1px solid #ddd;padding-top:1rem}
.sign{margin-top:3rem;display:flex;justify-content:space-between}
.sign div{text-align:center;width:40%}
.sign div p:first-child{border-top:1px solid #aaa;padding-top:.3rem;color:#555;font-size:.85rem}
@media print{body{padding:1cm}.no-print{display:none}}
</style>
</head>
<body>
<div class="logo">
    <h1>🥇 GoldPro</h1>
    <p>نظام إدارة الذهب</p>
</div>
<div class="title">🚢 فاتورة شحن</div>
<div class="meta">
    <span>رقم الفاتورة: <strong>${invoiceNum}</strong></span>
    <span>${dateStr} — ${timeStr}</span>
    <span>المستخدم: <strong>${user}</strong></span>
</div>
<table>
    <thead><tr><th>البيان</th><th>القيمة</th></tr></thead>
    <tbody>
        <tr><td>المكتب / الجهة المستلِمة</td><td><strong>${office}</strong></td></tr>
        <tr><td>الوزن المُرسَل</td><td><strong>${weight.toFixed(3)} غ</strong> (ذهب 24)</td></tr>
        <tr><td>الوزن المستلَم (بعد خصم 0.1٪)</td><td><strong>${received.toFixed(3)} غ</strong></td></tr>
        ${price>0?`<tr><td>سعر الغرام</td><td>${price} $/غ</td></tr>`:''}
        ${totalUSD?`<tr class="total-row"><td>القيمة الإجمالية</td><td>${totalUSD} $</td></tr>`:''}
    </tbody>
</table>
<div class="sign">
    <div><p>توقيع المُرسِل</p><br><br></div>
    <div><p>توقيع المُستلِم</p><br><br></div>
</div>
<div class="footer">GoldPro — وثيقة رسمية للشحن | ${dateStr}</div>
<script>window.onload=()=>{window.print();}<\/script>
</body></html>`;

    const w2=window.open('','_blank','width=800,height=700');
    if(w2){w2.document.write(html);w2.document.close();}
    else toast('فعّل النوافذ المنبثقة لطباعة الفاتورة','error');
}

/* ═══════════ EXPENSE ═══════════ */
window.toggleExpCur=()=>{
    const isDzd=document.querySelector('input[name="expCur"]:checked').value==='دينار';
    document.getElementById('expLblDzd').style.background=isDzd?'var(--gold)':'var(--card2)';
    document.getElementById('expLblDzd').style.color=isDzd?'#fff':'var(--t)';
    document.getElementById('expLblUsd').style.background=isDzd?'var(--card2)':'var(--gold)';
    document.getElementById('expLblUsd').style.color=isDzd?'var(--t)':'#fff';
    document.getElementById('expCustomerWrap').style.display=isDzd?'none':'block';
    document.getElementById('expAmount').placeholder=isDzd?'💰 القيمة (دج)':'💰 القيمة ($)';
    if(!isDzd)setTimeout(()=>document.getElementById('expCustomer').focus(),100);
};
window.openExpense=()=>{
    document.getElementById('expAmount').value='';
    document.getElementById('expNote').value='';
    document.getElementById('expCustomer').value='';
    /* إعادة ضبط على دينار */
    document.querySelector('input[name="expCur"][value="دينار"]').checked=true;
    document.getElementById('expLblDzd').style.background='var(--gold)';
    document.getElementById('expLblDzd').style.color='#fff';
    document.getElementById('expLblUsd').style.background='var(--card2)';
    document.getElementById('expLblUsd').style.color='var(--t)';
    document.getElementById('expCustomerWrap').style.display='none';
    document.getElementById('expAmount').placeholder='💰 القيمة (دج)';
    document.getElementById('expModal').classList.add('active');
    setTimeout(()=>document.getElementById('expAmount').focus(),350);
};
window.saveExp=()=>{
    const a=readNum('expAmount');
    const n=document.getElementById('expNote').value.trim();
    const cur=document.querySelector('input[name="expCur"]:checked').value;
    if(!a||a<=0)return toast('حدد قيمة المصروف','error');
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    if(cur==='دولار'){
        const cust=document.getElementById('expCustomer').value.trim();
        if(!cust)return toast('أدخل اسم الزبون للمصاريف بالدولار','error');
        emitEvent('EXPENSE',{cur,a,n,cust},{op:{c:cust,t:'مصاريف',m:'دولار',a,_ts:Date.now(),dt:nowStr,note:n}});
        closeModal('expModal');
        toast(`💸 مصاريف ${a.toLocaleString('fr-FR')}$ — مسجّلة لصالح ${cust} (علينا له)`);
    }else{
        if(B.دينار<a-0.001)return toast('⚠️ السيولة غير كافية','error');
        emitEvent('EXPENSE',{cur,a,n},{op:{c:n||'مصاريف',t:'مصاريف',m:'دينار',a,_ts:Date.now(),dt:nowStr}});
        closeModal('expModal');toast('💸 تم خصم المصروف');
    }
};

/* ═══════════ DUBAI ═══════════ */
let _dubaiMode='sell';   /* 'sell' = بيع دبي · 'buy' = شراء دبي */
window.openDubaiChoice=()=>{
    const useAsk=(typeof ask_user_input_v0==='undefined');
    /* نافذة اختيار بسيطة */
    let m=document.getElementById('dubaiChoiceModal');
    if(!m){m=document.createElement('div');m.id='dubaiChoiceModal';m.className='modal-overlay';document.body.appendChild(m);}
    m.innerHTML=`<div class="modal-box" style="max-width:320px">
        <div class="modal-header"><h3 style="font-size:.95rem">🏙️ دبي</h3><button class="close-btn" onclick="closeModal('dubaiChoiceModal')">✕</button></div>
        <div style="padding:1rem;display:flex;flex-direction:column;gap:.7rem">
            <button class="bg" style="padding:.9rem;font-size:1rem" onclick="closeModal('dubaiChoiceModal');openDubai('sell')">💰 بيع دبي</button>
            <button class="btn-settle" style="padding:.9rem;font-size:1rem;background:rgba(16,185,129,.12);color:#059669;border-color:#059669" onclick="closeModal('dubaiChoiceModal');openDubai('buy')">🛒 شراء دبي</button>
        </div></div>`;
    m.classList.add('active');
};
window.openDubai=(mode)=>{
    _dubaiMode=(mode==='buy')?'buy':'sell';
    const t=document.getElementById('dubaiModalTitle');
    if(t)t.textContent=_dubaiMode==='buy'?'🛒 شراء دبي':'💰 بيع دبي';
    const btn=document.querySelector('#dubaiModal .bg');
    if(btn)btn.textContent=_dubaiMode==='buy'?'🛒 شراء':'💾 ترحيل';
    try{ const _rf=document.getElementById('dubaiRate'); if(_rf&&!_rf.value){ const _lr=(dollInvoices.find(x=>x&&x.isBuy===false&&Number(x.r)>0)||{}).r||dollarSellRate||dollarRate; if(_lr)_rf.value=_lr; } }catch(e){}
    document.getElementById('dubaiOffice').value='';document.getElementById('dubaiWeight').value='';
    document.getElementById('dubaiPrice').value=liveSpotPrice>0?liveSpotPrice:'';
    document.getElementById('dubaiDisc').value='0';
    document.getElementById('dubaiTotal').textContent='💰 0 USD';
    document.getElementById('dubaiModal').classList.add('active');
    setTimeout(()=>document.getElementById('dubaiOffice').focus(),350);
};
const _modalFields={
    dubaiFields:['dubaiOffice','dubaiWeight','dubaiPrice','dubaiDisc'],
    dollarFields:['dollarCustomer','dollarAmount','dollarRate','dollarParty'],
    shipFields:['shipWeight','shipPrice','shipOffice','shipName'],
};
const _modalSave={
    dubaiFields:()=>saveDubai(),
    dollarFields:()=>saveDollar(),
    shipFields:()=>saveShip(),
};
window.modalNav=(e,group,idx)=>{
    const fields=_modalFields[group];
    if(e.key==='ArrowDown'||e.key==='Enter'){
        e.preventDefault();
        if(idx<fields.length-1)document.getElementById(fields[idx+1]).focus();
        else _modalSave[group]();
    }else if(e.key==='ArrowUp'){
        e.preventDefault();
        if(idx>0)document.getElementById(fields[idx-1]).focus();
    }
};
/* alias للتوافق مع dubaiNav القديم */
window.dubaiNav=(e,idx)=>modalNav(e,'dubaiFields',idx);
/* ══ حاسبة سعر البيع في دبي ══ */
/* مفتاح خاص بحاسبة دبي — خارج نطاق gp12_ حتى لا يُمسح عند إعادة الضبط */
const _dcKey=()=>'dc_calc_vals_'+(typeof _SITE!=='undefined'&&_SITE?_SITE+'_':'')+(_currentUser||'_');
window._dubaiCalcVals=null;
window._loadDubaiCalc=()=>{ try{ window._dubaiCalcVals=JSON.parse(localStorage.getItem(_dcKey())||'null'); }catch(e){ window._dubaiCalcVals=null; } if(window._dubaiCalcVals&&typeof _applyDubaiCalcSettings==='function')_applyDubaiCalcSettings(window._dubaiCalcVals); };
function _saveDubaiCalcInputs(){
    const vals={
        disc    :document.getElementById('dcDisc').value,
        ship    :document.getElementById('dcShip').value,
        dollar  :document.getElementById('dcDollar').value,
        expenses:document.getElementById('dcExpenses').value
    };
    try{localStorage.setItem(_dcKey(),JSON.stringify(vals));}catch(e){}
    window._dubaiCalcVals=vals;
    /* مزامنة عبر الأجهزة: تُحفظ ضمن إعدادات Firebase */
    if(typeof _scheduleSave==='function')_scheduleSave();
}
/* تطبيق إعدادات دبي الواردة من جهاز آخر */
window._applyDubaiCalcSettings=(vals)=>{
    if(!vals||typeof vals!=='object')return;
    try{localStorage.setItem(_dcKey(),JSON.stringify(vals));}catch(e){}
    window._dubaiCalcVals=vals;
    const set=(id,v)=>{const e=document.getElementById(id); if(e&&v!==undefined&&document.activeElement!==e)e.value=v;};
    set('dcDisc',vals.disc); set('dcShip',vals.ship); set('dcDollar',vals.dollar); set('dcExpenses',vals.expenses);
    if(typeof _refreshDubaiSell==='function')_refreshDubaiSell();
    const m=document.getElementById('dubaiCalcModal');
    if(m&&m.classList.contains('active')&&typeof calcDubaiSell==='function')calcDubaiSell();
};

/* ═══════════ تصوير السبائك → Google Vision OCR → تعبئة الفاتورة ═══════════ */
const _VISION_KEY='gp_vision_key';
function _getVisionKey(){
    const s=(typeof window!=='undefined'&&window._sharedVisionKey)||'';
    if(s)return s;
    try{return localStorage.getItem(_VISION_KEY)||'';}catch(e){return '';}
}
window.saveVisionKey=()=>{
    const v=(document.getElementById('visionKeyInput').value||'').trim();
    try{localStorage.setItem(_VISION_KEY,v);}catch(e){}
    if(typeof _saveSharedVisionKey==='function'){
        _saveSharedVisionKey(v)
            .then(()=>toast(v?'✅ حُفظ المفتاح لكل المستخدمين':'تم مسح المفتاح','success'))
            .catch(()=>toast('✅ حُفظ بجهازك (تعذّر الحفظ المشترك — تأكّد من القواعد)','info'));
    }else{
        toast(v?'✅ حُفظ المفتاح':'تم مسح المفتاح','info');
    }
};
/* ═══════════ تحويل ذهب البيع لرأس المال (حساب «حانوت» بمكافئ 24 بالسالب) ═══════════ */
function _goldSaleTotal730(){
    const bk=_netBuckets();
    const tb=(typeof _tarbahTotalW==='function')?_tarbahTotalW():0;
    return bk.raw_730 + bk.raw_24*(1000/730) + tb;
}
function _ensureToCapModal(){
    if(document.getElementById('toCapModal'))return;
    const div=document.createElement('div');
    div.className='modal-overlay'; div.id='toCapModal';
    div.innerHTML=`<div class="modal" style="max-width:420px">
        <div class="modal-handle"></div>
        <h3 style="font-size:.95rem">🏦 تحويل ذهب البيع لرأس المال</h3>
        <div style="background:var(--card2);border-radius:8px;padding:.6rem;margin-bottom:.6rem;font-size:.82rem;display:flex;justify-content:space-between">
            <span style="color:var(--t2)">ذهب البيع الحالي</span><strong id="tcAvail" style="color:var(--g400)"></strong>
        </div>
        <label style="font-size:.78rem;color:var(--t2);display:block;margin-bottom:.3rem">الوزن المراد تحويله (غ عيار 730)</label>
        <input id="tcW" type="text" inputmode="decimal" dir="ltr" oninput="liveNum(this);_tcCalc()"
            style="width:100%;padding:.65rem;border:1.5px solid var(--border);border-radius:8px;font-size:1rem;font-family:inherit;text-align:right;box-sizing:border-box;margin-bottom:.5rem">
        <label style="font-size:.78rem;color:var(--t2);display:block;margin-bottom:.3rem">حساب رأس المال</label>
        <input id="tcCust" type="text" oninput="_tcCalc()"
            style="width:100%;padding:.6rem;border:1.5px solid var(--border);border-radius:8px;font-size:.95rem;font-family:inherit;box-sizing:border-box;margin-bottom:.5rem">
        <div id="tcPreview" style="font-size:.78rem;line-height:1.8;background:var(--card2);border-radius:8px;padding:.6rem;margin-bottom:.6rem"></div>
        <div class="mactions">
            <button class="bgy" onclick="closeModal('toCapModal')">إلغاء</button>
            <button class="bg" onclick="confirmToCapital()">✅ تحويل</button>
        </div>
    </div>`;
    document.body.appendChild(div);
    try{ if(typeof window._acAttach==='function')window._acAttach('tcCust'); }catch(e){}
}
window.openToCapital=()=>{
    _ensureToCapModal();
    const tot=_goldSaleTotal730();
    document.getElementById('tcAvail').textContent=fmt(tot,2)+' غ (730)';
    document.getElementById('tcW').value=tot>0?String(Math.round(tot*100)/100).replace('.',','):'';
    const cu=document.getElementById('tcCust'); if(!cu.value)cu.value='حانوت';
    _tcCalc();
    document.getElementById('toCapModal').classList.add('active');
    setTimeout(()=>{const w=document.getElementById('tcW'); if(w){w.focus(); try{w.select();}catch(e){}}},320);
};
window._tcCalc=()=>{
    const w=readNum('tcW')||0;
    const c=(document.getElementById('tcCust').value||'').trim();
    const pv=document.getElementById('tcPreview'); if(!pv)return;
    if(w<=0||!c){pv.innerHTML='<span style="color:var(--t3)">أدخل الوزن واسم الحساب</span>';return;}
    const w24=w*730/1000;
    const before=getCustBal(c,'ذهب 24'), after=before-w24;
    const tot=_goldSaleTotal730();
    const lb=v=>v<-0.001?`<span style="color:#16a34a">${fmt(v,3)}</span>`:v>0.001?`<span style="color:#dc2626">${fmt(v,3)}</span>`:'0';
    pv.innerHTML=`🔄 المكافئ: ${fmt(w,2)} غ 730 × 730 ÷ 1000 = <b>${fmt(w24,3)} غ 24</b><br>`+
        `🏦 ${c} (ذهب 24): ${lb(before)} ← <b>${lb(after)}</b><br>`+
        `🪙 ذهب البيع: ${fmt(tot,2)} ← <b>${fmt(tot-w,2)} غ</b>`;
};
window.confirmToCapital=()=>{
    const w=readNum('tcW');
    const c=(document.getElementById('tcCust').value||'').trim();
    if(!w||w<=0){toast('⚠️ أدخل الوزن','error');return;}
    if(!c){toast('⚠️ أدخل اسم الحساب','error');return;}
    const w24=Math.round(w*730/1000*1000)/1000;
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    emitEvent('TO_CAPITAL',{c,w730:w,w24},
        {op:{c,t:'تحويل لرأس المال',m:'ذهب 24',a:w24,_ts:Date.now(),dt:nowStr,
             note:'من ذهب البيع: '+fmt(w,2)+' غ 730 = '+fmt(w24,3)+' غ 24'}});
    closeModal('toCapModal');
    toast(`🏦 حُوّل ${fmt(w,2)} غ (730) = ${fmt(w24,3)} غ 24 إلى ${c}`,'success');
};
/* ═══════════ تدقيق السيولة: كل عملية غيّرت الدينار + الرصيد بعدها ═══════════ */
function _ensureLiqAuditModal(){
    if(document.getElementById('liqAuditModal'))return;
    const div=document.createElement('div');
    div.id='liqAuditModal'; div.className='modal-overlay';
    div.onclick=(e)=>{ if(e.target===div) closeModal('liqAuditModal'); };
    div.innerHTML=`
    <div class="modal-box" style="max-width:640px;width:96vw">
        <div class="modal-header">
            <h3 style="font-size:.95rem;color:#0ea5e9">📋 تدقيق السيولة — <span id="liqAuCount">0</span> عملية</h3>
            <button class="close-btn" onclick="closeModal('liqAuditModal')">✕</button>
        </div>
        <div style="padding:.6rem .7rem">
            <input id="liqAuSearch" type="text" placeholder="🔍 بحث بالاسم أو نوع العملية" oninput="_renderLiqAudit()"
                style="width:100%;box-sizing:border-box;padding:.5rem .6rem;border:1.5px solid var(--border);border-radius:8px;font-family:inherit;font-size:.85rem;background:var(--card);color:var(--t);margin-bottom:.5rem">
            <div style="max-height:62vh;overflow:auto;border:1px solid var(--border);border-radius:10px">
                <table style="width:100%;border-collapse:collapse;font-size:.78rem">
                    <thead style="position:sticky;top:0;background:var(--card2);z-index:1">
                        <tr style="color:var(--t2)">
                            <th style="padding:.45rem;text-align:right">التاريخ</th>
                            <th style="padding:.45rem;text-align:right">العملية</th>
                            <th style="padding:.45rem;text-align:left">Δ السيولة</th>
                            <th style="padding:.45rem;text-align:left">الرصيد بعده</th>
                        </tr>
                    </thead>
                    <tbody id="liqAuBody"></tbody>
                </table>
            </div>
            <div style="text-align:center;font-weight:900;margin-top:.6rem;font-size:.92rem">الرصيد الختامي: <span id="liqAuFinal" style="color:var(--g400)"></span> دج</div>
        </div>
    </div>`;
    document.body.appendChild(div);
}
window.openLiqAudit=()=>{
    _ensureLiqAuditModal();
    const se=document.getElementById('liqAuSearch'); if(se)se.value='';
    _renderLiqAudit();
    document.getElementById('liqAuditModal').classList.add('active');
};
window._renderLiqAudit=()=>{
    const body=document.getElementById('liqAuBody'); if(!body)return;
    const all=(window._liqTrail||[]).slice().reverse();          /* الأحدث أولاً */
    const q=((document.getElementById('liqAuSearch')||{}).value||'').trim().toLowerCase();
    const L=q?all.filter(r=>(r.lbl||'').toLowerCase().includes(q)):all;
    document.getElementById('liqAuCount').textContent=all.length;
    document.getElementById('liqAuFinal').textContent=fmt(B.دينار||0,0);
    const MAX=600, shown=L.slice(0,MAX);
    body.innerHTML=shown.map(r=>{
        const pos=r.delta>0, col=pos?'#16a34a':'#dc2626';
        const dt=r.ts?new Date(r.ts).toLocaleString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'—';
        return `<tr style="border-top:1px solid var(--border)">
            <td style="padding:.45rem;color:var(--t3);white-space:nowrap;font-size:.7rem">${dt}</td>
            <td style="padding:.45rem;color:var(--t)">${r.lbl}</td>
            <td style="padding:.45rem;text-align:left;direction:ltr;color:${col};font-weight:800;white-space:nowrap">${pos?'+':'−'}${fmt(Math.abs(r.delta),0)}</td>
            <td style="padding:.45rem;text-align:left;direction:ltr;color:var(--t);white-space:nowrap">${fmt(r.after,0)}</td>
        </tr>`;
    }).join('')+(L.length>MAX?`<tr><td colspan="4" style="padding:.6rem;text-align:center;color:var(--t3);font-size:.72rem">عُرضت آخر ${MAX} من ${L.length} — استعمل البحث للمزيد</td></tr>`:'')
      +(!L.length?'<tr><td colspan="4" style="padding:1rem;text-align:center;color:var(--t3)">لا عمليات</td></tr>':'');
};
window.saveSpotWorker=()=>{
    let v=(document.getElementById('spotWorkerInput').value||'').trim();
    if(v&&!/^https:\/\//i.test(v))v='https://'+v;
    try{localStorage.setItem('gp_spot_worker',v);}catch(e){}
    if(typeof _resetSpotRoute==='function')_resetSpotRoute();
    if(typeof _scheduleSave==='function')_scheduleSave();      /* يصل للأجهزة الأخرى */
    toast(v?'✅ حُفظ رابط خادم السعر — جاري الجلب…':'تم مسح رابط خادم السعر','success');
    try{fetchSpotPrice();}catch(e){}
};
window.saveTelegramConfig=()=>{
    const t=(document.getElementById('tgToken').value||'').trim();
    const c=(document.getElementById('tgChat').value||'').trim();
    const auto=!!(document.getElementById('tgAuto')&&document.getElementById('tgAuto').checked);
    try{
        localStorage.setItem('gp_tg_token',t);
        localStorage.setItem('gp_tg_chat',c);
        localStorage.setItem('gp_tg_auto',auto?'1':'0');
    }catch(e){}
    toast((t&&c)?'✅ حُفظت إعدادات تلغرام':'تم مسح إعدادات تلغرام','success');
};
/* اكتشاف معرّف الدردشة: يقرأ آخر الرسائل التي استقبلها البوت ويعرض الدردشات المتاحة للاختيار */
window.detectTelegramChat=async()=>{
    const token=(document.getElementById('tgToken').value||'').trim()||localStorage.getItem('gp_tg_token')||'';
    const box=document.getElementById('tgChatPick');
    if(!token){ toast('⚠️ أدخل رمز البوت أولاً','error'); return; }
    toast('🔍 جاري البحث عن الدردشات...','info');
    try{
        const r=await fetch('https://api.telegram.org/bot'+token+'/getUpdates?limit=100');
        const j=await r.json().catch(()=>({}));
        if(!r.ok||!j.ok){ toast('❌ '+((j&&j.description)||'رمز البوت غير صحيح'),'error'); return; }
        const seen=new Map();
        (j.result||[]).forEach(u=>{
            const m=u.message||u.channel_post||u.edited_message||u.edited_channel_post||u.my_chat_member||u.chat_member;
            const ch=m&&m.chat; if(!ch) return;
            const id=String(ch.id);
            const title=ch.title||[ch.first_name,ch.last_name].filter(Boolean).join(' ')||ch.username||id;
            seen.set(id,{id,title,type:ch.type});
        });
        if(!seen.size){
            if(box)box.innerHTML='';
            toast('لم يُعثر على دردشات — أضف البوت إلى القناة/المجموعة وأرسل فيها رسالة ثم حاول مجدداً','info');
            return;
        }
        const list=[...seen.values()];
        if(list.length===1){
            document.getElementById('tgChat').value=list[0].id;
            if(box)box.innerHTML='';
            toast('✅ وُجد المعرّف: '+list[0].title,'success');
            return;
        }
        if(box){
            box.innerHTML='<div style="font-size:.68rem;color:var(--t2);margin-bottom:.3rem;text-align:right">اختر الدردشة:</div>'+
                list.map(c=>`<button onclick="_pickTgChat('${c.id}')" style="display:block;width:100%;margin-bottom:.3rem;padding:.45rem;border-radius:8px;border:1px solid #229ED9;background:rgba(34,158,217,.08);color:var(--t);cursor:pointer;font-family:Tajawal,Arial,sans-serif;font-size:.74rem;text-align:right">${c.title} <span style="color:var(--t3)">(${c.type})</span></button>`).join('');
        }
        window._tgFound=list;
    }catch(e){
        toast('❌ تعذّر الاتصال بتلغرام — تحقّق من الإنترنت','error');
    }
};
window._pickTgChat=(id)=>{
    const c=(window._tgFound||[]).find(x=>x.id===String(id));
    document.getElementById('tgChat').value=String(id);
    const box=document.getElementById('tgChatPick'); if(box)box.innerHTML='';
    toast('✅ اخترت: '+(c?c.title:id),'success');
};
window.onBarPhoto=(e)=>{
    const file=e.target.files&&e.target.files[0]; if(!file)return; e.target.value='';
    const key=_getVisionKey();
    if(!key){ toast('⚠️ أدخل مفتاح Google Vision في الإعدادات أولاً','error'); return; }
    toast('📷 جاري قراءة الصورة...','info');
    const fr=new FileReader();
    fr.onload=async ev=>{
        const b64=String(ev.target.result).split(',')[1];
        let res,raw;
        try{
            res=await fetch('https://vision.googleapis.com/v1/images:annotate?key='+encodeURIComponent(key),{
                method:'POST',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({requests:[{image:{content:b64},features:[{type:'DOCUMENT_TEXT_DETECTION'}]}]})
            });
        }catch(err){ alert('🚫 تعذّر الاتصال بـ Vision (شبكة أو منع):\n'+((err&&err.message)||err)); return; }
        try{ raw=await res.text(); }catch(_){ raw=''; }
        let data={}; try{ data=JSON.parse(raw); }catch(_){}
        const errMsg=(data.error&&data.error.message)||(data.responses&&data.responses[0]&&data.responses[0].error&&data.responses[0].error.message);
        if(!res.ok||errMsg){ alert('🚫 خطأ Vision (HTTP '+res.status+'):\n'+(errMsg||raw||'بلا تفاصيل')); return; }
        const text=(data.responses&&data.responses[0]&&data.responses[0].fullTextAnnotation&&data.responses[0].fullTextAnnotation.text)||'';
        if(!text){ alert('Vision لم يُرجِع أي نص — جرّب صورة أوضح وأقرب.'); return; }
        const bars=_parseBars(text);
        if(!bars.length){ alert('قرأ Vision النصّ التالي لكن لم أجد أزواج عيار/وزن:\n\n'+text); return; }
        _showBarsReview(bars);
    };
    fr.readAsDataURL(file);
};
/* العيار = عدد صحيح 500–999، الوزن = رقم عشري؛ يُقرنان بأي ترتيب */
function _parseBars(text){
    const raw=String(text);
    /* ورقة تحليل XRF: فيها Au + وزن بجانبه g → سبيكة واحدة بقيم دقيقة */
    if(/\bAu\b/i.test(raw) && /(Poids|\d+(?:[.,]\d+)?\s*g\b)/i.test(raw)){
        const xb=_parseXrf(raw);
        if(xb.length) return xb;
    }
    /* ملصقات برتقالية: العيار صحيح 500–999، الوزن عشري، يُقرنان بأي ترتيب */
    const toks=(raw.replace(/,/g,'.').match(/\d+(?:\.\d+)?/g)||[]);
    const bars=[]; let cur={k:0,w:0};
    const push=()=>{ if(cur.k||cur.w){bars.push(cur);cur={k:0,w:0};} };
    for(const t of toks){
        const n=parseFloat(t);
        const isKarat=(t.indexOf('.')<0 && n>=500 && n<=999);
        if(isKarat){ if(cur.k) push(); cur.k=n; }
        else { if(cur.w) push(); cur.w=n; }
        if(cur.k&&cur.w) push();
    }
    push();
    return bars.filter(b=>b.w>0);
}
/* ورقة/أوراق تحليل: لكل Au عياره، ويُقرن بأقرب وزن (Poids/g) — يدعم عدّة أوراق */
function _parseXrf(raw){
    const s=String(raw).replace(/,/g,'.');
    /* مواضع كل العيارات: "Au <رقم>" */
    const karats=[]; let m;
    const reAu=/\bAu\b[^0-9]{0,6}(\d{3}(?:\.\d+)?)/gi;
    while((m=reAu.exec(s))!==null){ karats.push({pos:m.index, k:Math.round(parseFloat(m[1]))}); }
    /* مواضع كل الأوزان: "Poids : <رقم>" أو "<رقم> g" */
    const weights=[];
    const reP=/Poids[^0-9]{0,6}(\d+(?:\.\d+)?)/gi;
    while((m=reP.exec(s))!==null){ weights.push({pos:m.index, w:parseFloat(m[1])}); }
    if(!weights.length){
        const reG=/(\d+(?:\.\d+)?)\s*g\b/gi;
        while((m=reG.exec(s))!==null){ weights.push({pos:m.index, w:parseFloat(m[1])}); }
    }
    /* لكل عيار: اقرن بأقرب وزن يأتي بعده (وإلا أقرب وزن مطلقاً) */
    const usedW=new Set(); const bars=[];
    for(const ka of karats){
        let best=-1,bestD=Infinity;
        for(let i=0;i<weights.length;i++){
            if(usedW.has(i))continue;
            const after=weights[i].pos>=ka.pos;
            const d=(after?0:1e9)+Math.abs(weights[i].pos-ka.pos);
            if(d<bestD){bestD=d;best=i;}
        }
        const w=best>=0?weights[best].w:0; if(best>=0)usedW.add(best);
        if(ka.k>0||w>0)bars.push({k:ka.k||0,w:w||0});
    }
    /* لو لم نجد أي Au لكن وُجدت أوزان فقط */
    if(!bars.length){ for(const wt of weights){ if(wt.w>0)bars.push({k:0,w:wt.w}); } }
    return bars;
}
function _showBarsReview(bars){
    let m=document.getElementById('barsReviewModal');
    if(!m){ m=document.createElement('div'); m.id='barsReviewModal'; m.className='modal-overlay'; document.body.appendChild(m); }
    const rows=bars.map((b,i)=>`
        <div class="brRow" style="display:flex;gap:.4rem;align-items:center;margin-bottom:.4rem">
            <span style="color:var(--t2);font-size:.8rem;width:1.3rem">${i+1}</span>
            <input id="brK_${i}" value="${b.k||''}" inputmode="numeric" placeholder="العيار" style="flex:1;padding:.5rem;border:1.5px solid var(--border);border-radius:8px;text-align:center;background:var(--card);color:var(--t);font-family:inherit">
            <input id="brW_${i}" value="${b.w||''}" inputmode="decimal" placeholder="الوزن" style="flex:1;padding:.5rem;border:1.5px solid var(--border);border-radius:8px;text-align:center;background:var(--card);color:var(--t);font-family:inherit">
            <button onclick="this.closest('.brRow').remove()" style="background:transparent;border:none;color:#dc2626;font-size:1.1rem;cursor:pointer">🗑</button>
        </div>`).join('');
    m.innerHTML=`<div class="modal-box" style="max-width:430px">
        <div class="modal-header"><h3 style="font-size:.95rem">📷 مراجعة السبائك (${bars.length})</h3><button class="close-btn" onclick="closeModal('barsReviewModal')">✕</button></div>
        <div style="padding:.9rem">
            <div style="font-size:.72rem;color:var(--t2);text-align:center;margin-bottom:.6rem">راجع الأرقام وعدّلها ثم أدرجها في الفاتورة</div>
            <div style="display:flex;gap:.4rem;margin-bottom:.3rem;font-size:.7rem;color:var(--t3)"><span style="width:1.3rem"></span><span style="flex:1;text-align:center">العيار</span><span style="flex:1;text-align:center">الوزن (غ)</span><span style="width:1.3rem"></span></div>
            <div id="barsReviewList" style="max-height:48vh;overflow-y:auto">${rows}</div>
            <button onclick="confirmBarsReview(${bars.length})" style="width:100%;margin-top:.6rem;padding:.65rem;border:none;border-radius:10px;background:#16a34a;color:#fff;font-weight:800;font-size:.9rem;font-family:inherit;cursor:pointer">✅ إدراج في الفاتورة</button>
        </div></div>`;
    m.classList.add('active');
}
window.confirmBarsReview=(n)=>{
    const out=[];
    for(let i=0;i<n;i++){
        const ke=document.getElementById('brK_'+i), we=document.getElementById('brW_'+i);
        if(!ke||!we)continue;
        const k=parseFloat(String(ke.value||'').replace(',','.'))||0;
        const w=parseFloat(String(we.value||'').replace(',','.'))||0;
        if(w>0) out.push({k,w});
    }
    if(!out.length){ toast('لا سبائك للإدراج','error'); return; }
    _fillInvFromBars(out);
    closeModal('barsReviewModal');
    toast('✅ أُدرجت '+out.length+' سبيكة','success');
};
function _fillInvFromBars(bars){
    for(const b of bars){
        let target=null;
        for(let i=1;i<=invRows;i++){
            const we=document.getElementById('inv_w_'+i);
            if(we && !(parseInvNum(we.value)>0)){ target=i; break; }
        }
        if(target==null){ addInvRow(true); target=invRows; }
        const we=document.getElementById('inv_w_'+target), ke=document.getElementById('inv_k_'+target);
        if(we) we.value=String(b.w);
        if(ke && b.k>0) ke.value=String(b.k);
        if(typeof calcInvRow==='function') calcInvRow(target);
    }
    if(typeof saveDraft==='function') saveDraft();
}

/* ═══════════ ترباح — ملاحظات حرّة (وزنها يُضاف لعرض «ذهب البيع» فقط) ═══════════ */
/* مجموع أوزان الترباح (غرامات) — للعرض في بطاقة ذهب البيع */
window._tarbahTotalW=()=>{
    try{
        const num=v=>{const n=parseFloat(String(v||'').replace(/\s/g,'').replace(',','.'));return isFinite(n)?n:0;};
        return (window._tarbahList||[]).reduce((s,x)=>s+Math.max(0,num(x.weight)),0);
    }catch(e){return 0;}
};
const _tarbahKey=()=>'tarbah_notes_'+(typeof _SITE!=='undefined'&&_SITE?_SITE+'_':'')+(_currentUser||'_');
window._tarbahList=[];
window._tarbahDel=[];                 /* شواهد الحذف (tombstones) — تمنع عودة المحذوف وتمنع مسح الجديد */
const _tarbahDelKey=()=>_tarbahKey()+'_del';
/* سلة محذوفات الترباح: نسخ كاملة من المحذوف + شواهد لما أُفرغ/استُرجع من السلة (للمزامنة) */
window._tarbahTrash=[];
window._tarbahGone=[];
const _tarbahTrashKey=()=>_tarbahKey()+'_trash';
const _tarbahGoneKey=()=>_tarbahKey()+'_gone';
window._loadTarbah=()=>{
    try{ window._tarbahList=JSON.parse(localStorage.getItem(_tarbahKey())||'[]')||[]; }catch(e){ window._tarbahList=[]; }
    try{ window._tarbahDel=JSON.parse(localStorage.getItem(_tarbahDelKey())||'[]')||[]; }catch(e){ window._tarbahDel=[]; }
    try{ window._tarbahTrash=JSON.parse(localStorage.getItem(_tarbahTrashKey())||'[]')||[]; }catch(e){ window._tarbahTrash=[]; }
    try{ window._tarbahGone=JSON.parse(localStorage.getItem(_tarbahGoneKey())||'[]')||[]; }catch(e){ window._tarbahGone=[]; }
    if(typeof _renderTarbahList==='function')_renderTarbahList();
};
/* تسلسل القائمة + شواهد الحذف معاً للمزامنة السحابية */
window._tarbahSerialize=()=>{ try{return JSON.stringify({list:(window._tarbahList||[]),del:(window._tarbahDel||[]),trash:(window._tarbahTrash||[]),gone:(window._tarbahGone||[])});}catch(e){return '{"list":[],"del":[]}';} };
function _tarbahSaveTrashLocal(){
    try{localStorage.setItem(_tarbahTrashKey(),JSON.stringify(window._tarbahTrash||[]));}catch(e){}
    try{localStorage.setItem(_tarbahGoneKey(),JSON.stringify(window._tarbahGone||[]));}catch(e){}
}
function _tarbahPersist(){
    try{localStorage.setItem(_tarbahKey(),JSON.stringify(window._tarbahList||[]));}catch(e){}
    try{localStorage.setItem(_tarbahDelKey(),JSON.stringify(window._tarbahDel||[]));}catch(e){}
    _tarbahSaveTrashLocal();
    if(typeof _scheduleSave==='function')_scheduleSave();   /* مزامنة عبر الأجهزة عبر إعدادات Firebase */
}
/* دمج الوارد من السحابة بدل استبداله: اتحاد بالمعرّف ناقص المحذوف — فلا تختفي إضافة حديثة */
window._applyTarbah=(jsonStr)=>{
    try{
        const inc=JSON.parse(jsonStr);
        let incList, incDel;
        if(Array.isArray(inc)){ incList=inc; incDel=[]; }               /* الصيغة القديمة: مصفوفة فقط */
        else if(inc&&typeof inc==='object'){ incList=Array.isArray(inc.list)?inc.list:[]; incDel=Array.isArray(inc.del)?inc.del:[]; }
        else return;
        const del=new Set([...(window._tarbahDel||[]),...incDel]);      /* اتحاد شواهد الحذف */
        const byId=new Map();
        (window._tarbahList||[]).forEach(x=>{ if(x&&x.id)byId.set(x.id,x); });          /* المحلي أولاً (يحفظ الترتيب والتفاصيل) */
        (incList||[]).forEach(x=>{ if(x&&x.id&&!byId.has(x.id))byId.set(x.id,x); });     /* ثم الجديد من السحابة */
        window._tarbahList=[...byId.values()].filter(x=>!del.has(x.id)); /* احذف ما في الشواهد فقط */
        window._tarbahDel=[...del];
        /* دمج السلة: اتحاد بالمعرّف ناقص ما أُفرغ أو استُرجع */
        const incTrash=(inc&&!Array.isArray(inc)&&Array.isArray(inc.trash))?inc.trash:[];
        const incGone=(inc&&!Array.isArray(inc)&&Array.isArray(inc.gone))?inc.gone:[];
        const gone=new Set([...(window._tarbahGone||[]),...incGone]);
        const tById=new Map();
        (window._tarbahTrash||[]).forEach(x=>{ if(x&&x.id)tById.set(x.id,x); });
        incTrash.forEach(x=>{ if(x&&x.id&&!tById.has(x.id))tById.set(x.id,x); });
        window._tarbahTrash=[...tById.values()].filter(x=>!gone.has(x.id)).sort((a,b)=>(b._delAt||0)-(a._delAt||0)).slice(0,300);
        window._tarbahGone=[...gone];
        try{localStorage.setItem(_tarbahKey(),JSON.stringify(window._tarbahList));}catch(e){}
        try{localStorage.setItem(_tarbahDelKey(),JSON.stringify(window._tarbahDel));}catch(e){}
        _tarbahSaveTrashLocal();
        if(typeof _renderTarbahList==='function')_renderTarbahList();
        if(document.getElementById('tarbahTrashModal')?.classList.contains('active'))_renderTarbahTrash();
    }catch(e){}
};
let _tbType='buy';
window._setTbType=(t)=>{
    _tbType=t;
    const b=document.getElementById('tbBuyBtn'), s=document.getElementById('tbSellBtn');
    if(!b||!s)return;
    const base='flex:1;padding:.5rem;border-radius:8px;font-weight:800;font-size:.85rem;cursor:pointer;font-family:inherit;border:1.5px solid;';
    b.style.cssText=base+(t==='buy'?'background:#16a34a;color:#fff;border-color:#16a34a':'background:transparent;color:#16a34a;border-color:#16a34a');
    s.style.cssText=base+(t==='sell'?'background:#dc2626;color:#fff;border-color:#dc2626':'background:transparent;color:#dc2626;border-color:#dc2626');
};
function _ensureTarbahModal(){
    if(document.getElementById('tarbahModal'))return;
    const div=document.createElement('div');
    div.id='tarbahModal'; div.className='modal-overlay';
    div.onclick=(e)=>{ if(e.target===div) closeModal('tarbahModal'); };  /* ضغط الخلفية يُغلق */
    div.innerHTML=`
    <div class="modal-box" style="max-width:420px">
        <div class="modal-header">
            <h3 style="font-size:.95rem">📒 ترباح — ملاحظات</h3>
            <button class="close-btn" onclick="closeModal('tarbahModal')">✕</button>
        </div>
        <div style="padding:.9rem;display:flex;flex-direction:column;gap:.7rem">
            <div style="font-size:.72rem;color:var(--t2);text-align:center">ملاحظات حرّة فقط — لا تدخل في أي حساب أو رصيد</div>
            <div style="display:flex;gap:.4rem">
                <button id="tbBuyBtn" onclick="_setTbType('buy')">🟢 شراء</button>
                <button id="tbSellBtn" onclick="_setTbType('sell')">🔴 بيع</button>
            </div>
            <input id="tbName" type="text" placeholder="الاسم" autocomplete="off" style="padding:.6rem;border:1.5px solid var(--border);border-radius:8px;font-family:inherit;font-size:.9rem;box-sizing:border-box;background:var(--card);color:var(--t)">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:.4rem">
                <input id="tbWeight" type="text" inputmode="decimal" placeholder="الميزان (غ)" style="padding:.6rem;border:1.5px solid var(--border);border-radius:8px;font-family:inherit;font-size:.9rem;box-sizing:border-box;text-align:center;background:var(--card);color:var(--t)">
                <input id="tbPrice" type="text" inputmode="decimal" placeholder="السعر" style="padding:.6rem;border:1.5px solid var(--border);border-radius:8px;font-family:inherit;font-size:.9rem;box-sizing:border-box;text-align:center;background:var(--card);color:var(--t)">
            </div>
            <button onclick="addTarbah()" style="width:100%;padding:.6rem;border:none;border-radius:10px;background:#7c3aed;color:#fff;font-weight:800;font-size:.9rem;font-family:inherit;cursor:pointer">➕ إضافة</button>
            <div id="tarbahList" style="display:flex;flex-direction:column;gap:.4rem;max-height:42vh;overflow-y:auto"></div>
        </div>
    </div>`;
    document.body.appendChild(div);
}
window.openTarbah=()=>{
    _ensureTarbahModal();
    _setTbType('buy');
    _renderTarbahList();
    document.getElementById('tarbahModal').classList.add('active');
    setTimeout(()=>document.getElementById('tbName')?.focus(),300);
};
window.addTarbah=()=>{
    const g=id=>(document.getElementById(id).value||'').trim();
    const name=g('tbName'),weight=g('tbWeight'),price=g('tbPrice');
    if(!name&&!weight&&!price){ toast('اكتب شيئاً أولاً','error'); return; }
    window._tarbahList.unshift({id:'tb'+Date.now()+Math.random().toString(36).slice(2,6),type:_tbType,name,weight,price});
    _tarbahPersist(); _renderTarbahList(); try{updAll();}catch(e){}
    ['tbName','tbWeight','tbPrice'].forEach(id=>document.getElementById(id).value='');
    document.getElementById('tbName').focus();
};
window.delTarbah=(id)=>{
    const _it=(window._tarbahList||[]).find(x=>x.id===id);
    if(_it){ (window._tarbahTrash=window._tarbahTrash||[]).unshift({..._it,_delAt:Date.now()}); window._tarbahTrash=window._tarbahTrash.slice(0,300); }
    window._tarbahList=(window._tarbahList||[]).filter(x=>x.id!==id);
    if(id&&(window._tarbahDel=window._tarbahDel||[]).indexOf(id)===-1)window._tarbahDel.push(id);  /* شاهد حذف ليبقى محذوفاً عبر الأجهزة */
    _tarbahPersist(); _renderTarbahList(); try{updAll();}catch(e){}
};
function _renderTarbahList(){
    const box=document.getElementById('tarbahList'); if(!box)return;
    const L=window._tarbahList||[];
    const _tc=document.getElementById('tbTrashCount'); if(_tc){ const n=(window._tarbahTrash||[]).length; _tc.textContent=n?'('+n+')':''; }
    if(!L.length){ box.innerHTML='<div style="text-align:center;color:var(--t2);font-size:.8rem;padding:1rem">لا ملاحظات بعد</div>'; return; }
    const num=v=>{ const n=parseFloat(String(v||'').replace(/\s/g,'').replace(',','.')); return isFinite(n)?n:0; };
    let totW=0, wpSum=0, wSum=0, pSum=0, pCount=0;
    L.forEach(x=>{ const w=num(x.weight), p=num(x.price);
        if(w>0) totW+=w;
        if(w>0&&p>0){ wpSum+=w*p; wSum+=w; }
        if(p>0){ pSum+=p; pCount++; }
    });
    const avg = wSum>0 ? wpSum/wSum : (pCount>0 ? pSum/pCount : 0);
    const summary=`<div style="position:sticky;top:0;z-index:1;display:flex;justify-content:space-around;gap:.5rem;background:var(--card2);border:1px solid var(--border);border-radius:10px;padding:.55rem;margin-bottom:.2rem">
        <div style="text-align:center;color:var(--t)"><div style="color:var(--t2);font-size:.68rem">مجموع الميزان</div><strong style="font-size:.9rem">${fmt(totW,2)} غ</strong></div>
        <div style="text-align:center;color:var(--t)"><div style="color:var(--t2);font-size:.68rem">متوسط السعر</div><strong style="font-size:.9rem">${avg>0?fmt(avg,0):'—'}</strong></div>
    </div>`;
    const items=L.map(x=>{
        const badge=x.type==='sell'
            ?'<span style="color:#dc2626;font-weight:800">بيع</span> · '
            :x.type==='buy'?'<span style="color:#16a34a;font-weight:800">شراء</span> · ':'';
        return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:.5rem;background:var(--card2);border:1px solid var(--border);border-radius:10px;padding:.55rem .7rem">
            <div style="font-size:.85rem;line-height:1.5;color:var(--t)">
                ${badge}<strong style="color:var(--t)">${x.name||'—'}</strong>${x.weight?` · ⚖️ ${x.weight}`:''}${x.price?` · 💵 ${x.price}`:''}
            </div>
            <button onclick="delTarbah('${x.id}')" style="background:transparent;border:none;color:#dc2626;font-size:1.05rem;cursor:pointer;padding:.2rem">🗑</button>
        </div>`;
    }).join('');
    box.innerHTML=summary+items;
}
window._renderTarbahList=_renderTarbahList;

/* ═══ سلة محذوفات الترباح ═══ */
function _ensureTarbahTrashModal(){
    if(document.getElementById('tarbahTrashModal'))return;
    const div=document.createElement('div');
    div.id='tarbahTrashModal'; div.className='modal-overlay';
    div.onclick=(e)=>{ if(e.target===div) closeModal('tarbahTrashModal'); };
    div.innerHTML=`
    <div class="modal-box" style="max-width:420px">
        <div class="modal-header">
            <h3 style="font-size:.95rem">🗑️ سلة محذوفات الترباح</h3>
            <button class="close-btn" onclick="closeModal('tarbahTrashModal')">✕</button>
        </div>
        <div style="padding:.9rem;display:flex;flex-direction:column;gap:.6rem">
            <div id="tarbahTrashList" style="display:flex;flex-direction:column;gap:.4rem;max-height:55vh;overflow-y:auto"></div>
            <button onclick="emptyTarbahTrash()" style="width:100%;padding:.5rem;border-radius:10px;border:1.5px solid #dc2626;background:transparent;color:#dc2626;font-weight:800;font-size:.82rem;font-family:inherit;cursor:pointer">إفراغ السلة نهائياً</button>
        </div>
    </div>`;
    document.body.appendChild(div);
}
window.openTarbahTrash=()=>{
    _ensureTarbahTrashModal();
    _renderTarbahTrash();
    document.getElementById('tarbahTrashModal').classList.add('active');
};
function _renderTarbahTrash(){
    const box=document.getElementById('tarbahTrashList'); if(!box)return;
    const T=window._tarbahTrash||[];
    if(!T.length){ box.innerHTML='<div style="text-align:center;color:var(--t2);font-size:.8rem;padding:1rem">السلة فارغة</div>'; return; }
    box.innerHTML=T.map(x=>{
        const badge=x.type==='sell'?'<span style="color:#dc2626;font-weight:800">بيع</span> · ':x.type==='buy'?'<span style="color:#16a34a;font-weight:800">شراء</span> · ':'';
        const when=x._delAt?new Date(x._delAt).toLocaleString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'';
        return `<div style="display:flex;align-items:center;justify-content:space-between;gap:.5rem;background:var(--card2);border:1px solid var(--border);border-radius:10px;padding:.55rem .7rem">
            <div style="font-size:.84rem;line-height:1.5;color:var(--t)">
                ${badge}<strong>${x.name||'—'}</strong>${x.weight?` · ⚖️ ${x.weight}`:''}${x.price?` · 💵 ${x.price}`:''}
                <div style="font-size:.66rem;color:var(--t3)">حُذف: ${when}</div>
            </div>
            <div style="display:flex;gap:.3rem;flex-shrink:0">
                <button onclick="restoreTarbah('${x.id}')" title="استرجاع" style="background:rgba(22,163,74,.12);border:1px solid #16a34a;color:#16a34a;border-radius:8px;padding:.3rem .5rem;font-size:.75rem;font-weight:800;cursor:pointer;font-family:inherit">↩️ استرجاع</button>
                <button onclick="purgeTarbah('${x.id}')" title="حذف نهائي" style="background:transparent;border:none;color:#dc2626;font-size:1rem;cursor:pointer">✖</button>
            </div>
        </div>`;
    }).join('');
}
window._renderTarbahTrash=_renderTarbahTrash;
function _tarbahGoneAdd(id){ if(id&&(window._tarbahGone=window._tarbahGone||[]).indexOf(id)===-1)window._tarbahGone.push(id); }
window.restoreTarbah=(id)=>{
    const it=(window._tarbahTrash||[]).find(x=>x.id===id); if(!it)return;
    window._tarbahTrash=window._tarbahTrash.filter(x=>x.id!==id);
    _tarbahGoneAdd(id);
    const {_delAt,...rest}=it;
    /* معرّف جديد: القديم عليه شاهد حذف فلا يعود بالمزامنة */
    window._tarbahList.unshift({...rest,id:'tb'+Date.now()+Math.random().toString(36).slice(2,6)});
    _tarbahPersist(); _renderTarbahList(); _renderTarbahTrash(); try{updAll();}catch(e){}
    toast('↩️ استُرجعت الملاحظة','success');
};
window.purgeTarbah=(id)=>{
    window._tarbahTrash=(window._tarbahTrash||[]).filter(x=>x.id!==id);
    _tarbahGoneAdd(id);
    _tarbahPersist(); _renderTarbahList(); _renderTarbahTrash();
};
window.emptyTarbahTrash=()=>{
    const T=window._tarbahTrash||[];
    if(!T.length)return;
    if(!confirm('إفراغ سلة الترباح نهائياً؟ ('+T.length+' عنصر)'))return;
    T.forEach(x=>_tarbahGoneAdd(x.id));
    window._tarbahTrash=[];
    _tarbahPersist(); _renderTarbahList(); _renderTarbahTrash();
    toast('تم إفراغ السلة','info');
};
function _restoreDubaiCalcInputs(){
    try{
        const raw=localStorage.getItem(_dcKey());
        if(!raw)return false;
        const v=JSON.parse(raw);
        if(v.disc    !==undefined) document.getElementById('dcDisc').value    =v.disc;
        if(v.ship    !==undefined) document.getElementById('dcShip').value    =v.ship;
        if(v.dollar  !==undefined) document.getElementById('dcDollar').value  =v.dollar;
        if(v.expenses!==undefined) document.getElementById('dcExpenses').value=v.expenses;
        return !!(v.disc||v.ship||v.dollar||v.expenses);
    }catch(e){return false;}
}
window.openDubaiCalc=()=>{
    /* اجلب سعر البورصة اللحظي فوراً عند الفتح */
    try{ if(typeof fetchSpotPrice==='function')fetchSpotPrice(); }catch(e){}
    /* استعادة القيم المحفوظة */
    const hadSaved=_restoreDubaiCalcInputs();
    /* إذا لم تكن قيمة للدولار محفوظة، نأخذها من الإعدادات */
    const dEl=document.getElementById('dcDollar');
    if(!dEl.value) dEl.value=dollarRate;
    /* ربط الحفظ التلقائي عند كل تغيير (مرة واحدة فقط لكل حقل) */
    ['dcDisc','dcShip','dcDollar','dcExpenses'].forEach(id=>{
        const el=document.getElementById(id);
        if(el&&!el._dcSave){el._dcSave=true;el.addEventListener('input',_saveDubaiCalcInputs);}
    });
    /* احفظ فوراً (تشمل قيمة الدولار المُعبَّأة برمجياً) */
    _saveDubaiCalcInputs();
    document.getElementById('dubaiCalcModal').classList.add('active');
    autoCalcDubai();
};
/* تحديث تلقائي عند تغيّر السعر اللحظي إذا كانت النافذة مفتوحة وبها قيم */
function autoCalcDubai(){
    /* حدّث حقل السعر في نموذج دبي إذا كان مفتوحاً */
    const dubaiMod=document.getElementById('dubaiModal');
    if(dubaiMod&&dubaiMod.classList.contains('active')&&liveSpotPrice>0){
        const prEl=document.getElementById('dubaiPrice');
        if(prEl&&!prEl._userEdited) prEl.value=liveSpotPrice;
    }
    const modal=document.getElementById('dubaiCalcModal');
    if(!modal||!modal.classList.contains('active'))return;
    const disc=document.getElementById('dcDisc').value;
    if(!disc)return; /* لا تحسب بدون قيم */
    calcDubaiSell();
}
window.calcDubaiSell=()=>{
    const spot    =liveSpotPrice;
    const disc    =parseFloat(document.getElementById('dcDisc').value)||0;
    const ship    =parseFloat(document.getElementById('dcShip').value)||0;
    const dollar  =parseFloat(document.getElementById('dcDollar').value)||dollarRate;
    const expenses=parseFloat(document.getElementById('dcExpenses').value)||0;
    const res=document.getElementById('dcResult');
    if(!spot){
        res.textContent='⚠️ سعر الشاشة اللحظي غير متاح بعد';
        res.style.color='var(--rd)';
        return;
    }
    /* المعادلة: ((سعر الشاشة - الخصم) × 32.15 - الشحن) ÷ 100 × الدولار × 0.73 - المصاريف */
    const result=((spot-disc)*32.15 - ship)/100*dollar*0.73 - expenses;
    /* تقريب النتيجة للألف الأعلى وحذف الكسر */
    const rounded=Math.ceil(result/1000)*1000;
    const fmt=v=>v.toLocaleString('fr-FR',{minimumFractionDigits:0,maximumFractionDigits:0});
    res.innerHTML=`<span style="font-size:.72rem;color:var(--t2)">سعر الشاشة: ${spot.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})} $/أوقية</span><br>
        <span style="font-size:1.4rem;color:var(--gr);font-weight:900">${fmt(rounded)}</span>`;
    /* تحديث الشارة في الهيدر */
    document.getElementById('dubaiSellResult').textContent=fmt(rounded);
};

/* يحسب سعر بيع دبي تلقائياً من القيم المحفوظة + السعر اللحظي، دون فتح الحاسبة */
window._refreshDubaiSell=()=>{
    const el=document.getElementById('dubaiSellResult');
    if(!el||!liveSpotPrice)return;
    let disc=0,ship=0,dollar=dollarRate,expenses=0;
    try{
        const raw=localStorage.getItem(_dcKey());
        if(raw){const v=JSON.parse(raw);
            disc=parseFloat(v.disc)||0; ship=parseFloat(v.ship)||0;
            dollar=parseFloat(v.dollar)||dollarRate; expenses=parseFloat(v.expenses)||0;}
    }catch(e){}
    const result=((liveSpotPrice-disc)*32.15 - ship)/100*dollar*0.73 - expenses;
    const rounded=Math.ceil(result/1000)*1000;
    el.textContent=rounded.toLocaleString('fr-FR',{minimumFractionDigits:0,maximumFractionDigits:0});
};

window.saveDubai=()=>{
    const o=document.getElementById('dubaiOffice').value.trim();
    const w=parseFloat(document.getElementById('dubaiWeight').value);
    const sp=parseFloat(document.getElementById('dubaiPrice').value);
    const disc=parseFloat(document.getElementById('dubaiDisc').value)||0;
    if(!o||isNaN(w)||w<=0||isNaN(sp)||sp<=0)return toast('تأكد من البيانات','error');
    const usd=Math.max(0,(sp-disc)*w/31.1035);
    const did=(_dubaiMode==='buy'?'DUBB-':'DUB-')+uid();
    const dt=new Date().toLocaleDateString('fr-FR');
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    const _rateFld=parseFloat(String((document.getElementById('dubaiRate')||{}).value||'').replace(/\s/g,'').replace(',','.'));
    const _sellRate=(isFinite(_rateFld)&&_rateFld>0)?_rateFld:((dollInvoices.find(x=>x&&x.isBuy===false&&Number(x.r)>0)||{}).r||dollarRate);

    if(_dubaiMode==='buy'){
        /* شراء دبي = عكس البيع في حساب المكتب فقط (لا يمسّ المخزون) */
        const _dub={id:did,c:o,w,sp,disc,usd,dt,rate:_sellRate,buy:true};
        emitEvent('DUBAI_BUY',
            {o,w,sp,disc,usd,rate:_sellRate},
            {dubaiInvoice:_dub,op:{c:o,t:'شراء دبي',m:'دولار',a:-usd,_ts:Date.now(),dt:nowStr,sentW:w,sp,disc,did,rate:_sellRate,buy:true}}
        );
        window._editRestore=null;   /* امسح استعادة التعديل حتى لا تُستعاد الفاتورة القديمة */
        closeModal('dubaiModal');
        toast('🛒 تمّ شراء دبي — زاد ذهب المكتب ونقص دولاره','success');
        return;
    }
    /* بيع دبي: الوزن كلّه يُطرح من حساب ذهب المكتب (−w) ولا يمسّ المخزون إطلاقاً.
       الزائد عن رصيد المكتب يبقى دَيناً في حسابه (يقلبه نحو الأحمر) لا يُخصم من المخزون. */
    const _dub={id:did,c:o,w,sp,disc,usd,dt,rate:_sellRate};
    emitEvent('DUBAI',
        {o,w,sp,disc,usd,rate:_sellRate},
        {dubaiInvoice:_dub,op:{c:o,t:'بيع دبي',m:'دولار',a:usd,_ts:Date.now(),dt:nowStr,sentW:w,sp,disc,did,rate:_sellRate}}
    );
    window._editRestore=null;
    closeModal('dubaiModal');
    toast('🏙️ تم ترحيل عملية دبي');
    /* تنزيل تلقائي مُلغى — اعرض من الأرشيف 👁 */
};
['dubaiWeight','dubaiPrice','dubaiDisc'].forEach(id=>{
    document.getElementById(id).addEventListener('input',()=>{
        /* إذا عدّل المستخدم السعر يدوياً — لا نعيد الكتابة فوقه */
        if(id==='dubaiPrice') document.getElementById('dubaiPrice')._userEdited=true;
        const w=parseFloat(document.getElementById('dubaiWeight').value)||0;
        const sp=parseFloat(document.getElementById('dubaiPrice').value)||0;
        const disc=parseFloat(document.getElementById('dubaiDisc').value)||0;
        document.getElementById('dubaiTotal').textContent='💰 '+fmt(Math.max(0,(sp-disc)*w/31.1035),2)+' USD';
    });
});

/* ═══ تفاصيل العملية (helper مشترك بين السجل والفاتورة) ═══ */
/* عرض فقط: سطر «تحويل وارد» للهدف يظهر أعطيت (أحمر) أو استلمت (أخضر) حسب اتجاه الرصيد — لا يمسّ الحسابات */
function _xferDisp(o){
    if(o && o.t==='تحويل وارد' && o.xferPos!==undefined){
        return {...o, t: o.xferPos?'أعطيت':'استلمت'};
    }
    return o;
}
function opDetailLines(o){
    const f=(n,d=2)=>(n||0).toLocaleString('fr-FR',{maximumFractionDigits:d});
    const lines=[];
    const t=o.t||'';
    if(t==='بيع دولار'||t==='شراء دولار'){
        if(o.dr) lines.push(`💱 سعر الصرف: ${f(o.dr,0)} دج/$`);
        lines.push(`💵 بالدينار: ${f((o.a||0)*(o.dr||0)/100,0)} دج`);
        lines.push(o.paid===false?'⏳ غير خالص — مُضاف للديون':'✅ خالص — تمت المقاصة مباشرة');
        if(o.party) lines.push(`👤 ${t==='شراء دولار'?'من أخذه':'المسلم'}: ${o.party}`);
    } else if(t==='دولار وارد'||t==='دولار صادر'){
        if(o.dollFrom) lines.push(`👤 ${t==='دولار وارد'?'من':'إلى'}: ${o.dollFrom}`);
        if(o.dr&&t==='دولار وارد') lines.push(`💱 سعر الصرف: ${f(o.dr,0)} دج/$`);
    } else if((t==='شراء'||t==='بيع')&&o.iid){
        const inv=(typeof invoices!=='undefined'?invoices:[]).find(i=>i.id===o.iid);
        if(inv&&inv.items){
            inv.items.forEach(b=>{
                lines.push(`• عيار ${b.k||'?'} — ${f(b.w,2)}غ × ${f(b.ppg||b.p||0,0)} دج/غ = ${f(b.total||b.tot||0,0)} دج`);
            });
            lines.push(`📋 ${inv.ps==='full'?'💵 نقداً':'🔖 دين'} | الإجمالي: ${f(inv.tp,0)} دج`);
            if(inv.akhd) lines.push(`✅ المقبوض: ${f(inv.akhd,0)} دج`);
        }
    } else if(t==='شحن'){
        /* في سجلّ المكتب: يُظهر الوزن المستلم فقط (بلا سعر أو وزن أصلي) */
    } else if(t==='رافيناج'){
        if(o.sentW) lines.push(`⚖️ المرسل: ${f(o.sentW,2)} غ 730`);
        if(o.rec24!=null) lines.push(`✨ المستلم: ${f(o.rec24,2)} غ 24 خالص`);
        if(o.fee) lines.push(`💸 الأجرة: ${f(o.fee,0)} دج`);
    } else if(t==='بيع دبي'){
        if(o.sentW) lines.push(`⚖️ الوزن: ${f(o.sentW,2)} غ 24`);
        if(o.sp)    lines.push(`📺 سعر الشاشة: ${f(o.sp,2)} $/أوقية`);
        if(o.disc)  lines.push(`🏷️ الخصم: ${f(o.disc,2)} $/أوقية`);
    }
    if(o.paper) lines.push('📒 قيد دفتري (بدون مخزون)');
    if(o.bars730&&o.bars730.length){
        o.bars730.forEach((b,i)=>lines.push(`🔸 سبيكة ${i+1}: ${f(b.w,2)} غ · عيار ${b.k}`));
    }
    if(o.realW&&o.realK) lines.push(`⚖️ الحقيقي: ${f(o.realW,2)} غ عيار ${o.realK}`);
    if(o.xferTo){
        const _xa=(amt,ty)=>ty==='دينار'?`${f(amt,0)} دج`:ty==='دولار'?`${f(amt,2)} $`:`${f(amt,3)} غ ${ty}`;
        lines.push(`🔁 تحويل إلى: ${o.xferTo}`);
        lines.push(`📦 المبلغ: ${_xa(o.a,o.m)}`+((o.xferDstType&&o.xferDstType!==o.m)?` ← ${_xa(o.xferWDst||0,o.xferDstType)}`:''));
    }
    if(o.xferFrom){
        const _xa=(amt,ty)=>ty==='دينار'?`${f(amt,0)} دج`:ty==='دولار'?`${f(amt,2)} $`:`${f(amt,3)} غ ${ty}`;
        lines.push(`🔁 تحويل وارد من: ${o.xferFrom}`);
        lines.push(`📥 المبلغ: ${_xa(o.a,o.m)}`);
    }
    if(o.crossKarat)      lines.push(`🔄 تسوية 730 بـ24 — دُفع: ${f(o.paid24||0,3)} غ ذهب 24`);
    if(o.fromInv)         lines.push(`📦 تسوية فيزيائية من مخزون الـ24`);
    if(o.receivePhysical) lines.push(`📥 استلام فيزيائي — ${f(o.actualW||0,3)} غ عيار ${o.actualK||730}`);
    if(o.partial)         lines.push(`⚡ تصفية جزئية — الباقي في الديون`);
    if(o.note) lines.push(`📝 ${o.note}`);
    return lines;
}

/* ═══════════ LOG ═══════════ */
window.showShipLog=()=>{
    const ships=(ops||[]).filter(o=>o.t==='شحن').slice().sort((a,b)=>(b._ts||0)-(a._ts||0));
    const totW=ships.reduce((s,o)=>s+(Number(o.a)||0),0);
    const totRc=ships.reduce((s,o)=>s+(Number(o.rc)||0),0);
    const totCost=ships.reduce((s,o)=>s+((Number(o.rc)||0)*(Number(o.sp)||0)),0);
    let m=document.getElementById('shipLogModal');
    if(!m){m=document.createElement('div');m.id='shipLogModal';m.className='modal-overlay';document.body.appendChild(m);}
    const rows=ships.length?ships.map(o=>{
        const w=Number(o.a)||0, rc=Number(o.rc)||0, p=Number(o.sp)||0, cost=rc*p;
        return `
        <div style="padding:.55rem .2rem;border-bottom:1px solid var(--border)">
            <div style="display:flex;justify-content:space-between;align-items:center">
                <div style="font-weight:800;font-size:.84rem">🏢 ${(o.c||'—')}</div>
                <div style="font-size:.68rem;color:var(--t3)">${o.dt||''}</div>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:.72rem;color:var(--t2);margin-top:.25rem">
                <span>مشحون: <strong>${fmt(w,2)} غ</strong></span>
                <span>استلم (خالص): <strong style="color:#16a34a">${fmt(rc,2)} غ</strong></span>
            </div>
            ${p?`<div style="display:flex;justify-content:space-between;font-size:.7rem;color:var(--t3);margin-top:.2rem">
                <span>السعر: ${fmt(p,2)}</span>
                <span>التكلفة: ${fmt(cost,2)} $</span>
            </div>`:''}
        </div>`;
    }).join(''):'<div style="text-align:center;padding:2rem;color:var(--t3)">لا توجد عمليات شحن</div>';
    m.innerHTML=`<div class="modal-box" style="max-width:460px">
        <div class="modal-header"><h3 style="font-size:.95rem">🚢 سجل الشحن</h3><button class="close-btn" onclick="closeModal('shipLogModal')">✕</button></div>
        <div style="padding:.9rem">
          <div class="infobox" style="margin-bottom:.6rem;font-size:.74rem">عدد الشحنات: <strong>${ships.length}</strong> · مشحون: <strong>${fmt(totW,2)} غ</strong> · استلم: <strong style="color:#16a34a">${fmt(totRc,2)} غ</strong>${totCost?` · تكلفة: <strong>${fmt(totCost,2)} $</strong>`:''}</div>
          <div style="max-height:55vh;overflow-y:auto">${rows}</div>
        </div></div>`;
    m.classList.add('active');
};

/* ═══════════ LOG (الرئيسي) ═══════════ */
function renderLog(){
    const s=(document.getElementById('logSearch')?.value||'').toLowerCase();
    const f=document.getElementById('logFilter')?.value||'all';
    let fl=ops.map(_xferDisp);
    if(s)fl=fl.filter(o=>(o.c||'').toLowerCase().includes(s));
    if(f!=='all')fl=fl.filter(o=>o.t===f);
    const list=document.getElementById('logList');
    if(!fl.length){list.innerHTML='<div style="text-align:center;padding:2.5rem;color:var(--t3)"><i class="fas fa-inbox" style="font-size:2rem;display:block;margin-bottom:.5rem"></i>لا توجد عمليات</div>';return}
    const outTypes=new Set(['أعطيت','بيع','بيع دولار','شحن','مصاريف','سلف','دولار صادر']);
    const colors={'سلف':'#f97316','رافيناج':'#ea580c','مصاريف':'#dc2626','شحن':'#8b5cf6','بيع دبي':'#14b8a6'};
    list.innerHTML=fl.map(o=>{
        const out=outTypes.has(o.t);
        const bg=colors[o.t]||(out?'var(--rd)':'var(--gr)');
        const unit=o.m==='دينار'?'DZD':o.m==='دولار'?'USD':'g';
        const dlines=opDetailLines(o);
        const detailHtml=dlines.length
            ?dlines.map(l=>`<br><span style="color:var(--t2);font-size:.6rem;line-height:1.6">${l}</span>`).join('')
            :'';
        return`<div class="log-item" style="align-items:flex-start">
            <div class="log-avatar" style="background:${bg};margin-top:.15rem">${(o.c||'?').substring(0,2)}</div>
            <span style="flex:1;min-width:0">
                <strong style="font-size:.68rem">${o.c||''}</strong>
                <br><small style="color:var(--t2)">${o.dt||''} · <span style="color:${bg};font-weight:700">${o.t||''}</span></small>${detailHtml}
            </span>
            <span style="color:${out?'var(--rd)':'var(--gr)'};font-weight:900;font-size:.7rem;white-space:nowrap;margin-top:.1rem">
                ${out?'−':'+'}${fmt(o.a||0,(o.m==='دينار'||o.m==='دولار')?0:2)} ${unit}
            </span>
            <button class="btndel" onclick="delOp('${o.id}')" style="margin-top:.1rem"><i class="fas fa-trash-alt"></i></button>
        </div>`;
    }).join('');
    /* علامة مائية باسم المستخدم خلف السجل */
    const _wmEl=document.getElementById('logWm');
    if(_wmEl){
        const u=((typeof _currentUser!=='undefined'&&_currentUser)?_currentUser:(localStorage.getItem('gp12_user')||sessionStorage.getItem('gp12_user')||'')).toString();
        const row=u?(u+' • ').repeat(4):'';
        const ln=`<div style="transform:rotate(-26deg);white-space:nowrap;font-size:40px;font-weight:900;color:#d4af37;opacity:.06;letter-spacing:2px;margin:26px 0">${row}</div>`;
        _wmEl.innerHTML=u?ln+ln+ln+ln:'';
    }
}
/* ═══ إرسال سجل زبون ═══ */
window.openSendLog=()=>{
    document.getElementById('sendLogCustomer').value='';
    document.getElementById('sendLogPreview').textContent='';
    document.getElementById('sendLogPeriod').value='all';
    document.getElementById('sendLogModal').classList.add('active');
    setTimeout(()=>document.getElementById('sendLogCustomer').focus(),350);
};
window.previewSendLog=()=>{
    const c=document.getElementById('sendLogCustomer').value.trim();
    const days=document.getElementById('sendLogPeriod').value;
    if(!c){document.getElementById('sendLogPreview').textContent='';return;}
    const cutoff=days==='all'?0:Date.now()-days*86400000;
    const custOps=ops.filter(o=>{
        if((o.c||'').toLowerCase()!==c.toLowerCase())return false;
        if(o.t==='شحن')return false; /* الشحن له سجلّ مستقلّ */
        if(cutoff>0){
            /* نحاول تحليل التاريخ من dt */
            return true; /* نُظهر الكل ونفلتر بالعرض */
        }
        return true;
    });
    document.getElementById('sendLogPreview').textContent=
        custOps.length?`✅ ${custOps.length} معاملة للزبون "${c}"`:`⚠️ لا توجد معاملات للزبون "${c}"`;
};
window.sendCustomerLog=()=>{
    const c=document.getElementById('sendLogCustomer').value.trim();
    if(!c)return toast('اختر زبوناً أولاً','error');
    const custOps=ops.filter(o=>(o.c||'').toLowerCase()===c.toLowerCase());
    if(!custOps.length)return toast('لا توجد معاملات لهذا الزبون','error');

    const outTypes=new Set(['أعطيت','بيع','بيع دولار','شحن','مصاريف','سلف','دولار صادر']);
    const typeColors={'أعطيت':'#ef4444','استلمت':'#22c55e','شراء':'#3b82f6','بيع':'#ef4444',
        'سلف':'#f97316','رافيناج':'#ea580c','مصاريف':'#dc2626','شحن':'#8b5cf6','تحويل لزبون':'#7c3aed'};
    const user=document.getElementById('currentUserDisplay').textContent||'';
    const now=new Date().toLocaleDateString('ar-DZ',{year:'numeric',month:'long',day:'numeric'});

    const rows=custOps.map(_xferDisp).map((o,i)=>{
        const out=outTypes.has(o.t);
        const unit=o.m==='دينار'?'DZD':o.m==='دولار'?'$':'g';
        const clr=typeColors[o.t]||(out?'#ef4444':'#22c55e');
        const dlines=opDetailLines(o);
        const detailCell=dlines.length
            ?`<td style="font-size:.72rem;color:#555;line-height:1.8">${dlines.map(l=>`<span style="display:block">${l}</span>`).join('')}</td>`
            :'<td style="color:#ccc">—</td>';
        return`<tr style="background:${i%2?'#f9f7f0':'#fff'}">
            <td style="color:#999;font-size:.75rem">${custOps.length-i}</td>
            <td style="font-size:.78rem">${o.dt||''}</td>
            <td><span style="background:${clr};color:#fff;padding:.1rem .45rem;border-radius:4px;font-size:.72rem;white-space:nowrap">${o.t}</span></td>
            <td style="font-size:.78rem">${o.m||''}</td>
            <td style="font-weight:700;color:${clr};white-space:nowrap">${out?'−':'+'}${(o.a||0).toLocaleString('fr-FR',{maximumFractionDigits:2})} ${unit}</td>
            ${detailCell}
        </tr>`;
    }).join('');

    /* الرصيد الصافي الحقيقي من جدول الديون */
    const _metals=['دينار','دولار','ذهب 730','ذهب 24'];
    const _units={دينار:'DZD',دولار:'$','ذهب 730':'g','ذهب 24':'g'};
    const _custDebts=_metals.map(m=>({m,v:getCustBal(c,m)})).filter(x=>Math.abs(x.v)>0.001);
    const netBalHtml=_custDebts.length?`
<h2 style="border-color:#b8860b;color:#b8860b">💰 الرصيد الصافي الحالي</h2>
<div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-bottom:1.2rem">
${_custDebts.map(({m,v})=>{
    const owed=v>0;
    const unit=_units[m];
    const lbl=owed?'يَدين لنا':'نَدين له';
    const clr=owed?'#16a34a':'#dc2626';
    const bg=owed?'#f0fdf4':'#fef2f2';
    const border=owed?'#86efac':'#fca5a5';
    return`<div style="flex:1;min-width:140px;background:${bg};border:2px solid ${border};border-radius:8px;padding:.6rem .8rem;text-align:center">
        <div style="font-size:.72rem;color:#666;margin-bottom:.2rem">${m}</div>
        <div style="font-size:1.25rem;font-weight:900;color:${clr}">${Math.abs(v).toLocaleString('fr-FR',{maximumFractionDigits:2})} ${unit}</div>
        <div style="font-size:.7rem;font-weight:700;color:${clr};margin-top:.15rem">${lbl}</div>
    </div>`;
}).join('')}
</div>`
:`<div style="background:#f9f7f0;border:1px dashed #c8b87a;border-radius:6px;padding:.7rem;text-align:center;color:#888;font-size:.82rem;margin-bottom:1rem">✅ لا توجد أرصدة مستحقة — الحساب صافٍ</div>`;

    const html=`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
<title>سجل معاملات — ${c}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Segoe UI',Tahoma,Arial,sans-serif;background:#fff;color:#111;padding:1.2cm;font-size:13px}
h1{color:#b8860b;font-size:1.5rem;text-align:center;margin-bottom:.2rem}
.sub{text-align:center;color:#777;font-size:.78rem;margin-bottom:1rem}
h2{font-size:.95rem;color:#555;margin:1rem 0 .35rem;border-bottom:2px solid #e5e0d0;padding-bottom:.25rem}
table{width:100%;border-collapse:collapse;margin-bottom:1rem;font-size:.8rem}
th{background:#b8860b;color:#fff;padding:.4rem .5rem;text-align:right}
td{padding:.35rem .5rem;border-bottom:1px solid #f0ece0;vertical-align:top}
.detail-line{display:block;color:#555;font-size:.72rem;line-height:1.8}
.footer{text-align:center;color:#aaa;font-size:.7rem;margin-top:1.5rem;border-top:1px solid #eee;padding-top:.5rem}
@media print{body{padding:.8cm}th{-webkit-print-color-adjust:exact;print-color-adjust:exact}div{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
<h1>🥇 GoldPro</h1>
<div class="sub">سجل معاملات الزبون: <strong>${c}</strong> | طُبع بتاريخ ${now} | المستخدم: ${user}</div>

<h2>📋 تفاصيل المعاملات (${custOps.length})</h2>
<table><thead><tr><th>#</th><th>التاريخ</th><th>النوع</th><th>العملة</th><th>المبلغ</th><th>التفاصيل</th></tr></thead>
<tbody>${rows}</tbody></table>

${netBalHtml}

<div class="footer">GoldPro — وثيقة خاصة بالزبون ${c} | ${now}</div>
<script>window.onload=()=>window.print()<\/script>
</body></html>`;

    const w2=window.open('','_blank','width=900,height=750');
    if(w2){w2.document.write(html);w2.document.close();closeModal('sendLogModal');}
    else toast('فعّل النوافذ المنبثقة لطباعة السجل','error');
};

/* ═══ واتساب — PDF عبر Web Share API (جوال) أو نافذة طباعة (كمبيوتر) ═══ */
/* ══ بناء HTML سجل الزبون — يُستخدَم مع html2pdf مثل الفاتورة تماماً ══ */
function buildCustomerLogHtml(c,custOps){
    const f=(n,d=2)=>(n||0).toLocaleString('fr-FR',{maximumFractionDigits:d});
    const now=new Date().toLocaleDateString('ar-DZ',{year:'numeric',month:'long',day:'numeric'});
    const user=document.getElementById('currentUserDisplay')?.textContent||'';
    const outTypes=new Set(['أعطيت','بيع','بيع دولار','شحن','مصاريف','سلف','دولار صادر']);
    const tColor={'أعطيت':'#dc2626','استلمت':'#16a34a','شراء':'#2563eb','بيع':'#dc2626',
        'سلف':'#ea580c','رافيناج':'#92400e','مصاريف':'#dc2626','شحن':'#7c3aed','بيع دبي':'#0d9488',
        'بيع دولار':'#dc2626','شراء دولار':'#2563eb','تحويل لزبون':'#7c3aed','تحويل وارد':'#16a34a','دولار وارد':'#16a34a','دولار صادر':'#dc2626'};

    /* أرصدة الزبون */
    const _modes=['دينار','دولار','ذهب 730','ذهب 24'];
    const _units={دينار:'DZD',دولار:'$','ذهب 730':'g','ذهب 24':'g'};
    const balances=_modes.map(m=>({m,v:getCustBal(c,m)})).filter(x=>Math.abs(x.v)>0.001);

    const balHtml=balances.length
        ?balances.map(({m,v})=>{
            const owed=v>0;
            const bg=owed?'#fef2f2':'#f0fdf4';
            const border=owed?'#fca5a5':'#86efac';
            const col=owed?'#b91c1c':'#15803d';
            const lbl=owed?'يدين لنا':'ندين له';
            return`<td style="width:${100/balances.length}%;padding:8px;background:${bg};
                border:2px solid ${border};border-radius:6px;text-align:center;vertical-align:middle">
                <div style="font-size:18px;font-weight:900;color:${col};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${f(Math.abs(v),2)} ${_units[m]}</div>
                <div style="font-size:11px;color:#555;margin-top:2px">${m}</div>
                <div style="font-size:11px;font-weight:700;color:${col}">${lbl}</div>
            </td>`;}).join('')
        :`<td style="text-align:center;color:#6b7280;padding:10px;font-size:13px">
            ✅ لا توجد أرصدة مستحقة — الحساب صافٍ</td>`;

    /* صفوف الجدول */
    const rows=custOps.map(_xferDisp).map((o,i)=>{
        const out=outTypes.has(o.t);
        const unit=o.m==='دينار'?'DZD':o.m==='دولار'?'$':'g';
        const amtColor=out?'#dc2626':'#16a34a';
        const amtSign=out?'−':'+';
        /* الشحن: يُعرض الوزن المستلم فقط */
        const amtVal=(o.t==='شحن'&&o.rc!=null)?o.rc:o.a;
        const tc=tColor[o.t]||'#374151';
        const bg=i%2===0?'#fff':'#fafaf7';
        const dlines=opDetailLines(o);
        const detailHtml=dlines.length
            ?`<div style="margin-top:4px;font-size:10px;color:#555;line-height:1.7;border-top:1px dashed #d1d5db;padding-top:3px">${
                dlines.map(l=>`<span style="display:block">${l}</span>`).join('')}</div>`:'';
        return`<tr style="background:${bg};cursor:pointer" onclick="_showRowBal('${(c||'').replace(/'/g,"\\'")}','${(o.id||'').replace(/'/g,"\\'")}')" title="اضغط: الرصيد حتى هذا السطر">
            <td style="padding:7px 5px;text-align:center;color:#9ca3af;font-size:12px;border-bottom:1px solid #e5e7eb">${custOps.length-i}</td>
            <td style="padding:7px 6px;font-size:11px;color:#374151;border-bottom:1px solid #e5e7eb;white-space:nowrap">${o.dt||'—'}</td>
            <td style="padding:7px 6px;font-size:12px;font-weight:700;color:${tc};border-bottom:1px solid #e5e7eb">${o.t||'—'}</td>
            <td style="padding:7px 6px;font-size:13px;font-weight:900;color:${amtColor};border-bottom:1px solid #e5e7eb;white-space:nowrap">${amtSign}${f(amtVal,(o.m==='دينار'||o.m==='دولار')?0:2)} ${unit}</td>
            <td style="padding:7px 6px;font-size:11px;border-bottom:1px solid #e5e7eb">${detailHtml}</td>
        </tr>`;}).join('');

    const _wmRow=user?(user+' • ').repeat(5):'';
    const _wmLine=`<div style="transform:rotate(-26deg);white-space:nowrap;text-align:center;font-size:52px;font-weight:900;color:#b8860b;opacity:.06;letter-spacing:2px;margin:30px 0">${_wmRow}</div>`;
    return`<div style="position:relative;overflow:hidden;padding:14px;font-family:'Tajawal',Arial,sans-serif;direction:rtl;max-width:720px;margin:auto;font-size:13px">
        <!-- علامة مائية (لوقو) باسم المستخدم خلف السجل -->
        <div style="position:absolute;top:0;left:0;right:0;bottom:0;z-index:0;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden">
            ${user?_wmLine+_wmLine+_wmLine+_wmLine:''}
        </div>
        <div style="position:relative;z-index:1">
        <!-- ترويسة -->
        <div style="background:#b8860b;color:#fff;border-radius:8px 8px 0 0;padding:10px 16px;display:flex;justify-content:space-between;align-items:center;margin-bottom:0">
            <span style="font-size:20px;font-weight:900;letter-spacing:1px">GoldPro</span>
            <span style="font-size:14px;font-weight:700">${c}</span>
            <span style="font-size:11px;opacity:.85">${now}</span>
        </div>
        <div style="background:#7a5c00;color:#ffe;padding:4px 16px;font-size:10px;text-align:left;margin-bottom:10px">${user}</div>

        <!-- أرصدة -->
        <div style="margin-bottom:10px">
            <div style="background:#b8860b;color:#fff;padding:5px 10px;font-weight:700;font-size:12px;border-radius:4px 4px 0 0">
                💰 الرصيد الصافي الحالي
            </div>
            <table style="width:100%;border-collapse:separate;border-spacing:4px;background:#f9f6ef;padding:6px;border-radius:0 0 6px 6px">
                <tr>${balHtml}</tr>
            </table>
        </div>

        <!-- جدول المعاملات -->
        <table style="width:100%;border-collapse:collapse;font-size:12px">
            <thead>
                <tr style="background:#374151;color:#fff">
                    <th style="padding:8px 5px;text-align:center;width:28px">#</th>
                    <th style="padding:8px 6px;text-align:right">التاريخ</th>
                    <th style="padding:8px 6px;text-align:right">النوع</th>
                    <th style="padding:8px 6px;text-align:right">المبلغ</th>
                    <th style="padding:8px 6px;text-align:right">التفاصيل</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>

        <!-- تذييل -->
        <div style="margin-top:10px;text-align:center;font-size:10px;color:#9ca3af">
            GoldPro | ${c} | ${now} | ${custOps.length} عملية
        </div>
        </div>
    </div>`;
}
function _logPdfOpts(c){
    const safe=c.replace(/\s+/g,'_');
    return{margin:4,filename:`سجل_${safe}.pdf`,image:{type:'jpeg',quality:.97},
        html2canvas:{scale:2,useCORS:true},jsPDF:{unit:'mm',format:'a4',orientation:'portrait'}};
}

window.sendCustomerLogWA=async()=>{
    const c=document.getElementById('sendLogCustomer').value.trim();
    if(!c)return toast('اختر زبوناً أولاً','error');
    const custOps=ops.filter(o=>(o.c||'').toLowerCase()===c.toLowerCase());
    if(!custOps.length)return toast('لا توجد معاملات لهذا الزبون','error');

    toast('⏳ جاري إنشاء PDF...','info');
    const safeC=c.replace(/\s+/g,'_');
    const fname=`سجل_${safeC}.pdf`;
    closeModal('sendLogModal');

    html2pdf().set(_logPdfOpts(c)).from(buildCustomerLogHtml(c,custOps)).outputPdf('blob')
        .then(blob=>_showShareCard(blob,fname,`سجل معاملات ${c}`))
        .catch(e=>toast('❌ خطأ في توليد PDF: '+(e&&e.message||e),'error'));
};

window.delOp=(id)=>{
    if(!confirm('حذف هذه العملية وعكس أثرها على الحسابات؟'))return;
    /* السطور المولّدة (تحويل وارد/دولار وارد…) تحمل لاحقة _in/_pty — نُبطل حدثها الأصلي */
    const baseId=String(id).replace(/_(in|pty)$/,'');
    if(baseId!==String(id)&&!confirm('هذا سطر مرآة لعملية أصلية — سيُحذف مع عمليته الأصلية (الطرفان). متابعة؟'))return;
    if(typeof _warnIfConsumedEvt==='function'&&_warnIfConsumedEvt(baseId)){
        if(!confirm('⚠️ سبائك هذه العملية استُهلكت في عمليات لاحقة (بيع/رافيناج/شحن). حذفها قد يترك أثراً غير متسق. هل أنت متأكد؟'))return;
    }
    emitEvent('VOID',{voids:baseId},{});
    toast('↩️ تم حذف العملية وعكس أثرها','info');
};

/* ═══════════ DEBTS ═══════════ */
function renderDebts(){
    const tb=document.getElementById('debtsBody');
    if(!debts.length){tb.innerHTML='<tr><td colspan="6" style="padding:2rem;color:var(--t3)"><i class="fas fa-check-circle" style="color:var(--gr)"></i> لا توجد ديون</td></tr>';return}
    const cd={};
    debts.forEach(d=>{
        if(!cd[d.c])cd[d.c]={di:0,do:0,eu:0,g7:0,g2:0};
        const k=d.type==='دينار'?'di':d.type==='دولار'?'do':d.type==='أورو'?'eu':d.type==='ذهب 730'?'g7':d.type==='ذهب 24'?'g2':null;
        if(k)cd[d.c][k]+=(d.a||0);
    });
    /* عمود اليورو يظهر فقط إن وُجد زبون له رصيد يورو */
    const _hasEuro=Object.values(cd).some(v=>Math.abs(v.eu)>0.001);
    /* حدّث ترويسة الجدول (إظهار/إخفاء عمود اليورو) */
    try{
        const hdr=document.getElementById('debtsHeaderRow');
        if(hdr)hdr.innerHTML=`<th>الزبون</th><th>💵 دينار</th><th>💲 دولار</th>${_hasEuro?'<th>💶 أورو</th>':''}<th>👑 730</th><th>💎 24</th><th>إجراء</th>`;
    }catch(e){}
    /* وقت آخر معاملة لكل زبون (من سجلّ العمليات) للترتيب */
    const lastTx={};
    ops.forEach(o=>{ if(o&&o.c){ const t=o._ts||0; if(t>(lastTx[o.c]||0)) lastTx[o.c]=t; } });
    const fD=(v,d=0,unit='')=>{
        if(!v||Math.abs(v)<0.001)return'—';
        return`<span class="${v>0?'debt-pos':'debt-neg'}">${fmt(v,d)}</span>${unit?`<small style="font-size:.65rem;color:var(--t3);margin-right:.15rem"> ${unit}</small>`:''}`;
    };
    tb.innerHTML=Object.entries(cd)
        .sort((a,b)=>{
            const ta=lastTx[a[0]]||0, tb2=lastTx[b[0]]||0;
            if(tb2!==ta) return tb2-ta;                          /* الأحدث معاملةً أولاً */
            return Math.abs(b[1].di)-Math.abs(a[1].di);          /* عند التساوي: حسب الدين */
        })
        .map(([n,v])=>`<tr>
            <td><strong onclick="showCustomerLog('${n.replace(/'/g,"\\'")}')" style="cursor:pointer;color:var(--g600);text-decoration:underline;text-underline-offset:3px">${n}</strong></td>
            <td>${fD(v.di,0,'Da')}</td><td>${fD(v.do,2,'$')}</td>${_hasEuro?`<td>${fD(v.eu,2,'€')}</td>`:''}
            <td>${fD(v.g7,2,'غ (730)')}</td><td>${fD(v.g2,2,'غ (24)')}</td>
            <td><button class="btn-settle" onclick="openSettle('${n.replace(/'/g,"\\'")}')">✅ تصفية</button></td>
        </tr>`).join('');
}
window.exportDebtsPdf=function(){
    if(!debts.length){toast('لا توجد ديون للتصدير','info');return;}
    const cd={};
    debts.forEach(d=>{
        if(!cd[d.c])cd[d.c]={di:0,do:0,g7:0,g2:0};
        cd[d.c][d.type==='دينار'?'di':d.type==='دولار'?'do':d.type==='ذهب 730'?'g7':'g2']+=(d.a||0);
    });
    const rows=Object.entries(cd).sort((a,b)=>Math.abs(b[1].di)-Math.abs(a[1].di));
    const fV=(v,d=0,unit='')=>{
        if(!v||Math.abs(v)<0.001)return'<span style="color:#aaa">—</span>';
        const col=v>0?'#16a34a':'#dc2626';
        return`<span style="color:${col};font-weight:700">${v>0?'+':'−'}${fmt(Math.abs(v),d)} ${unit}</span>`;
    };
    const dt=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',year:'numeric'});
    const html=`
    <div style="padding:14px;font-family:Tajawal,sans-serif;direction:rtl;max-width:600px;margin:auto">
        <div style="text-align:center;border-bottom:2px solid #1a1a1a;padding-bottom:10px;margin-bottom:12px">
            <div style="font-size:20px;font-weight:900;color:#1a1a1a">📒 دفتر الديون</div>
            <div style="font-size:12px;color:#666;margin-top:4px">بتاريخ: ${dt} — إجمالي الزبائن: ${rows.length}</div>
        </div>
        <table border="1" cellpadding="6" style="width:100%;border-collapse:collapse;font-size:12px;border-color:#ccc">
            <thead>
                <tr style="background:#1a1a1a;color:#fff;font-weight:800;text-align:center">
                    <th style="padding:7px;border:1px solid #555">الزبون</th>
                    <th style="padding:7px;border:1px solid #555">💵 دينار (Da)</th>
                    <th style="padding:7px;border:1px solid #555">💲 دولار ($)</th>
                    <th style="padding:7px;border:1px solid #555">👑 ذهب 730 (غ)</th>
                    <th style="padding:7px;border:1px solid #555">💎 ذهب 24 (غ)</th>
                </tr>
            </thead>
            <tbody>
                ${rows.map(([n,v],i)=>`
                <tr style="text-align:center;background:${i%2===0?'#fff':'#f9f9f9'}">
                    <td style="border:1px solid #ccc;padding:6px;font-weight:800;text-align:right">${n}</td>
                    <td style="border:1px solid #ccc;padding:6px">${fV(v.di,0,'')}</td>
                    <td style="border:1px solid #ccc;padding:6px">${fV(v.do,2,'')}</td>
                    <td style="border:1px solid #ccc;padding:6px">${fV(v.g7,2,'')}</td>
                    <td style="border:1px solid #ccc;padding:6px">${fV(v.g2,2,'')}</td>
                </tr>`).join('')}
            </tbody>
        </table>
        <div style="margin-top:10px;font-size:10px;color:#888;text-align:center">
            إيجابي = يسالك (مدين لك) &nbsp;|&nbsp; سالب = تسالو (أنت المدين)
        </div>
    </div>`;
    const opts={margin:6,filename:`ديون_${dt}.pdf`,image:{type:'jpeg',quality:.98},html2canvas:{scale:2},jsPDF:{unit:'mm',format:'a4',orientation:'portrait'}};
    _makeLockedPdf(opts,html);
};

let _settleCustomer='';
window.openSettle=(name)=>{
    _settleCustomer=name;
    document.getElementById('settleCustomerName').textContent=name;
    _renderSettleRows();
    document.getElementById('settleModal').classList.add('active');
};
function _renderSettleRows(){
    const rows=document.getElementById('settleRows');
    const cd={دينار:0,دولار:0,'أورو':0,'ذهب 730':0,'ذهب 24':0};
    debts.filter(d=>d.c===_settleCustomer).forEach(d=>{cd[d.type]=(cd[d.type]||0)+(d.a||0)});
    const icons={دينار:'💵',دولار:'💲','أورو':'💶','ذهب 730':'👑','ذهب 24':'💎'};
    const units={دينار:'دج',دولار:'$','أورو':'€','ذهب 730':'غ','ذهب 24':'غ'};
    const decs={دينار:0,دولار:2,'أورو':2,'ذهب 730':2,'ذهب 24':2};
    const active=Object.entries(cd).filter(([,v])=>Math.abs(v)>0.001);
    const buyGoldBox=`<div style="margin-top:.7rem;padding-top:.7rem;border-top:1px dashed var(--border)">
        <div style="font-size:.72rem;color:var(--t3);margin-bottom:.4rem">🛒 شراء / 💰 بيع ذهب (حتى بلا رصيد):</div>
        <div style="display:flex;gap:.4rem">
            <button class="btn-settle" style="flex:1;background:rgba(16,185,129,.12);color:#059669;border-color:#059669" onclick="_openGoldSettleModal('ذهب 730',true)">🛒 شراء 730</button>
            <button class="btn-settle" style="flex:1;background:rgba(16,185,129,.12);color:#059669;border-color:#059669" onclick="_openGoldSettleModal('ذهب 24',true)">🛒 شراء 24</button>
        </div>
        <div style="display:flex;gap:.4rem;margin-top:.4rem">
            <button class="btn-settle" style="flex:1;background:rgba(220,38,38,.1);color:#dc2626;border-color:#dc2626" onclick="_openGoldSettleModal('ذهب 730',false,true)">💰 بيع 730</button>
            <button class="btn-settle" style="flex:1;background:rgba(220,38,38,.1);color:#dc2626;border-color:#dc2626" onclick="_openGoldSettleModal('ذهب 24',false,true)">💰 بيع 24</button>
        </div>
        <div style="font-size:.72rem;color:var(--t3);margin:.55rem 0 .4rem">💲 بيع / شراء دولار مع الزبون:</div>
        <div style="display:flex;gap:.4rem">
            <button class="btn-settle" style="flex:1;background:rgba(16,185,129,.12);color:#059669;border-color:#059669" onclick="_openDollarSettleModal(true)">🛒 شراء دولار</button>
            <button class="btn-settle" style="flex:1;background:rgba(220,38,38,.1);color:#dc2626;border-color:#dc2626" onclick="_openDollarSettleModal(false)">💰 بيع دولار</button>
        </div>
    </div>`+((typeof _usersCache!=='undefined'&&_usersCache[_currentUser]&&_usersCache[_currentUser].isAdmin)?`
    <div style="margin-top:.55rem;display:flex;gap:.4rem">
        <button class="btn-settle" style="flex:1;background:rgba(100,116,139,.12);color:#475569;border-color:#94a3b8" onclick="_adminFixDebt('${_settleCustomer.replace(/'/g,"\\'")}')">🔧 ضبط رصيد</button>
        <button class="btn-settle" style="flex:1;background:rgba(100,116,139,.12);color:#475569;border-color:#94a3b8" onclick="_adminRenameCust('${_settleCustomer.replace(/'/g,"\\'")}')">✏️ إعادة تسمية</button>
    </div>`:'');
    if(!active.length){rows.innerHTML='<div style="text-align:center;padding:1rem;color:var(--t3)">لا توجد أرصدة للتصفية</div>'+buyGoldBox;return}
    rows.innerHTML=active.map(([type,val])=>{
        const cls=val>0?'debt-pos':'debt-neg';
        /* موجب = تسالو (هو مدين لك) ، سالب = يسالك (أنت مدين له) */
        const dir=val>0?'تسالو':'يسالك';
        const isGold=type==='ذهب 730'||type==='ذهب 24';
        const isDollar=type==='دولار';
        const isEuro=type==='أورو';
        /* الدولار يتكيّف كالذهب: أحمر (سالب)=شراء · أخضر (موجب)=بيع */
        const btnLabel=(isGold||isDollar)?(val<0?'🛒 شراء':'💰 بيع'):'صفّي';
        const mainBtnClick=isDollar?'_openDollarSettleModal(false)':isEuro?'_openDollarSettleModal(false,"أورو")':`settleOne('${type}')`;
        /* أزرار التسوية الإضافية للذهب */
        const extraBtn=type==='ذهب 730'
            ?`<button class="btn-settle" style="background:rgba(217,119,6,.12);color:#d97706;border-color:#d97706;font-size:.72rem;padding:.3rem .5rem" onclick="settle730With24()">🔄 بـ24</button>`
             +(val>0?`<button class="btn-settle" style="background:rgba(16,185,129,.12);color:#059669;border-color:#059669;font-size:.72rem;padding:.3rem .5rem" onclick="receiveSettle730()">📥 استلام</button>`:'')
            :type==='ذهب 24'
            ?`<button class="btn-settle" style="background:rgba(59,130,246,.1);color:#3b82f6;border-color:#3b82f6;font-size:.72rem;padding:.3rem .5rem" onclick="settle24FromInv()">📦 مخزون</button>`
            :'';
        const xferBtn=`<button class="btn-settle" style="background:rgba(139,92,246,.12);color:#7c3aed;border-color:#7c3aed;font-size:.72rem;padding:.3rem .5rem" onclick="openXfer('${type}')">🔁 تحويل لزبون</button>`;
        /* تحويل رصيد نقدي (دينار/دولار/أورو) إلى ذهب بسعر يُدخله المستخدم */
        const toGoldBtn=(!isGold)?`<button class="btn-settle" style="background:rgba(217,119,6,.12);color:#d97706;border-color:#d97706;font-size:.72rem;padding:.3rem .5rem" onclick="openConvGold('${type}')">🪙 تحويل لذهب</button>`:'';
        return`<div class="settle-row">
            <div>
                <div class="sr-info">${icons[type]} ${type} — <span style="font-size:.7rem;color:var(--t2)">${dir}</span></div>
                <div class="sr-val ${cls}">${fmt(Math.abs(val),decs[type])} ${units[type]}</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:.3rem;align-items:flex-end">
                <button class="btn-settle" onclick="${mainBtnClick}">${btnLabel}</button>
                ${extraBtn}
                ${xferBtn}
                ${toGoldBtn}
            </div>
        </div>`;
    }).join('')+buyGoldBox;
}

/* ═══════════ تحويل رصيد ذهب لحساب زبون آخر (لا يمسّ المخزون) ═══════════ */
let _xferSrcType=null,_xferSrcBal=0,_xferMode='same';
window.openXfer=(srcType)=>{
    const bal=debts.filter(x=>x.c===_settleCustomer&&x.type===srcType).reduce((s,x)=>s+(x.a||0),0);
    if(Math.abs(bal)<0.001){toast('لا يوجد رصيد لهذا النوع','info');return;}
    _xferSrcType=srcType; _xferSrcBal=bal; _xferMode='same';
    _ensureXferModal();
    const isGold=srcType==='ذهب 730'||srcType==='ذهب 24';
    const unit=srcType==='دينار'?'دج':srcType==='دولار'?'$':'غ';
    const dec=srcType==='دينار'?0:srcType==='دولار'?2:3;
    const dir=bal>0?'تسالو (مدين لك)':'يسالك (أنت مدين له)';
    document.getElementById('xferFrom').textContent=_settleCustomer;
    document.getElementById('xferSrcInfo').textContent=`${srcType} — ${fmt(Math.abs(bal),dec)} ${unit} · ${dir}`;
    document.getElementById('xferTarget').value='';
    document.getElementById('xferW').value=(Math.round(Math.abs(bal)*1000)/1000).toString().replace('.',',');
    document.getElementById('xferWLabel').textContent=`المبلغ المحوّل (${unit})`;
    /* خيار التحويل بين العيارين للذهب فقط */
    const modeRow=document.getElementById('xferModeRow');
    if(isGold){
        modeRow.style.display='flex';
        const other=srcType==='ذهب 730'?'ذهب 24':'ذهب 730';
        document.getElementById('xferModeSame').textContent=`كما هي (${srcType})`;
        document.getElementById('xferModeConv').textContent=`حوّل لـ${other}`;
        _setXferMode('same');
    }else{
        modeRow.style.display='none';
        _xferMode='same';
        _xferCalc();
    }
    document.getElementById('xferModal').classList.add('active');
    /* خيار الشحن: لذهب 24 فقط */
    const shipRow=document.getElementById('xferShipRow');
    if(shipRow){
        shipRow.style.display=(srcType==='ذهب 24')?'flex':'none';
        const chk=document.getElementById('xferShipChk'); if(chk)chk.checked=false;
        const inner=document.getElementById('xferShipInner'); if(inner)inner.style.display='none';
        const sp=document.getElementById('xferShipPrice'); if(sp)sp.value='';
        const pv=document.getElementById('xferShipPreview'); if(pv)pv.textContent='';
    }
    if(window._acAttach)_acAttach('xferTarget');
    setTimeout(()=>document.getElementById('xferTarget').focus(),320);
};
window._setXferMode=(m)=>{
    _xferMode=m;
    const a=document.getElementById('xferModeSame'),b=document.getElementById('xferModeConv');
    const base='flex:1;padding:.55rem;border:1.5px solid;border-radius:8px;font-size:.78rem;font-weight:700;cursor:pointer;';
    const on='background:#7c3aed;color:#fff;border-color:#7c3aed', off='background:transparent;color:#7c3aed;border-color:#7c3aed';
    a.style.cssText=base+(m==='same'?on:off);
    b.style.cssText=base+(m==='conv'?on:off);
    _xferCalc();
};
function _xferCalc(){
    const isGold=_xferSrcType==='ذهب 730'||_xferSrcType==='ذهب 24';
    const W=readNum('xferW');
    let dstType=_xferSrcType,wDst=W;
    if(isGold&&_xferMode==='conv'){
        if(_xferSrcType==='ذهب 730'){dstType='ذهب 24';wDst=W*730/1000;}
        else{dstType='ذهب 730';wDst=W*1000/730;}
    }
    const dec=dstType==='دينار'?0:dstType==='دولار'?2:3;
    const txt=isGold?`${fmt(wDst,dec)} غ ${dstType}`:`${fmt(wDst,dec)} ${dstType==='دينار'?'دج':'$'}`;
    const el=document.getElementById('xferPreview'); if(!el)return;
    el.innerHTML=`يستلم الزبون الهدف: <strong style="color:#7c3aed">${txt}</strong>`
        +((isGold&&_xferMode==='conv')?`<br><span style="font-size:.7rem;color:var(--t3)">${_xferSrcType==='ذهب 730'?'المكافئ = الكمية × 730 ÷ 1000':'المكافئ = الكمية × 1000 ÷ 730'}</span>`:'');
}
window._xferCalc=_xferCalc;
window._xferShipToggle=()=>{
    const chk=document.getElementById('xferShipChk');
    const inner=document.getElementById('xferShipInner');
    if(inner)inner.style.display=(chk&&chk.checked)?'block':'none';
    _xferShipCalc();
};
window._xferShipCalc=()=>{
    const pv=document.getElementById('xferShipPreview'); if(!pv)return;
    const chk=document.getElementById('xferShipChk');
    if(!chk||!chk.checked){pv.textContent='';return;}
    const sp=readNum('xferShipPrice')||0;
    const W=readNum('xferW')||0;
    const usd=sp*W;
    const feeW=W/1000;
    pv.innerHTML=usd>0?`دولار على الهدف: ${fmt(W,2)}غ × ${fmt(sp,2)}$ = <b>${fmt(usd,2)} $</b><br>الهدف يستلم: <b>${fmt(W+feeW,3)}غ</b> (${fmt(W,2)} + أجرة ${fmt(feeW,3)}غ)`:'';
};
window.doXfer=()=>{
    const to=(document.getElementById('xferTarget').value||'').trim();
    if(!to){toast('⚠️ اكتب اسم الزبون الهدف','error');return;}
    /* التحويل لنفس الزبون مقبول بلا اعتراض (خاصّةً تحويل العيار: 730⇄24) */
    const W=readNum('xferW');
    if(!W||W<=0){toast('⚠️ أدخل كمية صحيحة','error');return;}
    const unit=_xferSrcType==='دينار'?'دج':_xferSrcType==='دولار'?'$':'غ';
    const dec=_xferSrcType==='دينار'?0:_xferSrcType==='دولار'?2:3;
    if(W>Math.abs(_xferSrcBal)+0.001){toast(`⚠️ الكمية أكبر من الرصيد المتاح (${fmt(Math.abs(_xferSrcBal),dec)} ${unit})`,'error');return;}
    const sign=_xferSrcBal>0?1:-1;
    const isGold=_xferSrcType==='ذهب 730'||_xferSrcType==='ذهب 24';
    let dstType=_xferSrcType,wDst=W;
    if(isGold&&_xferMode==='conv'){
        if(_xferSrcType==='ذهب 730'){dstType='ذهب 24';wDst=W*730/1000;}
        else{dstType='ذهب 730';wDst=W*1000/730;}
    }
    /* الشحن: دولار على الهدف = سعر الشحن × الوزن + أجرة وزن = الوزن ÷ 1000 (بنفس اتجاه الذهب) */
    let shipUsd=0, shipPrice=0, feeW=0, wDstFinal=wDst;
    const _chk=document.getElementById('xferShipChk');
    if(_xferSrcType==='ذهب 24'&&_chk&&_chk.checked){
        shipPrice=readNum('xferShipPrice')||0;
        if(shipPrice<=0){toast('⚠️ أدخل سعر الشحن','error');return;}
        shipUsd=sign*(shipPrice*wDst);          /* دولار الشحن */
        feeW=wDst/1000;                          /* أجرة الوزن: 1غ لكل كيلو */
        wDstFinal=wDst+feeW;                     /* الهدف يستلم الوزن + الأجرة */
    }
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    emitEvent('XFER',
        {from:_settleCustomer,to,srcType:_xferSrcType,dstType,srcDelta:sign*W,dstDelta:sign*wDstFinal,w:W,wDst:wDstFinal,
         shipUsd:shipUsd||undefined,shipPrice:shipPrice||undefined,feeW:feeW||undefined},
        {op:{c:_settleCustomer,t:'تحويل لزبون',m:_xferSrcType,a:W,_ts:Date.now(),dt:nowStr,
             xferTo:to,xferDstType:dstType,xferWDst:wDstFinal,xferSign:sign,
             ...(shipUsd?{note:'بشحن '+fmt(shipPrice,2)+'$ → '+fmt(Math.abs(shipUsd),2)+'$'}:{})}}
    );
    closeModal('xferModal');closeModal('settleModal');
    toast(`🔁 حُوّل ${fmt(W,dec)} ${unit} من ${_settleCustomer} إلى ${to}`+(shipUsd?` + شحن ${fmt(Math.abs(shipUsd),2)}$`:'')+((isGold&&_xferMode==='conv')?` (محوّل لـ${dstType})`:''),'success');
};
function _ensureXferModal(){
    if(document.getElementById('xferModal'))return;
    const div=document.createElement('div');
    div.id='xferModal'; div.className='modal-overlay';
    div.innerHTML=`
    <div class="modal-box" style="max-width:340px">
        <div class="modal-header">
            <h3 style="font-size:.9rem">🔁 تحويل رصيد لحساب زبون آخر</h3>
            <button class="close-btn" onclick="closeModal('xferModal')">✕</button>
        </div>
        <div style="padding:1rem;display:flex;flex-direction:column;gap:.7rem">
            <div style="background:var(--card2);border-radius:8px;padding:.7rem;font-size:.82rem;display:flex;flex-direction:column;gap:.3rem">
                <div><span style="color:var(--t2)">من حساب:</span> <strong id="xferFrom"></strong></div>
                <div><span style="color:var(--t2)">الرصيد:</span> <span id="xferSrcInfo" style="font-weight:700"></span></div>
            </div>
            <div>
                <label style="font-size:.78rem;color:var(--t2);display:block;margin-bottom:.3rem">الزبون الهدف</label>
                <input id="xferTarget" type="text" placeholder="اسم الزبون" autocomplete="off"
                    style="width:100%;padding:.65rem;border:1.5px solid var(--border);border-radius:8px;font-size:1rem;font-family:inherit;box-sizing:border-box" />
            </div>
            <div>
                <label id="xferWLabel" style="font-size:.78rem;color:var(--t2);display:block;margin-bottom:.3rem">المبلغ المحوّل (غ)</label>
                <input id="xferW" type="text" inputmode="decimal" dir="ltr" placeholder="0,000"
                    style="width:100%;padding:.65rem;border:1.5px solid var(--border);border-radius:8px;font-size:1rem;font-family:inherit;text-align:right;box-sizing:border-box"
                    oninput="liveNum(this);_xferCalc();if(window._xferShipCalc)_xferShipCalc()" />
            </div>
            <div id="xferModeRow" style="display:flex;gap:.5rem">
                <button id="xferModeSame" onclick="_setXferMode('same')"></button>
                <button id="xferModeConv" onclick="_setXferMode('conv')"></button>
            </div>
            <div id="xferPreview" style="background:rgba(124,58,237,.07);border-radius:8px;padding:.6rem;text-align:center;font-size:.85rem;line-height:1.6"></div>
            <div id="xferShipRow" style="display:none;background:rgba(16,163,74,.07);border:1px solid rgba(16,163,74,.25);border-radius:8px;padding:.6rem;flex-direction:column;gap:.5rem">
                <label style="display:flex;align-items:center;gap:.5rem;cursor:pointer;font-size:.82rem;font-weight:700">
                    <input type="checkbox" id="xferShipChk" onchange="_xferShipToggle()" style="width:18px;height:18px">
                    🚢 بشحن (يُسجَّل دولار على الهدف = سعر الشحن × الوزن)
                </label>
                <div id="xferShipInner" style="display:none">
                    <input id="xferShipPrice" type="text" inputmode="decimal" dir="ltr" placeholder="سعر الشحن ($/غ) مثلاً 3,2"
                        style="width:100%;padding:.6rem;border:1.5px solid var(--border);border-radius:8px;font-size:.95rem;font-family:inherit;text-align:right;box-sizing:border-box"
                        oninput="liveNum(this);_xferShipCalc()" />
                    <div id="xferShipPreview" style="font-size:.74rem;color:#16a34a;text-align:center;margin-top:.4rem;font-weight:700"></div>
                </div>
            </div>
            <div style="font-size:.72rem;color:var(--t3);text-align:center;line-height:1.5">يُخصم من حساب المصدر ويُضاف لحساب الهدف — دون أي تأثير على المخزون</div>
            <button class="bg" style="width:100%;padding:.7rem;font-size:.93rem" onclick="doXfer()">✅ تأكيد التحويل</button>
        </div>
    </div>`;
    document.body.appendChild(div);
}

/* ═══════════ تحويل رصيد نقدي إلى ذهب (دين → دين، لا يمسّ المخزون) ═══════════ */
let _cgSrcType=null,_cgSrcBal=0,_cgGoldType='ذهب 730';
window.openConvGold=(srcType)=>{
    const bal=debts.filter(x=>x.c===_settleCustomer&&x.type===srcType).reduce((s,x)=>s+(x.a||0),0);
    if(Math.abs(bal)<0.001){toast('لا يوجد رصيد لهذا النوع','info');return;}
    _cgSrcType=srcType; _cgSrcBal=bal; _cgGoldType='ذهب 730';
    _ensureConvGoldModal();
    const unit=srcType==='دينار'?'دج':srcType==='دولار'?'$':'€';
    const dec=srcType==='دينار'?0:2;
    const dir=bal>0?'تسالو (مدين لك)':'يسالك (أنت مدين له)';
    document.getElementById('cgFrom').textContent=_settleCustomer;
    document.getElementById('cgSrcInfo').textContent=`${srcType} — ${fmt(Math.abs(bal),dec)} ${unit} · ${dir}`;
    document.getElementById('cgAmount').value=(Math.round(Math.abs(bal)*100)/100).toString().replace('.',',');
    document.getElementById('cgAmountLabel').textContent=`المبلغ المراد تحويله (${unit})`;
    document.getElementById('cgPrice').value='';
    document.getElementById('cgPriceLabel').textContent=`السعر (${unit} لكل غ)`;
    _cgSetGold('ذهب 730');
    document.getElementById('cgModal').classList.add('active');
    setTimeout(()=>document.getElementById('cgPrice').focus(),320);
};
window._cgSetGold=(g)=>{
    _cgGoldType=g;
    const a=document.getElementById('cgGold730'), b=document.getElementById('cgGold24');
    if(a)a.style.cssText='flex:1;padding:.5rem;border-radius:8px;font-weight:800;font-size:.82rem;cursor:pointer;font-family:inherit;border:1.5px solid #d97706;'+(g==='ذهب 730'?'background:#d97706;color:#fff':'background:transparent;color:#d97706');
    if(b)b.style.cssText='flex:1;padding:.5rem;border-radius:8px;font-weight:800;font-size:.82rem;cursor:pointer;font-family:inherit;border:1.5px solid #3b82f6;'+(g==='ذهب 24'?'background:#3b82f6;color:#fff':'background:transparent;color:#3b82f6');
    _cgCalc();
};
/* غرامات الذهب الناتجة من مبلغ بسعر 730 المرجعي:
   - 730: غرام = المبلغ ÷ السعر.
   - 24 : السعر يُحوّل أولاً لسعر 24 (سعر730 × 1000÷730)، فيصير الغرام = (المبلغ ÷ السعر) × 730÷1000. */
function _cgGrams(amt,price730){
    if(!(amt>0)||!(price730>0))return 0;
    return (_cgGoldType==='ذهب 24') ? (amt/price730)*(730/1000) : (amt/price730);
}
window._cgCalc=()=>{
    const num=v=>{const n=parseFloat(String(v||'').replace(/\s/g,'').replace(',','.'));return isFinite(n)?n:0;};
    const amt=num(document.getElementById('cgAmount').value), price=num(document.getElementById('cgPrice').value);
    const box=document.getElementById('cgPreview');
    if(!(amt>0)||!(price>0)){box.textContent='أدخل المبلغ والسعر';return;}
    const grams=_cgGrams(amt,price);
    const sign=_cgSrcBal<0?'−':'';
    const price24note=(_cgGoldType==='ذهب 24')?`<div style="font-size:.7rem;color:var(--t3);margin-top:.25rem">سعر 24 = ${fmt(price*1000/730,2)}</div>`:'';
    box.innerHTML=`= <strong>${sign}${fmt(grams,3)} غ</strong> ${_cgGoldType} <span style="color:var(--t3)">(${_cgSrcBal<0?'يسالك':'تسالو'})</span>${price24note}`;
};
window.confirmConvGold=()=>{
    const num=v=>{const n=parseFloat(String(v||'').replace(/\s/g,'').replace(',','.'));return isFinite(n)?n:0;};
    const amt=num(document.getElementById('cgAmount').value), price=num(document.getElementById('cgPrice').value);
    if(!(amt>0))return toast('أدخل المبلغ','error');
    if(!(price>0))return toast('أدخل السعر','error');
    if(amt>Math.abs(_cgSrcBal)+0.01)return toast('المبلغ أكبر من الرصيد المتاح','error');
    const sign=_cgSrcBal<0?-1:1;
    const grams=parseFloat(_cgGrams(amt,price).toFixed(4));
    const srcSigned=sign*amt;          /* الجزء المحوَّل من الرصيد النقدي (بإشارته) */
    const goldSigned=sign*grams;       /* الذهب الناتج (نفس الإشارة: أحمر→أحمر، أخضر→أخضر) */
    const c=_settleCustomer, srcType=_cgSrcType, goldType=_cgGoldType;
    const unit=srcType==='دينار'?'دج':srcType==='دولار'?'$':'€';
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    emitEvent('CONV_GOLD',
        {c,srcType,srcAmt:srcSigned,goldType,goldAmt:goldSigned,price},
        {op:{c,t:'تحويل لذهب',m:goldType,a:goldSigned,_ts:Date.now(),dt:nowStr,
             note:`من ${fmt(amt,srcType==='دينار'?0:2)} ${unit} بسعر ${fmt(price,2)} → ${fmt(grams,3)} غ`}}
    );
    closeModal('cgModal');
    if(typeof _renderSettleRows==='function')_renderSettleRows();
    toast(`🪙 حُوّل ${fmt(amt,srcType==='دينار'?0:2)} ${unit} إلى ${fmt(grams,3)} غ ${goldType}`,'success');
};
function _ensureConvGoldModal(){
    if(document.getElementById('cgModal'))return;
    const div=document.createElement('div');
    div.id='cgModal'; div.className='modal-overlay';
    div.onclick=(e)=>{ if(e.target===div)closeModal('cgModal'); };
    div.innerHTML=`
    <div class="modal-box" style="max-width:340px">
        <div class="modal-header">
            <h3 style="font-size:.9rem">🪙 تحويل الرصيد إلى ذهب</h3>
            <button class="close-btn" onclick="closeModal('cgModal')">✕</button>
        </div>
        <div style="padding:1rem;display:flex;flex-direction:column;gap:.7rem">
            <div style="background:var(--card2);border-radius:8px;padding:.7rem;font-size:.82rem;display:flex;flex-direction:column;gap:.3rem">
                <div><span style="color:var(--t2)">الحساب:</span> <strong id="cgFrom"></strong></div>
                <div><span style="color:var(--t2)">الرصيد:</span> <span id="cgSrcInfo" style="font-weight:700"></span></div>
            </div>
            <div style="display:flex;gap:.5rem">
                <button id="cgGold730" onclick="_cgSetGold('ذهب 730')">ذهب 730</button>
                <button id="cgGold24" onclick="_cgSetGold('ذهب 24')">ذهب 24</button>
            </div>
            <div>
                <label id="cgPriceLabel" style="font-size:.78rem;color:var(--t2);display:block;margin-bottom:.3rem">السعر (لكل غ)</label>
                <input id="cgPrice" type="text" inputmode="decimal" dir="ltr" placeholder="0,00"
                    style="width:100%;padding:.65rem;border:1.5px solid var(--border);border-radius:8px;font-size:1rem;font-family:inherit;text-align:right;box-sizing:border-box"
                    oninput="liveNum(this);_cgCalc()" />
            </div>
            <div>
                <label id="cgAmountLabel" style="font-size:.78rem;color:var(--t2);display:block;margin-bottom:.3rem">المبلغ المراد تحويله</label>
                <input id="cgAmount" type="text" inputmode="decimal" dir="ltr" placeholder="0,00"
                    style="width:100%;padding:.65rem;border:1.5px solid var(--border);border-radius:8px;font-size:1rem;font-family:inherit;text-align:right;box-sizing:border-box"
                    oninput="liveNum(this);_cgCalc()" />
            </div>
            <div id="cgPreview" style="background:rgba(217,119,6,.08);border-radius:8px;padding:.6rem;text-align:center;font-size:.9rem;line-height:1.6"></div>
            <div style="font-size:.72rem;color:var(--t3);text-align:center;line-height:1.5">يُخصم الرصيد النقدي ويُضاف ذهب بنفس الإشارة (أحمر يبقى أحمر، أخضر يبقى أخضر) — دون أي تأثير على المخزون</div>
            <button class="bg" style="width:100%;padding:.7rem;font-size:.93rem;background:#d97706" onclick="confirmConvGold()">✅ تأكيد التحويل</button>
        </div>
    </div>`;
    document.body.appendChild(div);
}

/* تصفية نقدية بمبلغ حر: جزئي يُبقي الباقي، وزائد عن الدين يقلب الرصيد باستئذان */
function _cashSettlePrompt(type){
    const net=debts.filter(x=>x.c===_settleCustomer&&x.type===type).reduce((s,x)=>s+(x.a||0),0);
    if(Math.abs(net)<0.001)return false;
    const unit=type==='دولار'?'$':'دج';
    const v=prompt(`تصفية ${type} مع ${_settleCustomer}\nالدين الحالي: ${fmt(Math.abs(net),type==='دولار'?2:0)} ${unit} ${net>0?'(يسالك)':'(تسالو)'}\nأدخل المبلغ (افتراضي: كامل الدين):`,String(Math.abs(net)));
    if(v===null)return false;
    const amt=parseFloat(String(v).replace(',','.'));
    if(isNaN(amt)||amt<=0)return toast('مبلغ غير صالح','error'),false;
    if(amt>Math.abs(net)+0.001){
        const over=amt-Math.abs(net);
        if(!confirm(`⚠️ المبلغ أكبر من الدين بـ${fmt(over,type==='دولار'?2:0)} ${unit} — سينقلب الرصيد للاتجاه المعاكس. متابعة؟`))return false;
    }
    if(net<0){ /* أنت الدافع: تحقّق السيولة */
        if(type==='دينار'&&B.دينار<amt-0.001)return toast(`⚠️ رصيد الدينار غير كافٍ (متاح: ${fmt(B.دينار,0)} دج)`,'error'),false;
        if(type==='دولار'&&B.دولار<amt-0.001)return toast('⚠️ رصيد الدولار غير كافٍ','error'),false;
    }
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    emitEvent('SETTLE_CASH',
        {c:_settleCustomer,type,net,amt},
        {op:{c:_settleCustomer,t:'تصفية',m:type,a:net>0?amt:-amt,_ts:Date.now(),dt:nowStr,partial:amt<Math.abs(net)-0.001}}
    );
    return true;
}
function _applySettle(type){
    const net=debts.filter(x=>x.c===_settleCustomer&&x.type===type).reduce((s,x)=>s+(x.a||0),0);
    if(Math.abs(net)<0.001)return false;
    if(type==='دينار'&&net<0&&B.دينار<Math.abs(net)-0.001)
        {toast(`⚠️ رصيد الدينار غير كافٍ للتصفية (متاح: ${fmt(B.دينار,0)} دج)`,'error');return false;}
    if(type==='دولار'&&net<0&&B.دولار<Math.abs(net)-0.001)
        {toast('⚠️ رصيد الدولار غير كافٍ للتصفية','error');return false;}
    if(type==='ذهب 730'&&net>0){const av=g730.reduce((s,b)=>s+(b.w||0),0);if(av<net-0.001){toast(`⚠️ مخزون 730 غير كافٍ للبيع (متاح: ${fmt(av,2)} غ)`,'error');return false;}}
    if(type==='ذهب 24' &&net>0){const av=g24.reduce((s,b)=>s+(b.w||0),0);if(av<net-0.001){toast(`⚠️ مخزون 24 غير كافٍ للبيع (متاح: ${fmt(av,2)} غ)`,'error');return false;}}
    let barsRemove=[],barUpdates=[];
    if(type==='ذهب 730'&&net>0){const r=_pickBarsToRemove('730',net);barsRemove=r.barsRemove;barUpdates=r.barUpdates;}
    if(type==='ذهب 24' &&net>0){const r=_pickBarsToRemove('24',net);barsRemove=r.barsRemove;barUpdates=r.barUpdates;}
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    emitEvent('SETTLE',
        {c:_settleCustomer,type,net,barsRemove,barUpdates},
        {op:{c:_settleCustomer,t:'تصفية',m:type,a:net,_ts:Date.now(),dt:nowStr}}
    );
    return true;
}
window.settleOne=(type)=>{
    if(type==='ذهب 730'||type==='ذهب 24'){_openGoldSettleModal(type);return;}
    if(!_cashSettlePrompt(type))return;
    /* emitEvent داخل _applySettle يستدعي _reproject ← syncBal+updAll+save تلقائياً */
    _renderSettleRows();
    toast(`✅ تم تصفية ${type} مع ${_settleCustomer}`);
};
window.settleAll=()=>{
    const types=['دينار','دولار','ذهب 730','ذهب 24'];
    let done=0;
    types.forEach(t=>{const ok=_applySettle(t);if(ok)done++;});
    /* emitEvent داخل _applySettle يستدعي _reproject ← syncBal+updAll+save تلقائياً */
    _renderSettleRows();
    if(done)toast(`✅ تم تصفية جميع أرصدة ${_settleCustomer}`);
    else toast('لا توجد أرصدة','info');
};

/* ═══════════ GOLD SETTLE WITH PRICE + INVOICE ═══════════ */
let _gsType='',_gsNet=0,_gsCustomer='',_gsForceBuy=false,_gsForceSell=false;

function _ensureGoldSettleModal(){
    if(document.getElementById('goldSettleModal'))return;
    const div=document.createElement('div');
    div.id='goldSettleModal';
    div.className='modal-overlay';
    div.innerHTML=`
    <div class="modal-box" style="max-width:340px">
        <div class="modal-header">
            <h3 id="gsmTitle" style="font-size:.95rem"></h3>
            <button class="close-btn" onclick="closeModal('goldSettleModal')">✕</button>
        </div>
        <div style="padding:1rem;display:flex;flex-direction:column;gap:.75rem">
            <div style="background:var(--card2);border-radius:8px;padding:.6rem;display:flex;justify-content:space-between;align-items:center">
                <span style="font-size:.78rem;color:var(--t2)">إجمالي الدين</span>
                <strong id="gsmQty" style="color:var(--rd);font-size:1rem"></strong>
            </div>
            <div>
                <label style="font-size:.78rem;color:var(--t2);display:block;margin-bottom:.3rem">كمية التصفية (غ)</label>
                <input id="gsmPartialW" type="text" inputmode="decimal" dir="ltr" placeholder="0,000"
                    style="width:100%;padding:.65rem;border:1.5px solid var(--border);border-radius:8px;font-size:1rem;font-family:inherit;text-align:right;box-sizing:border-box"
                    oninput="liveNum(this);_gsmCalc()" />
            </div>
            <div>
                <label style="font-size:.78rem;color:var(--t2);display:block;margin-bottom:.3rem">سعر الغرام (دج)</label>
                <input id="gsmPrice" type="text" inputmode="numeric" dir="ltr" placeholder="مثال: 12 500"
                    style="width:100%;padding:.65rem;border:1.5px solid var(--border);border-radius:8px;font-size:1rem;font-family:inherit;text-align:right;box-sizing:border-box"
                    oninput="liveNum(this);_gsmCalc()" />
            </div>
            <div id="gsmTotalBox" style="display:none;background:var(--card2);border-radius:8px;padding:.6rem;display:flex;justify-content:space-between;align-items:center">
                <span style="font-size:.78rem;color:var(--t2)">المجموع</span>
                <strong id="gsmTotal" style="color:var(--g600);font-size:1rem"></strong>
            </div>
            <button class="bg" style="width:100%;padding:.75rem;font-size:.95rem" onclick="_gsmConfirm()">✅ تأكيد وحفظ الفاتورة</button>
        </div>
    </div>`;
    document.body.appendChild(div);
}

function _openGoldSettleModal(type,forceBuy,forceSell){
    const net=debts.filter(x=>x.c===_settleCustomer&&x.type===type).reduce((s,x)=>s+(x.a||0),0);
    if(Math.abs(net)<0.001&&!forceBuy&&!forceSell){toast('لا توجد أرصدة','info');return;}
    _ensureGoldSettleModal();
    _gsType=type; _gsNet=net; _gsCustomer=_settleCustomer; _gsForceBuy=!!forceBuy; _gsForceSell=!!forceSell;
    const isBuy=forceSell?false:(forceBuy?true:(net<0));
    const icon=isBuy?'🛒':'💰';
    const action=isBuy?'شراء':'بيع';
    const free=(forceBuy||forceSell)&&Math.abs(net)<0.001;
    document.getElementById('gsmTitle').textContent=`${icon} ${action} ${type} — ${_settleCustomer}`;
    document.getElementById('gsmQty').textContent=free?(forceSell?'بيع حر':'شراء حر'):fmt(Math.abs(net),3)+' غ';
    document.getElementById('gsmPartialW').value=free?'':Math.abs(net).toString().replace('.',',');
    document.getElementById('gsmPrice').value='';
    document.getElementById('gsmTotalBox').style.display='none';
    document.getElementById('goldSettleModal').classList.add('active');
    setTimeout(()=>document.getElementById('gsmPartialW').focus(),320);
}

window._gsmCalc=function(){
    const ppg=readNum('gsmPrice');
    const w=readNum('gsmPartialW')||0;
    const k=_gsType==='ذهب 24'?1000:730;
    const total=w*(k/730)*ppg;
    const box=document.getElementById('gsmTotalBox');
    if(ppg>0&&w>0){
        box.style.display='flex';
        document.getElementById('gsmTotal').textContent=fmt(total,0)+' دج';
        const net=_gsNet, isBuy=_gsForceSell?false:(_gsForceBuy?true:(net<0));
        let prev=document.getElementById('gsmDirPreview');
        if(!prev){prev=document.createElement('div');prev.id='gsmDirPreview';prev.style.cssText='font-size:.72rem;line-height:1.7;background:var(--card2);border-radius:8px;padding:.55rem;margin-top:.1rem';box.parentNode.insertBefore(prev,box.nextSibling);}
        let cashTxt,gTxt;
        if(_gsForceBuy){
            cashTxt=`ستدين للزبون بـ <b>${fmt(total,0)} دج</b>`;
            gTxt=`الزبون سيدين لك <b>${fmt(w,3)} غ</b> ذهب`;
        }else if(_gsForceSell){
            cashTxt=`الزبون سيدين لك بـ <b>${fmt(total,0)} دج</b>`;
            gTxt=`ستدين للزبون <b>${fmt(w,3)} غ</b> ذهب`;
        }else{
            const goldNew=net>0?(net-w):(net+w);
            cashTxt=isBuy?`ستدين للزبون بـ <b>${fmt(total,0)} دج</b>`:`الزبون سيدين لك بـ <b>${fmt(total,0)} دج</b>`;
            gTxt=Math.abs(goldNew)<0.001?'رصيد الذهب: صفر':(goldNew>0?`الزبون سيدين لك <b>${fmt(Math.abs(goldNew),3)} غ</b> ذهب`:`ستدين للزبون <b>${fmt(Math.abs(goldNew),3)} غ</b> ذهب`);
        }
        prev.innerHTML=`💵 ${cashTxt}<br>👑 ${gTxt}`;
    }else{
        box.style.display='none';
        const prev=document.getElementById('gsmDirPreview'); if(prev)prev.innerHTML='';
    }
};

window._gsmConfirm=function(){
    const ppg=readNum('gsmPrice');
    if(!ppg||ppg<=0){toast('⚠️ أدخل سعر الغرام','error');return;}
    const w=readNum('gsmPartialW');
    if(!w||w<=0){toast('⚠️ أدخل كمية التصفية','error');return;}
    const type=_gsType, net=_gsNet, c=_gsCustomer;
    if(w<0.001){closeModal('goldSettleModal');return;}
    const isBuy=_gsForceSell?false:(_gsForceBuy?true:(net<0));
    const k=type==='ذهب 24'?1000:730;
    const eq730=w*(k/730);
    const total=Math.round(eq730*ppg);
    const prevBal=getCustBal(c,'دينار');
    const iid='INV-'+uid();
    /* شراء حر: أنا مدين للزبون بالنقد (−) · بيع حر: الزبون مدين لي بالنقد (+) */
    const cashTotal=_gsForceBuy?-total:(_gsForceSell?total:(isBuy?-total:total));
    const settledAmt=isBuy?-w:w;
    const remaining=parseFloat((Math.abs(net)-w).toFixed(4));
    const item={w,k,ppg,eq730,total,is1000:k===1000,sbt:type==='ذهب 24'?'24':'730'};
    const _inv={
        id:iid,c,t:isBuy?'buy':'sell',ps:'debt',
        dt:new Date().toLocaleDateString('fr-FR'),
        items:[item],tp:total,akhd:0,prevBal,
        note:_gsForceBuy?'شراء ذهب من الزبون':(_gsForceSell?'بيع ذهب للزبون (بلا رصيد)':(remaining>0.001?`تصفية جزئية (باقٍ ${fmt(remaining,3)} غ)`:'تصفية ديون'))
    };
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    const _free=_gsForceBuy||_gsForceSell;
    emitEvent('SETTLE_GSM',
        {c,type,net,isBuy,cashTotal,remaining,w,k,ppg,iid,freeBuy:_free,sellFree:!!_gsForceSell},
        {invoice:_inv,op:{c,t:_gsForceBuy?'شراء':(_gsForceSell?'بيع':'تصفية'),m:type,a:settledAmt,_ts:Date.now(),dt:nowStr,cashSettle:true,iid,cashTotal,partial:remaining>0.001}}
    );
    closeModal('goldSettleModal');
    _renderSettleRows();
    const msg=remaining>0.001
        ?`✅ تم تصفية ${fmt(w,3)} غ — الباقي: ${fmt(remaining,3)} غ`
        :`✅ تم تصفية ${type} مع ${c} وحفظ الفاتورة`;
    toast(msg);
    /* تنزيل تلقائي مُلغى */
};

/* ═══════════ تصفية الدولار (بيع/شراء) — بنفس آلية ذهب 730 ═══════════ */
let _dsNet=0,_dsCustomer='',_dsForceBuy=false,_dsCur='دولار';
function _openDollarSettleModal(forceBuy,cur){
    _dsCur=(cur==='أورو')?'أورو':'دولار';
    const sym=_dsCur==='أورو'?'€':'$';
    const net=debts.filter(x=>x.c===_settleCustomer&&x.type===_dsCur).reduce((s,x)=>s+(x.a||0),0);
    if(Math.abs(net)<0.001&&!forceBuy){toast('لا يوجد رصيد '+_dsCur,'info');return;}
    _ensureDollarSettleModal();
    _dsNet=net; _dsCustomer=_settleCustomer; _dsForceBuy=!!forceBuy;
    const isBuy=forceBuy?true:(net<0);
    const icon=isBuy?'🛒':'💰', action=isBuy?'شراء':'بيع';
    document.getElementById('dsmTitle').textContent=`${icon} ${action} ${_dsCur} — ${_settleCustomer}`;
    document.getElementById('dsmQty').textContent=(forceBuy&&Math.abs(net)<0.001)?'شراء حر':fmt(Math.abs(net),2)+' '+sym;
    document.getElementById('dsmPartialW').value=(forceBuy&&Math.abs(net)<0.001)?'':Math.abs(net).toString().replace('.',',');
    document.getElementById('dsmRate').value=_dsCur==='أورو'?(euroRate||0):dollarRate;
    document.getElementById('dsmTotalBox').style.display='none';
    const p=document.getElementById('dsmDirPreview'); if(p)p.innerHTML='';
    document.getElementById('dollarSettleModal').classList.add('active');
    setTimeout(()=>document.getElementById('dsmPartialW').focus(),320);
}
window._dsmCalc=function(){
    const rate=readNum('dsmRate')||0;
    const w=readNum('dsmPartialW')||0;
    const total=w*rate/100;                       /* وحدة الدولار: ×rate÷100 */
    const box=document.getElementById('dsmTotalBox');
    if(rate>0&&w>0){
        box.style.display='flex';
        document.getElementById('dsmTotal').textContent=fmt(total,0)+' دج';
        const net=_dsNet, isBuy=_dsForceBuy?true:(net<0);
        let prev=document.getElementById('dsmDirPreview');
        if(!prev){prev=document.createElement('div');prev.id='dsmDirPreview';prev.style.cssText='font-size:.72rem;line-height:1.7;background:var(--card2);border-radius:8px;padding:.55rem;margin-top:.1rem';box.parentNode.insertBefore(prev,box.nextSibling);}
        let cashTxt,dTxt;
        if(_dsForceBuy){
            cashTxt=`ستدين للزبون بـ <b>${fmt(total,0)} دج</b>`;
            dTxt=`الزبون سيدين لك <b>${fmt(w,2)} $</b>`;
        }else{
            const dNew=net>0?(net-w):(net+w);
            cashTxt=isBuy?`ستدين للزبون بـ <b>${fmt(total,0)} دج</b>`:`الزبون سيدين لك بـ <b>${fmt(total,0)} دج</b>`;
            dTxt=Math.abs(dNew)<0.001?'رصيد الدولار: صفر':(dNew>0?`الزبون سيدين لك <b>${fmt(Math.abs(dNew),2)} $</b>`:`ستدين للزبون <b>${fmt(Math.abs(dNew),2)} $</b>`);
        }
        prev.innerHTML=`💵 ${cashTxt}<br>💲 ${dTxt}`;
    }else{ box.style.display='none'; const prev=document.getElementById('dsmDirPreview'); if(prev)prev.innerHTML=''; }
};
window._dsmConfirm=function(){
    const rate=readNum('dsmRate');
    if(!rate||rate<=0){toast('⚠️ أدخل سعر الصرف','error');return;}
    const w=readNum('dsmPartialW');
    if(!w||w<=0){toast('⚠️ أدخل كمية التصفية','error');return;}
    const net=_dsNet, c=_dsCustomer;
    const isBuy=_dsForceBuy?true:(net<0);
    const total=Math.round(w*rate/100);
    const prevBal=getCustBal(c,'دينار');
    const iid='INV-'+uid();
    const cashTotal=_dsForceBuy?-total:(isBuy?-total:total);
    const settledAmt=isBuy?-w:w;
    const remaining=parseFloat((Math.abs(net)-w).toFixed(2));
    const sym=_dsCur==='أورو'?'€':'$';
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    emitEvent('SETTLE_DOLLAR',
        {c,net,isBuy,cashTotal,remaining,w,rate,iid,freeBuy:_dsForceBuy,cur:_dsCur},
        {op:{c,t:_dsForceBuy?('شراء '+_dsCur):('تصفية '+_dsCur),m:_dsCur,a:settledAmt,_ts:Date.now(),dt:nowStr,cashSettle:true,cashTotal,partial:remaining>0.001,cur:_dsCur}}
    );
    closeModal('dollarSettleModal');
    if(typeof _renderSettleRows==='function')_renderSettleRows();
    toast(remaining>0.001?`✅ صُفّي ${fmt(w,2)}${sym} — الباقي: ${fmt(remaining,2)}${sym}`:`✅ تمّت تصفية ${_dsCur}`,'success');
};
function _ensureDollarSettleModal(){
    if(document.getElementById('dollarSettleModal'))return;
    const div=document.createElement('div');
    div.id='dollarSettleModal'; div.className='modal-overlay';
    div.innerHTML=`
    <div class="modal-box" style="max-width:340px">
        <div class="modal-header"><h3 id="dsmTitle" style="font-size:.9rem"></h3><button class="close-btn" onclick="closeModal('dollarSettleModal')">✕</button></div>
        <div style="padding:1rem;display:flex;flex-direction:column;gap:.7rem">
            <div style="background:var(--card2);border-radius:8px;padding:.6rem;font-size:.82rem">الرصيد: <strong id="dsmQty"></strong></div>
            <div>
                <label style="font-size:.78rem;color:var(--t2);display:block;margin-bottom:.3rem">الكمية المصفّاة ($)</label>
                <input id="dsmPartialW" type="text" inputmode="decimal" dir="ltr" placeholder="0,00"
                    style="width:100%;padding:.65rem;border:1.5px solid var(--border);border-radius:8px;font-size:1rem;font-family:inherit;text-align:right;box-sizing:border-box"
                    oninput="liveNum(this);_dsmCalc()" />
            </div>
            <div>
                <label style="font-size:.78rem;color:var(--t2);display:block;margin-bottom:.3rem">سعر الصرف (دج/$ — بالسنتيم)</label>
                <input id="dsmRate" type="text" inputmode="decimal" dir="ltr" placeholder="السعر"
                    style="width:100%;padding:.65rem;border:1.5px solid var(--border);border-radius:8px;font-size:1rem;font-family:inherit;text-align:right;box-sizing:border-box"
                    oninput="liveNum(this);_dsmCalc()" />
            </div>
            <div id="dsmTotalBox" style="display:none;justify-content:space-between;background:var(--card2);border-radius:8px;padding:.6rem;font-weight:800">
                <span>الإجمالي:</span><span id="dsmTotal"></span>
            </div>
            <button class="bg" style="width:100%;padding:.7rem;font-size:.93rem" onclick="_dsmConfirm()">✅ تأكيد</button>
        </div>
    </div>`;
    document.body.appendChild(div);
}

/* ═══════════ تسوية ذهب 730 بـ ذهب 24 (تحويل بالعيار) ═══════════ */
window.settle730With24=function(){
    const net=debts.filter(x=>x.c===_settleCustomer&&x.type==='ذهب 730').reduce((s,x)=>s+(x.a||0),0);
    if(Math.abs(net)<0.001){toast('لا يوجد دين ذهب 730','info');return;}
    const w730=Math.abs(net);
    const avail24=g24.reduce((s,b)=>s+(b.w||0),0);
    _ensureSettle730Modal();
    document.getElementById('s730cName').textContent=_settleCustomer;
    document.getElementById('s730cDir').textContent=net>0?'تسالو':'يسالك';
    document.getElementById('s730cW730').textContent=fmt(w730,3)+' غ';
    document.getElementById('s730cAvail').textContent=fmt(avail24,2)+' غ';
    document.getElementById('s730cPartial').value=w730.toString().replace('.',',');
    _s730cCalcEquiv();
    document.getElementById('s730cModal').classList.add('active');
    setTimeout(()=>document.getElementById('s730cPartial').focus(),320);
};
function _ensureSettle730Modal(){
    if(document.getElementById('s730cModal'))return;
    const div=document.createElement('div');
    div.id='s730cModal';div.className='modal-overlay';
    div.innerHTML=`
    <div class="modal-box" style="max-width:320px">
        <div class="modal-header">
            <h3 style="font-size:.9rem">🔄 تسوية ذهب 730 بـ ذهب 24</h3>
            <button class="close-btn" onclick="closeModal('s730cModal')">✕</button>
        </div>
        <div style="padding:1rem;display:flex;flex-direction:column;gap:.65rem">
            <div style="background:var(--card2);border-radius:8px;padding:.75rem;display:grid;grid-template-columns:auto 1fr;gap:.45rem .9rem;font-size:.82rem;align-items:center">
                <span style="color:var(--t2)">الزبون</span><strong id="s730cName"></strong>
                <span style="color:var(--t2)">الاتجاه</span><span id="s730cDir" style="color:#f59e0b;font-weight:700"></span>
                <span style="color:var(--t2)">إجمالي دين 730</span><strong id="s730cW730" style="color:#ef4444"></strong>
                <span style="color:var(--t2)">متاح بمخزون 24</span><strong id="s730cAvail" style="color:#16a34a"></strong>
            </div>
            <div>
                <label style="font-size:.78rem;color:var(--t2);display:block;margin-bottom:.3rem">كمية التصفية (معيار 730)</label>
                <input id="s730cPartial" type="text" inputmode="decimal" dir="ltr" placeholder="0,000"
                    style="width:100%;padding:.65rem;border:1.5px solid var(--border);border-radius:8px;font-size:1rem;font-family:inherit;text-align:right;box-sizing:border-box"
                    oninput="liveNum(this);_s730cCalcEquiv()" />
            </div>
            <div style="background:var(--card2);border-radius:8px;padding:.6rem;display:flex;justify-content:space-between;align-items:center">
                <span style="font-size:.78rem;color:var(--t2)">مكافئ 24k يُخصم</span>
                <strong id="s730cEquiv" style="color:#d97706;font-size:1rem"></strong>
            </div>
            <div style="font-size:.74rem;color:var(--t3);text-align:center;line-height:1.5;background:rgba(217,119,6,.07);border-radius:6px;padding:.45rem">
                المكافئ = كمية التصفية × (730 ÷ 1000)<br>يُخصم من مخزون الـ24 والباقي يبقى ديناً
            </div>
            <button class="bg" style="width:100%;padding:.7rem;font-size:.93rem" onclick="_confirm730With24()">✅ تأكيد التسوية</button>
        </div>
    </div>`;
    document.body.appendChild(div);
}
window._s730cCalcEquiv=function(){
    const partial=readNum('s730cPartial')||0;
    const eq=parseFloat((partial*730/1000).toFixed(3));
    const el=document.getElementById('s730cEquiv');
    if(el) el.textContent=fmt(eq,3)+' غ';
};
window._confirm730With24=function(){
    const partial=readNum('s730cPartial');
    if(!partial||partial<=0){toast('⚠️ أدخل كمية التصفية','error');return;}
    const net=debts.filter(x=>x.c===_settleCustomer&&x.type==='ذهب 730').reduce((s,x)=>s+(x.a||0),0);
    if(Math.abs(net)<0.001){closeModal('s730cModal');return;}
    if(partial>Math.abs(net)+0.001){toast(`⚠️ الكمية أكبر من الدين (${fmt(Math.abs(net),3)} غ)`,'error');return;}
    const equiv24=parseFloat((partial*730/1000).toFixed(3));
    const avail24=g24.reduce((s,b)=>s+(b.w||0),0);
    if(avail24<equiv24-0.001){toast(`⚠️ مخزون الـ24 غير كافٍ — متاح: ${fmt(avail24,2)} غ — مطلوب: ${fmt(equiv24,3)} غ`,'error');return;}
    const {barsRemove,barUpdates}=_pickBarsToRemove('24',equiv24);
    const remaining=parseFloat((Math.abs(net)-partial).toFixed(4));
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    emitEvent('SETTLE_730_24',
        {c:_settleCustomer,partial,net,equiv24,remaining,barsRemove,barUpdates},
        {op:{c:_settleCustomer,t:'تصفية',m:'ذهب 730',a:net>0?partial:-partial,_ts:Date.now(),dt:nowStr,crossKarat:true,paid24:equiv24,partial:remaining>0.001}}
    );
    closeModal('s730cModal');
    _renderSettleRows();
    const msg=remaining>0.001
        ?`✅ تم: ${fmt(partial,3)} غ 730 ← ${fmt(equiv24,3)} غ 24 — الباقي: ${fmt(remaining,3)} غ`
        :`✅ تم: ${fmt(partial,3)} غ 730 ← ${fmt(equiv24,3)} غ 24 خُصمت من المخزون`;
    toast(msg);
};

/* ═══════════ تسوية ذهب 24 من المخزون مباشرة ═══════════ */
window.settle24FromInv=function(){
    const net=debts.filter(x=>x.c===_settleCustomer&&x.type==='ذهب 24').reduce((s,x)=>s+(x.a||0),0);
    if(Math.abs(net)<0.001){toast('لا يوجد دين ذهب 24','info');return;}
    const w=Math.abs(net);
    const avail24=g24.reduce((s,b)=>s+(b.w||0),0);
    const isGiving=net<0;
    _ensure24InvModal();
    document.getElementById('i24cName').textContent=_settleCustomer;
    document.getElementById('i24cW').textContent=fmt(w,3)+' غ';
    const _d24el=document.getElementById('i24cDir');
    _d24el.textContent=isGiving?'تعطيه ← يخرج من المخزون':'يعطيك ← يدخل المخزون';
    _d24el.style.color=isGiving?'#ef4444':'#16a34a';
    document.getElementById('i24cAvail').textContent=fmt(avail24,2)+' غ';
    document.getElementById('i24cPartial').value=w.toString().replace('.',',');
    document.getElementById('i24cModal').classList.add('active');
    setTimeout(()=>document.getElementById('i24cPartial').focus(),320);
};
function _ensure24InvModal(){
    if(document.getElementById('i24cModal'))return;
    const div=document.createElement('div');
    div.id='i24cModal';div.className='modal-overlay';
    div.innerHTML=`
    <div class="modal-box" style="max-width:320px">
        <div class="modal-header">
            <h3 style="font-size:.9rem">📦 تسوية ذهب 24 من المخزون</h3>
            <button class="close-btn" onclick="closeModal('i24cModal')">✕</button>
        </div>
        <div style="padding:1rem;display:flex;flex-direction:column;gap:.65rem">
            <div style="background:var(--card2);border-radius:8px;padding:.75rem;display:grid;grid-template-columns:auto 1fr;gap:.45rem .9rem;font-size:.82rem;align-items:center">
                <span style="color:var(--t2)">الزبون</span><strong id="i24cName"></strong>
                <span style="color:var(--t2)">إجمالي الدين</span><strong id="i24cW" style="color:#ef4444"></strong>
                <span style="color:var(--t2)">الاتجاه</span><strong id="i24cDir"></strong>
                <span style="color:var(--t2)">مخزون الـ24</span><strong id="i24cAvail" style="color:#16a34a"></strong>
            </div>
            <div>
                <label style="font-size:.78rem;color:var(--t2);display:block;margin-bottom:.3rem">كمية التصفية (غ)</label>
                <input id="i24cPartial" type="text" inputmode="decimal" dir="ltr" placeholder="0,000"
                    style="width:100%;padding:.65rem;border:1.5px solid var(--border);border-radius:8px;font-size:1rem;font-family:inherit;text-align:right;box-sizing:border-box"
                    oninput="liveNum(this)" />
            </div>
            <div style="font-size:.74rem;color:var(--t3);text-align:center;line-height:1.5;background:rgba(59,130,246,.07);border-radius:6px;padding:.45rem">
                تسوية فيزيائية — يُعدَّل مخزون الـ24 والباقي يبقى ديناً
            </div>
            <button class="bg" style="width:100%;padding:.7rem;font-size:.93rem" onclick="_confirm24FromInv()">✅ تأكيد التسوية</button>
        </div>
    </div>`;
    document.body.appendChild(div);
}
window._confirm24FromInv=function(){
    const partial=readNum('i24cPartial');
    if(!partial||partial<=0){toast('⚠️ أدخل كمية التصفية','error');return;}
    const net=debts.filter(x=>x.c===_settleCustomer&&x.type==='ذهب 24').reduce((s,x)=>s+(x.a||0),0);
    if(Math.abs(net)<0.001){closeModal('i24cModal');return;}
    if(partial>Math.abs(net)+0.001){toast(`⚠️ الكمية أكبر من الدين (${fmt(Math.abs(net),3)} غ)`,'error');return;}
    const avail24=g24.reduce((s,b)=>s+(b.w||0),0);
    const isGiving=net<0;
    if(isGiving&&avail24<partial-0.001){toast(`⚠️ مخزون الـ24 غير كافٍ — متاح: ${fmt(avail24,2)} غ`,'error');return;}
    let barsRemove=[],barUpdates=[],barsAdd=[];
    const dt=new Date().toLocaleDateString('fr-FR');
    const dispBars={};
    if(isGiving){
        const r=_pickBarsToRemove('24',partial);
        barsRemove=r.barsRemove;barUpdates=r.barUpdates;
    }else{
        const bid=uid();
        barsAdd=[{id:bid,pool:'24',w:partial,k:1000}];
        dispBars[bid]={desc:`استلام من ${_settleCustomer}`,dt,src:'تصفية'};
    }
    const remaining=parseFloat((Math.abs(net)-partial).toFixed(4));
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    emitEvent('SETTLE_24_INV',
        {c:_settleCustomer,partial,net,remaining,isGiving,barsRemove,barUpdates,barsAdd},
        {bars:Object.keys(dispBars).length?dispBars:undefined,
         op:{c:_settleCustomer,t:'تصفية',m:'ذهب 24',a:net>0?partial:-partial,_ts:Date.now(),dt:nowStr,fromInv:true,partial:remaining>0.001}}
    );
    closeModal('i24cModal');
    _renderSettleRows();
    const msg=remaining>0.001
        ?`✅ تم: ${fmt(partial,3)} غ ${isGiving?'خُصمت':'أُضيفت'} — الباقي: ${fmt(remaining,3)} غ`
        :`✅ تم: ${fmt(partial,3)} غ ذهب 24 ${isGiving?'خُصمت من المخزون':'أُضيفت للمخزون'}`;
    toast(msg);
};

/* ═══════════ استلام ذهب 730 فيزيائي لتسوية الدين ═══════════ */
let _rs730Net=0;
window.receiveSettle730=function(){
    const net=debts.filter(x=>x.c===_settleCustomer&&x.type==='ذهب 730').reduce((s,x)=>s+(x.a||0),0);
    if(net<=0.001){toast('لا يوجد دين ذهب 730 للاستلام','info');return;}
    _rs730Net=net;
    _ensureReceive730Modal();
    document.getElementById('rs730cName').textContent=_settleCustomer;
    document.getElementById('rs730cDebt').textContent=fmt(net,3)+' غ (معيار 730)';
    document.getElementById('rs730Partial').value=net.toString().replace('.',',');
    document.getElementById('rs730Karat').value='730';
    _rs730CalcWeight();
    document.getElementById('rs730Modal').classList.add('active');
    setTimeout(()=>document.getElementById('rs730Partial').focus(),320);
};
function _ensureReceive730Modal(){
    if(document.getElementById('rs730Modal'))return;
    const div=document.createElement('div');
    div.id='rs730Modal';div.className='modal-overlay';
    div.innerHTML=`
    <div class="modal-box" style="max-width:340px">
        <div class="modal-header">
            <h3 style="font-size:.9rem">📥 استلام ذهب 730 (تسوية دين)</h3>
            <button class="close-btn" onclick="closeModal('rs730Modal')">✕</button>
        </div>
        <div style="padding:1rem;display:flex;flex-direction:column;gap:.65rem">
            <div style="background:var(--card2);border-radius:8px;padding:.75rem;display:grid;grid-template-columns:auto 1fr;gap:.45rem .9rem;font-size:.82rem;align-items:center">
                <span style="color:var(--t2)">الزبون</span><strong id="rs730cName"></strong>
                <span style="color:var(--t2)">إجمالي الدين (معيار 730)</span><strong id="rs730cDebt" style="color:#ef4444"></strong>
                <span style="color:var(--t2)">الوزن الفعلي المطلوب</span><strong id="rs730cReqW" style="color:#16a34a"></strong>
            </div>
            <div>
                <label style="font-size:.78rem;color:var(--t2);display:block;margin-bottom:.3rem">كمية التصفية (معيار 730)</label>
                <input id="rs730Partial" type="text" inputmode="decimal" dir="ltr" placeholder="0,000"
                    style="width:100%;padding:.65rem;border:1.5px solid var(--border);border-radius:8px;font-size:1rem;font-family:inherit;text-align:right;box-sizing:border-box"
                    oninput="liveNum(this);_rs730CalcWeight()" />
            </div>
            <div>
                <label style="font-size:.78rem;color:var(--t2);display:block;margin-bottom:.3rem">عيار الذهب المُسلَّم</label>
                <input id="rs730Karat" type="number" inputmode="numeric" value="730" min="100" max="1000"
                    style="width:100%;padding:.65rem;border:1.5px solid var(--border);border-radius:8px;font-size:1rem;font-family:inherit;text-align:center;box-sizing:border-box"
                    oninput="_rs730CalcWeight()" />
            </div>
            <div style="font-size:.74rem;color:var(--t3);text-align:center;line-height:1.5;background:rgba(16,185,129,.07);border-radius:6px;padding:.45rem">
                الوزن = كمية التصفية × 730 ÷ عيار الذهب المُسلَّم<br>يُضاف للمخزون والباقي يبقى ديناً
            </div>
            <button class="bg" style="width:100%;padding:.7rem;font-size:.93rem" onclick="_confirmReceive730()">✅ تأكيد الاستلام</button>
        </div>
    </div>`;
    document.body.appendChild(div);
}
window._rs730CalcWeight=function(){
    const partial=readNum('rs730Partial')||_rs730Net;
    const k=parseFloat(document.getElementById('rs730Karat')?.value)||730;
    const reqW=parseFloat((partial*730/k).toFixed(3));
    const el=document.getElementById('rs730cReqW');
    if(el) el.textContent=fmt(reqW,3)+' غ (عيار '+k+')';
};
window._confirmReceive730=function(){
    const partial=readNum('rs730Partial');
    if(!partial||partial<=0){toast('⚠️ أدخل كمية التصفية','error');return;}
    const k=parseFloat(document.getElementById('rs730Karat').value)||0;
    if(!k||k<100||k>1000){toast('⚠️ عيار غير صالح','error');return;}
    const net=debts.filter(x=>x.c===_settleCustomer&&x.type==='ذهب 730').reduce((s,x)=>s+(x.a||0),0);
    if(net<=0.001){closeModal('rs730Modal');return;}
    if(partial>net+0.001){toast(`⚠️ الكمية أكبر من الدين (${fmt(net,3)} غ)`,'error');return;}
    const reqW=parseFloat((partial*730/k).toFixed(3));
    const bid=uid();
    const barsAdd=[{id:bid,pool:'730',w:reqW,k}];
    const dt=new Date().toLocaleDateString('fr-FR');
    const dispBars={};
    dispBars[bid]={desc:`استلام تصفية من ${_settleCustomer}`,dt,src:'تصفية'};
    const remaining=parseFloat((net-partial).toFixed(4));
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    emitEvent('SETTLE_730_REC',
        {c:_settleCustomer,partial,net,k,reqW,remaining,barsAdd},
        {bars:dispBars,op:{c:_settleCustomer,t:'تصفية',m:'ذهب 730',a:partial,_ts:Date.now(),dt:nowStr,receivePhysical:true,actualW:reqW,actualK:k,partial:remaining>0.001}}
    );
    closeModal('rs730Modal');
    _renderSettleRows();
    const msg=remaining>0.001
        ?`✅ استُلم ${fmt(reqW,3)} غ عيار ${k} — الباقي: ${fmt(remaining,3)} غ معيار 730`
        :`✅ استُلم ${fmt(reqW,3)} غ عيار ${k} من ${_settleCustomer} — أُضيف للمخزون`;
    toast(msg);
    return; /* ─── نهاية الكود الجديد ─── */
};

/* ═══════════ ARCHIVE ═══════════ */
let _archiveFilter='all';
window.setArchiveFilter=(f)=>{ _archiveFilter=f; renderArchive(); };
function _renderArchiveChips(){
    const bar=document.getElementById('archFilterBar'); if(!bar)return;
    const chips=[['all','📋 الكل'],['buy','🟢 شراء'],['sell','🔴 بيع'],['raf','🔥 رافيناج'],['doll','💲 دولار'],['dubai','🏙️ دبي']];
    bar.innerHTML=chips.map(([k,l])=>{
        const on=_archiveFilter===k;
        return `<button onclick="setArchiveFilter('${k}')" style="white-space:nowrap;padding:.35rem .75rem;border-radius:999px;border:1.5px solid var(--g600);font-size:.76rem;font-weight:800;cursor:pointer;font-family:inherit;${on?'background:var(--g600);color:#fff':'background:transparent;color:var(--g600)'}">${l}</button>`;
    }).join('');
}
function renderArchive(){
    const empty='<div style="text-align:center;padding:1.5rem;color:var(--t3);font-size:.8rem"><i class="fas fa-folder-open"></i> لا توجد سجلات</div>';
    _renderArchiveChips();
    const f=_archiveFilter;
    const _sec=(id,vis)=>{const e=document.getElementById(id);if(e)e.style.display=vis?'':'none';};
    _sec('archSec-gold', f==='all'||f==='buy'||f==='sell');
    _sec('archSec-raf',  f==='all'||f==='raf');
    _sec('archSec-doll', f==='all'||f==='doll');
    _sec('archSec-dubai',f==='all'||f==='dubai');
    /* فواتير الشراء/البيع */
    const goldList=f==='buy'?invoices.filter(i=>i.t==='buy'):f==='sell'?invoices.filter(i=>i.t==='sell'):invoices;
    document.getElementById('archiveCount').textContent=goldList.length;
    document.getElementById('archiveList').innerHTML=goldList.length?goldList.map(inv=>inv.t==='gt730'?`
        <div class="saved-card">
            <div>
                <strong>${inv.c}</strong>
                <span style="color:#7c3aed;font-weight:800;margin-right:.25rem">قبض 730</span>
                <span style="color:var(--g600);font-weight:900">${fmt(inv.tw||0,2)} غ</span>
                <small style="color:var(--t2);display:block">${inv.dt} · مكافئ 730: ${fmt(inv.eq730||0,2)}غ · ${(inv.items||[]).length} سبيكة</small>
            </div>
            <div style="display:flex;gap:.3rem">
                <button class="btn-pdf" onclick="editGt730('${inv.id}')" style="background:rgba(124,58,237,.12);color:#7c3aed" title="تعديل"><i class="fas fa-pen"></i></button>
                <button class="btndel" onclick="delInv('${inv.id}')"><i class="fas fa-trash-alt"></i></button>
            </div>
        </div>`:`
        <div class="saved-card">
            <div>
                <strong>${inv.c}</strong>
                <span style="color:${inv.t==='buy'?'var(--gr)':'var(--rd)'};font-weight:800;margin-right:.25rem">${inv.t==='buy'?'شراء':'بيع'}</span>
                <span style="color:var(--g600);font-weight:900">${fmt(inv.tp||0,0)} DZD</span>
                <small style="color:var(--t2);display:block">${inv.dt} · ${inv.ps==='full'?'💵 نقداً':'🔖 دين'} · ${(inv.items||[]).length} بند</small>
            </div>
            <div style="display:flex;gap:.3rem">
                <button class="btn-pdf" onclick="editInv('${inv.id}')" style="background:rgba(124,58,237,.12);color:#7c3aed" title="تعديل"><i class="fas fa-pen"></i></button>
                <button class="btn-pdf" onclick="viewDoc('inv','${inv.id}')" title="عرض"><i class="fas fa-eye"></i></button>
                <button class="btn-wa"  onclick="waInv('${inv.id}')"><i class="fab fa-whatsapp"></i></button>
                <button class="btndel" onclick="delInv('${inv.id}')"><i class="fas fa-trash-alt"></i></button>
            </div>
        </div>`).join(''):empty;
    /* أرشيف الرافيناج */
    document.getElementById('rafArchiveCount').textContent=rafInvoices.length;
    document.getElementById('rafArchiveList').innerHTML=rafInvoices.length?rafInvoices.map(r=>`
        <div class="saved-card">
            <div>
                <strong>${r.c}</strong>
                <span style="color:#c2410c;font-weight:800;margin-right:.25rem">🔥 رافيناج</span>
                <span style="color:var(--g600);font-weight:900">${fmt(r.sentW||0,2)} غ</span>
                <small style="color:var(--t2);display:block">${r.dt} · ${r.rows.length} قطعة · خالص: ${fmt(r.eq24||0,2)} غ</small>
            </div>
            <div style="display:flex;gap:.3rem">
                <button class="btn-pdf" onclick="editRafInv('${r.id}')" style="background:rgba(124,58,237,.12);color:#7c3aed" title="تعديل"><i class="fas fa-pen"></i></button>
                <button class="btn-pdf" onclick="viewDoc('raf','${r.id}')" title="عرض"><i class="fas fa-eye"></i></button>
                <button class="btn-wa"  onclick="waRaf('${r.id}')"><i class="fab fa-whatsapp"></i></button>
                <button class="btndel" onclick="delRaf('${r.id}')"><i class="fas fa-trash-alt"></i></button>
            </div>
        </div>`).join(''):empty;
    /* أرشيف الدولار */
    document.getElementById('dollArchiveCount').textContent=dollInvoices.length;
    document.getElementById('dollArchiveList').innerHTML=dollInvoices.length?dollInvoices.map(d=>`
        <div class="saved-card">
            <div>
                <strong>${d.c}</strong>
                <span style="color:${d.isBuy?'var(--gr)':'#0369a1'};font-weight:800;margin-right:.25rem">${d.isBuy?'شراء $':'بيع $'}</span>
                <span style="color:var(--g600);font-weight:900">${fmt(d.a||0,2)} $</span>
                <small style="color:var(--t2);display:block">${d.dt} · ${fmt(d.dinar||0,0)} دج${d.party?' · '+d.party:''}</small>
            </div>
            <div style="display:flex;gap:.3rem">
                <button class="btn-pdf" onclick="editDoll('${d.id}')" style="background:rgba(124,58,237,.12);color:#7c3aed" title="تعديل"><i class="fas fa-pen"></i></button>
                <button class="btn-pdf" onclick="viewDoc('doll','${d.id}')" title="عرض"><i class="fas fa-eye"></i></button>
                <button class="btn-wa"  onclick="waDoll('${d.id}')"><i class="fab fa-whatsapp"></i></button>
                <button class="btndel" onclick="delDoll('${d.id}')"><i class="fas fa-trash-alt"></i></button>
            </div>
        </div>`).join(''):empty;
    /* أرشيف دبي */
    document.getElementById('dubaiArchiveCount').textContent=dubaiInvoices.length;
    document.getElementById('dubaiArchiveList').innerHTML=dubaiInvoices.length?dubaiInvoices.map(d=>`
        <div class="saved-card">
            <div>
                <strong>${d.c}</strong>
                <span style="color:${d.buy?'#059669':'#0f766e'};font-weight:800;margin-right:.25rem">${d.buy?'🛒 شراء دبي':'🏙️ بيع دبي'}</span>
                <span style="color:var(--g600);font-weight:900">${fmt(d.usd||0,2)} $</span>
                <small style="color:var(--t2);display:block">${d.dt} · ${fmt(d.w||0,2)} غ · شاشة ${fmt(d.sp||0,2)}${d.disc?' · خصم '+fmt(d.disc,2):''}</small>
                ${_dubPGLine(d)}
            </div>
            <div style="display:flex;gap:.3rem">
                <button class="btn-pdf" onclick="editDubInv('${d.id}')" style="background:rgba(124,58,237,.12);color:#7c3aed" title="تعديل"><i class="fas fa-pen"></i></button>
                <button class="btn-pdf" onclick="viewDoc('dubai','${d.id}')" title="عرض"><i class="fas fa-eye"></i></button>
                <button class="btn-wa"  onclick="waDubai('${d.id}')"><i class="fab fa-whatsapp"></i></button>
                <button class="btndel" onclick="delDubai('${d.id}')"><i class="fas fa-trash-alt"></i></button>
            </div>
        </div>`).join(''):empty;
    /* طبّق بحث الاسم بعد كل رسم (يبقى الفلتر ثابتاً) */
    try{const i=document.getElementById('archSearch');if(i)window._archQ=i.value;_applyArchSearch();}catch(e){}
}
/* فتح واتساب — whatsapp:// يعبر WebView مباشرة لنظام أندرويد */
function _waOpen(){
    const isMobile=/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    if(isMobile){ window.location.href='whatsapp://send'; }
    else { window.open('https://web.whatsapp.com','_blank'); }
}

/* ══ بطاقة المشاركة — مستقلة كلياً، تحل مشكلة user gesture مع html2pdf ══ */
let _pendingBlob=null, _pendingFname='', _pendingTitle='';

function _closeShareCard(){
    const ov=document.getElementById('_waShareOv');
    if(!ov)return;
    ov.style.opacity='0';
    setTimeout(()=>{if(ov.parentNode)ov.parentNode.removeChild(ov);},260);
}

window._doWaShare=async function(){
    if(!_pendingBlob)return;
    const blob=_pendingBlob, fname=_pendingFname, title=_pendingTitle;
    _pendingBlob=null;
    _closeShareCard();
    const file=new File([blob],fname,{type:'application/pdf'});
    /* جوال يدعم Web Share API مع ملفات */
    if(navigator.canShare&&navigator.canShare({files:[file]})){
        try{ await navigator.share({files:[file],title}); return; }
        catch(e){ if(e.name==='AbortError')return; }
    }
    /* Fallback: تنزيل ثم فتح واتساب تلقائياً */
    const u=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=u;a.download=fname;a.click();
    setTimeout(()=>URL.revokeObjectURL(u),3000);
    toast('📥 تم تنزيل PDF — سيُفتح واتساب لإرساله','info');
    /* افتح واتساب بعد لحظة حتى يكتمل التنزيل */
    setTimeout(()=>{
        const isMob=/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
        if(isMob) window.location.href='whatsapp://send';
        else window.open('https://web.whatsapp.com','_blank');
    },1800);
};

window._doDownload=function(){
    if(!_pendingBlob)return;
    const blob=_pendingBlob,fname=_pendingFname;
    _pendingBlob=null;_closeShareCard();
    const u=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=u;a.download=fname;a.click();
    setTimeout(()=>URL.revokeObjectURL(u),3000);
    toast('📥 تم تنزيل PDF','info');
};

window._closeWaCard=function(){_pendingBlob=null;_closeShareCard();};

function _showShareCard(blob,fname,title){
    _pendingBlob=blob;_pendingFname=fname;_pendingTitle=title;
    /* أزل أي بطاقة سابقة */
    const old=document.getElementById('_waShareOv');
    if(old&&old.parentNode)old.parentNode.removeChild(old);

    const ov=document.createElement('div');
    ov.id='_waShareOv';
    Object.assign(ov.style,{
        position:'fixed',inset:'0',zIndex:'2147483647',
        background:'rgba(0,0,0,.6)',display:'flex',
        alignItems:'center',justifyContent:'center',
        padding:'1rem',opacity:'0',transition:'opacity .22s',
        fontFamily:'Tajawal,sans-serif',direction:'rtl'
    });
    const isMob=/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    const hasNativeShare=!!(navigator.canShare);
    ov.innerHTML=`
    <div style="background:var(--card,#fff);border-radius:16px;padding:1.4rem 1.3rem;
                max-width:320px;width:100%;box-shadow:0 8px 40px rgba(0,0,0,.35);
                border:1px solid var(--border,#e2e8f0)">
        <div style="font-weight:900;font-size:1rem;color:var(--g400,#f59e0b);
                    text-align:center;margin-bottom:1rem">📄 ${title}</div>
        <div style="display:flex;flex-direction:column;gap:.6rem">
            ${hasNativeShare?`
            <button onclick="window._doWaShare()"
                style="padding:.75rem;border-radius:10px;border:none;cursor:pointer;
                       background:#25d366;color:#fff;font-size:.95rem;font-weight:900;
                       font-family:Tajawal,sans-serif;display:flex;align-items:center;
                       justify-content:center;gap:.4rem">
                <i class="fab fa-whatsapp"></i> إرسال مباشر
            </button>`:''}
            <button onclick="window._doDownload()"
                style="padding:.75rem;border-radius:10px;border:none;cursor:pointer;
                       background:#128c7e;color:#fff;font-size:.95rem;font-weight:900;
                       font-family:Tajawal,sans-serif;display:flex;align-items:center;
                       justify-content:center;gap:.4rem">
                📥 تنزيل PDF
            </button>
            <button onclick="window._doDownload();setTimeout(()=>{const m=/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);if(m)window.location.href='whatsapp://send';else window.open('https://web.whatsapp.com','_blank');},1800)"
                style="padding:.7rem;border-radius:10px;border:1px solid #25d366;
                       cursor:pointer;background:#fff;color:#25d366;font-size:.9rem;
                       font-weight:900;font-family:Tajawal,sans-serif;text-decoration:none;
                       display:flex;align-items:center;justify-content:center;gap:.4rem;
                       text-align:center;border:none">
                <i class="fab fa-whatsapp"></i> تنزيل وفتح واتساب
            </button>
            <button onclick="window._closeWaCard()"
                style="padding:.5rem;border-radius:10px;border:none;cursor:pointer;
                       background:rgba(239,68,68,.12);color:#ef4444;
                       font-size:.82rem;font-weight:700;font-family:Tajawal,sans-serif">
                إغلاق
            </button>
        </div>
    </div>`;
    ov.addEventListener('click',e=>{if(e.target===ov)window._closeWaCard();});
    document.body.appendChild(ov);
    requestAnimationFrame(()=>ov.style.opacity='1');
}
window.waInv=(id)=>{
    const inv=invoices.find(i=>i.id===id);if(!inv)return;
    const fname=`فاتورة_${inv.c}_${inv.dt}.pdf`;
    toast('⏳ جارٍ تحضير PDF…','info');
    html2pdf().set(pdfOpts(inv)).from(buildInvHtml(inv)).outputPdf('blob')
        .then(blob=>{ _showShareCard(blob,fname,`فاتورة ${inv.c}`); })
        .catch(e=>toast('❌ خطأ في توليد PDF: '+(e&&e.message||e),'error'));
};
/* تعديل فاتورة قبض 730: يحذف القديمة ويعيد فتح النموذج بقيمها */
window.editGt730=(id)=>{
    const evt=(typeof _allEvents!=='undefined'?_allEvents:[]).find(e=>e.display&&e.display.invoice&&e.display.invoice.id===id&&e.type!=='VOID');
    if(!evt){toast('الفاتورة غير موجودة','error');return;}
    const inv=evt.display.invoice, d=evt.data||{};
    if(!confirm('سيُعاد فتح فاتورة قبض 730 للتعديل (تُحذف الحالية وتُعاد إضافتها بعد الحفظ). متابعة؟'))return;
    /* أبطل الحدث القديم (يعيد السبائك للمخزون ويلغي الدين) */
    emitEvent('VOID',{voids:evt.id},{});
    try{ renderArchive(); updAll(); }catch(e){}
    /* افتح نموذج الاستلام 730 وعبّئه */
    openGiveTake('take');
    document.getElementById('gtMetal').value='ذهب 730';
    if(window.toggleGTKarat)window.toggleGTKarat();
    document.getElementById('gtCustomer').value=inv.c||'';
    const items=(inv.items||[]);
    _gt730Cnt=0; const gb=document.getElementById('gt730Bars'); if(gb)gb.innerHTML='';
    if(items.length){
        document.getElementById('gtAmount').value=String(items[0].w).replace('.',',');
        document.getElementById('gtKarat').value=items[0].k||730;
        for(let j=1;j<items.length;j++)_addGT730Bar(items[j].w,items[j].k);
    }
    if(inv.note)document.getElementById('gtNote').value=inv.note;
    if(window.calcGTEq)window.calcGTEq();
    toast('عدّل القيم ثم احفظ — ستُنشأ فاتورة محدّثة','info');
};
/* علامة مائية (لوغو) باسم المستخدم الحالي — مشتركة لكل الفواتير */
function _wmText(){ return ((typeof _currentUser!=='undefined'&&_currentUser)?_currentUser:(localStorage.getItem('gp12_user')||sessionStorage.getItem('gp12_user')||'')).toString(); }
function _wmLayer(){
    const u=_wmText(); if(!u) return '';
    const row=(u+' • ').repeat(4);
    const line=`<div style="transform:rotate(-26deg);white-space:nowrap;text-align:center;font-size:42px;font-weight:900;color:#d4af37;opacity:.07;letter-spacing:2px;margin:22px 0">${row}</div>`;
    return `<div style="position:absolute;top:0;left:0;right:0;bottom:0;z-index:0;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden">${line+line+line}</div>`;
}

function buildInvHtml(inv){
    const taken=inv.akhd!=null?inv.akhd:(inv.ps==='full'?inv.tp:0);
    /* prevBal محفوظ عند الإنشاء — إن غاب (فواتير قديمة) يُعامَل صفراً */
    const prevBal=inv.prevBal!=null?inv.prevBal:0;
    const isBuy=inv.t==='buy';
    /* بيع: prevBal يُضاف (الزبون مدين بأكثر) — شراء: prevBal يُطرح (يُقاصّ دينه) */
    const finalTotal=isBuy?(inv.tp-prevBal-taken):(inv.tp+prevBal-taken);
    const isPaid=inv.ps==='full';
    const typeLabel=isBuy?'شراء':'بيع';
    const paidLabel=isPaid?'خالص':'غير خالص';
    const _wm=((typeof _currentUser!=='undefined'&&_currentUser)?_currentUser:(localStorage.getItem('gp12_user')||sessionStorage.getItem('gp12_user')||'')).toString();
    const _wmRow=_wm?(_wm+' • ').repeat(4):'';
    const _wmLine=`<div style="transform:rotate(-26deg);white-space:nowrap;text-align:center;font-size:44px;font-weight:900;color:#d4af37;opacity:.07;letter-spacing:2px;margin:22px 0">${_wmRow}</div>`;
    return`<div style="position:relative;overflow:hidden;padding:8px 10px;font-family:'Tajawal',Arial,sans-serif;direction:rtl;max-width:540px;margin:auto;font-size:13px">
        <!-- علامة مائية (لوقو) باسم المستخدم خلف الفاتورة -->
        <div style="position:absolute;top:0;left:0;right:0;bottom:0;z-index:0;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden">
            ${_wm?_wmLine+_wmLine+_wmLine:''}
        </div>
        <div style="position:relative;z-index:1">
        <!-- ترويسة: نوع الفاتورة + اسم الزبون + حالة الدفع -->
        <div style="display:flex;justify-content:space-between;align-items:stretch;margin-bottom:7px;gap:5px">
            <span style="background:#dc2626;color:#fff;padding:5px 10px;font-weight:900;font-size:13px;border-radius:5px;display:flex;align-items:center">${paidLabel}</span>
            <span style="flex:1;background:#f8f8f8;border:1px solid #ccc;color:#1a1a1a;padding:5px 10px;font-weight:900;font-size:16px;border-radius:5px;display:flex;align-items:center;justify-content:center">${inv.c}</span>
            <span style="background:#dc2626;color:#fff;padding:5px 10px;font-weight:900;font-size:13px;border-radius:5px;display:flex;align-items:center">${typeLabel}</span>
        </div>
        <!-- رقم الفاتورة والتاريخ — RTL: التاريخ يسار، الرقم يمين -->
        <div style="display:flex;justify-content:space-between;margin-bottom:7px;font-size:11px;color:#333;border-bottom:1px solid #ddd;padding-bottom:5px">
            <span>التاريخ: <strong>${inv.dt}</strong></span>
            <span>رقم: <strong>${inv.id.replace('INV-','')}</strong></span>
        </div>
        <!-- جدول البنود — RTL: الميزان يمين، المجموع يسار -->
        <table style="width:100%;border-collapse:collapse;table-layout:fixed">
            <thead>
                <tr style="background:#1a1a1a;color:#fff;font-weight:800;font-size:11px;text-align:center">
                    <th style="padding:5px 3px;border:1px solid #555;width:22%">الميزان</th>
                    <th style="padding:5px 3px;border:1px solid #555;width:12%">القيراط</th>
                    <th style="padding:5px 3px;border:1px solid #555;width:18%">ال730</th>
                    <th style="padding:5px 3px;border:1px solid #555;width:20%">السعر</th>
                    <th style="padding:5px 3px;border:1px solid #555;width:28%">المجموع</th>
                </tr>
            </thead>
            <tbody>
                ${(inv.items||[]).map((b,idx)=>`<tr style="text-align:center;background:${idx%2?'#fff':'#fafafa'}">
                    <td style="border:1px solid #bbb;padding:5px 3px;font-size:13px;font-weight:700">${fmt(b.w||0,2)}</td>
                    <td style="border:1px solid #bbb;padding:5px 3px;font-size:12px">${b.k||0}</td>
                    <td style="border:1px solid #bbb;padding:5px 3px;font-size:13px;font-weight:700">${fmt(b.eq730||0,2)}</td>
                    <td style="border:1px solid #bbb;padding:5px 3px;font-size:12px">${fmt(b.ppg||0,0)}</td>
                    <td style="border:1px solid #bbb;padding:5px 3px;font-weight:900;font-size:15px">${fmt(b.total||0,0)}</td>
                </tr>`).join('')}
                <tr style="background:#e5e5e5;text-align:center;font-weight:900">
                    <td style="border:1px solid #999;padding:6px 3px;font-size:14px">${fmt(inv.items.reduce((s,b)=>s+(b.w||0),0),2)}</td>
                    <td style="border:1px solid #999;padding:6px 3px;font-size:12px">—</td>
                    <td style="border:1px solid #999;padding:6px 3px;font-size:14px">${fmt(inv.items.reduce((s,b)=>s+(b.eq730||0),0),2)}</td>
                    <td style="border:1px solid #999;padding:6px 3px;font-size:12px">—</td>
                    <td style="border:1px solid #999;padding:6px 3px;font-size:16px">${fmt(inv.tp||0,0)}</td>
                </tr>
            </tbody>
        </table>
        <!-- الرصيد والمجموع النهائي -->
        <div style="margin-top:8px;border:1px solid #bbb;border-radius:4px;overflow:hidden">
            <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border-bottom:1px solid #ddd;font-size:13px">
                <span style="color:#555">الرصيد السابق:</span>
                <span style="font-size:15px;font-weight:800">${fmt(prevBal,0)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border-bottom:1px solid #ddd;font-size:13px">
                <span style="color:#555">أخذ:</span>
                <span style="font-size:15px;font-weight:800">${fmt(taken,0)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:#1a1a1a;color:#fff">
                <span style="font-size:13px">المجموع النهائي:</span>
                <span style="font-size:18px;font-weight:900">${fmt(finalTotal,0)}</span>
            </div>
        </div>
        <div style="text-align:center;margin-top:10px;font-size:11px;color:#888">
            توقيع: ___________________________
        </div>
        </div>
    </div>`;
}
function pdfOpts(inv){
    return{margin:4,filename:`فاتورة_${inv.c}_${inv.dt}.pdf`,image:{type:'jpeg',quality:.98},html2canvas:{scale:2},jsPDF:{unit:'mm',format:'a5',orientation:'portrait'}};
}
/* ═══════════ قفل الفواتير PDF بتشفير AES-256 حقيقي (ملف .gpdf) ═══════════ */
function _waToU8(wa){ const w=wa.words,s=wa.sigBytes,u=new Uint8Array(s); for(let i=0;i<s;i++)u[i]=(w[i>>>2]>>>(24-(i%4)*8))&0xff; return u; }
function _dlBlob(blob,name){ const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(()=>URL.revokeObjectURL(url),2000); }
/* يشفّر بايتات الـ PDF بـ AES-256 (مفتاح PBKDF2 من المستخدم+كلمة المرور) ويحفظها كـ .gpdf */
function _savePdfLocked(blob,filename){
    if(typeof _encKey==='undefined'||!_encKey){ _dlBlob(blob,filename); toast('⚠️ حُفظت بدون قفل — سجّل الدخول لتفعيل التشفير','error'); return; }
    const fr=new FileReader();
    fr.onload=()=>{
        try{
            const wa=CryptoJS.lib.WordArray.create(fr.result);
            const salt=CryptoJS.lib.WordArray.random(16), iv=CryptoJS.lib.WordArray.random(16);
            const key=CryptoJS.PBKDF2(_backupKey(),salt,{keySize:256/32,iterations:100000,hasher:CryptoJS.algo.SHA256});
            const ct=CryptoJS.AES.encrypt(wa,key,{iv:iv}).toString();
            const out=JSON.stringify({_gpdf:1,kdf:'PBKDF2-SHA256',iter:100000,_user:_currentUser,name:filename,
                salt:salt.toString(CryptoJS.enc.Hex),iv:iv.toString(CryptoJS.enc.Hex),blob:ct});
            _dlBlob(new Blob([out],{type:'application/octet-stream'}), filename.replace(/\.pdf$/i,'')+'.gpdf');
            toast('🔒 حُفظت الفاتورة مشفّرة AES-256','info');
        }catch(e){ toast('⚠️ فشل التشفير','error'); }
    };
    fr.readAsArrayBuffer(blob);
}
/* يولّد PDF من HTML ثم يحفظه مقفلاً (AES-256) */
function _makeLockedPdf(opts,html){
    toast('🔒 جاري التشفير...','info');
    html2pdf().set(opts).from(html).outputPdf('blob')
        .then(b=>_savePdfLocked(b,opts.filename||'فاتورة.pdf'))
        .catch(e=>toast('❌ خطأ في توليد PDF','error'));
}
/* فتح فاتورة مقفلة (.gpdf): يفكّ بمفتاح المستخدم النشط ويعرض الـ PDF */
let _pendingGpdf=null;
/* يفكّ نصّ ملف .gpdf ويعرض الـ PDF. إن لم يكن المستخدم داخلاً بعد، يخزّنه لما بعد الدخول */
function _openGpdfText(text){
    let p=null; try{p=JSON.parse(text);}catch(_){p=null;}
    if(!p||!p._gpdf||!p.blob){ toast('⚠️ ملف غير صالح','error'); return; }
    if(typeof _encKey==='undefined'||!_encKey){
        _pendingGpdf=text;
        toast('🔑 سجّل الدخول لفتح الفاتورة المقفلة','info');
        return;
    }
    toast('🔓 جاري فك القفل...','info');
    setTimeout(()=>{
        try{
            const salt=CryptoJS.enc.Hex.parse(p.salt), iv=CryptoJS.enc.Hex.parse(p.iv);
            const key=CryptoJS.PBKDF2(_backupKey(),salt,{keySize:256/32,iterations:p.iter||100000,hasher:CryptoJS.algo.SHA256});
            const dec=CryptoJS.AES.decrypt(p.blob,key,{iv:iv});
            const u8=_waToU8(dec);
            if(u8.length<4||u8[0]!==0x25||u8[1]!==0x50||u8[2]!==0x44||u8[3]!==0x46){ toast('🚫 فشل الفتح — كلمة المرور خاطئة أو الملف لا يخصّك','error'); return; }
            const pblob=new Blob([u8],{type:'application/pdf'});
            const url=URL.createObjectURL(pblob);
            const w=window.open(url,'_blank');
            if(!w) _dlBlob(pblob,(p.name||'فاتورة.pdf'));
            setTimeout(()=>URL.revokeObjectURL(url),60000);
            toast('✅ تم فك القفل','info');
        }catch(_){ toast('🚫 فشل الفتح — كلمة المرور خاطئة أو الملف تالف','error'); }
    },50);
}
window._processPendingGpdf=()=>{ if(_pendingGpdf){ const t=_pendingGpdf; _pendingGpdf=null; _openGpdfText(t); } };
window.openLockedPdf=(e)=>{
    const file=e.target.files[0]; if(!file)return; e.target.value='';
    const fr=new FileReader();
    fr.onload=ev=>_openGpdfText(ev.target.result);
    fr.readAsText(file);
};
/* استقبال ملفّات .gpdf المفتوحة عبر «الفتح بواسطة» (File Handling API) */
if('launchQueue' in window && 'setConsumer' in window.launchQueue){
    try{
        window.launchQueue.setConsumer(async (lp)=>{
            if(!lp||!lp.files||!lp.files.length)return;
            try{ const f=await lp.files[0].getFile(); _openGpdfText(await f.text()); }catch(e){}
        });
    }catch(e){}
}
window.printInv=(id)=>{
    const inv=invoices.find(i=>i.id===id);if(!inv)return;
    _makeLockedPdf(pdfOpts(inv),buildInvHtml(inv));
};


/* ═══ PDF الدولار ═══ */
function buildDollHtml(d){
    const lbl=d.isBuy?'شراء دولار':'بيع دولار';
    const col=d.isBuy?'#16a34a':'#0369a1';
    return`<div style="position:relative;overflow:hidden;padding:12px;font-family:Tajawal,sans-serif;direction:rtl;max-width:480px;margin:auto">
        ${_wmLayer()}
        <div style="position:relative;z-index:1">
        <div style="text-align:center;border-bottom:2px solid ${col};padding-bottom:8px;margin-bottom:10px">
            <div style="font-size:19px;font-weight:900;color:${col}">💲 ${lbl}</div>
            <div style="font-size:13px;color:#555">${d.c} — ${d.dt}</div>
        </div>
        <div style="font-size:14px;border:1px solid #aaa;padding:10px;border-radius:4px">
            <div style="display:flex;justify-content:space-between;margin-bottom:5px"><span>نوع العملية:</span><span style="font-weight:900;color:${col}">${lbl}</span></div>
            <div style="display:flex;justify-content:space-between;margin-bottom:5px"><span>الطرف:</span><span style="font-weight:800">${d.c}</span></div>
            ${d.party?`<div style="display:flex;justify-content:space-between;margin-bottom:5px"><span>${d.isBuy?'من أخذه':'المسلم'}:</span><span style="font-weight:800">${d.party}</span></div>`:''}
            <div style="display:flex;justify-content:space-between;margin-bottom:5px"><span>المبلغ:</span><span style="font-weight:900;font-size:16px">${fmt(d.a,2)} $</span></div>
            <div style="display:flex;justify-content:space-between;margin-bottom:5px"><span>سعر الصرف:</span><span>${fmt(d.r,2)} دج/$</span></div>
            <div style="display:flex;justify-content:space-between;border-top:1px solid #aaa;padding-top:5px;font-weight:900;font-size:16px">
                <span>المجموع بالدينار:</span><span>${fmt(d.dinar,0)} دج</span>
            </div>
        </div>
        <div style="text-align:center;margin-top:12px;font-size:12px;color:#666"><p>توقيع: _______________</p></div>
        </div>
    </div>`;
}
const _dollPdfOpts=(d)=>({margin:4,filename:`دولار_${d.c}_${d.dt}.pdf`,image:{type:'jpeg',quality:.98},html2canvas:{scale:2},jsPDF:{unit:'mm',format:'a5',orientation:'portrait'}});
window.printDoll=(id)=>{
    const d=dollInvoices.find(x=>x.id===id);if(!d)return;
    _makeLockedPdf(_dollPdfOpts(d),buildDollHtml(d));
};
window.waDoll=(id)=>{
    const d=dollInvoices.find(x=>x.id===id);if(!d)return;
    const fname=`دولار_${d.c}_${d.dt}.pdf`;
    toast('⏳ جارٍ تحضير PDF…','info');
    html2pdf().set(_dollPdfOpts(d)).from(buildDollHtml(d)).outputPdf('blob')
        .then(blob=>{ _showShareCard(blob,fname,`دولار ${d.c}`); })
        .catch(e=>toast('❌ خطأ في توليد PDF: '+(e&&e.message||e),'error'));
};
/* delDoll مُعرَّفة في firebase.js */

/* ═══ PDF دبي ═══ */
function buildDubaiHtml(d){
    const netPrice=(d.sp||0)-(d.disc||0);
    const totalUsd=Math.max(0,netPrice*(d.w||0)/31.1035);
    return`<div style="position:relative;overflow:hidden;padding:12px;font-family:Tajawal,sans-serif;direction:rtl;max-width:480px;margin:auto">
        ${_wmLayer()}
        <div style="position:relative;z-index:1">
        <div style="text-align:center;border-bottom:2px solid #0f766e;padding-bottom:8px;margin-bottom:10px">
            <div style="font-size:19px;font-weight:900;color:#0f766e">🏙️ بيع دبي</div>
            <div style="font-size:13px;color:#555">${d.c} — ${d.dt}</div>
        </div>
        <div style="font-size:14px;border:1px solid #aaa;padding:10px;border-radius:4px">
            <div style="display:flex;justify-content:space-between;margin-bottom:5px"><span>المكتب:</span><span style="font-weight:800">${d.c}</span></div>
            <div style="display:flex;justify-content:space-between;margin-bottom:5px"><span>الوزن المرسل:</span><span style="font-weight:900;font-size:15px">${fmt(d.w,3)} غ 24</span></div>
            <div style="display:flex;justify-content:space-between;margin-bottom:5px"><span>سعر الشاشة:</span><span>${fmt(d.sp,2)} $/أوقية</span></div>
            ${d.disc?`<div style="display:flex;justify-content:space-between;margin-bottom:5px"><span>الخصم:</span><span style="color:#dc2626">−${fmt(d.disc,2)} $/أوقية</span></div>`:''}
            <div style="display:flex;justify-content:space-between;margin-bottom:5px"><span>السعر الصافي:</span><span>${fmt(netPrice,2)} $/أوقية</span></div>
            <div style="display:flex;justify-content:space-between;border-top:1px solid #aaa;padding-top:5px;font-weight:900;font-size:16px">
                <span>الإجمالي:</span><span style="color:#0f766e">${fmt(totalUsd,4)} $</span>
            </div>
        </div>
        <div style="text-align:center;margin-top:12px;font-size:12px;color:#666"><p>توقيع: _______________</p></div>
        </div>
    </div>`;
}
const _dubaiPdfOpts=(d)=>({margin:4,filename:`دبي_${d.c}_${d.dt}.pdf`,image:{type:'jpeg',quality:.98},html2canvas:{scale:2},jsPDF:{unit:'mm',format:'a5',orientation:'portrait'}});
window.printDubai=(id)=>{
    const d=dubaiInvoices.find(x=>x.id===id);if(!d)return;
    _makeLockedPdf(_dubaiPdfOpts(d),buildDubaiHtml(d));
};
window.waDubai=(id)=>{
    const d=dubaiInvoices.find(x=>x.id===id);if(!d)return;
    const fname=`دبي_${d.c}_${d.dt}.pdf`;
    toast('⏳ جارٍ تحضير PDF…','info');
    html2pdf().set(_dubaiPdfOpts(d)).from(buildDubaiHtml(d)).outputPdf('blob')
        .then(blob=>{ _showShareCard(blob,fname,`دبي ${d.c}`); })
        .catch(e=>toast('❌ خطأ في توليد PDF: '+(e&&e.message||e),'error'));
};
/* delDubai مُعرَّفة في firebase.js */

/* ═══════════ NAVIGATION ═══════════ */
window.switchPage=(p)=>{
    const er=window._editRestore;
    if(er&&er.page&&er.page!==p){ window._editRestore=null; if(typeof _reemitSnapshot==='function')_reemitSnapshot(er.snap); if(typeof _hideRafEditBanner==='function')_hideRafEditBanner(); toast('↩️ أُلغي التعديل واستُعيدت الفاتورة','info'); }
    document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));
    document.querySelectorAll('.ni').forEach(x=>x.classList.remove('active'));
    const pe=document.getElementById('page-'+p),ne=document.getElementById('nav-'+p);
    if(pe)pe.classList.add('active');if(ne)ne.classList.add('active');
    if(p==='invoice'){updateInvDate();}
    if(p==='raffinage')calcRaf();
    if(p==='log')renderLog();
    if(p==='archive')renderArchive();
    if(p==='debts')renderDebts();
    /* كرة السعر: تظهر في الواجهة الرئيسية فقط */
    const _ball=document.getElementById('hdrCenterWrap');
    if(_ball){
        if(p==='home'){ _ball.style.display=''; }
        else { _ball.style.display='none'; _ball.classList.remove('open'); }
    }
};

/* ═══════════ LIVE SPOT PRICE — سعر الذهب الفوري الحقيقي (XAU/USD) فقط، بلا ذهب رقمي ═══════════
   بعض الهواتف/المتصفحات تمنع الطلب المباشر لمواقع الأسعار (قيود CORS)،
   فإن فشل الطلب المباشر يمرّ نفس الطلب عبر خوادم وسيطة عامة. يُحفظ المسار الناجح ويُستعمل أولاً. */
let _spotBusy=false, _spotSrc='', _spotAt=0, _spotRoute=-1, _spotScanAt=0;
function _fetchT(url,ms){
    const c=new AbortController(); const t=setTimeout(()=>c.abort(),ms||4500);
    return fetch(url,{cache:'no-store',signal:c.signal}).finally(()=>clearTimeout(t));
}
const _SQ_URL='https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAU/USD';
const _GP_URL='https://data-asg.goldprice.org/dbXRates/USD';
const _GA_URL='https://api.gold-api.com/price/XAU';
const _px1=u=>'https://api.allorigins.win/raw?url='+encodeURIComponent(u+(u.includes('?')?'&':'?')+'_='+Date.now());
const _px2=u=>'https://api.codetabs.com/v1/proxy/?quest='+encodeURIComponent(u);
const _px3=u=>'https://corsproxy.io/?url='+encodeURIComponent(u);
async function _pSQ(url){
    const r=await _fetchT(url); if(!r.ok)throw 0;
    const arr=await r.json(); let best=null;
    (Array.isArray(arr)?arr:[]).forEach(q=>{
        const sp=(q.spreadProfilePrices||[]); const p=sp.find(x=>x.spreadProfile==='prime')||sp[0];
        if(p&&p.bid>0&&p.ask>0&&(!best||(q.ts||0)>best.ts))best={price:(p.bid+p.ask)/2,ts:q.ts||Date.now()};
    });
    if(!best)throw 0; return best;
}
async function _pGP(url){
    const r=await _fetchT(url); if(!r.ok)throw 0;
    const d=await r.json(); const it=(d&&d.items||[]).find(x=>x&&x.xauPrice>0);
    if(!it)throw 0; return {price:it.xauPrice,ts:d.ts||Date.now()};
}
async function _pGA(url){
    const r=await _fetchT(url); if(!r.ok)throw 0;
    const d=await r.json(); if(!(d&&d.price>0))throw 0;
    let ts=d.updatedAt?Date.parse(d.updatedAt):Date.now(); if(isNaN(ts))ts=Date.now();
    if(Date.now()-ts>15*60*1000)throw 0;          /* سعر قديم = مرفوض */
    return {price:d.price,ts};
}
/* خادم السعر الخاص (Cloudflare Worker) — رابطه من الإعدادات، يُزامَن بين الأجهزة */
function _spotWorkerUrl(){ try{return (localStorage.getItem('gp_spot_worker')||'').trim();}catch(e){return '';} }
async function _pW(){
    const u=_spotWorkerUrl(); if(!u)throw 0;
    const r=await _fetchT(u+(u.includes('?')?'&':'?')+'t='+Date.now()); if(!r.ok)throw 0;
    const d=await r.json(); if(!(d&&d.price>0))throw 0;
    return {price:d.price,ts:d.ts||Date.now(),wsrc:d.src};
}
async function _pBX(){
    const r=await _fetchT('https://fapi.binance.com/fapi/v1/premiumIndex?symbol=XAUUSDT'); if(!r.ok)throw 0;
    const d=await r.json(); const ip=parseFloat(d&&d.indexPrice);
    if(!(ip>0))throw 0; return {price:ip,ts:d.time||Date.now()};
}
/* المسارات بالترتيب: الخادم الخاص، ثم مؤشر Binance الفوري، ثم المصادر المباشرة */
const _SPOT_ROUTES=[
    ['W',      ()=>_pW()],
    ['BX',     ()=>_pBX()],
    ['SQ',     ()=>_pSQ(_SQ_URL)],
    ['GP',     ()=>_pGP(_GP_URL)],
    ['GA',     ()=>_pGA(_GA_URL+'?t='+Date.now())],
];
window._resetSpotRoute=()=>{ _spotRoute=-1; _spotScanAt=0; };
function _spotDiagSet(txt){
    try{
        let dg=document.getElementById('spotDiag');
        const pop=document.getElementById('pricePop');
        if(!dg&&pop){ dg=document.createElement('div'); dg.id='spotDiag'; dg.style.cssText='font-size:.58rem;color:var(--t3);text-align:center;direction:ltr;padding:.15rem .4rem;line-height:1.5'; pop.appendChild(dg); }
        if(dg)dg.textContent=txt;
    }catch(e){}
}
/* ═══ بث Deriv الحي (WebSocket) — XAU/USD لحظياً مع كل حركة، بلا خادم ═══ */
const _DV={ws:null,price:0,ts:0,state:'—',retry:0,ping:null,lastShow:0};
function _derivStart(){
    if(_DV.ws&&(_DV.ws.readyState===0||_DV.ws.readyState===1))return;
    try{
        /* مؤشر السعر الفوري للذهب من Binance (يُجمَّع من عدة مزوّدي بيانات السوق الفوري، كل ثانية) — الحقل i */
        const ws=new WebSocket('wss://fstream.binance.com/ws/xauusdt@markPrice@1s');
        _DV.ws=ws; _DV.state='…';
        ws.onopen=()=>{ _DV.state='✓'; _DV.retry=0; };
        ws.onmessage=(m)=>{
            let d; try{d=JSON.parse(m.data);}catch(e){return;}
            const ip=parseFloat(d&&d.i);
            if(ip>0){
                /* خارج ساعات السوق يبقى المؤشر ثابتاً على آخر قيمة — نحتفظ بوقت آخر تغيّر فعلي */
                if(ip!==_DV.price){ _DV.price=ip; _DV.ts=d.E||Date.now(); }
                _DV.state='✓';
                /* حدّث الشارة فوراً مع كل حركة (مرة في الثانية على الأكثر) */
                if(Date.now()-_DV.lastShow>1000){ _DV.lastShow=Date.now(); try{fetchSpotPrice();}catch(e){} }
            }
        };
        ws.onerror=()=>{ _DV.state='✗'; };
        ws.onclose=()=>{
            clearInterval(_DV.ping); _DV.ws=null; if(_DV.state==='✓')_DV.state='…';
            _DV.retry=Math.min(_DV.retry+1,6);
            setTimeout(_derivStart,Math.min(30000,1000*Math.pow(2,_DV.retry)));   /* إعادة اتصال تدريجية */
        };
    }catch(e){ _DV.state='✗'; }
}
/* عند العودة للتطبيق: إن انقطع البث أعِد الاتصال فوراً */
try{ document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&(!_DV.ws||_DV.state!=='✓')){ try{_DV.ws&&_DV.ws.close();}catch(e){} _DV.retry=0; _derivStart(); } }); }catch(e){}

async function fetchSpotPrice(){
    if(!_DV.ws&&_DV.state==='—')_derivStart();
    if(_spotBusy)return;
    _spotBusy=true;
    const el=document.getElementById('spotPriceDisplay');
    const badge=document.getElementById('spotBadge');
    const fmt2=v=>v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
    try{
        let got=null, gotName='';
        /* ⓪ بث Deriv الحي — إن وصلت حركة خلال آخر دقيقة فلا حاجة لأي طلب */
        if(_DV.price>0&&_DV.state==='✓'&&_DV.ws){ got={price:_DV.price,ts:_DV.ts}; gotName='BX'; }
        /* ① المسار الذي نجح آخر مرة — طلب واحد فقط */
        if(!got&&_spotRoute>=0){
            try{ got=await _SPOT_ROUTES[_spotRoute][1](); gotName=_SPOT_ROUTES[_spotRoute][0]; }catch(e){ got=null; }
        }
        /* ② فشل أو أول مرة: جرّب كل المسارات معاً واختر أول ناجح بالترتيب (مسح كامل كل 15 ث على الأكثر) */
        if(!got&&(_spotRoute<0||Date.now()-_spotScanAt>15000)){
            _spotScanAt=Date.now();
            const res=await Promise.allSettled(_SPOT_ROUTES.map(r=>r[1]()));
            const i=res.findIndex(x=>x.status==='fulfilled');
            _spotDiagSet('BX '+_DV.state+' · '+_SPOT_ROUTES.map((r,k)=>r[0]+(res[k].status==='fulfilled'?' ✓':' ✗')).join(' · '));
            if(i>=0){ got=res[i].value; gotName=_SPOT_ROUTES[i][0]; _spotRoute=i; }
            else _spotRoute=-1;
        }
        if(got){
            if(gotName==='BX')_spotDiagSet('BX ✓ بث حي (مؤشر السعر الفوري) · '+new Date().toLocaleTimeString('fr-FR'));
            if(got.wsrc)gotName={Swissquote:'SQ',Yahoo:'YH','gold-api':'GA'}[got.wsrc]||got.wsrc;
            liveSpotPrice=got.price; _spotSrc=gotName; _spotAt=got.ts;
            const age=Math.max(0,Math.round((Date.now()-got.ts)/1000));
            if(el)el.innerHTML='XAU '+fmt2(got.price)+' $ <small style="opacity:.75;font-size:.62rem">· '+gotName+(age>90?' · قبل '+Math.round(age/60)+'د':'')+'</small>';
            if(badge){ badge.classList.remove('spot-loading'); badge.title='سعر الذهب الفوري XAU/USD — '+gotName+' — '+new Date(got.ts).toLocaleTimeString('ar-DZ'); }
            try{ if(typeof _refreshDubaiSell==='function')_refreshDubaiSell(); }catch(e){}
            try{ autoCalcDubai(); }catch(e){}
            return;
        }
        /* لا مصدر متاح: أبقِ آخر سعر فوري حقيقي مع عمره — لا ذهب رقمي إطلاقاً */
        if(liveSpotPrice>0){
            const m=_spotAt?Math.round((Date.now()-_spotAt)/60000):0;
            if(el)el.innerHTML='XAU '+fmt2(liveSpotPrice)+' $ <small style="opacity:.75;font-size:.62rem">· آخر سعر'+(m>0?' قبل '+m+'د':'')+'</small>';
            if(badge)badge.classList.remove('spot-loading');
        }else{
            if(el)el.textContent='السعر غير متاح';
            if(badge)badge.classList.add('spot-loading');
        }
    }finally{ _spotBusy=false; }
}


/* ═══ إكمال تلقائي مخصّص للأسماء — بديل datalist لا يعيق كتابة اسم جديد على الهاتف ═══ */
(function(){
    let _acEl=null,_acInp=null;
    function _acNames(){
        try{ return [...new Set([
            ...((typeof debts!=='undefined'?debts:[])||[]).map(d=>d.c),
            ...((typeof loans!=='undefined'?loans:[])||[]).map(l=>l.c),
            ...((typeof invoices!=='undefined'?invoices:[])||[]).map(i=>i.c),
            ...((typeof ops!=='undefined'?ops:[])||[]).map(o=>o.c)
        ])].filter(Boolean); }catch(e){ return []; }
    }
    /* مطابقة الاسم المُدخَل (صوتاً أو كتابةً) مع زبائنك عند مغادرة الحقل */
    function _snapName(inp){
        const v=(inp.value||'').trim(); if(!v)return;
        try{
            if(!(window.VA&&VA.matchName))return;
            const r=VA.matchName(v);
            if(r&&r.ok&&r.name&&r.name!==v&&(r.dist==null||r.dist<=2)){
                inp.value=r.name;
                if(typeof toast==='function')toast(`🔁 صُحِّح الاسم: "${v}" ← "${r.name}"`,'info');
                inp.dispatchEvent(new Event('input',{bubbles:true}));
            }
        }catch(e){}
    }
    function _box(){ if(!_acEl){ _acEl=document.createElement('div'); _acEl.className='ac-box'; _acEl.style.cssText='position:fixed;display:none;z-index:99999'; document.body.appendChild(_acEl);} return _acEl; }
    function _hide(){ if(_acEl)_acEl.style.display='none'; }
    /* قائمة صغيرة (اقتراحان كحدّ أقصى) أسفل الحقل — لا تغطّي الكتابة ولا تسرق التركيز */
    function _show(inp){
        const v=(inp.value||'').trim().toLowerCase(); const box=_box();
        if(!v){ _hide(); return; }
        const all=_acNames();
        let m=all.filter(n=>n.toLowerCase().startsWith(v)&&n.toLowerCase()!==v);
        if(m.length<2){ all.forEach(n=>{ const ln=n.toLowerCase(); if(ln.includes(v)&&ln!==v&&!m.includes(n))m.push(n); }); }
        m=m.slice(0,2);
        if(!m.length){ _hide(); return; }
        box.innerHTML=m.map(n=>`<div class="ac-item">${String(n).replace(/</g,'&lt;')}</div>`).join('');
        Array.from(box.children).forEach((el,k)=>{ el.onmousedown=ev=>{ ev.preventDefault(); inp.value=m[k]; _hide(); inp.dispatchEvent(new Event('input',{bubbles:true})); }; });
        const r=inp.getBoundingClientRect();
        box.style.left=r.left+'px'; box.style.top=(r.bottom+2)+'px'; box.style.width=r.width+'px'; box.style.display='block';
        _acInp=inp;
    }
    function _attach(id){ const inp=document.getElementById(id); if(!inp||inp._acOn) return; inp._acOn=true;
        inp.removeAttribute('list'); inp.setAttribute('autocomplete','off');
        inp.addEventListener('input',()=>_show(inp));
        inp.addEventListener('focus',()=>_show(inp));
        inp.addEventListener('blur',()=>{ setTimeout(_hide,160); _snapName(inp); });
    }
    function init(){ ['invCustomer','rafCustomer','loanCustomer','sellCustomer','gtCustomer','gtTakenBy','dollarCustomer','dollarParty','expCustomer','sendLogCustomer','shipOffice','dubaiOffice'].forEach(_attach); }
    window._acAttach=_attach;
    if(document.readyState!=='loading') init(); else document.addEventListener('DOMContentLoaded',init);
    setTimeout(init,800);
    window.addEventListener('scroll',_hide,true);
})();

/* ═══════════ حزمة الميزات المنقولة (v49) ═══════════ */

/* ── عارض داخلي للفواتير (بديل تنزيل PDF) ── */
window.viewDoc=(kind,id)=>{
    let html='';
    try{
        if(kind==='inv'){const x=invoices.find(v=>v.id===id); if(x)html=buildInvHtml(x);}
        else if(kind==='raf'){const x=rafInvoices.find(v=>v.id===id); if(x)html=buildRafHtml(x);}
        else if(kind==='doll'){const x=dollInvoices.find(v=>v.id===id); if(x)html=buildDollHtml(x);}
        else if(kind==='dubai'){const x=dubaiInvoices.find(v=>v.id===id); if(x)html=buildDubaiHtml(x);}
    }catch(e){}
    if(!html)return toast('تعذّر عرض الفاتورة','error');
    let m=document.getElementById('docViewModal');
    if(!m){m=document.createElement('div');m.id='docViewModal';
        m.style.cssText='position:fixed;inset:0;background:#fff;z-index:99999;overflow:auto;display:none';
        document.body.appendChild(m);}
    m.innerHTML=`<button onclick="document.getElementById('docViewModal').style.display='none'"
        style="position:fixed;top:10px;left:10px;z-index:100000;width:40px;height:40px;border-radius:50%;border:none;background:#111;color:#fff;font-size:1.1rem;cursor:pointer">✕</button>
        <div style="max-width:820px;margin:0 auto;padding:1rem">${html}</div>`;
    m.style.display='block';
};

/* ── بحث الأرشيف (فلترة حية على كل الأقسام بعد الرسم) ── */
window._archQ='';
window._applyArchSearch=()=>{
    const q=(window._archQ||'').trim();
    ['archiveList','rafArchiveList','dollArchiveList','dubaiArchiveList'].forEach(lid=>{
        const el=document.getElementById(lid); if(!el)return;
        [...el.children].forEach(card=>{
            card.style.display=(!q||card.textContent.includes(q))?'':'none';
        });
    });
};

/* ── بحث دفتر الديون ── */
window._debtQ='';
(function(){
    const _orig=window.renderDebts||renderDebts;
    window.renderDebts=function(){
        _orig.apply(this,arguments);
        let inp=document.getElementById('debtSearch');
        if(!inp){
            const tb=document.getElementById('debtsBody');
            const table=tb&&tb.closest('table');
            if(table){
                const w=document.createElement('div');
                w.innerHTML=`<input id="debtSearch" placeholder="🔍 بحث باسم الزبون…" autocomplete="off"
                  style="width:100%;margin:.3rem 0 .5rem;border:1px solid var(--border);border-radius:10px;padding:.55rem .8rem;font-family:inherit;font-size:.85rem;background:var(--card2);color:var(--t)"
                  oninput="window._debtQ=this.value;_applyDebtSearch()">`;
                table.parentNode.insertBefore(w.firstChild,table);
            }
        }else{ window._debtQ=inp.value; }
        _applyDebtSearch();
    };
    window._applyDebtSearch=()=>{
        const q=(window._debtQ||'').trim();
        const tb=document.getElementById('debtsBody'); if(!tb)return;
        let any=false;
        [...tb.rows].forEach(r=>{
            const name=(r.cells[0]?.textContent||'');
            const show=!q||name.includes(q);
            r.style.display=show?'':'none'; if(show)any=true;
        });
        let msg=document.getElementById('debtNoRes');
        if(!any&&q){
            if(!msg){msg=document.createElement('div');msg.id='debtNoRes';msg.style.cssText='text-align:center;color:var(--t3);padding:.8rem';tb.closest('table').after(msg);}
            msg.textContent=`لا نتائج لـ«${q}»`;
        }else if(msg)msg.remove();
    };
})();

/* ── 🗑️ سلة المحذوفات ── */
window.showTrash=()=>{
    const items=(typeof _trashList==='function')?_trashList():[];
    let m=document.getElementById('trashModal');
    if(!m){m=document.createElement('div');m.id='trashModal';m.className='modal-overlay';document.body.appendChild(m);}
    const rows=items.length?items.map(it=>{
        const d=it.ts?new Date(it.ts).toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'';
        return `<div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;padding:.55rem .2rem;border-bottom:1px solid var(--border)">
            <div style="text-align:right;min-width:0">
                <div style="font-weight:800;font-size:.8rem;overflow:hidden;text-overflow:ellipsis">${it.desc}</div>
                <div style="font-size:.66rem;color:var(--t3)">حُذف: ${d}</div>
            </div>
            <button onclick="if(confirm('استرجاع هذا العنصر بكامل أثره المالي؟')){_restoreVoid('${it.vid}');showTrash();toast('↩️ تم الاسترجاع','info');}"
                style="flex-shrink:0;background:rgba(22,163,74,.12);color:#16a34a;border:1px solid #16a34a;border-radius:9px;padding:.4rem .7rem;font-family:inherit;font-size:.74rem;cursor:pointer">↩️ استرجاع</button>
        </div>`;
    }).join(''):'<div style="text-align:center;padding:2rem;color:var(--t3)">السلة فارغة</div>';
    m.innerHTML=`<div class="modal-box" style="max-width:470px">
        <div class="modal-header"><h3 style="font-size:.95rem">🗑️ سلة المحذوفات (${items.length})</h3><button class="close-btn" onclick="closeModal('trashModal')">✕</button></div>
        <div style="padding:.9rem"><div style="max-height:60vh;overflow-y:auto">${rows}</div>
        <div style="font-size:.66rem;color:var(--t3);margin-top:.6rem">الاسترجاع يعيد العنصر بكامل أثره (مخزون/ديون/سيولة) كأن الحذف لم يكن.</div></div></div>`;
    m.classList.add('active');
};

/* ── سعر الغرام في أرشيف دبي (أدمين فقط) ── */
window._lastShipSp=()=>{ const s=(ops||[]).find(o=>o.t==='شحن'&&Number(o.sp)>0); return s?Number(s.sp):0; };
window._dubaiPerGram=(d,fullPrice)=>{
    const w=Number(d.w)||0, usd=Number(d.usd)||0; if(!w||!usd)return null;
    const rate=Number(d.rate)||dollarRate||0; if(!rate)return null;
    const ship=fullPrice?0:_lastShipSp(), gp=Number(goldPrice)||0;
    const div=Math.round((w/0.730)*10)/10;                    /* عرف التقريب اليدوي */
    /* المعادلة المعتمدة (وحدة أسعار التطبيق): ÷100 — تحقّقت من بيانات فعلية */
    let pr=(usd - w*ship)*rate/div/100 - (gp*0.001/0.730);
    if(!isFinite(pr)){ pr=usd*rate/div/100; }                 /* بديل تقريبي — لا إسقاط صامت */
    pr=Math.round(pr/100)*100;
    return {pr,rate,stored:(Number(d.rate)>0),noShip:!ship&&!fullPrice,approx:(!ship&&!fullPrice)||!gp};
};
window._dubPGLine=(d)=>{
    try{
        if(!(_usersCache&&_usersCache[_currentUser]&&_usersCache[_currentUser].isAdmin))return '';
        const r=_dubaiPerGram(d); if(!r||!isFinite(r.pr))return '';
        const rateBtn=`<span onclick="event.stopPropagation();editDubaiRate('${d.id}')" style="color:var(--g600);font-weight:800;text-decoration:underline;text-underline-offset:2px;cursor:pointer">صرف ${fmt(r.rate,0)}${r.stored?'':' ⚠️'} ✏️</span>`;
        return `<small style="display:block;color:#0f766e;font-weight:800">⚖️ سعر الغرام: ${fmt(r.pr,0)} دج <span style="color:var(--t3);font-weight:600">· ${rateBtn}</span>${r.noShip?' <span style="color:var(--t3)">(بلا شحن)</span>':''}</small>`;
    }catch(e){return '';}
};

/* تعديل سعر الصرف لفاتورة دبي (بالنقر عليه في الأرشيف) */
window.editDubaiRate=(id)=>{
    const d=dubaiInvoices.find(x=>x.id===id); if(!d){toast('الفاتورة غير موجودة','error');return;}
    const cur=Number(d.rate)||dollarSellRate||dollarRate||0;
    const before=(function(){try{const r=_dubaiPerGram(d);return r&&isFinite(r.pr)?r.pr:0;}catch(e){return 0;}})();
    const v=prompt(`سعر صرف الدولار لهذه الفاتورة\n${d.o||d.c||''} · ${d.dt||''}\nالحالي: ${fmt(cur,0)} دج/$\n\nأدخل السعر الجديد:`, String(cur));
    if(v===null)return;
    const nr=parseFloat(String(v).replace(/\s/g,'').replace(',','.'));
    if(!isFinite(nr)||nr<=0){toast('سعر غير صالح','error');return;}
    /* ① عدّل الحدث المصدر مباشرة (يضمن الثبات عبر إعادة البناء والمزامنة) */
    try{
        (typeof _allEvents!=="undefined"?_allEvents:[]).forEach(e=>{
            const inv=e&&e.display&&e.display.dubaiInvoice;
            if(inv&&inv.id===id){ inv.rate=nr; if(e.data)e.data.rate=nr; }
            if(e&&e.display&&e.display.op&&e.display.op.did===id)e.display.op.rate=nr;
        });
    }catch(e){}
    /* ② سجّل حدث تصحيح للأثر + المزامنة */
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    emitEvent('DUBAI_RATE_FIX',{did:id,rate:nr},{op:{c:d.o||d.c,t:'تعديل صرف دبي',m:'دولار',a:0,_ts:Date.now(),dt:nowStr,dr:nr,prevRate:cur}});
    /* ③ أعد البناء والعرض */
    try{ if(typeof _reproject==='function')_reproject(); }catch(e){}
    try{ if(typeof _lsSaveEvents==='function')_lsSaveEvents(); }catch(e){}
    try{ renderArchive(); updAll(); }catch(e){}
    /* ④ أظهر التغيّر بعينه */
    const d2=dubaiInvoices.find(x=>x.id===id)||d;
    const after=(function(){try{const r=_dubaiPerGram(d2);return r&&isFinite(r.pr)?r.pr:0;}catch(e){return 0;}})();
    toast(`💱 الصرف: ${fmt(cur,0)}→${fmt(nr,0)} · الغرام: ${fmt(before,0)}→${fmt(after,0)}`,'info');
};

/* ── الفائدة الشهرية بالميزان المتطابق ── */
function _mKeyOf(dt){
    const t=String(dt||'');
    let m=t.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if(m)return `${m[3]}-${String(m[2]).padStart(2,'0')}`;
    const FR={janv:1,'févr':2,fevr:2,mars:3,avr:4,mai:5,juin:6,juil:7,'août':8,aout:8,sept:9,oct:10,nov:11,'déc':12,dec:12};
    m=t.match(/(\d{1,2})\s+([a-zûéèçà.]+)\.?\s+(\d{4})/i);
    if(m){const mo=FR[m[2].replace('.','').toLowerCase().slice(0,4)]||FR[m[2].replace('.','').toLowerCase().slice(0,3)];
        if(mo)return `${m[3]}-${String(mo).padStart(2,'0')}`;}
    return null;
}
/* الفائدة الشهرية — طريقة حانوت يسين (الميزان المتطابق):
   الفائدة = min(وزن البيع، وزن الشراء) للشهر × (متوسط سعر بيع الغرام − متوسط سعر شرائه)
   كل القطع بمكافئ 730 · بيع دبي يُقوَّم بسعر الأرشيف (_dubaiPerGram) · الشراء يشمل شراء دبي. */
window.showMonthlyProfit=(mKey)=>{
    const _eq=(it)=>{ const e=Number(it.eq730); if(isFinite(e)&&e>0)return e; const w=Number(it.w)||0,k=Number(it.k)||730; return w*k/730; };
    /* اجمع كل الشهور المتاحة من الفواتير وفواتير دبي */
    const months=new Set();
    (invoices||[]).forEach(v=>{ const k=_mKeyOf(v.dt); if(k)months.add(k); });
    (dubaiInvoices||[]).forEach(d=>{ const k=_mKeyOf(d.dt); if(k)months.add(k); });
    const mList=[...months].sort().reverse();
    const mk=mKey||mList[0]||null;
    const inM=dt=>mk&&_mKeyOf(dt)===mk;

    /* طرفا التجارة بمكافئ 730 والدينار */
    let sellW=0,sellDin=0, buyW=0,buyDin=0;
    (invoices||[]).forEach(v=>{
        if(!inM(v.dt))return;
        (v.items||[]).forEach(it=>{
            const e=_eq(it), tot=Number(it.total)|| (e*(Number(it.ppg)||0));
            if(v.t==='sell'){ sellW+=e; sellDin+=tot; }
            else if(v.t==='buy'){ buyW+=e; buyDin+=tot; }
        });
    });
    /* دبي: بيع (DUB) على جهة البيع، شراء (DUBB/ buy) على جهة الشراء — بسعر الأرشيف */
    (dubaiInvoices||[]).forEach(d=>{
        if(!inM(d.dt))return;
        const w=Number(d.w)||0; if(!w)return;
        const r=(typeof _dubaiPerGram==='function')?_dubaiPerGram(d):null;
        const pr=r&&isFinite(r.pr)?r.pr:0; if(!pr)return;     /* بلا سعر أرشيف صالح: نتخطّاها */
        const e=w/0.730;                                      /* مكافئ 730 لذهب دبي */
        if(d.buy){ buyW+=e; buyDin+=pr*e; } else { sellW+=e; sellDin+=pr*e; }
    });

    const avgSell = sellW>0 ? sellDin/sellW : 0;
    const avgBuy  = buyW>0  ? buyDin/buyW  : 0;
    const matchedW= Math.min(sellW,buyW);
    const tradeProfit = Math.round(matchedW*(avgSell-avgBuy));
    const remW    = sellW-buyW;                               /* + فائض بيع · − فائض شراء */
    /* أجرة الرافيناج للشهر: تكلفة تدفعها أنت → تُخصم كخسارة */
    let rafFee=0;
    (rafInvoices||[]).forEach(r=>{ if(inM(r.dt))rafFee+=Number(r.fee)||0; });
    rafFee=Math.round(rafFee);
    const profit  = tradeProfit-rafFee;                       /* الفائدة الصافية بعد خصم الرافيناج */

    const f0=n=>Math.round(n).toLocaleString('fr-FR');
    const mLabel=k=>{ const p=String(k||'').split('-'); return p.length===2?`${p[1]}/${p[0]}`:k; };
    const monthBtns=mList.map(k=>`<button onclick="showMonthlyProfit('${k}')" style="flex:0 0 auto;padding:.3rem .6rem;border-radius:8px;font-family:inherit;font-size:.74rem;font-weight:800;cursor:pointer;border:1.5px solid ${k===mk?'#16a34a':'var(--border)'};background:${k===mk?'#16a34a':'transparent'};color:${k===mk?'#fff':'var(--t2)'}">${mLabel(k)}</button>`).join('');

    let m=document.getElementById('monthProfitModal');
    if(!m){m=document.createElement('div');m.id='monthProfitModal';m.className='modal-overlay';document.body.appendChild(m);}
    m.innerHTML=`<div class="modal-box" style="max-width:440px">
      <div class="modal-header"><h3 style="font-size:.95rem">📈 الفائدة الشهرية (الميزان المتطابق)</h3><button class="close-btn" onclick="closeModal('monthProfitModal')">✕</button></div>
      <div style="padding:.9rem;direction:rtl;text-align:right">
        ${mList.length?`<div style="display:flex;gap:.35rem;overflow-x:auto;padding-bottom:.4rem;margin-bottom:.6rem">${monthBtns}</div>`:''}
        ${!mk?'<div style="text-align:center;color:var(--t3);padding:1.5rem">لا توجد فواتير بعد</div>':`
        <div style="text-align:center;background:var(--card2);border-radius:14px;padding:.9rem;margin-bottom:.6rem">
          <div style="font-size:.72rem;color:var(--t3)">فائدة شهر ${mLabel(mk)}</div>
          <div style="font-size:1.6rem;font-weight:900;color:${profit>=0?'#16a34a':'#dc2626'}">${f0(profit)} دج</div>
        </div>
        <div style="background:var(--card2);border-radius:12px;padding:.7rem;margin-bottom:.5rem;font-size:.78rem">
          <div style="display:flex;justify-content:space-between;margin-bottom:.3rem"><span style="color:var(--t2)">⚖️ الميزان المتطابق</span><strong>${fmt(matchedW,2)} غ</strong></div>
          <div style="display:flex;justify-content:space-between;margin-bottom:.3rem"><span style="color:var(--t2)">📈 متوسط سعر البيع/غ</span><strong style="color:#16a34a">${f0(avgSell)}</strong></div>
          <div style="display:flex;justify-content:space-between"><span style="color:var(--t2)">📉 متوسط سعر الشراء/غ</span><strong style="color:#dc2626">${f0(avgBuy)}</strong></div>
        </div>
        <div style="background:var(--card2);border-radius:12px;padding:.7rem;font-size:.78rem;margin-bottom:.5rem">
          <div style="display:flex;justify-content:space-between;margin-bottom:.3rem"><span style="color:var(--t2)">🤝 ربح التجارة (المتطابق)</span><strong style="color:${tradeProfit>=0?'#16a34a':'#dc2626'}">${f0(tradeProfit)}</strong></div>
          <div style="display:flex;justify-content:space-between"><span style="color:var(--t2)">🔥 أجرة الرافيناج (خسارة)</span><strong style="color:#dc2626">− ${f0(rafFee)}</strong></div>
        </div>
        <div style="background:var(--card2);border-radius:12px;padding:.7rem;font-size:.74rem;color:var(--t2)">
          <div style="display:flex;justify-content:space-between;margin-bottom:.25rem"><span>مبيعات الشهر (مع دبي)</span><span>${fmt(sellW,2)} غ · ${f0(sellDin)} دج</span></div>
          <div style="display:flex;justify-content:space-between"><span>مشتريات الشهر (مع دبي)</span><span>${fmt(buyW,2)} غ · ${f0(buyDin)} دج</span></div>
          ${Math.abs(remW)>0.01?`<div style="margin-top:.35rem;color:var(--t3);font-size:.68rem">${remW>0?'فائض بيع غير مطابق':'فائض شراء غير مطابق'}: ${fmt(Math.abs(remW),2)} غ</div>`:''}
        </div>
        <div style="font-size:.64rem;color:var(--t3);margin-top:.6rem;line-height:1.7">
          الفائدة = [المتطابق ${fmt(matchedW,2)}غ × (بيع ${f0(avgSell)} − شراء ${f0(avgBuy)})/غ] − أجرة الرافيناج ${f0(rafFee)}. كل القطع بمكافئ 730، وبيع دبي مقوَّم بسعر الأرشيف المحسوب.
        </div>`}
      </div></div>`;
    m.classList.add('active');
};

/* ── أدوات الأدمين في ورقة التصفية: ضبط رصيد + إعادة تسمية ── */
window._adminFixDebt=(c)=>{
    const type=prompt('نوع الرصيد؟ اكتب أحد: دينار / دولار / ذهب 730 / ذهب 24');
    if(!type||!['دينار','دولار','ذهب 730','ذهب 24'].includes(type.trim()))return toast('نوع غير صحيح','error');
    const t=type.trim();
    const cur=debts.filter(x=>x.c===c&&x.type===t).reduce((s,x)=>s+(x.a||0),0);
    const v=prompt(`الرصيد الحالي لـ${c} (${t}) = ${fmt(cur,2)}\nأدخل القيمة الهدف (موجب = يسالك، سالب = تسالو):`);
    if(v===null)return;
    const target=parseFloat(String(v).replace(',','.'))||0;
    const nowStr=new Date().toLocaleDateString('fr-FR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    emitEvent('DEBT_FIX',{c,type:t,target},{op:{c,t:'ضبط رصيد',m:t,a:target,_ts:Date.now(),dt:nowStr,fixFrom:cur}});
    toast('🔧 ضُبط الرصيد','info'); try{_renderSettleRows();renderDebts();}catch(e){}
};
window._adminRenameCust=(c)=>{
    const to=prompt(`الاسم الجديد لـ«${c}» (سيُدمج معه إن وُجد):`);
    if(!to||!to.trim()||to.trim()===c)return;
    if(!confirm(`إعادة تسمية «${c}» → «${to.trim()}» على كل الدفاتر رجعياً؟`))return;
    emitEvent('CUST_RENAME',{from:c,to:to.trim()},null);
    toast('✏️ أُعيدت التسمية','info'); try{closeModal('settleModal');renderDebts();}catch(e){}
};

/* ── «وش درت هذا الشهر»: مبيعات دبي الشهرية بأسعار الأرشيف ── */
window.showDubaiMonth=(mKey)=>{
    const keys=new Set(); dubaiInvoices.forEach(d=>{const k=_mKeyOf(d.dt);if(k)keys.add(k);});
    const months=[...keys].sort().reverse();
    if(!months.length)return toast('لا مبيعات دبي بعد','info');
    const M=mKey||months[0];
    const list=dubaiInvoices.filter(d=>_mKeyOf(d.dt)===M);
    let totW=0,totUsd=0,totVal=0;
    const rows=list.map(d=>{
        const w=Number(d.w)||0, usd=Number(d.usd)||0;
        const r=_dubaiPerGram(d)||{pr:0,approx:true};
        const eq=w/0.730, val=eq*(r.pr||0);
        totW+=w; totUsd+=usd; totVal+=val;
        return `<div style="padding:.5rem .2rem;border-bottom:1px solid var(--border)">
            <div style="display:flex;justify-content:space-between">
                <b style="font-size:.82rem">🏢 ${d.c||d.o||'—'}</b>
                <span style="font-size:.68rem;color:var(--t3)">${d.dt||''}</span>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:.74rem;color:var(--t2);margin-top:.2rem">
                <span>${fmt(w,2)} غ · ${fmt(usd,2)} $</span>
                <span>⚖️ ${fmt(r.pr||0,0)} دج/غ${r.approx?'<span style="color:var(--t3)">*</span>':''}</span>
            </div>
            <div style="text-align:left;font-weight:900;color:#0f766e;font-size:.85rem">${fmt(val,0)} دج</div>
        </div>`;
    }).join('');
    const f0=n=>Math.round(n).toLocaleString('fr-FR');
    let m=document.getElementById('dubaiMonthModal');
    if(!m){m=document.createElement('div');m.id='dubaiMonthModal';m.className='modal-overlay';document.body.appendChild(m);}
    m.innerHTML=`<div class="modal-box" style="max-width:460px">
      <div class="modal-header"><h3 style="font-size:.95rem">🏙️ مبيعات دبي — الشهر</h3><button class="close-btn" onclick="closeModal('dubaiMonthModal')">✕</button></div>
      <div style="padding:.9rem;direction:rtl;text-align:right">
        <select onchange="showDubaiMonth(this.value)" style="width:100%;border:1px solid var(--border);border-radius:10px;padding:.5rem;font-family:inherit;background:var(--card2);color:var(--t);margin-bottom:.6rem">
          ${months.map(k=>`<option value="${k}" ${k===M?'selected':''}>${k.split('-')[1]} / ${k.split('-')[0]}</option>`).join('')}
        </select>
        <div class="infobox" style="margin-bottom:.55rem;font-size:.76rem">
            عدد: <b>${list.length}</b> · وزن: <b>${fmt(totW,2)} غ</b> · دولار: <b>${fmt(totUsd,2)} $</b><br>
            💰 القيمة بأسعار الأرشيف: <b style="color:#0f766e;font-size:.95rem">${f0(totVal)} دج</b>
        </div>
        <div style="max-height:48vh;overflow-y:auto">${rows||'<div style="text-align:center;color:var(--t3);padding:1rem">لا مبيعات هذا الشهر</div>'}</div>
        <div style="font-size:.64rem;color:var(--t3);margin-top:.5rem">⚖️ السعر بمعادلة الأرشيف (الشحن + الصرف المؤرَّخ + خصم المحلي). (*) تقريبي لنقص سعر الشحن/الذهب.</div>
      </div></div>`;
    m.classList.add('active');
};

/* ═══════════ إغلاق أي نافذة منبثقة بلمس الخلفية (عام لكل النوافذ) ═══════════ */
(function _bindOverlayDismiss(){
    const _close=(ov)=>{
        if(!ov)return;
        const id=ov.id;
        try{
            if(id&&typeof closeModal==='function'){ closeModal(id); }
            else { ov.classList.remove('active'); }
        }catch(e){ try{ov.classList.remove('active');}catch(_){} }
    };
    document.addEventListener('pointerdown',(e)=>{
        /* الخلفية فقط: العنصر الملموس هو الغلاف نفسه لا محتواه */
        const ov=e.target;
        if(!ov||!ov.classList)return;
        if(ov.classList.contains('modal-overlay')&&ov.classList.contains('active')){
            /* نوافذ حسّاسة لا تُغلق باللمس العَرَضي */
            if(ov.id==='loginOverlay'||ov.id==='serialOverlay')return;
            _close(ov);
        }
    },true);
    /* ═══ زر الرجوع (أندرويد/المتصفح) ═══
       الأولوية: (١) أغلق النافذة المفتوحة · (٢) إن لم تكن في الرئيسية ارجع إليها ·
       (٣) في الرئيسية بلا نوافذ = اخرج من التطبيق.
       الحيلة: نحتفظ بـ«فخّ» في سجلّ التصفّح طالما يوجد ما نرجع عنه (نافذة مفتوحة أو صفحة غير الرئيسية). */
    const _openModals=()=>[...document.querySelectorAll('.modal-overlay.active')]
        .filter(o=>o.id!=='loginOverlay'&&o.id!=='serialOverlay');
    const _curPage=()=>{ const a=document.querySelector('.page.active'); return a?a.id.replace('page-',''):'home'; };
    const _needTrap=()=>_openModals().length>0 || _curPage()!=='home';
    let _trapped=false, _fromPop=false;
    function _syncTrap(){
        const need=_needTrap();
        if(need&&!_trapped){ try{history.pushState({gpTrap:1},'');}catch(e){} _trapped=true; }
        else if(!need&&_trapped&&!_fromPop){ _trapped=false; try{history.back();}catch(e){} }
    }
    try{ new MutationObserver(_syncTrap).observe(document.body,{attributes:true,subtree:true,attributeFilter:['class']}); }catch(e){}
    window.addEventListener('popstate',()=>{
        _fromPop=true;
        const list=_openModals();
        if(list.length){
            _close(list[list.length-1]);                 /* (١) أغلق النافذة الأعلى */
            _trapped=false; _syncTrap();
        }else if(_curPage()!=='home'){
            try{switchPage('home');}catch(e){}           /* (٢) ارجع للرئيسية */
            _trapped=false; _syncTrap();
        }else{
            _trapped=false;                              /* (٣) في الرئيسية — اترك الخروج يمضي */
        }
        setTimeout(()=>{_fromPop=false;},0);
    });
})();

/* ═══════════ كرة السعر: التوغّل + السحب + الموضع (كانت الدوال مفقودة) ═══════════ */
(function(){
  window._badgeDragMoved=false;
  function _ballKey(){ return 'gp_ballpos_'+(window._currentUser||''); }
  function _initBall(){
    const wrap=document.getElementById('hdrCenterWrap');
    const ball=document.getElementById('priceBall');
    if(!wrap||!ball)return;
    /* الموضع: المحفوظ (حيث ثبّتها المستخدم) أو افتراضي وسط الشاشة — ثابت بلا سحب */
    let pos=null; try{pos=JSON.parse(localStorage.getItem(_ballKey())||'null');}catch(e){}
    if(pos&&isFinite(pos.x)&&isFinite(pos.y)){
        wrap.style.left=Math.max(4,Math.min(window.innerWidth-58,pos.x))+'px';
        wrap.style.top =Math.max(4,Math.min(window.innerHeight-58,pos.y))+'px';
        wrap.style.transform='none';
    }else{
        wrap.style.left='50%'; wrap.style.top='50%'; wrap.style.transform='translate(-50%,-50%)';
    }
    wrap.style.cursor='pointer'; ball.style.cursor='pointer';
    window._badgeDragMoved=false;   /* لا سحب → النقر يفتح دائماً */
  }
  if(document.readyState!=='loading')_initBall(); else document.addEventListener('DOMContentLoaded',_initBall);

  /* فتح/إغلاق فقاعة السعر (تحوي حاسبة دبي) مع كشف اتّجاه الظهور */
  window._togglePricePop=function(){
    const w=document.getElementById('hdrCenterWrap'); if(!w)return;
    w.classList.toggle('open');
    if(w.classList.contains('open')){
      w.classList.remove('pop-left','pop-right','pop-up');
      const r=w.getBoundingClientRect();
      if(r.left<140)w.classList.add('pop-right');
      else if(window.innerWidth-r.right<140)w.classList.add('pop-left');
      if(r.top>window.innerHeight*0.55)w.classList.add('pop-up');
    }
  };
  /* لمسة خارج الفقاعة تغلقها */
  document.addEventListener('pointerdown',(e)=>{
    const w=document.getElementById('hdrCenterWrap');
    if(w&&w.classList.contains('open')&&!w.contains(e.target))w.classList.remove('open');
  },true);
})();

/* ═══════════ سجلّ الزبون (يُفتح بالنقر على اسمه) — بنفس تنسيق السجلّ المُرسَل ═══════════ */
window.showCustomerLog=(name)=>{
    if(!name)return;
    const custOps=ops.filter(o=>(o.c||'').toLowerCase()===name.toLowerCase());
    let html='';
    try{ html=buildCustomerLogHtml(name,custOps); }catch(e){ html=''; }
    if(!html){ toast('لا توجد معاملات لهذا الزبون','info'); return; }
    let m=document.getElementById('custLogModal');
    if(!m){m=document.createElement('div');m.id='custLogModal';
        m.style.cssText='position:fixed;inset:0;background:#fff;z-index:99999;overflow:auto;display:none';
        document.body.appendChild(m);}
    m.innerHTML=`<button onclick="document.getElementById('custLogModal').style.display='none'"
        style="position:fixed;top:10px;left:10px;z-index:100000;width:42px;height:42px;border-radius:50%;border:none;background:#111;color:#fff;font-size:1.1rem;cursor:pointer">✕</button>
        <button onclick="_shareCustLog('${name.replace(/'/g,"\\'")}')"
        style="position:fixed;top:10px;left:60px;z-index:100000;height:42px;padding:0 16px;border-radius:22px;border:none;background:#16a34a;color:#fff;font-weight:800;cursor:pointer;font-family:Tajawal,sans-serif">📤 إرسال</button>
        <div style="max-width:820px;margin:0 auto;padding:56px 12px 20px">${html}</div>`;
    m.style.display='block';
};
/* إرسال نفس السجلّ (يعيد استخدام مسار الإرسال الموجود) */
window._shareCustLog=(name)=>{
    try{
        const sel=document.getElementById('sendLogCustomer');
        if(sel){ sel.value=name; if(typeof sendCustomerLogWA==='function'){ sendCustomerLogWA(); return; } if(typeof sendCustomerLog==='function'){ sendCustomerLog(); return; } }
    }catch(e){}
    toast('استعمل قسم «إرسال السجلّ» من القائمة','info');
};

/* ═══════════ رصيد الزبون حتى معاملة معيّنة (إعادة إسقاط الأحداث حتى صاحبها) ═══════════ */
/* دقّة مضمونة: يعيد بناء الحالة بنفس _applyEvt حتى الحدث الذي أنتج هذه المعاملة (شامل). */
window._custBalUpTo=(name,opId)=>{
    try{
        const _ev=(typeof _allEvents!=='undefined')?_allEvents:[];
        /* أعد بناء مجموعة الأحداث الحيّة (نفس منطق _reproject) */
        const voided=(typeof window._voidedTargetIds!=='undefined'&&window._voidedTargetIds)?window._voidedTargetIds:new Set();
        const live=_ev.filter(e=>e.type!=='VOID'&&!voided.has(e.id))
            .sort((a,b)=>((a.ts||0)-(b.ts||0))||String(a.id).localeCompare(String(b.id)));
        /* الحدث المالك: op.id === evt.id أو يبدأ بـ evt.id+'_' (أسطر مشتقّة) */
        const baseId=String(opId||'').split('_')[0]||opId;
        let cutIdx=-1;
        for(let i=0;i<live.length;i++){
            if(live[i].id===opId||live[i].id===baseId||String(opId||'').indexOf(live[i].id)===0){ cutIdx=i; }
        }
        if(cutIdx<0)cutIdx=live.length-1;
        /* حالة جديدة مؤقتة ثم طبّق حتى الحدث المالك (شامل) */
        const st={
            B:{دينار:0,دولار:0,'أورو':0,'ذهب 730':0,'ذهب 24':0,vg730:0,vg24:0},
            g730:[],g24:[],debts:[],loans:[],
            ops:[],invoices:[],dollInvoices:[],rafInvoices:[],dubaiInvoices:[]
        };
        for(let i=0;i<=cutIdx;i++){ try{ _applyEvt(st,live[i]); }catch(e){} }
        /* اقرأ أرصدة هذا الزبون */
        const bal={};
        ['دينار','دولار','أورو','ذهب 730','ذهب 24'].forEach(m=>{
            bal[m]=st.debts.filter(d=>d.c===name&&d.type===m).reduce((s,d)=>s+(d.a||0),0);
        });
        return bal;
    }catch(e){ return null; }
};
/* نافذة «الرصيد حتى هذا السطر» */
window._showRowBal=(name,opId)=>{
    const bal=_custBalUpTo(name,opId); if(!bal){toast('تعذّر الحساب','error');return;}
    const op=(ops||[]).find(o=>String(o.id)===String(opId))||{};
    const _units={دينار:'دج',دولار:'$','أورو':'€','ذهب 730':'غ','ذهب 24':'غ'};
    const _dec={دينار:0,دولار:2,'أورو':2,'ذهب 730':2,'ذهب 24':2};
    const line=(m)=>{
        const v=bal[m]||0;
        if(m==='أورو'&&Math.abs(v)<0.001)return '';   /* أخفِ اليورو إن كان صفراً */
        const owed=v>0.001, his=v<-0.001;
        const col=owed?'#dc2626':his?'#16a34a':'#9ca3af';
        const lbl=owed?'(عليه)':his?'(له)':'(صافٍ)';
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:.6rem .2rem;border-bottom:1px solid var(--border)">
            <span style="font-weight:900;font-size:.9rem">${m}</span>
            <span style="font-weight:900;font-size:.95rem;color:${col}">${fmt(Math.abs(v),_dec[m])} ${_units[m]} <span style="font-size:.72rem;font-weight:700">${lbl}</span></span>
        </div>`;
    };
    const body=['دينار','دولار','ذهب 730','ذهب 24','أورو'].map(line).join('');
    let m=document.getElementById('rowBalModal');
    if(!m){m=document.createElement('div');m.id='rowBalModal';m.className='modal-overlay';document.body.appendChild(m);}
    /* فوق نافذة سجل الزبون (z-index:99999) */
    m.style.zIndex='100005';
    m.onclick=(e)=>{ if(e.target===m)m.classList.remove('active'); };
    m.innerHTML=`<div class="modal-box" style="max-width:400px">
        <div style="padding:1rem;direction:rtl;text-align:right">
            <div style="font-size:1.05rem;font-weight:900;margin-bottom:.15rem">📊 الرصيد حتى هذا السطر</div>
            <div style="font-size:.72rem;color:var(--t3);margin-bottom:.7rem">${op.dt||''} · ${op.t||'معاملة'} · ${name}</div>
            ${body}
            <button class="bg" style="width:100%;padding:.7rem;font-size:.9rem;margin-top:.8rem" onclick="document.getElementById('rowBalModal').classList.remove('active')">إغلاق</button>
        </div></div>`;
    m.classList.add('active');
};
