/**
 * Worker `cron-github` : lance chaque nuit les workflows GitHub du site à heure fixe.
 *
 * Le déclencheur `schedule` de GitHub a pris jusqu'à 21 h de retard (décembre 2026). Les
 * `schedule` des workflows restent en place : c'est le secours si le jeton expire.
 *
 * Secret Cloudflare : GITHUB_TOKEN, jeton « fine-grained » limité à ce dépôt, permission
 * Actions en lecture et écriture. Aucune route publique : seul le cron l'appelle.
 */
const REPO = 'Cyril25/OFilDuDoubsLabergement';

// Minute du cron (heure UTC : 0 h) → workflow. Décalés pour que leurs commits ne se croisent pas.
export const WORKFLOWS = { 5: 'agenda.yml', 15: 'poi.yml', 25: 'rando.yml' };

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export async function lancer(workflow, env, { essais = 3, attente = 5000 } = {}) {
    let erreur;
    for (let i = 1; i <= essais; i++) {
        try {
            const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${workflow}/dispatches`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
                    Accept: 'application/vnd.github+json',
                    'Content-Type': 'application/json',
                    'User-Agent': 'cron-github-worker',
                },
                body: JSON.stringify({ ref: 'main' }),
            });
            if (r.ok) return;
            erreur = new Error(`${workflow} : HTTP ${r.status}`);
            // Jeton refusé ou workflow introuvable : réessayer n'y changerait rien
            if (r.status >= 400 && r.status < 500 && r.status !== 429) break;
        } catch (e) {
            erreur = e;
        }
        if (i < essais) await pause(attente);
    }
    throw erreur;
}

export default {
    async scheduled(controller, env) {
        const workflow = WORKFLOWS[new Date(controller.scheduledTime).getUTCMinutes()];
        if (!workflow) throw new Error('Horaire de cron sans workflow associé');
        if (!env.GITHUB_TOKEN) throw new Error('Secret GITHUB_TOKEN absent');
        await lancer(workflow, env);
        console.log(`Workflow lancé : ${workflow}`);
    },
};
