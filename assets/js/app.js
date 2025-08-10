/* Oficina de Bairro - MVP PWA
 * 100% client-side, using LocalStorage for persistence.
 * Features: Scheduling, Estimates with media upload, Service Tracking, History with PDF (print), Reminders, Payments (PIX QR + Card simulation),
 * Offers/Packages + Cart, PWA Install, Notifications.
 */

const state = {
  cart: [],
  services: [
    {id:'troca-oleo', name:'Troca de óleo', price:149.90, dur: '40min'},
    {id:'revisao', name:'Revisão completa', price:399.90, dur: '3h'},
    {id:'alinhamento', name:'Alinhamento e balanceamento', price:129.90, dur: '1h'},
    {id:'freios', name:'Verificação de freios', price:199.90, dur:'1h 30min'},
    {id:'arref', name:'Sistema de arrefecimento', price:259.90, dur:'2h'},
  ],
  offers: [
    {id:'rev-ferias', name:'Revisão de Férias (30 itens)', price:329.90, img:'offers.png', desc:'Dirija tranquilo nas férias.'},
    {id:'rev-inverno', name:'Revisão de Inverno', price:289.90, img:'offers.png', desc:'Bateria, pneus e freios em dia.'},
    {id:'oleo-filtro', name:'Troca de Óleo + Filtro', price:199.90, img:'services.png', desc:'Pacote econômico'},
  ],
  appointments: JSON.parse(localStorage.getItem('ofb_appointments')||'[]'),
  estimates: JSON.parse(localStorage.getItem('ofb_estimates')||'[]'),
  orders: JSON.parse(localStorage.getItem('ofb_orders')||'[]'),
  history: JSON.parse(localStorage.getItem('ofb_history')||'[]'),
  profile: JSON.parse(localStorage.getItem('ofb_profile')||'{}'),
  reminder: JSON.parse(localStorage.getItem('ofb_reminder')||'null'),
  pixKey: '11999999999', // fictitious
  storeName: 'Oficina de Bairro',
  storeCity: 'NATIVIDADE',
  beforeInstallPromptEvent: null
};

function saveAll(){
  localStorage.setItem('ofb_appointments', JSON.stringify(state.appointments));
  localStorage.setItem('ofb_estimates', JSON.stringify(state.estimates));
  localStorage.setItem('ofb_orders', JSON.stringify(state.orders));
  localStorage.setItem('ofb_history', JSON.stringify(state.history));
  localStorage.setItem('ofb_profile', JSON.stringify(state.profile));
  localStorage.setItem('ofb_reminder', JSON.stringify(state.reminder));
}

// Router
const sections = document.querySelectorAll('.section');
function show(view){
  sections.forEach(s => s.classList.remove('active'));
  document.querySelector(`#${view}`).classList.add('active');
  document.querySelectorAll('nav .links button').forEach(b=>{
    b.classList.toggle('active', b.dataset.view === view);
  });
  // Fill dynamic lists if needed
  if(view==='acompanhar'){ renderOrders(); }
  if(view==='historico'){ renderHistory(); }
  if(view==='pagamentos'){ renderCheckout(); }
  if(view==='ofertas'){ renderOffers(); }
}
window.show = show;

// Notifications
async function ensureNotification(){
  if(!('Notification' in window)) return false;
  if(Notification.permission === 'granted') return true;
  if(Notification.permission !== 'denied'){
    const p = await Notification.requestPermission();
    return p === 'granted';
  }
  return false;
}

function notify(title, body){
  try{
    if(Notification.permission === 'granted'){
      navigator.serviceWorker.getRegistration().then(reg=>{
        if(reg && reg.showNotification){
          reg.showNotification(title, { body, icon: './icons/icon-192.png' });
        } else {
          new Notification(title, { body });
        }
      });
    }
  }catch(e){ console.log('Notification error', e); }
}

