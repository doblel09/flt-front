import type {
  AdminDraftDto,
  ApiKeyCreatedDto,
  ApiKeyDto,
  UploadedFileDto,
  ProductAdminDto,
  ProductDetailDto,
  ProductFilters,
  ProductSummaryDto,
  SaveProductRequest,
  TrackingDto,
  ProofFileDto,
  OrderDetailDto,
  OrderNoticeDto,
  OrderListItemDto,
  PaymentMethod,
  PublicBrandDto,
  PublicBusinessDto,
  CartItemDto,
  CreateEquipmentOrderRequest,
  CreateRepairRequest,
  OrderCreatedDto,
  ApplyRangeRequest,
  AgendaDto,
  AvailabilityDto,
  PickupHoursDto,
  PickupPointDto,
  PublicPickupPointDto,
  CreateStoreOrderRequest,
  CompleteDraftRequest,
  DraftCompletedDto,
  PublicDraftDto,
  StoreOrderCreatedDto,
  TransferAccountsDto,
  SavePickupPointRequest,
  BankAccountDto,
  HoldDto,
  BankAccountRequest,
  BrandDto,
  BusinessProfileDto,
  EnrollmentDto,
  ErrorDto,
  FailedEmailDto,
  HealthDto,
  LoginResultDto,
  RangeResultDto,
  RatesDto,
  SlotsDto,
  SessionDto,
  TimeBlockDto,
  VisitQuoteDto,
  UpdateRatesRequest,
  UserListItemDto,
  CreateInvoiceRequest,
  EraseCustomerDataResultDto,
  InvoiceDto,
  InvoiceListDto,
  UpdateInvoiceRequest,
  UpdateWarrantyRequest,
  WarrantyDto,
} from "./types";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5080";

export class ApiError extends Error {
  readonly name = "ApiError";

