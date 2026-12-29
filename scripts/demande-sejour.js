// Demande de séjour depuis le calendrier (dispo.html) : choix de l'arrivée puis du
// départ, au clic ou dans les champs de date, et envoi du formulaire.
// Dates au format AAAA-MM-JJ partout : elles se comparent comme des chaînes.
(function (racine) {
    const JOUR = 86400000;
    const NUITS_MIN = 2;

    const plus = (iso, n) => new Date(Date.parse(iso) + n * JOUR).toISOString().slice(0, 10);
    const nuitsEntre = (a, d) => Math.round((Date.parse(d) - Date.parse(a)) / JOUR);

    // Nuits prises : du jour d'arrivée inclus au jour de départ exclu.
    function nuitsPrises(sejours) {
        const prises = new Set();
        for (const s of sejours || []) for (let j = s.start; j < s.end; j = plus(j, 1)) prises.add(j);
        return prises;
    }

    // Rend null si le séjour est possible, sinon la clé du message d'erreur.
    function verifier(arrivee, depart, prises, aujourdhui) {
        if (!arrivee) return 'ds_err_dates';
        if (arrivee < aujourdhui) return 'ds_err_passe';
        if (prises.has(arrivee)) return 'ds_err_occupe';
        if (!depart) return 'ds_err_dates';
        if (depart <= arrivee) return 'ds_err_ordre';
        for (let j = arrivee; j < depart; j = plus(j, 1)) if (prises.has(j)) return 'ds_err_occupe';
        if (nuitsEntre(arrivee, depart) < NUITS_MIN) return 'ds_err_min';
        return null;
    }

    // Clic sur un jour : premier clic = arrivée, second = départ. Un jour antérieur, ou
    // séparé de l'arrivée par des nuits prises, recommence une sélection.
    function choisir(choix, jour, prises, aujourdhui) {
        if (choix.arrivee && !choix.depart && jour > choix.arrivee) {
            const erreur = verifier(choix.arrivee, jour, prises, aujourdhui);
            if (!erreur) return { choix: { arrivee: choix.arrivee, depart: jour }, erreur: null };
            if (erreur !== 'ds_err_occupe') return { choix, erreur };
            if (prises.has(jour)) return { choix, erreur };
        }
        const erreur = verifier(jour, null, prises, aujourdhui);
        if (erreur !== 'ds_err_dates') return { choix, erreur };
        return { choix: { arrivee: jour, depart: null }, erreur: null };
    }

    if (typeof document === 'undefined') {
        racine.demandeSejour = { nuitsPrises, verifier, choisir, nuitsEntre };
        return;
    }

    document.addEventListener('DOMContentLoaded', () => {
        const form = document.getElementById('demande');
        const calendrier = racine.calendar;
        if (!form || !calendrier) return;

        const lang = racine.pageLang || 'fr';
        const dico = typeof dataTranslations !== 'undefined' ? dataTranslations : {};
        const t = (cle) => (dico[lang] || {})[cle] || (dico.fr || {})[cle] || '';
        const champ = (id) => document.getElementById(id);
        const resume = champ('ds_resume'), statut = champ('ds_statut'), bouton = champ('ds_envoyer');
        const lisible = (iso) => new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));
        const court = (iso) => iso.split('-').reverse().join('/');
        const aujourdhui = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());

        let choix = { arrivee: null, depart: null };
        let prises = new Set();
        let surlignage = null;

        champ('ds_arrivee').min = aujourdhui();
        champ('ds_depart').min = plus(aujourdhui(), NUITS_MIN);

        function afficher(erreur) {
            champ('ds_arrivee').value = choix.arrivee || '';
            champ('ds_depart').value = choix.depart || '';
            if (surlignage) surlignage.remove();
            surlignage = choix.arrivee ? calendrier.addEvent({
                start: choix.arrivee, end: plus(choix.depart || choix.arrivee, 1),
                allDay: true, display: 'background', classNames: ['ds-choix'],
            }) : null;
            resume.classList.toggle('ds-erreur', !!erreur);
            if (erreur) resume.textContent = t(erreur);
            else if (choix.depart) resume.textContent = `${lisible(choix.arrivee)} → ${lisible(choix.depart)} · ${nuitsEntre(choix.arrivee, choix.depart)} ${t('ds_nuits')}`;
            else if (choix.arrivee) resume.textContent = `${lisible(choix.arrivee)} · ${t('ds_choisir_depart')}`;
            else resume.textContent = t('ds_choisir_arrivee');
        }

        calendrier.on('dateClick', (info) => {
            const r = choisir(choix, info.dateStr, prises, aujourdhui());
            choix = r.choix;
            afficher(r.erreur);
        });

        ['ds_arrivee', 'ds_depart'].forEach((id) => champ(id).addEventListener('change', () => {
            choix = { arrivee: champ('ds_arrivee').value || null, depart: champ('ds_depart').value || null };
            const erreur = verifier(choix.arrivee, choix.depart, prises, aujourdhui());
            afficher(erreur === 'ds_err_dates' ? null : erreur);
            if (choix.arrivee) calendrier.gotoDate(choix.arrivee);
        }));

        // Calendrier illisible : la demande reste possible, nous vérifions les dates en répondant.
        Promise.resolve(racine.sejoursOccupes).then((sejours) => {
            if (sejours) prises = nuitsPrises(sejours);
            else champ('ds_panne').hidden = false;
        });

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            if (form.elements.website.value) return;
            const erreur = verifier(choix.arrivee, choix.depart, prises, aujourdhui());
            if (erreur) {
                afficher(erreur);
                resume.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
            const nuits = nuitsEntre(choix.arrivee, choix.depart);
            const donnees = new FormData(form);
            donnees.set('arrivee', court(choix.arrivee));
            donnees.set('depart', court(choix.depart));
            donnees.set('nuits', nuits);
            donnees.set('langue', lang);
            donnees.set('_subject', `Demande de séjour : ${court(choix.arrivee)} → ${court(choix.depart)} (${nuits} nuits, ${donnees.get('personnes')} pers.)`);

            bouton.disabled = true;
            statut.textContent = t('ds_envoi');
            fetch(form.action, { method: 'POST', body: donnees, headers: { Accept: 'application/json' } })
                .then((r) => {
                    if (!r.ok) throw new Error('HTTP ' + r.status);
                    statut.textContent = t('ds_succes');
                    // merci.html n'existe qu'à la racine
                    setTimeout(() => { location.href = '/merci.html'; }, 1000);
                })
                .catch((err) => {
                    console.error(err);
                    statut.textContent = t('ds_echec');
                    bouton.disabled = false;
                });
        });

        afficher(null);
    });
})(typeof window !== 'undefined' ? window : globalThis);
