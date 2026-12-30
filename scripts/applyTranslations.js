document.addEventListener("DOMContentLoaded", function () {
    // Mode "statique" : pages pré-générées par langue (SEO multilingue).
    // Le texte est déjà dans le HTML → on ne (re)traduit pas en JS, et le
    // sélecteur de langue est composé de vrais liens (pas de hijack JS).
    const staticMode = document.documentElement.hasAttribute('data-i18n-static');
    const lang = staticMode
        ? (document.documentElement.getAttribute('lang') || 'fr')
        : (localStorage.getItem('language') || 'fr');

    // En mode statique, on mémorise la langue pour les pages dynamiques (agenda, dispo)
    if (staticMode) { try { localStorage.setItem('language', lang); } catch (e) {} }

    // 0. MISE À JOUR DE L'ANNÉE DU COPYRIGHT
    document.querySelectorAll('.copyright-year').forEach(el => {
        el.textContent = new Date().getFullYear();
    });

    // 0bis. NOTE AIRBNB, sous le badge Booking du pied de page (toutes les pages, 7 langues).
    // À METTRE À JOUR À LA MAIN depuis l'annonce : Airbnb n'offre pas d'API publique pour ça.
    // Si la note change, corriger aussi airbnb_details (dispo.html et dispo-translations.js).
    const AIRBNB = { note: 5.0, avis: 39, superhote: true, coupDeCoeur: true };   // statuts réévalués par Airbnb : passer à false si perdus
    const airbnbTextes = {
        fr: ["Note de nos voyageurs sur Airbnb", "avis", "Voir les avis", "Superhôte", "Coup de cœur voyageurs"],
        en: ["Our guests' rating on Airbnb", "reviews", "Read the reviews", "Superhost", "Guest Favourite"],
        de: ["Bewertung unserer Gäste auf Airbnb", "Bewertungen", "Bewertungen lesen", "Superhost", "Gäste-Favorit"],
        nl: ["Beoordeling van onze gasten op Airbnb", "beoordelingen", "Beoordelingen lezen", "Superhost", "Favoriet van gasten"],
        es: ["Valoración de nuestros huéspedes en Airbnb", "reseñas", "Ver las reseñas", "Superanfitrión", "Recomendación del viajero"],
        it: ["Valutazione dei nostri ospiti su Airbnb", "recensioni", "Leggi le recensioni", "Superhost", "Amato dagli ospiti"],
        pt: ["Classificação dos nossos hóspedes no Airbnb", "avaliações", "Ver as avaliações", "Superhost", "Favorito dos hóspedes"]
    };
    const badgeBooking = document.querySelector('.footer-col img[src*="traveller-review-awards"]');
    if (badgeBooking) {
        const t = airbnbTextes[lang] || airbnbTextes.fr;
        const note = AIRBNB.note.toFixed(1).replace('.', lang === 'en' ? '.' : ',');
        const statuts = [AIRBNB.superhote && t[3], AIRBNB.coupDeCoeur && t[4]].filter(Boolean).join(' · ');
        badgeBooking.insertAdjacentHTML('afterend',
            '<a class="airbnb-note" href="https://www.airbnb.fr/rooms/1160174173295911644" target="_blank" rel="noopener noreferrer">' +
            '<span class="airbnb-note-titre">' + t[0] + '</span>' +
            '<span class="airbnb-note-chiffre">' + note + '<small> / 5</small></span>' +
            (statuts ? '<span class="airbnb-note-statuts">' + statuts + '</span>' : '') +
            '<span class="airbnb-note-bas">' + AIRBNB.avis + ' ' + t[1] + ' · <u>' + t[2] + '</u></span></a>');
    }

    // 1. MISE À JOUR VISUELLE DU DRAPEAU ACTUEL (chemin absolu en mode statique pour fonctionner depuis /xx/)
    const currentFlagIcon = document.getElementById("current-flag-icon");
    if (currentFlagIcon) {
        currentFlagIcon.src = (staticMode ? '/images/' : 'images/') + lang + '.png';
        currentFlagIcon.alt = lang;
    }

    // 2. GESTION DU MENU BURGER
    const menuToggle = document.querySelector(".menu-toggle");
    const menuItemsContainer = document.querySelector("#menu-items");

    if (menuToggle && menuItemsContainer) {
        const newToggle = menuToggle.cloneNode(true);
        menuToggle.parentNode.replaceChild(newToggle, menuToggle);

        newToggle.addEventListener("click", function () {
            const open = menuItemsContainer.classList.toggle("active");
            document.body.classList.toggle("menu-open", open);
        });
    }

    // 2bis. SOUS-MENUS DÉROULANTS (accordéon sur mobile, survol géré en CSS sur desktop)
    document.querySelectorAll("#menu-items .sub-toggle").forEach(function (t) {
        t.addEventListener("click", function (e) {
            const burger = document.querySelector(".menu-toggle");
            const isMobile = burger && getComputedStyle(burger).display !== "none";
            if (isMobile) {
                e.preventDefault();
                this.parentNode.classList.toggle("open");
            } else if (this.getAttribute("href") === "#") {
                e.preventDefault();
            }
        });
    });

    // 3. GESTION DU MENU DÉROULANT LANGUES
    if (!staticMode) {
        // Pages dynamiques (agenda, dispo) : bascule par JS + rechargement.
        document.querySelectorAll("a[data-lang]").forEach(link => {
            link.addEventListener("click", function (event) {
                event.preventDefault();
                localStorage.setItem("language", this.getAttribute("data-lang"));
                location.reload();
            });
        });
    }
    // En mode statique : liens réels générés au build, on laisse la navigation se faire.

    // 4. APPLIQUER LES TRADUCTIONS (uniquement hors mode statique : sinon le texte est déjà rendu)
    if (!staticMode) {
        if (typeof dataTranslations !== 'undefined') {
            applyTranslations(lang, dataTranslations[lang]);
        } else {
            applyTranslations(lang, null);
        }
    }
});