// Install banner
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  state.beforeInstallPromptEvent = e;
  const banner = document.getElementById('installBanner');
  banner.classList.add('show');
});
window.addEventListener('appinstalled', () => {
  document.getElementById('installBanner').classList.remove('show');
});
document.getElementById('btnInstall').addEventListener('click', async () => {
  if(state.beforeInstallPromptEvent){
    state.beforeInstallPromptEvent.prompt();
    await state.beforeInstallPromptEvent.userChoice;
    state.beforeInstallPromptEvent = null;
    document.getElementById('installBanner').classList.remove('show');
  }
});

// ---- Home CTAs ----
document.getElementById('ctaAgendar').addEventListener('click', ()=>show('agendar'));
document.getElementById('ctaOrcamento').addEventListener('click', ()=>show('orcamento'));

// ---- Agendamento ----
(function(){
  const serviceSel = document.getElementById('agService');
  const dateInp = document.getElementById('agDate');
  const timeSel = document.getElementById('agTime');
  const btn = document.getElementById('agConfirm');

  // populate services
  state.services.forEach(s=>{
    const opt = document.createElement('option');
    opt.value = s.id; opt.textContent = `${s.name} — R$ ${s.price.toFixed(2)} (${s.dur})`;
    serviceSel.appendChild(opt);
  });

  function generateTimes(dateStr){
    timeSel.innerHTML = '';
    const booked = state.appointments.filter(a => a.date === dateStr).map(a=>a.time);
    for(let h=8; h<=18; h++){
      const t = String(h).padStart(2,'0')+':00';
      const opt = document.createElement('option');
      opt.value = t; opt.textContent = t;
      if(booked.includes(t)) opt.disabled = true;
      timeSel.appendChild(opt);
    }
  }

  dateInp.valueAsDate = new Date(Date.now() + 24*3600*1000);
  generateTimes(dateInp.value);
  dateInp.addEventListener('change', ()=> generateTimes(dateInp.value));

  btn.addEventListener('click', async ()=>{
    const svc = state.services.find(s=>s.id===serviceSel.value);
    if(!svc) return alert('Selecione um serviço.');
    if(!dateInp.value || !timeSel.value) return alert('Escolha data e horário.');
    const appt = {
      id: 'APT'+Date.now(),
      serviceId: svc.id,
      serviceName: svc.name,
      price: svc.price,
      date: dateInp.value,
      time: timeSel.value,
      status: 'agendado'
    };
    state.appointments.push(appt);
    state.orders.push({ id: 'ORD'+Date.now(), apptId: appt.id, status:'aguardando peça', eta:'2h', updates:[{t:new Date().toISOString(), msg:'Solicitado'}]});
    saveAll();
    alert('Agendamento confirmado! Você receberá um lembrete no dia anterior.');
    show('acompanhar');

    // Notifications (simulate reminder day-before by 10s)
    if(await ensureNotification()){
      setTimeout(()=>{
        notify('Lembrete de Agendamento', `Seu serviço ${svc.name} é amanhã às ${appt.time}.`);
      }, 10000);
    }
  });
})();

