# CasaSim

CasaSim simule un achat et une revente d’actions cotées à la Bourse de Casablanca. Il détaille le coût d’achat, le produit de la vente et le résultat net en dirhams, avec un barème de frais modifiable.

## Essayer une simulation

1. Saisissez le prix d’achat et le nombre d’actions, ou indiquez un budget pour calculer la quantité maximale, frais compris.
2. Renseignez le prix de vente ou la variation attendue. Le simulateur calcule l’autre valeur.
3. Si nécessaire, ajoutez des dividendes et une durée de détention. Ouvrez **Barème** pour modifier les frais et les paramètres fiscaux du scénario.
4. Comparez le détail de l’achat, de la vente et du résultat net.

Le formulaire et le barème sont enregistrés localement dans le navigateur. Le simulateur ne transmet aucun ordre. Le barème préchargé vient de l’exemple Attijariwafa bank / Wafa Bourse fourni avec le projet. Il sert à la simulation et peut différer des conditions en vigueur.

## Lancer le projet

Avec Node.js et npm, depuis la racine du dépôt :

```bash
npm ci
npm run dev
```

Ouvrez l’adresse affichée par Vite.

## Code et tests

- [src/App.jsx](src/App.jsx) contient l’interface, les réglages et le détail du résultat.
- [src/lib/calculations.js](src/lib/calculations.js) regroupe le barème par défaut et les calculs.
- [tests/calculations.test.js](tests/calculations.test.js) couvre notamment le budget maximal, la TVA sur les commissions, les dividendes et les droits de garde.

```bash
npm test
npm run build
```

Vite génère le site statique dans `dist/`.
