# Cutrix ERP — périmètre et état

Aucun document de spécification antérieur n’était disponible au démarrage (30/12/2026).
Ce fichier reprend les exigences données ce jour-là. **Le découpage en 12 modules et les
règles de gestion ci-dessous sont une proposition, à valider.**

## Modules

| # | Module | État |
|---|---|---|
| 1 | Tableau de bord | MVP |
| 2 | Produits | MVP |
| 3 | Clients | MVP |
| 4 | Fournisseurs | MVP |
| 5 | Achats (commande, réception, règlement) | MVP |
| 6 | Ventes (commande, livraison) | MVP |
| 7 | Stock (mouvements, coût moyen, inventaire) | MVP |
| 8 | Facturation (PDF, avoirs, règlements) | MVP |
| 9 | Comptabilité (plan comptable, écritures, TVA) | À faire |
| 10 | Importations (frais d’approche, devises, douane) | À faire |
| 11 | Production (nomenclatures, lots, cartons, codes-barres) | À faire |
| 12 | GED (numérisation, OCR, archivage cloud) | À faire |

Transversal : authentification (fait), paramètres société et nom de l’application (fait),
interface responsive (fait).

## Règles retenues (à confirmer)

- Devise MAD et TVA 20 % par défaut, modifiables dans Paramètres.
- Stock valorisé au coût moyen pondéré ; jamais négatif.
- Numérotation continue par année : ACH, VTE, FAC, AVR.
- Une facture émise n’est jamais modifiée ni supprimée : elle s’annule par un avoir total.
- Échéance des factures à 30 jours.

## Limites du MVP

- Réception, livraison et facturation totales uniquement (pas de partiel).
- Pas de modification d’un brouillon : l’annuler et le recréer.
- Pas de retour fournisseur, ni d’avoir sur une facture déjà réglée.
- Pas de PDF pour les bons de commande et de livraison.

## Informations nécessaires pour la suite

- Comptabilité : pays et référentiel comptable.
- Importations : devises utilisées et répartition des frais.
- Production : activité, nomenclatures, format des codes-barres.
- GED : fournisseur de stockage cloud et service OCR.