function applyTranslations(lang, pageTranslations) {
    // A. Traduction du Menu (mapping par lien : robuste quel que soit le nombre/ordre d'items)
    if (typeof menuTranslations !== 'undefined' && menuTranslations[lang]) {
        const menuTranslation = menuTranslations[lang];
        const hrefKeyMap = {
            '': 'accueil',            // lien "/" ou "/xx/" (URL canonique de l'accueil)
            'index.html': 'accueil',
            'logement.html': 'logement',
            'equipements.html': 'equipements',
            'dispo.html': 'dispo',
            'activites.html': 'activites',
            'commerces.html': 'commerces',
            'ou-manger.html': 'oumanger',
            'agenda.html': 'agenda',
            'contact.html': 'contact',
            'situation.html': 'situation', 'faq.html': 'faq',
            'ete.html': 'ete',
            'hiver.html': 'hiver',
            'terroir.html': 'terroir'
        };
        document.querySelectorAll("#menu-items li a").forEach(link => {
            const file = (link.getAttribute('href') || '').split('/').pop();
            const key = hrefKeyMap[file];
            if (key && menuTranslation[key]) {
                link.textContent = menuTranslation[key];
            }
        });
        // Libellés de groupe (toggles déroulants sans page propre, ex. « Autour de vous »)
        document.querySelectorAll("#menu-items [data-mkey]").forEach(el => {
            const k = el.getAttribute('data-mkey');
            if (menuTranslation[k]) el.textContent = menuTranslation[k];
        });
    }

    // B. Traduction du contenu par ID (Texte standard)
    if (pageTranslations) {
        Object.keys(pageTranslations).forEach(id => {
            // On ignore les clés spéciales qui servent aux classes (voir section C)
            if (['btn_website', 'btn_maps', 'info_min', 'info_km'].includes(id)) return;
            // Clé « .classe » : tous les éléments de la classe (même règle que build-i18n.js)
            if (id.startsWith('.')) {
                document.querySelectorAll(id).forEach(el => { el.innerHTML = pageTranslations[id]; });
                return;
            }

            const element = document.getElementById(id);
            if (element) {
                if (element.tagName === "INPUT" || element.tagName === "TEXTAREA") {
                    element.placeholder = pageTranslations[id];
                } else {
                    element.innerHTML = pageTranslations[id];
                }
            }
        });

        // C. TRADUCTION DES CLASSES (Pour les éléments répétés comme les boutons)
        
        // 1. Boutons "Site officiel"
        if (pageTranslations.btn_website) {
            document.querySelectorAll('.lbl-website').forEach(el => {
                el.textContent = pageTranslations.btn_website;
            });
        }

        // 2. Boutons "Y aller" (Maps)
        if (pageTranslations.btn_maps) {
            document.querySelectorAll('.lbl-maps').forEach(el => {
                el.textContent = pageTranslations.btn_maps;
            });
        }

        // 2bis. Boutons "Horaires & avis sur Google" (page commerces)
        if (pageTranslations.btn_hours) {
            document.querySelectorAll('.lbl-hours').forEach(el => {
                el.textContent = pageTranslations.btn_hours;
            });
        }

        // 3. Badges de transport (Remplacement intelligent du texte "min")
        if (pageTranslations.info_min) {
            document.querySelectorAll('.t-badge').forEach(badge => {
                // On remplace " min" par la version traduite (ex: " Min.") en gardant l'icône
                // On utilise innerHTML pour ne pas supprimer la balise <i>
                if (badge.innerHTML.includes(' min')) {
                    badge.innerHTML = badge.innerHTML.replace(' min', ' ' + pageTranslations.info_min);
                }
            });
        }
    }
}