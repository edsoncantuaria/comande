import type { Db } from "./database.js";
import { nowIso, transaction } from "./database.js";
import { hashPassword, makeTableCode } from "../lib/auth.js";
import type { AppConfig } from "../config.js";

export function seedExampleMenu(db: Db, establishmentId: number): void {
  const existing = db
    .prepare("SELECT COUNT(*) as n FROM categories WHERE establishment_id = ?")
    .get(establishmentId) as { n: number };
  if (existing.n > 0) return;

  const now = nowIso();
  const insertCat = db.prepare(
    "INSERT INTO categories (establishment_id, name, position) VALUES (?, ?, ?)",
  );
  const insertItem = db.prepare(
    `INSERT INTO menu_items (establishment_id, category_id, name, description, price_cents, photo_path, tags_json, available, position)
     VALUES (?, ?, ?, ?, ?, NULL, ?, 1, ?)`,
  );
  const insertGroup = db.prepare(
    `INSERT INTO option_groups (item_id, name, kind, min_choices, max_choices, position) VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertOption = db.prepare(
    `INSERT INTO options (group_id, name, price_cents, position) VALUES (?, ?, ?, ?)`,
  );

  transaction(db, () => {
    const catLanches = Number(insertCat.run(establishmentId, "Lanches", 0).lastInsertRowid);
    const catPorcoes = Number(insertCat.run(establishmentId, "Porções", 1).lastInsertRowid);
    const catBebidas = Number(insertCat.run(establishmentId, "Bebidas", 2).lastInsertRowid);
    const catDoces = Number(insertCat.run(establishmentId, "Doces", 3).lastInsertRowid);

    const picanha = Number(
      insertItem.run(
        establishmentId,
        catLanches,
        "Pão com picanha",
        "Pão francês crocante, picanha fatiada, vinagrete da casa e maionese de alho.",
        2890,
        JSON.stringify([]),
        0,
      ).lastInsertRowid,
    );
    const gPao = Number(insertGroup.run(picanha, "Pão", "unica", 1, 1, 0).lastInsertRowid);
    insertOption.run(gPao, "Francês", 0, 0);
    insertOption.run(gPao, "Pão de leite", 200, 1);
    const gAdicionais = Number(
      insertGroup.run(picanha, "Adicionais", "multipla", 0, 3, 1).lastInsertRowid,
    );
    insertOption.run(gAdicionais, "Queijo prato", 400, 0);
    insertOption.run(gAdicionais, "Bacon", 500, 1);
    insertOption.run(gAdicionais, "Ovo", 250, 2);

    insertItem.run(
      establishmentId,
      catLanches,
      "Veggie da horta",
      "Hambúrguer de grão-de-bico, folhas, tomate e molho de ervas.",
      2490,
      JSON.stringify(["vegetariano"]),
      1,
    );

    const frango = Number(
      insertItem.run(
        establishmentId,
        catLanches,
        "Frango grelhado",
        "Peito de frango grelhado, queijo, alface e tomate no pão de leite.",
        2290,
        JSON.stringify([]),
        2,
      ).lastInsertRowid,
    );
    const gMolho = Number(insertGroup.run(frango, "Molho", "unica", 1, 1, 0).lastInsertRowid);
    insertOption.run(gMolho, "Maionese da casa", 0, 0);
    insertOption.run(gMolho, "Mostarda e mel", 0, 1);
    insertOption.run(gMolho, "Picante", 0, 2);

    insertItem.run(
      establishmentId,
      catPorcoes,
      "Batata rústica",
      "Batatas com casca, páprica doce e alecrim. Serve 2 pessoas.",
      1890,
      JSON.stringify(["vegano", "sem_gluten"]),
      0,
    );
    insertItem.run(
      establishmentId,
      catPorcoes,
      "Mandioca frita",
      "Mandioca crocante com sal de ervas.",
      1690,
      JSON.stringify(["vegano", "sem_gluten"]),
      1,
    );

    const suco = Number(
      insertItem.run(
        establishmentId,
        catBebidas,
        "Suco do dia",
        "Feito na hora. Pergunte o sabor.",
        900,
        JSON.stringify(["vegano", "sem_gluten"]),
        0,
      ).lastInsertRowid,
    );
    const gTamanho = Number(insertGroup.run(suco, "Tamanho", "unica", 1, 1, 0).lastInsertRowid);
    insertOption.run(gTamanho, "300 ml", 0, 0);
    insertOption.run(gTamanho, "500 ml", 400, 1);

    insertItem.run(
      establishmentId,
      catBebidas,
      "Água com gás",
      "Garrafa 310 ml.",
      600,
      JSON.stringify(["vegano", "sem_gluten"]),
      1,
    );
    insertItem.run(
      establishmentId,
      catBebidas,
      "Café coado",
      "Coado na hora, xícara 150 ml.",
      700,
      JSON.stringify(["vegano", "sem_gluten"]),
      2,
    );

    insertItem.run(
      establishmentId,
      catDoces,
      "Pudim de leite",
      "Fatia generosa com calda de caramelo.",
      1200,
      JSON.stringify(["vegetariano", "sem_gluten"]),
      0,
    );
    insertItem.run(
      establishmentId,
      catDoces,
      "Brownie",
      "Chocolate meio amargo, crosta fina.",
      1100,
      JSON.stringify(["vegetariano"]),
      1,
    );

    void now;
  });
}

export function seedDemo(db: Db, _config: AppConfig): void {
  // Support both old and new demo credentials for migration
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get("demo@azrik.local") as
    | { id: number }
    | undefined;
  if (existing) return;

  const now = nowIso();
  transaction(db, () => {
    const userId = Number(
      db
        .prepare("INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)")
        .run("Dona Lúcia", "demo@azrik.local", hashPassword("azrik123"), now).lastInsertRowid,
    );
    const slug = "cantina-do-largo";
    const finalSlug = db.prepare("SELECT id FROM establishments WHERE slug = ?").get(slug)
      ? `${slug}-demo`
      : slug;
    const estId = Number(
      db
        .prepare(
          `INSERT INTO establishments (owner_user_id, name, slug, city, whatsapp, is_open, service_fee_percent, kds_attention_min, kds_late_min, created_at)
         VALUES (?, ?, ?, ?, ?, 1, 10, 10, 20, ?)`,
        )
        .run(userId, "Cantina do Largo", finalSlug, "São Paulo", "11999990000", now)
        .lastInsertRowid,
    );

    const insertTable = db.prepare(
      "INSERT INTO tables (establishment_id, name, code, active, created_at) VALUES (?, ?, ?, 1, ?)",
    );
    for (let i = 1; i <= 8; i++) {
      insertTable.run(estId, `Mesa ${String(i).padStart(2, "0")}`, makeTableCode(), now);
    }
    seedExampleMenu(db, estId);
  });
}
