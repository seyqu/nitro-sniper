# Axiom Rug Surfer

Bot de trading quantitatif sur Solana pour surfer les pré-pumps des rugueurs Axiom tout en contrôlant le risque.

## Fonctionnalités
- Surveillance temps réel des tokens via Axiom et WebSockets RPC.
- Analyse des métriques de risque (liquidité, volumes, activité des wallets rugueurs).
- Modèle logistique pour estimer p_rug(t) configurable.
- Entrées/sorties automatiques ou semi-auto avec notifications Telegram.
- Exécution des swaps via Jupiter pour la meilleure liquidité/prix.
- Journalisation détaillée des trades en CSV pour recalibrage quantitatif.

## Installation
1. Copier `src/config/config.example.json` vers `config.json` et renseigner les valeurs (RPC premium, clés, Telegram, seuils de risque).
2. Installer les dépendances (Node 18+ recommandé) :
   ```bash
   npm install
   ```
3. Lancer le bot :
   ```bash
   npm start
   ```

## Configuration
- `paperTrading` : si `true`, aucune transaction réelle n'est envoyée, mais la logique est exécutée pour tester.
- `autoTrading` : si `false`, le bot envoie des signaux Telegram avec validation manuelle possible.
- `riskCoefficients` : coefficients du modèle logistique du risque de rug, modifiables sans changer le code.
- `ruggers` : liste des wallets à surveiller en priorité.

## Architecture
- `config/` : chargement et validation de la configuration.
- `integrations/` : clients Solana, Jupiter, Axiom, Telegram.
- `core/` : moteurs de features, risque, gestion de positions, exécution des trades, logs.
- `utils/` : types globaux, helpers math et logger.
- `index.ts` : point d'entrée, boucle principale.

## Modes & sécurité
- Limites de pertes journalières (`maxDailyLossPercent`) pour couper les entrées en drawdown.
- Gestion du momentum et du risque de rug pour déclencher des sorties (TP, RUG_RISK, MOMENTUM).

## Calibration quant
Les trades fermés sont enregistrés dans `trades_log.csv` avec les features d'entrée/sortie. Exportez ce fichier pour recalibrer les coefficients du `riskEngine` offline (logistique, gradient boosting, etc.), puis rechargez de nouveaux coefficients via `config.json`.
