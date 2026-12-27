const evento = location.pathname.includes('giropizza') ? 'giropizza' : 'pranzo';
const $ = id => document.getElementById(id);
const oggi = () => new Date().toLocaleDateString('sv');
const giorno = oggi();
let tavoli = [], filtro = 'tutti', sposta = false, trascina = false;
const bozze = {}; // testi non ancora inviati, restano su questo dispositivo
const leggi = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const tieni = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };

function crea(tag, props = {}, ...figli) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...figli);
  return el;
}
const stato = t => !t.richieste.length ? 'vuoto' : t.richieste.every(r => r.arrivato) ? 'ok' : 'attesa';

async function carica() {
  const { data, error } = await db.from('tavoli').select('*, richieste(*)')
    .eq('evento', evento).eq('data', giorno)
    .order('creato_il').order('creata_il', { referencedTable: 'richieste' });
  if (error) { $('somma').textContent = 'Connessione assente: dati non aggiornati.'; return; }
  tavoli = data;
  disegna();
}
// esegue una modifica e rilegge i dati
async function scrivi(richiesta) {
  const { error } = await richiesta;
  if (error) alert('Salvataggio non riuscito. Controlla la connessione e riprova.');
  else await carica();
  return !error;
}

function scheda(t) {
  const righe = t.richieste.map(r => {
    const check = crea('input', { type: 'checkbox', checked: r.arrivato,
      onchange: () => scrivi(db.from('richieste').update({ arrivato: check.checked }).eq('id', r.id)) });
    const minuti = Math.max(0, Math.floor((Date.now() - new Date(r.creata_il)) / 60000));
    return crea('div', { className: 'riga' + (r.arrivato ? ' arrivato' : '') },
      crea('label', {}, check, crea('span', { textContent: r.testo })),
      crea('small', { textContent: r.arrivato ? 'arrivato' : minuti + ' min' }),
      crea('button', { className: 'link', textContent: '✕', title: 'Elimina richiesta',
        onclick: () => scrivi(db.from('richieste').delete().eq('id', r.id)) }));
  });

  const kR = 'richiesta-' + t.id, kN = 'nota-' + t.id;
  const testo = crea('input', { type: 'text', required: true, value: leggi(kR) || '',
    placeholder: evento === 'giropizza' ? 'Es. 2 margherite' : 'Es. 3 primi',
    oninput: () => tieni(kR, testo.value) });
  const aggiungi = crea('form', { onsubmit: async e => {
    e.preventDefault();
    const v = testo.value.trim();
    if (!v) return;
    testo.value = '';
    testo.blur();
    tieni(kR, null);
    if (!await scrivi(db.from('richieste').insert({ tavolo_id: t.id, testo: v }))) tieni(kR, v);
  } }, testo, crea('button', { textContent: 'Segna' }));

  const nota = crea('input', { type: 'text', className: 'nota', placeholder: 'Allergie o note',
    value: leggi(kN) ?? t.nota,
    oninput: () => {
      tieni(kN, nota.value);
      clearTimeout(bozze[kN]);
      bozze[kN] = setTimeout(async () => {
        const { error } = await db.from('tavoli').update({ nota: nota.value }).eq('id', t.id);
        if (!error) { t.nota = nota.value; tieni(kN, null); }
      }, 700);
    } });

  return crea('article', { className: stato(t) },
    crea('h2', { textContent: t.nome }),
    crea('small', { textContent: t.coperti + ' persone' }),
    ...righe, aggiungi, nota,
    crea('button', { className: 'link', textContent: 'Elimina tavolo',
      onclick: () => { if (confirm('Eliminare questo tavolo?')) scrivi(db.from('tavoli').delete().eq('id', t.id)); } }));
}

