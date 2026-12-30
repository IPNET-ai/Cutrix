import { expect, test } from "@playwright/test";

test("parcours complet dans le navigateur", async ({ page }) => {
  // Protected pages and PDFs require a session.
  await page.goto("/produits");
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.request.get("/factures-pdf/1")).status()).toBe(401);

  const login = async (password: string) => {
    await page.getByLabel("Adresse e-mail").fill("e2e@cutrix.local");
    await page.getByLabel("Mot de passe").fill(password);
    await page.getByRole("button", { name: "Se connecter" }).click();
  };
  await login("mauvais-mot-de-passe");
  await expect(page.getByText("E-mail ou mot de passe incorrect.")).toBeVisible();
  await login("e2e-mot-de-passe-local");
  await expect(page.getByRole("heading", { name: "Tableau de bord" })).toBeVisible();

  const save = () => page.getByRole("button", { name: "Enregistrer", exact: true }).click();

  await page.goto("/produits/nouveau");
  await page.getByLabel("Référence").fill("ART-001");
  await page.getByLabel("Désignation").fill("Article étiqueté");
  await page.getByLabel("Prix d’achat HT").fill("10");
  await page.getByLabel("Prix de vente HT").fill("25,50");
  await save();
  await expect(page).toHaveURL(/\/produits$/);

  for (const [path, name] of [["fournisseurs", "Fournisseur Atlas"], ["clients", "Société Éléonore"]]) {
    await page.goto(`/${path}/nouveau`);
    await page.getByLabel("Nom / raison sociale").fill(name);
    await save();
    await expect(page.getByRole("link", { name })).toBeVisible();
  }

  const document = async (path: string, party: string, label: string, quantity: string) => {
    await page.goto(`/${path}/nouveau`);
    await page.getByLabel(party).selectOption({ index: 1 });
    await page.getByLabel(label).selectOption({ index: 1 });
    await page.getByLabel("Quantité ligne 1").fill(quantity);
    await page.getByRole("button", { name: "Enregistrer le brouillon" }).click();
    await expect(page).toHaveURL(new RegExp(`/${path}/\\d+$`));
  };

  await document("achats", "Fournisseur", "Produit ligne 1", "100");
  await page.getByRole("button", { name: "Réceptionner la marchandise" }).click();
  await expect(page.getByText("Réceptionné", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Enregistrer le règlement" }).click();
  await expect(page.getByText("reste 0,00")).toBeVisible();

  // Selling more than the stock shows an error and keeps the draft.
  await document("ventes", "Client", "Produit ligne 1", "500");
  await page.getByRole("button", { name: "Valider la livraison" }).click();
  await expect(page.getByText("Stock insuffisant")).toBeVisible();

  await document("ventes", "Client", "Produit ligne 1", "40");
  await page.getByRole("button", { name: "Valider la livraison" }).click();
  await page.getByRole("button", { name: "Émettre la facture" }).click();
  await expect(page).toHaveURL(/\/factures\/\d+$/);
  await expect(page.getByRole("heading", { name: /FAC-\d{4}-00001/ })).toBeVisible();

  const pdf = await page.request.get(`/factures-pdf/${page.url().split("/").pop()}`);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");

  await page.getByRole("button", { name: "Enregistrer le règlement" }).click();
  await expect(page.getByText("Réglée", { exact: true })).toBeVisible();

  await page.goto("/stock");
  await expect(page.getByRole("cell", { name: "60 unité" })).toBeVisible();

  await page.goto("/parametres");
  await page.getByLabel("Nom de l’application").fill("Mon ERP");
  await save();
  await expect(page.locator("aside").getByText("Mon ERP")).toBeVisible();

  // Mobile: no sideways page scroll, menu opens.
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/", "/produits", "/ventes/nouveau", "/factures"]) {
    await page.goto(path);
    expect(await page.evaluate("document.documentElement.scrollWidth - window.innerWidth")).toBeLessThanOrEqual(0);
  }
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Clients" }).click();
  await expect(page.getByRole("heading", { name: "Clients" })).toBeVisible();

  await page.getByRole("button", { name: "Déconnexion" }).click();
  await expect(page).toHaveURL(/\/login$/);
});
