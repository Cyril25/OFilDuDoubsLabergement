import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import worker, { WORKFLOWS, lancer } from './cron-github-worker.js';

const env = { GITHUB_TOKEN: 'jeton-test' };
const a = (h) => ({ scheduledTime: Date.parse(`2026-12-04T${h}:00Z`) });
function simuler(reponses) {
    const appels = [];
    globalThis.fetch = async (url, o) => {
        appels.push({ url, o });
        const r = reponses[Math.min(appels.length - 1, reponses.length - 1)];
        if (r instanceof Error) throw r;
        return { ok: r < 300, status: r };
    };
    return appels;
}

test('chaque minute du cron lance son workflow, qui existe et accepte le lancement manuel', async () => {
    for (const [m, w] of Object.entries(WORKFLOWS)) {
        const appels = simuler([204]);
        await worker.scheduled(a('00:' + m.padStart(2, '0')), env);
        assert.equal(appels.length, 1);
        assert.match(appels[0].url, new RegExp(`/workflows/${w}/dispatches$`));
        assert.deepEqual(JSON.parse(appels[0].o.body), { ref: 'main' });
        const yml = new URL(`../.github/workflows/${w}`, import.meta.url);
        assert.ok(existsSync(yml));
        assert.match(readFileSync(yml, 'utf8'), /workflow_dispatch/);
    }
});
test('les minutes du toml sont celles du worker', () => {
    const toml = readFileSync(new URL('./wrangler.cron-github.toml', import.meta.url), 'utf8');
    assert.deepEqual(toml.match(/crons = \["([\d,]+) 0 /)[1].split(','), Object.keys(WORKFLOWS));
});
test('une panne passagère est réessayée', async () => {
    const appels = simuler([new Error('réseau'), 503, 204]);
    await lancer('agenda.yml', env, { attente: 0 });
    assert.equal(appels.length, 3);
});
test('un jeton refusé échoue tout de suite, sans jamais citer le jeton', async () => {
    const appels = simuler([401]);
    await assert.rejects(lancer('agenda.yml', env, { attente: 0 }), (e) => /401/.test(e.message) && !e.message.includes('jeton-test'));
    assert.equal(appels.length, 1);
});
test('sans secret, aucun appel', async () => {
    const appels = simuler([204]);
    await assert.rejects(worker.scheduled(a('00:05'), {}), /GITHUB_TOKEN/);
    assert.equal(appels.length, 0);
});