function piantina() {
  $('sala').replaceChildren(...tavoli.map((t, i) => {
    t.x ??= (i % 3) * 50;
    t.y ??= (Math.floor(i / 3) % 6) * 19;
    const b = crea('button', { className: stato(t), textContent: t.nome });
    const metti = () => Object.assign(b.style, {
      left: t.x + '%', top: t.y + '%', transform: `translate(-${t.x}%, -${t.y}%)` });
    metti();
    b.onclick = () => {
      if (sposta) return;
      filtro = 'tutti'; $('cerca').value = ''; disegna();
      const card = $('tavoli').children[i];
      card.classList.add('scelto');
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    b.onpointerdown = e => { if (sposta) { trascina = true; b.setPointerCapture(e.pointerId); } };
    b.onpointermove = e => {
      if (!b.hasPointerCapture(e.pointerId)) return;
      const r = $('sala').getBoundingClientRect();
      const limita = v => Math.max(0, Math.min(100, v));
      t.x = limita((e.clientX - r.left - b.offsetWidth / 2) / (r.width - b.offsetWidth) * 100);
      t.y = limita((e.clientY - r.top - b.offsetHeight / 2) / (r.height - b.offsetHeight) * 100);
      metti();
    };
    b.onlostpointercapture = () => { trascina = false; scrivi(db.from('tavoli').update({ x: t.x, y: t.y }).eq('id', t.id)); };
    return b;
  }));
}

function disegna() {
  // non ridisegna mentre si scrive o si trascina
  const a = document.activeElement;
  if (trascina || (a.matches('#tavoli input[type=text]'))) return;
  piantina();
  const cerca = $('cerca').value.toLowerCase();
  const visibili = tavoli.filter(t =>
    (filtro === 'tutti' || stato(t) === filtro) && t.nome.toLowerCase().includes(cerca));
  $('tavoli').replaceChildren(...visibili.map(scheda));
  if (!visibili.length) $('tavoli').textContent = tavoli.length ? 'Nessun tavolo con questo filtro.' : 'Aggiungi il primo tavolo qui sopra.';
  const persone = tavoli.reduce((s, t) => s + t.coperti, 0);
  const inArrivo = tavoli.flatMap(t => t.richieste).filter(r => !r.arrivato).length;
  $('somma').textContent = `Tavoli: ${tavoli.length}, persone: ${persone}, richieste in attesa: ${inArrivo}`;
  document.querySelectorAll('[data-filtro]').forEach(b => b.setAttribute('aria-pressed', b.dataset.filtro === filtro));
}

(async () => {
  const { data, error } = await db.from('eventi_date').select('data').eq('evento', evento).eq('data', giorno);
  if (error || !data.length) {
    document.querySelector('main').replaceChildren(
      crea('h1', { textContent: error ? 'Impossibile controllare il calendario' : 'Non c’è alcun evento oggi' }),
      crea('p', {}, crea('a', { href: 'scelta_evento.html', textContent: 'Torna alla scelta evento', style: 'color:#c9bdf5' })));
    return;
  }
  $('titolo').textContent = evento === 'giropizza' ? 'Giropizza: tavoli' : 'Pranzo in oratorio: tavoli';
  $('nuovo').onsubmit = async e => {
    e.preventDefault();
    const nome = $('nome').value.trim();
    if (nome && await scrivi(db.from('tavoli').insert({ evento, data: giorno, nome, coperti: Number($('coperti').value) }))) e.target.reset();
  };
  $('cerca').oninput = disegna;
  document.querySelectorAll('[data-filtro]').forEach(b => b.onclick = () => { filtro = b.dataset.filtro; disegna(); });
  $('sposta').onclick = () => {
    sposta = !sposta;
    $('sposta').setAttribute('aria-pressed', sposta);
    $('sposta').textContent = sposta ? 'Fine spostamento' : 'Sposta tavoli';
    $('sala').classList.toggle('sposta', sposta);
  };
  db.channel('sala')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tavoli' }, carica)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'richieste' }, carica)
    .subscribe();
  carica();
  // rilegge anche a intervalli, se la diretta si interrompe
  setInterval(() => oggi() !== giorno ? location.reload() : carica(), 30000);
})();