// ---- Orçamento online ----
(function(){
  const form = document.getElementById('formOrcamento');
  const media = document.getElementById('orcMedia');
  const preview = document.getElementById('orcPreview');
  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const files = media.files;
    const mediaArr = [];
    for(const f of files){
      const url = await fileToDataURL(f);
      mediaArr.push({name:f.name, type:f.type, url});
    }
    // naive estimate logic by keywords
    const desc = (data.descricao||'').toLowerCase();
    let valor = 220, horas = 2;
    if(desc.includes('freio')||desc.includes('barulho')){ valor = 320; horas=3; }
    if(desc.includes('óleo')||desc.includes('oleo')){ valor = 160; horas=1; }
    if(desc.includes('alinhamento')||desc.includes('pneu')){ valor = 180; horas=1.5; }

    const est = { id: 'EST'+Date.now(), ...data, media:mediaArr, status:'avaliado', valor, horas };
    state.estimates.push(est);
    saveAll();
    renderEstimates();
    alert('Orçamento enviado! Retornaremos com uma estimativa.');
    preview.innerHTML='';
    form.reset();
  });

  media.addEventListener('change', async ()=>{
    const files = media.files;
    const html = [];
    for(const f of files){
      const url = await fileToDataURL(f);
      if(f.type.startsWith('image/')){
        html.push(`<img src="${url}" alt="${f.name}">`);
      }else{
        html.push(`<video src="${url}" controls></video>`);
      }
    }
    document.getElementById('orcPreview').innerHTML = html.join('');
  });

  function renderEstimates(){
    const list = document.getElementById('estimatesList');
    list.innerHTML = state.estimates.slice().reverse().map(e=>`
      <div class="card">
        <div class="grid cols-2">
          <div>
            <strong>${e.nome} – ${e.modelo} (${e.placa})</strong><br>
            <small>${new Date(parseInt(e.id.slice(3))).toLocaleString()}</small>
            <p style="margin-top:8px;color:#a8c7c0">${e.descricao||''}</p>
            <div class="preview-media">${(e.media||[]).map(m=>m.type.startsWith('image/')?`<img src="${m.url}" alt="${m.name}">`:`<video src="${m.url}" controls></video>`).join('')}</div>
          </div>
          <div>
            <p><strong>Estimativa:</strong> R$ ${e.valor.toFixed(2)} • Tempo: ${e.horas}h</p>
            <div class="actions">
              <button class="btn ok" onclick="addEstimateToCart('${e.id}')">Adicionar ao carrinho</button>
              <button class="btn secondary" onclick="criarOrdem('${e.id}')">Abrir ordem de serviço</button>
            </div>
          </div>
        </div>
      </div>
    `).join('');
  }
  window.addEventToCart = (id)=>addEstimateToCart(id);
  renderEstimates();
})();

async function fileToDataURL(file){
  return new Promise(res=>{
    const r = new FileReader();
    r.onload = ()=>res(r.result);
    r.readAsDataURL(file);
  });
}

function addEstimateToCart(estId){
  const e = state.estimates.find(x=>x.id===estId);
  if(!e) return;
  state.cart.push({id:'C'+Date.now(), name:`Serviço – ${e.descricao?.slice(0,24)||'Orçamento'}`, price:e.valor});
  renderCheckout();
  alert('Adicionado ao carrinho!');
}

// ---- Acompanhar Serviço (Orders) ----
function criarOrdem(estId){
  const e = state.estimates.find(x=>x.id===estId);
  const ord = {
    id:'ORD'+Date.now(),
    apptId:null,
    cliente:e?.nome||'Cliente',
    veiculo:`${e?.modelo||'Veículo'} – ${e?.placa||''}`,
    status:'aguardando peça',
    eta:'3h',
    updates:[{t:new Date().toISOString(), msg:'Ordem aberta'}]
  };
  state.orders.push(ord);
  saveAll();
  show('acompanhar');
  renderOrders();
}

function renderOrders(){
  const tbody = document.querySelector('#ordersTable tbody');
  const badge = (st)=>{
    if(st==='aguardando peça') return '<span class="badge waiting">Aguardando peça</span>';
    if(st==='em execução') return '<span class="badge running">Em execução</span>';
    if(st==='finalizado') return '<span class="badge done">Finalizado</span>';
    return '<span class="badge pending">'+st+'</span>';
  };
  tbody.innerHTML = state.orders.slice().reverse().map(o=>`
    <tr>
      <td>${o.id}</td>
      <td>${o.cliente||'-'}</td>
      <td>${o.veiculo||'-'}</td>
      <td>${badge(o.status)}</td>
      <td>${o.eta||'-'}</td>
      <td>
        <div class="no-print" style="display:flex; gap:6px; flex-wrap:wrap">
          ${o.status!=='em execução' ? `<button class="btn" onclick="setStatus('${o.id}','em execução')">Iniciar</button>`:''}
          ${o.status!=='finalizado' ? `<button class="btn ok" onclick="setStatus('${o.id}','finalizado')">Concluir</button>`:''}
          <button class="btn secondary" onclick="detalhes('${o.id}')">Detalhes</button>
        </div>
      </td>
    </tr>
  `).join('');
}
window.renderOrders = renderOrders;

