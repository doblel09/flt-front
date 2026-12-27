import { expect, test } from "../fixtures";

// Necesita lo que dejó cierre-ajustes (punto de partida y tarifas). Publica sus propias horas y deja libres las horas que usa:
// cada recorrido termina cancelando o rechazando su cita, salvo el de cierre, que usa un día lejano.
test.describe.configure({ mode: "serial" });

/** La fecha de hoy en Santo Domingo (UTC-4), como la usa la agenda. */
const todayInSantoDomingo = () => new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString().slice(0, 10);

const middle = (hours: string[]) => hours[Math.floor(hours.length / 2)];

test.describe("Gestión de citas y cierre de la visita (E2E-07, E2E-08, E2E-09, REP-04, REP-05)", () => {
  test("el administrador publica horas para hoy y los días siguientes", async ({ signInAs, availabilityPage }) => {
    await signInAs("administrator");
    await availabilityPage.open();
    for (const [index, from, to] of [[0, "06:00", "23:00"], [1, "00:00", "17:00"], [2, "08:00", "17:00"], [9, "08:00", "17:00"]] as const) {
      await availabilityPage.chooseDay(index);
      await availabilityPage.setSingleBlock(from, to);
      await availabilityPage.apply.click();
      await expect(availabilityPage.notice).toContainText("Horas guardadas");
    }
  });

  test("aprobar una cita: el cliente lo ve y recibe el correo; luego puede cancelar con tiempo (E2E-07, CIT-07, CIT-09)", async ({
    signInAs, ordersApi, ordersPanelPage: panel, orderTrackingPage: tracking, mailbox,
  }) => {
    const days = (await ordersApi.daysWithHours()).filter((d) => d > todayInSantoDomingo());
    const order = await ordersApi.create(days[0], middle(await ordersApi.freeHours(days[0])), "aprobar@correo.com");

    await signInAs("administrator");
    await panel.openList();
    await expect(panel.rowStatus(order.id)).toHaveText("Pendiente");
    expect(await panel.overflowsHorizontally()).toBe(false);
    await panel.openOrder(order.id);
    await expect(panel.appointmentStatus).toContainText("Pendiente de aprobar");
    expect(await panel.overflowsHorizontally()).toBe(false);
    await panel.approve.click();
    await expect(panel.status).toHaveText("Confirmada");
    await expect(panel.appointmentStatus).toContainText("Aprobada");
    await expect(panel.approve).toHaveCount(0);

    await tracking.open(`/mi-orden/${order.trackingCode}`);
    await expect(tracking.title).toHaveText("Tu cita está aprobada");
    await expect(tracking.step("cita")).toHaveAttribute("data-done", "true");
    expect(await tracking.overflowsHorizontally()).toBe(false);
    expect(await mailbox.waitForEmail("aprobar@correo.com", "Tu cita está aprobada")).toContain(order.number);

    // Faltan más de 6 horas: puede cancelar, y primero se le pide confirmar.
    await expect(tracking.cancelHelp).toContainText("Puedes cancelar hasta 6 horas antes.");
    await tracking.cancel.click();
    await tracking.confirmCancel.click();
    await expect(tracking.title).toHaveText("Tu cita se canceló");
    await expect(tracking.cancel).toHaveCount(0);
  });

  test("proponer otra hora: el cliente la acepta desde su enlace (E2E-08, CIT-07, CIT-08)", async ({
    signInAs, ordersApi, ordersPanelPage: panel, orderTrackingPage: tracking, mailbox,
  }) => {
    const days = (await ordersApi.daysWithHours()).filter((d) => d > todayInSantoDomingo());
    const order = await ordersApi.create(days[0], middle(await ordersApi.freeHours(days[0])), "proponer@correo.com");
    const otherHours = await ordersApi.freeHours(days[1]);
    const proposed = otherHours[otherHours.length - 1];

    await signInAs("administrator");
    await panel.openList();
    await panel.openOrder(order.id);
    await panel.propose.click();
    await panel.proposalDay.selectOption(days[1]);
    await panel.proposalHour(proposed).click();
    await panel.proposalSend.click();
    await expect(panel.appointmentStatus).toContainText("Se propuso otra hora");
    await expect(panel.status).toHaveText("Pendiente");
    await expect(panel.approve).toHaveCount(0);

    await tracking.open(`/mi-orden/${order.trackingCode}`);
    await expect(tracking.title).toHaveText("Te proponemos otra hora");
    await expect(tracking.message).toContainText("No podemos llegar el");
    await expect(tracking.proposalHour).toBeVisible();
    await expect(tracking.cancel).toHaveCount(0);
    expect(await tracking.overflowsHorizontally()).toBe(false);
    expect(await mailbox.waitForEmail("proponer@correo.com", "Te proponemos otra hora")).toContain("Hora propuesta:");

    await tracking.accept.click();
    await expect(tracking.title).toHaveText("Tu cita está aprobada");
    await expect(tracking.accept).toHaveCount(0);

    // El equipo la ve confirmada.
    await panel.open();
    await panel.openOrder(order.id);
    await expect(panel.status).toHaveText("Confirmada");

    // Se libera la hora para las demás pruebas.
    await tracking.open(`/mi-orden/${order.trackingCode}`);
    await tracking.cancel.click();
    await tracking.confirmCancel.click();
    await expect(tracking.title).toHaveText("Tu cita se canceló");
  });

  test("con menos de 6 horas no se cancela y se pide escribir; rechazar pide un motivo (E2E-09, CIT-07, CIT-09)", async ({
    signInAs, ordersApi, ordersPanelPage: panel, orderTrackingPage: tracking, mailbox,
  }) => {
    // La hora libre más próxima: la de hoy y, si hoy ya no quedan horas (de noche), la primera de mañana, que se publica desde las 00:00.
    let date = todayInSantoDomingo();
    let hours = await ordersApi.freeHours(date);
    if (hours.length === 0) {
      date = new Date(Date.now() - 4 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      hours = await ordersApi.freeHours(date);
    }
    expect(hours.length, "hace falta una hora libre hoy o mañana").toBeGreaterThan(0);
    const untilVisit = new Date(`${date}T${hours[0]}:00-04:00`).getTime() - Date.now();
    expect(untilVisit, "la cita debe quedar a menos de 6 horas").toBeLessThan(6 * 60 * 60 * 1000);
    const order = await ordersApi.create(date, hours[0], "pronto@correo.com");

    await tracking.open(`/mi-orden/${order.trackingCode}`);
    await expect(tracking.title).toHaveText("Tu cita está pendiente");
    await expect(tracking.cancel).toHaveCount(0);
    await expect(tracking.cancelHelp).toContainText("Ya no puedes cancelar desde aquí");

    await signInAs("administrator");
    await panel.openList();
    await panel.openOrder(order.id);
    await panel.reject.click();
    await panel.rejectConfirm.click();
    await expect(panel.rejectReasonError).toContainText("Escribe el motivo");
    await expect(panel.status).toHaveText("Pendiente");
    await panel.rejectReason.fill("Hoy no hay técnico disponible.");
    await panel.rejectConfirm.click();
    await expect(panel.status).toHaveText("Cancelada");
    await expect(panel.appointmentStatus).toContainText("Rechazada. Motivo: Hoy no hay técnico disponible.");

    await tracking.open(`/mi-orden/${order.trackingCode}`);
    await expect(tracking.title).toHaveText("No pudimos atender tu cita");
    expect(await mailbox.waitForEmail("pronto@correo.com", "No podemos atender tu cita")).toContain("Motivo: Hoy no hay técnico disponible.");

    // La hora quedó libre otra vez.
    expect(await ordersApi.freeHours(date)).toContain(hours[0]);
  });

  test("evaluar la visita y cerrar la orden solo con el pago registrado (REP-04, REP-05)", async ({
    signInAs, ordersApi, ordersPanelPage: panel, orderTrackingPage: tracking,
  }) => {
    const days = await ordersApi.daysWithHours();
    const far = days[days.length - 1];
    const order = await ordersApi.create(far, middle(await ordersApi.freeHours(far)), "cerrar@correo.com");

    await signInAs("administrator");
    await panel.openList();
    await panel.openOrder(order.id);
    await panel.approve.click();
    await expect(panel.status).toHaveText("Confirmada");

    await panel.visitNote.fill("Falla la fuente; hay que cambiarla.");
    await panel.evaluate.click();
    await expect(panel.status).toHaveText("Evaluada");

    // REP-05: sin pago, la orden no se cierra.
    await panel.close.click();
    await expect(panel.error).toContainText("Registra el pago antes de cerrar la orden.");
    await expect(panel.status).toHaveText("Evaluada");

    await panel.registerPayment.click();
    await expect(panel.registerPayment).toHaveCount(0);
    await panel.close.click();
    await expect(panel.status).toHaveText("Cerrada");

    await panel.openMenu();
    await panel.menuEntry.click();
    await panel.filter("closed").click();
    await expect(panel.row(order.id)).toBeVisible();

    // El cliente ve el cierre y nunca la nota interna.
    await tracking.open(`/mi-orden/${order.trackingCode}`);
    await expect(tracking.title).toHaveText("Tu orden está cerrada");
    await expect(tracking.text("fuente")).toHaveCount(0);
  });
});
