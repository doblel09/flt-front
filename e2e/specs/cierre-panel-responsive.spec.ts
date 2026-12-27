import { expect, test } from "../fixtures";

// 026.5: el panel se adapta. Corre con las órdenes, facturas y productos que dejaron los cierres anteriores
// (cierre-equipos-*, cierre-catalogo-*) y antes de los que desactivan al técnico (cierre-usuarios).
// Los anchos: celular 360 px, tableta 768 px, computadora 1280 px.
const PHONE = { width: 360, height: 740 };
const TABLET = { width: 768, height: 1024 };
const DESKTOP = { width: 1280, height: 900 };

const ADMIN_AREAS = ["Órdenes", "Agenda", "Disponibilidad", "Facturas", "Catálogo", "Puntos de recogida", "Ajustes", "Intercomunicación", "Electrónicos"];

// Todas las rutas del panel que no necesitan un registro (las de detalle se abren desde su lista, más abajo).
const ROUTES = [
  "/panel",
  "/panel/ordenes",
  "/panel/agenda",
  "/panel/facturas",
  "/panel/facturas/nueva",
  "/panel/catalogo",
  "/panel/catalogo/nuevo",
  "/panel/electronicos",
  "/panel/intercomunicacion",
  "/panel/puntos-recogida",
  "/panel/disponibilidad",
  "/panel/ajustes",
  "/panel/correos-no-enviados",
];

test.describe("RSP-01: la navegación se adapta", () => {
  test("en celular las áreas están en un menú que se abre y marca el área actual; el administrador ve todas", async ({ signInAs, panelPage, ordersPanelPage: orders }) => {
    await signInAs("administrator");
    await expect(panelPage.menu.openButton).toBeVisible();
    await expect(panelPage.menu.sidebar).toHaveCount(0);
    await expect(panelPage.menu.menu).toHaveCount(0);

    await panelPage.menu.open();
    expect(await panelPage.areaNames()).toEqual(expect.arrayContaining(ADMIN_AREAS));
    await expect(panelPage.user).toBeVisible();
    await expect(panelPage.signOut).toBeVisible();

    await orders.menuEntry.click();
    await expect(orders.filter("all")).toBeVisible();
    await expect(panelPage.menu.menu).toHaveCount(0);
    await panelPage.menu.open();
    await expect(panelPage.menu.current()).toHaveText("Órdenes");
    await panelPage.menu.close();
  });

  // El menú del vendedor lo comprueba permisos.spec.ts (corre antes de que cierre-contrasena le cambie la contraseña).
  test("el técnico ve en el menú solo las áreas de su rol", async ({ signInAs, panelPage }) => {
    await signInAs("technician");
    const technician = await panelPage.areaNames();
    expect(technician).toContain("Intercomunicación");
    expect(technician).toContain("Ajustes");
    expect(technician).not.toContain("Electrónicos");
    expect(technician).not.toContain("Puntos de recogida");
  });

  test.describe("en computadora", () => {
    test.use({ isMobile: false, hasTouch: false, viewport: DESKTOP });

    test("hay una barra lateral fija con el usuario y «Salir», sin botón de menú, y marca el área actual", async ({ signInAs, panelPage, ordersPanelPage: orders }) => {
      await signInAs("administrator");
      await expect(panelPage.menu.sidebar).toBeVisible();
      await expect(panelPage.menu.openButton).toHaveCount(0);
      expect(await panelPage.areaNames()).toEqual(expect.arrayContaining(ADMIN_AREAS));
      await expect(panelPage.user).toBeVisible();
      await expect(panelPage.signOut).toBeVisible();

      await orders.menuEntry.click();
      await expect(orders.filter("all")).toBeVisible();
      await expect(panelPage.menu.current()).toHaveText("Órdenes");
      expect(await panelPage.overflowsHorizontally()).toBe(false);
    });

    test("el menú abierto en celular se cierra al ensanchar la pantalla", async ({ signInAs, panelPage }) => {
      await signInAs("administrator");
      await panelPage.resize(PHONE.width, PHONE.height);
      await panelPage.menu.open();
      await panelPage.resize(DESKTOP.width, DESKTOP.height);
      await expect(panelPage.menu.menu).toHaveCount(0);
      await expect(panelPage.menu.sidebar).toBeVisible();
    });
  });
});