window.setStatus = async (id, st)=>{
  const o = state.orders.find(x=>x.id===id);
  if(!o) return;
  o.status = st;
  o.updates.push({t:new Date().toISOString(), msg:`Status atualizado para ${st}`});
  if(st==='finalizado'){
    state.history.push({
      id:'H'+Date.now(), orderId:o.id, data:new Date().toLocaleString(),
      servico:'Serviço concluído', valor: randomBetween(150,480), pecas:'Diversas', observacoes:'Garantia de 90 dias.'
    });
  }
  saveAll();
  renderOrders();
  if(await ensureNotification()){
    notify('Atualização do seu serviço', `Sua OS ${o.id} agora está: ${st}.`);
  }
};

window.detalhes = (id)=>{
  const o = state.orders.find(x=>x.id===id);
  if(!o) return;
  const msg = o.updates.map(u=>`• ${new Date(u.t).toLocaleString()} – ${u.msg}`).join('\n');
  alert(`Detalhes da OS ${o.id}\n\n${msg}`);
};

function randomBetween(min,max){ return Math.round((Math.random()*(max-min)+min)*100)/100; }

// ---- Histórico + Exportar PDF (Print) ----
function renderHistory(){
  const tbody = document.querySelector('#historyTable tbody');
  tbody.innerHTML = state.history.slice().reverse().map(h=>`
    <tr>
      <td>${h.id}</td>
      <td>${h.orderId}</td>
      <td>${h.data}</td>
      <td>${h.servico}</td>
      <td>R$ ${h.valor.toFixed(2)}</td>
      <td>${h.pecas}</td>
      <td>${h.observacoes}</td>
    </tr>
  `).join('');
}
window.renderHistory = renderHistory;
document.getElementById('btnExportPDF').addEventListener('click', ()=>{
  window.print();
});

// ---- Lembretes (tempo/km) ----
(function(){
  const form = document.getElementById('formLembrete');
  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    state.reminder = data;
    saveAll();
    alert('Lembretes salvos! Você será notificado (simulado).');
    if(await ensureNotification()){
      setTimeout(()=>{
        notify('Revisão preventiva', `Hora de revisar seu veículo: ${data.servico} — ${data.km} km / ${data.meses} meses.`);
      }, 12000);
    }
  });
})();

// ---- Ofertas / Pacotes ----
function renderOffers(){
  const wrap = document.getElementById('offersWrap');
  wrap.innerHTML = state.offers.map(o=>`
    <div class="card">
      <img src="./assets/img/${o.img}" alt="${o.name}" style="width:100%; border-radius:12px; margin-bottom:10px">
      <h3 style="margin:0">${o.name}</h3>
      <p style="margin:6px 0 10px 0; color:#a8c7c0">${o.desc}</p>
      <div style="display:flex; align-items:center; justify-content:space-between">
        <strong>R$ ${o.price.toFixed(2)}</strong>
        <button class="btn" onclick="addOffer('${o.id}')">Adicionar</button>
      </div>
    </div>
  `).join('');
}
window.addOffer = (id)=>{
  const o = state.offers.find(x=>x.id===id);
  state.cart.push({id:'C'+Date.now(), name:o.name, price:o.price});
  renderCheckout();
  alert('Adicionado ao carrinho!');
};

// ---- Pagamentos (Carrinho + PIX/Cartão) ----
function formatBRL(v){ return v.toLocaleString('pt-BR',{style:'currency', currency:'BRL'}); }

function renderCheckout(){
  const list = document.getElementById('cartList');
  const total = state.cart.reduce((acc,i)=>acc+i.price, 0);
  list.innerHTML = state.cart.length?state.cart.map(i=>`
    <div class="card" style="display:flex; align-items:center; justify-content:space-between; gap:10px">
      <div>${i.name}</div>
      <div>${formatBRL(i.price)}</div>
      <button class="btn danger" onclick="removeCart('${i.id}')">Remover</button>
    </div>
  `).join(''):'<p>Nenhum item no carrinho.</p>';
  document.getElementById('cartTotal').textContent = formatBRL(total);
  // Prepare PIX code
  const pixCode = gerarPixCopiaCola({
    chave: state.pixKey,
    nome: state.storeName,
    cidade: state.storeCity,
    valor: total.toFixed(2),
    txid: 'DEMO'+(Date.now()%100000)
  });
  document.getElementById('pixCode').value = pixCode;
  // Try to render QR via CDN lib (if available)
  const qrContainer = document.getElementById('pixQR');
  qrContainer.innerHTML = '';
  if(window.QRCode){
    new QRCode(qrContainer, { text: pixCode, width: 200, height: 200 });
  }else{
    qrContainer.innerHTML = '<small style="color:#a8c7c0">QR indisponível offline. Use "Copiar código PIX".</small>';
  }
}
window.renderCheckout = renderCheckout;
window.removeCart = (id)=>{
  state.cart = state.cart.filter(i=>i.id!==id);
  renderCheckout();
};

