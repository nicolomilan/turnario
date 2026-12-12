// Collaudo di Turnario: prova il sito vero come lo usano le persone
const { defineConfig, devices } = require('@playwright/test');
module.exports = defineConfig({
  testDir: './tests',
  timeout: 90_000,
  // si ferma da solo prima del limite di GitHub, così l'esito viene sempre scritto
  globalTimeout: 45 * 60_000,
  retries: 1,
  workers: 3,
  reporter: [['list'], ['json', { outputFile: 'results.json' }]],
  use: { baseURL: process.env.SITE || 'https://nicolomilan.github.io/turnario/', trace: 'retain-on-failure', screenshot: 'only-on-failure', locale: 'it-IT', timezoneId: 'Europe/Rome',
    // il service worker del sito nasconde le richieste al robot: va bloccato, altrimenti le finte risposte non funzionano
    serviceWorkers: 'block' },
  projects: [
    { name: 'iPhone (Safari)', use: { ...devices['iPhone 13'], colorScheme: 'dark' } },
    { name: 'Computer (Chrome)', use: { ...devices['Desktop Chrome'] }, testIgnore: /pulsanti|diag/ },
  ],
});