test.describe("RSP-02: nada se sale de la pantalla", () => {
  for (const [name, size] of [["360 px", PHONE], ["768 px", TABLET], ["1280 px", DESKTOP]] as const) {
    test(`ninguna pantalla del panel tiene desplazamiento horizontal a ${name}`, async ({ signInAs, panelPage, ordersPanelPage: orders, catalogPanel, invoicesPage: invoices }) => {
      await signInAs("administrator");
      await panelPage.resize(size.width, size.height);

      for (const path of ROUTES) {
        await panelPage.visit(path);
        expect(await panelPage.overflowsHorizontally(), `desborde horizontal en ${path} a ${name}`).toBe(false);
      }

      // Los detalles se abren desde su lista.
      await panelPage.visit("/panel/ordenes");
      const [first] = await orders.listedOrders();
      expect(first, "hace falta al menos una orden").toBeDefined();
      await orders.row(first.id).click();
      await panelPage.expectContentReady();
      expect(await panelPage.overflowsHorizontally(), `desborde horizontal en el detalle de la orden a ${name}`).toBe(false);

      await panelPage.visit("/panel/facturas");
      await invoices.openFirst();
      await panelPage.expectContentReady();
      expect(await panelPage.overflowsHorizontally(), `desborde horizontal en el detalle de la factura a ${name}`).toBe(false);

      await panelPage.visit("/panel/catalogo");
      await catalogPanel.openFirstProduct();
      await panelPage.expectContentReady();
      expect(await panelPage.overflowsHorizontally(), `desborde horizontal al editar el producto a ${name}`).toBe(false);
    });
  }
});

test.describe("RSP-03: las listas se adaptan", () => {
  test("las órdenes son tarjetas en celular y tabla en pantalla ancha, con los mismos datos", async ({ signInAs, panelPage, ordersPanelPage: orders }) => {
    await signInAs("administrator");
    await panelPage.resize(PHONE.width, PHONE.height);
    await panelPage.visit("/panel/ordenes");
    await expect(orders.cards()).toBeVisible();
    await expect(orders.table()).toHaveCount(0);
    const asCards = await orders.listedOrders();
    expect(asCards.length).toBeGreaterThan(0);

    await panelPage.resize(TABLET.width, TABLET.height);
    await expect(orders.table()).toBeVisible();
    await expect(orders.cards()).toHaveCount(0);
    await expect(orders.rows()).toHaveCount(asCards.length);
    expect(await orders.listedOrders()).toEqual(asCards);

    await panelPage.resize(DESKTOP.width, DESKTOP.height);
    await expect(orders.table()).toBeVisible();
    await expect(orders.rows()).toHaveCount(asCards.length);
    expect(await orders.listedOrders()).toEqual(asCards);
  });
});

test.describe("RSP-06: la agenda se adapta", () => {
  test("en celular se ve un día y se cambia con los botones; en pantalla ancha, la semana completa", async ({ signInAs, panelPage, agendaPage: agenda }) => {
    await signInAs("administrator");
    await agenda.openMenu();
    await agenda.menuEntry.click();
    await agenda.expectLoaded();

    await expect(agenda.dayCurrent).toBeVisible();
    const today = await agenda.dayCurrent.textContent();
    // En el último día de la semana mostrada «Día siguiente» está deshabilitado: se va hacia atrás y se vuelve.
    const [forward, backward] = (await agenda.dayNext.isEnabled()) ? [agenda.dayNext, agenda.dayPrevious] : [agenda.dayPrevious, agenda.dayNext];
    await forward.click();
    await expect(agenda.dayCurrent).not.toHaveText(today!);
    await backward.click();
    await expect(agenda.dayCurrent).toHaveText(today!);
    expect(await agenda.overflowsHorizontally()).toBe(false);

    await panelPage.resize(DESKTOP.width, DESKTOP.height);
    await expect(agenda.dayCurrent).toHaveCount(0);
    await expect(agenda.dayNext).toHaveCount(0);
    await expect(agenda.week).toBeVisible();
    expect(await agenda.overflowsHorizontally()).toBe(false);
  });
});