document.getElementById('btnCopyPix').addEventListener('click', async ()=>{
  try{
    await navigator.clipboard.writeText(document.getElementById('pixCode').value);
    alert('Código PIX copiado!');
  }catch(e){ alert('Não foi possível copiar. Selecione e copie manualmente.'); }
});

document.getElementById('cardForm').addEventListener('submit', (e)=>{
  e.preventDefault();
  const form = new FormData(e.target);
  const num = (form.get('cardNumber')||'').replace(/\s+/g,'');
  if(!luhn(num)) return alert('Cartão inválido (simulação).');
  alert('Pagamento aprovado (simulação)!');
  state.cart = [];
  saveAll();
  renderCheckout();
});

// Luhn check (simple)
function luhn(num){
  let sum=0, alt=false;
  for(let i=num.length-1;i>=0;i--){
    let n = parseInt(num[i],10);
    if(alt){ n*=2; if(n>9)n-=9; }
    sum+=n; alt=!alt;
  }
  return sum%10===0;
}

// PIX "copy and paste" generator (simplified EMVco format) – for demo only
function gerarPixCopiaCola({chave, nome, cidade, valor, txid}){
  // VERY simplified payload (not for production)
  function tlv(id, value){
    const len = String(value.length).padStart(2,'0');
    return id + len + value;
  }
  const gui = tlv('00','BR.GOV.BCB.PIX');
  const chaveTLV = tlv('01', chave);
  const descTLV = tlv('02','Pagamento Oficina');
  const merMethod = tlv('00','BR.GOV.BCB.PIX') + tlv('01', chave) + descTLV;
  const merAcct = tlv('26', merMethod);
  const txidTLV = tlv('05', txid);
  const addData = tlv('62', txidTLV);
  const merchant = tlv('59', nome) + tlv('60', cidade);
  const amount = tlv('54', String(valor));
  const payload = tlv('00','01') + tlv('01','12') + merAcct + merchant + amount + addData + tlv('52','0000') + tlv('53','986'); // BRL
  const crc = computeCRC(payload + '6304');
  return payload + '6304' + crc;
}

// CRC16-CCITT
function computeCRC(str){
  let polynom = 0x1021, crc = 0xFFFF;
  for(let i=0;i<str.length;i++){
    crc ^= (str.charCodeAt(i) & 0xFF) << 8;
    for(let j=0;j<8;j++){
      if(crc & 0x8000){ crc = (crc << 1) ^ polynom; }
      else { crc <<= 1; }
      crc &= 0xFFFF;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4,'0');
}

// ---- Profile (Minha Conta) ----
(function(){
  const form = document.getElementById('formProfile');
  const p = state.profile || {};
  ['nome','telefone','email','placa','modelo'].forEach(k=>{
    if(p[k]) form.querySelector(`[name=${k}]`).value = p[k];
  });
  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    state.profile = data; saveAll();
    alert('Perfil salvo!');
    if(await ensureNotification()){
      notify('Bem-vindo(a)', 'Notificações ativas para sua conta.');
    }
  });
})();

// ---- Service Worker ----
if('serviceWorker' in navigator){
  window.addEventListener('load', ()=>{
    navigator.serviceWorker.register('./service-worker.js');
  });
}

// Dynamically load QRCode library from CDN (will be cached by SW)
(function(){
  const s = document.createElement('script');
  s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
  s.defer = true;
  document.head.appendChild(s);
})();

// Initial view
show('home');
renderOffers();
renderCheckout();