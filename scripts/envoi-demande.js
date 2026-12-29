// Envoi des formulaires (contact.html et dispo.html) par deux voies indépendantes :
// Formspree (mail) et le worker menage-state (copie en base + Telegram). La demande
// est réussie dès que l'une des deux l'a reçue : une panne de mail ne la perd plus.
const DEMANDES_API = 'https://menage-state.cyril-samson41.workers.dev/demandes';

async function envoyerDemande(page, actionFormspree, donnees, copie) {
    const poster = (url, options) => fetch(url, { method: 'POST', signal: AbortSignal.timeout(15000), ...options })
        .then((r) => { if (!r.ok) throw new Error(url + ' : HTTP ' + r.status); });
    const champs = Object.assign(Object.fromEntries(donnees), copie, { page });
    const resultats = await Promise.allSettled([
        poster(actionFormspree, { body: donnees, headers: { Accept: 'application/json' } }),
        poster(DEMANDES_API, { body: JSON.stringify(champs), headers: { 'Content-Type': 'application/json' } }),
    ]);
    resultats.forEach((r) => { if (r.status === 'rejected') console.error('Envoi de la demande :', r.reason); });
    if (resultats.every((r) => r.status === 'rejected')) throw new Error('Aucune voie d’envoi disponible');
}