  constructor(
    readonly code: string,
    message: string,
    /** Si pasó el límite de uso (429): segundos que hay que esperar. */
    readonly retryAfterSeconds?: number,
    /** Datos extra que explica la API (por ejemplo, otras horas libres). */
    readonly data?: unknown,
  ) {
    super(message);
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  /** Si la API responde 401, renueva la sesión una vez y repite la petición. */
  refreshOn401?: boolean;
};

/** Hace la petición. Siempre manda las cookies: la sesión vive en cookies HttpOnly. */
async function send(path: string, { method = "GET", body }: Options): Promise<Response> {
  try {
    return await fetch(`${BASE_URL}${path}`, {
      method,
      credentials: "include",
      cache: "no-store",
      headers: { Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("SIN_CONEXION", "No hay conexión con el servicio. Revisa tu internet e intenta de nuevo.");
  }
}

function retryAfterSeconds(response: Response, data: unknown): number | undefined {
  if (response.status !== 429) return undefined;
  const fromBody = (data as { retryAfterSeconds?: unknown } | null | undefined)?.retryAfterSeconds;
  if (typeof fromBody === "number") return fromBody;
  const fromHeader = Number(response.headers.get("Retry-After"));
  return Number.isFinite(fromHeader) && fromHeader > 0 ? fromHeader : undefined;
}

async function toError(response: Response): Promise<ApiError> {
  const error = (await response.json().catch(() => null)) as Partial<ErrorDto> | null;
  return new ApiError(
    error?.code ?? "ERROR_DESCONOCIDO",
    error?.message ?? "Ocurrió un error inesperado. Intenta de nuevo.",
    retryAfterSeconds(response, error?.data),
    error?.data,
  );
}

// Una sola renovación a la vez: si varias peticiones fallan juntas, comparten la misma. La API revoca la
// sesión si le llega dos veces el mismo refresh token, así que no se puede renovar en paralelo.
let refreshing: Promise<boolean> | null = null;

function refreshOnce(): Promise<boolean> {
  refreshing ??= send("/v1/auth/refresh", { method: "POST" })
    .then((response) => response.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function request<T>(path: string, options: Options = {}): Promise<T> {
  let response = await send(path, options);

  if (response.status === 401 && options.refreshOn401 !== false && (await refreshOnce())) {
    response = await send(path, options);
  }

  if (!response.ok) throw await toError(response);
  // 204 y 202 no traen cuerpo.
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const getHealth = () => request<HealthDto>("/v1/health");

// --- inicio de sesión (los pasos del acceso no renuevan: un 401 ahí es una respuesta, no una sesión vencida) ---

export const login = (email: string, password: string) =>
  request<LoginResultDto>("/v1/auth/login", { method: "POST", body: { email, password }, refreshOn401: false });

export const startEnrollment = () =>
  request<EnrollmentDto>("/v1/auth/second-step/enrollment", { method: "POST", refreshOn401: false });

export const confirmEnrollment = (code: string) =>
  request<SessionDto>("/v1/auth/second-step/enrollment/confirm", { method: "POST", body: { code }, refreshOn401: false });

export const verifySecondStep = (code: string) =>
  request<SessionDto>("/v1/auth/second-step", { method: "POST", body: { code }, refreshOn401: false });

export const refreshSession = () => request<SessionDto>("/v1/auth/refresh", { method: "POST", refreshOn401: false });

export const getSession = () => request<SessionDto>("/v1/auth/session");

export const logout = () => request<void>("/v1/auth/session", { method: "DELETE" });

// --- correos (solo administrador) ---

export const getFailedEmails = () => request<FailedEmailDto[]>("/v1/panel/emails/failed");

// --- cambio de contraseña por enlace (público: no hay sesión que renovar) ---

export const requestPasswordLink = (email: string) =>
  request<void>("/v1/auth/password/link", { method: "POST", body: { email }, refreshOn401: false });

export const setPassword = (token: string, newPassword: string, confirmPassword: string) =>
  request<void>("/v1/auth/password", { method: "PUT", body: { token, newPassword, confirmPassword }, refreshOn401: false });

// --- usuarios (solo administrador) ---

export const getUsers = () => request<UserListItemDto[]>("/v1/panel/users");

export const setUserStatus = (id: string, isActive: boolean) =>
  request<UserListItemDto>(`/v1/panel/users/${id}/status`, { method: "PUT", body: { isActive } });

// --- clave del chatbot (027, solo administrador) ---

export const getApiKeys = () => request<ApiKeyDto[]>("/v1/panel/api-keys");

export const createApiKey = (name: string) => request<ApiKeyCreatedDto>("/v1/panel/api-keys", { method: "POST", body: { name } });

/** BOR-12 (solo administrador): los borradores del chatbot y anular uno (repetirlo también da 204). */
export const getPanelDrafts = () => request<AdminDraftDto[]>("/v1/panel/drafts");

export const revokePanelDraft = (id: string) => request<void>(`/v1/panel/drafts/${id}`, { method: "DELETE" });

export const revokeApiKey = (id: string) => request<void>(`/v1/panel/api-keys/${id}`, { method: "DELETE" });

// --- ajustes del negocio (007) ---

export const getRates = () => request<RatesDto>("/v1/panel/rates");

export const updateRates = (body: UpdateRatesRequest) => request<RatesDto>("/v1/panel/rates", { method: "PUT", body });

export const getBrands = () => request<BrandDto[]>("/v1/panel/brands");

export const createBrand = (name: string) => request<BrandDto>("/v1/panel/brands", { method: "POST", body: { name } });

export const updateBrand = (id: string, name: string, isActive: boolean) =>
  request<BrandDto>(`/v1/panel/brands/${id}`, { method: "PUT", body: { name, isActive } });

export const getBusinessProfile = () => request<BusinessProfileDto>("/v1/panel/business");

export const updateBusinessProfile = (body: BusinessProfileDto) => request<BusinessProfileDto>("/v1/panel/business", { method: "PUT", body });

export const getBankAccounts = () => request<BankAccountDto[]>("/v1/panel/bank-accounts");

export const createBankAccount = (body: BankAccountRequest) => request<BankAccountDto>("/v1/panel/bank-accounts", { method: "POST", body });

export const updateBankAccount = (id: string, body: BankAccountRequest & { isActive: boolean }) =>
  request<BankAccountDto>(`/v1/panel/bank-accounts/${id}`, { method: "PUT", body });

// --- disponibilidad (008) ---

export type AvailabilityArea = "intercom" | "electronics";

export const getAvailability = (area: AvailabilityArea) => request<AvailabilityDto>(`/v1/panel/availability/${area}`);

export const setAvailabilityDay = (area: AvailabilityArea, date: string, blocks: TimeBlockDto[]) =>
  request<AvailabilityDto>(`/v1/panel/availability/${area}`, { method: "PUT", body: { date, blocks } });

export const applyAvailabilityRange = (area: AvailabilityArea, body: ApplyRangeRequest) =>
  request<RangeResultDto>(`/v1/panel/availability/${area}/range`, { method: "PUT", body });

// --- puntos de recogida (024) ---

export const getPickupPoints = () => request<PickupPointDto[]>("/v1/panel/pickup-points");

export const createPickupPoint = (body: SavePickupPointRequest) => request<PickupPointDto>("/v1/panel/pickup-points", { method: "POST", body });

export const updatePickupPoint = (id: string, body: SavePickupPointRequest) => request<PickupPointDto>(`/v1/panel/pickup-points/${id}`, { method: "PUT", body });

// Las horas de electrónicos son de cada punto: el mismo contrato que la disponibilidad de un área.
export const getPickupAvailability = (id: string) => request<AvailabilityDto>(`/v1/panel/pickup-points/${id}/availability`);

export const setPickupAvailabilityDay = (id: string, date: string, blocks: TimeBlockDto[]) =>
  request<AvailabilityDto>(`/v1/panel/pickup-points/${id}/availability`, { method: "PUT", body: { date, blocks } });

export const applyPickupAvailabilityRange = (id: string, body: ApplyRangeRequest) =>
  request<RangeResultDto>(`/v1/panel/pickup-points/${id}/availability/range`, { method: "PUT", body });

// Públicas: las usará la orden de tienda (025).
export const getPublicPickupPoints = () => request<PublicPickupPointDto[]>("/v1/pickup-points", { refreshOn401: false });

export const getPickupHours = (id: string) => request<PickupHoursDto>(`/v1/pickup-points/${id}/hours`, { refreshOn401: false });

// --- cobro de la visita (009) ---

/** Con `purpose: "Equipment"` (EQU-06) los montos vuelven en 0: la instalación no cobra distancia. Sin él, es la visita de reparación. */
export const quoteVisit = (latitude: number, longitude: number, purpose?: "Equipment" | "Repair") =>
  request<VisitQuoteDto>("/v1/visits/quote", { method: "POST", body: purpose ? { latitude, longitude, purpose } : { latitude, longitude }, refreshOn401: false });

// --- horas, apartados y agenda (010) ---

/** Con `items` (el carrito, 021) las horas duran lo que la instalación necesita; sin ellos, lo que la visita de evaluación. */
export const findSlots = (latitude: number, longitude: number, items?: CartItemDto[]) =>
  request<SlotsDto>("/v1/visits/slots", { method: "POST", body: items ? { latitude, longitude, items } : { latitude, longitude }, refreshOn401: false });

export const holdSlot = (latitude: number, longitude: number, date: string, start: string, replaceHoldId?: string, items?: CartItemDto[]) =>
  request<HoldDto>("/v1/visits/holds", { method: "POST", body: { latitude, longitude, date, start, replaceHoldId, ...(items ? { items } : {}) }, refreshOn401: false });

export const releaseHold = (id: string) => request<void>(`/v1/visits/holds/${id}`, { method: "DELETE", refreshOn401: false });

export const getAgenda = (area: AvailabilityArea, from?: string) =>
  request<AgendaDto>(`/v1/panel/agenda/${area}${from ? `?from=${from}` : ""}`);

// --- archivos (011): una foto por envío ---

export async function uploadPhoto(file: File): Promise<UploadedFileDto> {
  const form = new FormData();
  form.append("file", file);
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/v1/files`, { method: "POST", credentials: "include", cache: "no-store", body: form });
  } catch {
    throw new ApiError("SIN_CONEXION", "No hay conexión con el servicio. Revisa tu internet e intenta de nuevo.");
  }
  if (!response.ok) throw await toError(response);
  return (await response.json()) as UploadedFileDto;
}

/** La dirección que abre una foto: la API responde con un enlace temporal. */
export const fileUrl = (id: string) => `${BASE_URL}/v1/files/${id}`;

// --- solicitud de reparación (012, público) ---

export const getPublicBrands = () => request<PublicBrandDto[]>("/v1/brands", { refreshOn401: false });

export const createRepair = (body: CreateRepairRequest) => request<OrderCreatedDto>("/v1/repairs", { method: "POST", body, refreshOn401: false });

// --- compra de equipos con instalación (021) ---

export const createEquipmentOrder = (body: CreateEquipmentOrderRequest) =>
  request<OrderCreatedDto>("/v1/orders/equipment", { method: "POST", body, refreshOn401: false });

// --- orden de tienda (025) ---

export const createStoreOrder = (body: CreateStoreOrderRequest) =>
  request<StoreOrderCreatedDto>("/v1/orders/store", { method: "POST", body, refreshOn401: false });

/** Las cuentas activas donde transferir (TIE-02): públicas, solo banco, titular y número. */
export const getTransferAccounts = () => request<TransferAccountsDto>("/v1/bank-accounts", { refreshOn401: false });

// --- completar un borrador del chatbot (028.5): el código solo va en la ruta, nunca se guarda ---

export const getDraft = (code: string) => request<PublicDraftDto>(`/v1/drafts/${encodeURIComponent(code)}`, { refreshOn401: false });

export const completeDraft = (code: string, body: CompleteDraftRequest) =>
  request<DraftCompletedDto>(`/v1/drafts/${encodeURIComponent(code)}/complete`, { method: "POST", body, refreshOn401: false });

// --- seguimiento de la orden (013, enlace privado: sin sesión que renovar) ---

export const getTracking = (code: string) => request<TrackingDto>(`/v1/tracking/${encodeURIComponent(code)}`, { refreshOn401: false });

export const respondToProposal = (code: string, accept: boolean) =>
  request<TrackingDto>(`/v1/tracking/${encodeURIComponent(code)}/response`, { method: "POST", body: { accept }, refreshOn401: false });

export const cancelAppointment = (code: string) =>
  request<TrackingDto>(`/v1/tracking/${encodeURIComponent(code)}/appointment`, { method: "DELETE", refreshOn401: false });

/** 026: el cliente sube el comprobante de su transferencia (imagen o PDF) con su enlace privado. */
export async function uploadProof(code: string, file: File): Promise<TrackingDto> {
  const form = new FormData();
  form.append("file", file);
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/v1/tracking/${encodeURIComponent(code)}/proof`, { method: "POST", credentials: "include", cache: "no-store", body: form });
  } catch {
    throw new ApiError("SIN_CONEXION", "No hay conexión con el servicio. Revisa tu internet e intenta de nuevo.");
  }
  if (!response.ok) throw await toError(response);
  return (await response.json()) as TrackingDto;
}

// --- órdenes del panel (014) ---

export const getOrders = (status?: string) => request<OrderListItemDto[]>(`/v1/panel/orders${status ? `?status=${status}` : ""}`);

export const getOrder = (id: string) => request<OrderDetailDto>(`/v1/panel/orders/${id}`);

/** 028.6 (AVI-08), solo administrador: el estado del aviso de la orden. 404 AVISO_NO_ENCONTRADO si la orden no tiene aviso. */
export const getOrderNotice = (id: string) => request<OrderNoticeDto>(`/v1/panel/orders/${id}/notice`);

const orderAction = (id: string, path: string, body: object = {}) => request<OrderDetailDto>(`/v1/panel/orders/${id}/${path}`, { method: "POST", body });

export const approveAppointment = (id: string) => orderAction(id, "appointment/approve");

export const rejectAppointment = (id: string, reason: string) => orderAction(id, "appointment/reject", { reason });

export const proposeAppointment = (id: string, date: string, start: string) => orderAction(id, "appointment/propose", { date, start });

export const addOrderNote = (id: string, text: string) => orderAction(id, "notes", { text });

export const evaluateOrder = (id: string, note: string) => orderAction(id, "evaluate", { note });

export const registerPayment = (id: string, amount: number, method: PaymentMethod = "Cash") => orderAction(id, "payments", { amount, method });

// --- pago inicial y saldo de una compra de equipos (022) ---

export const registerInitialPayment = (id: string, amount: number, method: PaymentMethod) => orderAction(id, "initial-payment", { amount, method });

export const changeOrderStatus = (id: string, status: "EnRoute" | "Installed") => orderAction(id, "status", { status });

/** 025: cancela una orden de tienda pendiente; el motivo es opcional. */
export const cancelStoreOrder = (id: string, reason?: string) => orderAction(id, "cancel", reason ? { reason } : {});

/** 025: cambia el punto o la hora de recogida de una orden de tienda pendiente. */
export const changeStorePickup = (id: string, pickupPointId: string, date: string, start: string) =>
  request<OrderDetailDto>(`/v1/panel/orders/${id}/pickup`, { method: "PUT", body: { pickupPointId, date, start } });

/** 026: la URL temporal del archivo de un comprobante (solo con sesión del área). */
export const getProofFile = (proofId: string) => request<ProofFileDto>(`/v1/panel/payment-proofs/${proofId}/file`);

/** 026: aprueba o rechaza un comprobante; rechazar exige un motivo. */
export const verifyProof = (proofId: string, approve: boolean, reason?: string) =>
  request<OrderDetailDto>(`/v1/panel/payment-proofs/${proofId}/verify`, { method: "POST", body: approve ? { approve } : { approve, reason } });

/** 026: entrega una orden de tienda; en efectivo `cashReceived` confirma que se recibió el total. */
export const deliverOrder = (id: string, cashReceived?: boolean) => orderAction(id, "deliver", cashReceived ? { cashReceived: true } : {});

export const closeOrder = (id: string) => orderAction(id, "close");

// --- eliminación de datos (016) ---

export const eraseCustomerData = (orderId: string) =>
  request<EraseCustomerDataResultDto>(`/v1/panel/orders/${orderId}/customer-data`, { method: "DELETE", body: { identityConfirmed: true } });

// --- facturas y garantías (015) ---

export const getInvoices = (status?: string, search?: string) => {
  const query = new URLSearchParams();
  if (status) query.set("status", status);
  if (search) query.set("search", search);
  const text = query.toString();
  return request<InvoiceListDto>(`/v1/panel/invoices${text ? `?${text}` : ""}`);
};

export const getInvoice = (id: string) => request<InvoiceDto>(`/v1/panel/invoices/${id}`);

export const createInvoice = (body: CreateInvoiceRequest) => request<InvoiceDto>("/v1/panel/invoices", { method: "POST", body });

export const updateInvoice = (id: string, body: UpdateInvoiceRequest) => request<InvoiceDto>(`/v1/panel/invoices/${id}`, { method: "PUT", body });

export const issueInvoice = (id: string) => request<InvoiceDto>(`/v1/panel/invoices/${id}/issue`, { method: "POST", body: {} });

export const registerInvoicePayment = (id: string, amount: number, method: "Cash" | "Transfer") =>
  request<InvoiceDto>(`/v1/panel/invoices/${id}/payments`, { method: "POST", body: { amount, method } });

export const voidInvoice = (id: string, reason: string) => request<InvoiceDto>(`/v1/panel/invoices/${id}/void`, { method: "POST", body: { reason } });

export const sendInvoice = (id: string) => request<InvoiceDto>(`/v1/panel/invoices/${id}/send`, { method: "POST", body: {} });

/** El PDF solo se descarga con la sesión del panel: se pide con las cookies y se entrega como un archivo en memoria. */
export async function downloadInvoicePdf(id: string): Promise<Blob> {
  const url = `${BASE_URL}/v1/panel/invoices/${id}/pdf`;
  const get = () => fetch(url, { credentials: "include", cache: "no-store" });
  let response: Response;
  try {
    response = await get();
    if (response.status === 401 && (await refreshOnce())) response = await get();
  } catch {
    throw new ApiError("SIN_CONEXION", "No hay conexión con el servicio. Revisa tu internet e intenta de nuevo.");
  }
  if (!response.ok) throw await toError(response);
  return response.blob();
}

export const getWarranties = () => request<WarrantyDto[]>("/v1/panel/warranties");

export const updateWarranties = (warranties: UpdateWarrantyRequest[]) =>
  request<WarrantyDto[]>("/v1/panel/warranties", { method: "PUT", body: { warranties } });

export const getPublicBusiness = () => request<PublicBusinessDto>("/v1/negocio");

// --- catálogo de equipos (019) ---

export const getProducts = (filters: ProductFilters = {}) => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== "") query.set(key, String(value));
  const text = query.toString();
  return request<ProductSummaryDto[]>(`/v1/products${text ? `?${text}` : ""}`, { refreshOn401: false });
};

export const getProduct = (id: string) => request<ProductDetailDto>(`/v1/products/${encodeURIComponent(id)}`, { refreshOn401: false });

export const getPanelProducts = (area: "Intercom" | "Electronics" = "Intercom") => request<ProductAdminDto[]>(`/v1/panel/products?area=${area}`);

export const getPanelProduct = (id: string) => request<ProductAdminDto>(`/v1/panel/products/${id}`);

export const createProduct = (body: SaveProductRequest) => request<ProductAdminDto>("/v1/panel/products", { method: "POST", body });

export const updateProduct = (id: string, body: SaveProductRequest) => request<ProductAdminDto>(`/v1/panel/products/${id}`, { method: "PUT", body });

/** Una foto de producto por envío (011). Solo con sesión del panel. */
export async function uploadProductPhoto(file: File): Promise<UploadedFileDto> {
  const form = new FormData();
  form.append("file", file);
  const post = () => fetch(`${BASE_URL}/v1/panel/files/product-photos`, { method: "POST", credentials: "include", cache: "no-store", body: form });
  let response: Response;
  try {
    response = await post();
    if (response.status === 401 && (await refreshOnce())) response = await post();
  } catch {
    throw new ApiError("SIN_CONEXION", "No hay conexión con el servicio. Revisa tu internet e intenta de nuevo.");
  }
  if (!response.ok) throw await toError(response);
  return (await response.json()) as UploadedFileDto;
}
