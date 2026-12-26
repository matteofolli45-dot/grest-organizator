// Project URL e chiave "anon / publishable" (MAI la chiave service_role o secret)
const db = supabase.createClient(
  'https://gjoxvtqcmqmnunewcsgg.supabase.co',
  'sb_publishable_liOVczDXHXYACezbKqzGyA_NFMy0DeG'
);

// mostra il login finché non si è entrati, poi chiama avvia()
async function conAccesso(avvia) {
  const modulo = document.getElementById('accesso');
  const entra = () => { modulo.hidden = true; document.querySelector('main').hidden = false; avvia(); };
  const { data } = await db.auth.getSession();
  if (data.session) return entra();
  modulo.hidden = false;
  modulo.onsubmit = async e => {
    e.preventDefault();
    const { error } = await db.auth.signInWithPassword({
      email: modulo.email.value, password: modulo.password.value });
    if (error) document.getElementById('errore').textContent = 'Accesso non riuscito. Controlla email, password e connessione.';
    else entra();
  };
}
