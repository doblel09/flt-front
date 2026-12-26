// Tipos que corresponden a los DTO del backend (Flt.Application). La API serializa en camelCase.

export type HealthDto = {
  status: string;
  /** ISO 8601 con desfase -04:00 (Santo Domingo). */
  santoDomingoTime: string;
};

export type ErrorDto = {
  code: string;
  message: string;
  /** Solo en algunos errores: los segundos para reintentar (429), otras horas libres… */
  data?: unknown;
};

export type Role = "Administrator" | "Technician" | "Salesperson";

export type UserDto = {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
};

/** Lo que falta después de una contraseña correcta. */
export type LoginStep = "EnrollSecondStep" | "VerifySecondStep";

export type LoginResultDto = {
  step: LoginStep;
};

export type EnrollmentDto = {
  /** Clave en Base32 para escribirla a mano en la app autenticadora. */
  secretKey: string;
  /** Enlace otpauth:// que se dibuja como QR. */
  authenticatorUri: string;
};

/** El usuario de la sesión. Los tokens viajan solo en cookies HttpOnly, nunca aquí. */
export type SessionDto = {
  user: UserDto;
  /** ISO 8601: cuándo vence el token de acceso (se renueva solo). */
  expiresAt: string;
};

/** Plantillas de correo que la API conoce. Un valor nuevo no rompe la pantalla: se muestra con un nombre genérico. */
export type EmailTemplate = "CreatePassword" | "PasswordChanged";

/** Un correo que ya no se volverá a intentar (GET /v1/panel/emails/failed). El motivo ya viene en español. */
export type FailedEmailDto = {
  id: string;
  template: EmailTemplate | (string & {});
  recipient: string;
  reason: string;
  attempts: number;
  /** ISO 8601, en UTC. */
  lastAttemptAt: string;
};

/** Una fila de la lista de usuarios de Ajustes (GET /v1/panel/users). */
export type UserListItemDto = {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  /** Es la persona que tiene la sesión abierta. */
  isCurrent: boolean;
};

/** Tarifas y punto de partida (GET /v1/panel/rates). Solo el panel lo ve: el cliente nunca recibe el punto de partida. */
export type RatesDto = {
  baseFee: number;
  perKmFee: number;
  coverageKm: number;
  bufferMinutes: number;
  startLatitude: number | null;
  startLongitude: number | null;
  hasStartPoint: boolean;
};

export type UpdateRatesRequest = Omit<RatesDto, "hasStartPoint">;

/** Una marca de reparación en el panel; las quitadas quedan inactivas. */
export type BrandDto = { id: string; name: string; isActive: boolean };

export type BusinessProfileDto = {
  name: string;
  email: string | null;
  phone: string | null;
  whatsApp: string | null;
  invoiceAddress: string | null;
};

export type BankAccountDto = { id: string; bank: string; number: string; holder: string; isActive: boolean };

export type BankAccountRequest = { bank: string; number: string; holder: string };

/** Un bloque de horas en 24 h («08:00» a «12:00»). */
export type TimeBlockDto = { start: string; end: string };

export type AvailabilityDayDto = { date: string; blocks: TimeBlockDto[] };

/** El calendario de 14 días de un área (GET /v1/panel/availability/{area}). */
/** Una cita activa que quedó fuera de las horas recién publicadas: se conserva y se avisa (DIS-05). */
export type KeptAppointmentDto = { id: string; date: string; start: string; end: string; status: AppointmentStatus };

export type AvailabilityDto = { from: string; to: string; days: AvailabilityDayDto[]; keptAppointments: KeptAppointmentDto[] };

/** Las horas a varias fechas elegidas (DIS-06). Solo `dates`: la API rechaza mezclarlas con from, to y weekdays. */
export type ApplyRangeRequest = { dates: string[]; blocks: TimeBlockDto[]; confirmReplace?: boolean };

export type RangeResultDto = { daysChanged: number; availability: AvailabilityDto };

// --- puntos de recogida (024) ---

/** Un punto de recogida en el panel (GET /v1/panel/pickup-points). */
export type PickupPointDto = { id: string; name: string; address: string; hourlyCapacity: number; isActive: boolean; latitude: number | null; longitude: number | null };

/** Crea (POST) o cambia (PUT) un punto. `isActive` vacío: al crear queda activo; al cambiar no se toca. */
export type SavePickupPointRequest = { name: string; address: string; hourlyCapacity: number | null; isActive?: boolean; latitude: number; longitude: number };

/** Lo que ve el cliente (GET /v1/pickup-points): sin cupo ni estado. */
export type PublicPickupPointDto = { id: string; name: string; address: string; latitude: number | null; longitude: number | null };

export type PickupSlotDto = { start: string; end: string };

export type PickupDayDto = { date: string; slots: PickupSlotDto[] };

/** Las horas con cupo de un punto (GET /v1/pickup-points/{id}/hours). */
export type PickupHoursDto = { pointId: string; days: PickupDayDto[] };

/** El cobro de la visita (POST /v1/visits/quote). Fuera de la cobertura o sin medir, los montos son 0. */
export type VisitQuoteStatus = "Covered" | "OutOfZone" | "Unavailable";

export type VisitQuoteDto = {
  status: VisitQuoteStatus;
  distanceKm: number;
  baseFee: number;
  distanceFee: number;
  total: number;
  coverageKm: number;
  whatsApp: string | null;
  /** `LimitReached`: el visitante agotó sus cálculos (TAR-09); `status` es `Unavailable`. */
  reason?: "LimitReached" | null;
  /** El tope alcanzado (2 por sesión o 4 por IP), solo con `LimitReached`. */
  limit?: number | null;
};

// --- horas y apartados (010) ---

export type AppointmentStatus = "Pending" | "Approved" | "Rejected" | "Cancelled" | "Proposed";

export type SlotDto = { start: string; end: string };
export type SlotDayDto = { date: string; slots: SlotDto[] };

/** Las horas de los próximos 14 días (POST /v1/visits/slots). Fuera de la cobertura o sin medir no hay horas. */
export type SlotsDto = { status: VisitQuoteStatus; days: SlotDayDto[] };

export type HoldDto = { id: string; date: string; start: string; end: string; expiresAt: string };

export type AgendaAppointmentDto = { id: string; start: string; end: string; status: AppointmentStatus; travelAndMarginMinutes: number | null };
export type AgendaDayDto = { date: string; closed: boolean; blocks: TimeBlockDto[]; appointments: AgendaAppointmentDto[] };
export type AgendaDto = { from: string; to: string; days: AgendaDayDto[] };

// --- archivos (011) ---

export type UploadedFileDto = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  purpose: "CustomerPhoto" | "ProductPhoto";
};

// --- solicitud de reparación (012) ---

export type PublicBrandDto = { id: string; name: string };
export type RepairSymptom = "NoRing" | "NoAudio" | "DoesNotOpen" | "NoImage" | "Other";
export type PropertyType = "House" | "Apartment" | "Building";
export type PaymentMethod = "Cash" | "Transfer";

export type CreateRepairRequest = {
  brandId: string | null;
  otherBrand: string | null;
  model: string | null;
  symptoms: RepairSymptom[];
  description: string | null;
  propertyType: PropertyType | null;
  address: string;
  city: string;
  reference: string | null;
  latitude: number;
  longitude: number;
  holdId: string | null;
  name: string;
  phone: string;
  /** Opcional (REP-08): si no se escribe, se omite. */
  email?: string;
  paymentMethod: PaymentMethod | null;
  acceptedTerms: boolean;
  photoIds: string[];
  /** 028.7: cantidad de apartamentos, solo con inmueble Edificio y entre 1 y 999. Se omite si no hay. */
  apartmentCount?: number | null;
};

/** Una línea del carrito (021): solo el equipo y las unidades; el precio y la duración los pone el servidor. */
export type CartItemDto = { productId: string; quantity: number };

/** Una línea de una orden de equipos, con el precio del momento (021). */
export type OrderLineDto = { name: string; quantity: number; unitPrice: number; subtotal: number };

/** Un equipo que no alcanza (409 EXISTENCIA_INSUFICIENTE, `data.lines`): `available` es cuántos quedan. */
export type StockShortageDto = { productId: string; name: string; available: number };

export type CreateEquipmentOrderRequest = {
  address: string;
  city: string;
  reference: string | null;
  latitude: number;
  longitude: number;
  holdId: string | null;
  name: string;
  phone: string;
  email?: string;
  paymentMethod: PaymentMethod | null;
  acceptedTerms: boolean;
  items: CartItemDto[];
};

/** 025: la orden de electrónicos que se recogen. `date` («2026-03-11») y `start` («10:00») salen de las horas del punto. */
export type CreateStoreOrderRequest = {
  pickupPointId: string;
  date: string;
  start: string;
  name: string;
  phone: string;
  email?: string;
  paymentMethod: PaymentMethod;
  acceptedTerms: boolean;
  items: CartItemDto[];
};

/** Una cuenta donde transferir (GET /v1/bank-accounts y la respuesta de la orden). */
export type TransferAccountDto = { bank: string; holder: string; number: string };
export type TransferAccountsDto = { accounts: TransferAccountDto[] };

/** Dónde y cuándo se recoge, en la hora de Santo Domingo. */
export type StorePickupDto = { pointId: string; pointName: string; pointAddress: string; date: string; start: string; end: string };

export type StoreOrderCreatedDto = {
  id: string;
  number: string;
  status: string;
  trackingCode: string;
  total: number;
  paymentMethod: PaymentMethod;
  pickup: StorePickupDto;
  lines: OrderLineDto[];
  /** Solo con transferencia. */
  transferAccounts: TransferAccountsDto | null;
  releaseAt: string;
};

export type OrderCreatedDto = {
  id: string;
  number: string;
  status: string;
  trackingCode: string;
  total: number | null;
  appointment: { id: string; date: string; start: string; end: string; status: string } | null;
};

// --- seguimiento de la orden (013) ---

export type TrackingAppointmentDto = {
  date: string;
  start: string;
  end: string;
  /** En el seguimiento una propuesta vencida llega como Expired. */
  status: AppointmentStatus | "Expired";
  expiresAt?: string | null;
  requestedDate?: string | null;
  requestedStart?: string | null;
};

export type TrackingDto = {
  number: string;
  status: string;
  service: string;
  brand: string;
  address: string;
  city: string;
  total: number | null;
  paymentMethod: PaymentMethod;
  createdAt: string;
  appointment: TrackingAppointmentDto | null;
  canCancel: boolean;
  whatsApp: string | null;
  /** 021: «Equipment» trae las líneas y la distancia; sin él (o «Repair») es una reparación. */
  type?: OrderType;
  lines?: OrderLineDto[] | null;
  distanceKm?: number | null;
  distanceFee?: number | null;
  /** 025: en una orden de tienda no hay cita ni dirección; trae el punto y la hora de recogida. */
  pickup?: { pointName: string; pointAddress: string; date: string; start: string; end: string } | null;
  transferAccounts?: TransferAccountsDto | null;
  /** 026: el comprobante de una orden que se paga por transferencia; nulo si es efectivo. Nunca trae el archivo. */
  proof?: TrackingProofDto | null;
};

export type ProofStatus = "PendingReview" | "Approved" | "Rejected";

/** 026: lo que el cliente ve de su comprobante (estado y motivo de rechazo, sin archivo). */
export type TrackingProofDto = { canUpload: boolean; status: ProofStatus | null; rejectionReason: string | null; uploadedAt: string | null };

/** 026: el comprobante vigente de una orden, para el panel. El archivo se abre con una URL temporal. */
export type PanelProofDto = {
  id: string;
  status: ProofStatus;
  rejectionReason: string | null;
  uploadedAt: string;
  verifiedAt: string | null;
  verifiedBy: string | null;
  fileName: string;
  contentType: string;
  size: number;
};

export type ProofFileDto = { url: string; fileName: string; contentType: string; expiresInSeconds: number };

// --- órdenes del panel (014) ---

export type OrderType = "Repair" | "Equipment" | "Store";

/** 028.5: «Chatbot» si la orden nació de un borrador del chatbot; «Web» si la creó el cliente en el sitio. */
export type OrderChannel = "Web" | "Chatbot";

/** 028.6 (AVI-08): estado del aviso de orden completada que ve el administrador. Sin dirección, secreto, error ni datos del cliente. Fechas en UTC. */
export type OrderNoticeStatus = "Pending" | "Sent" | "Failed" | "NotConfigured";

export type OrderNoticeDto = {
  status: OrderNoticeStatus;
  attempts: number;
  lastAttemptAt: string | null;
  sentAt: string | null;
};

export type OrderStatus = "Pending" | "Confirmed" | "EnRoute" | "Installed" | "Evaluated" | "Closed" | "Cancelled";

export type OrderListItemDto = {
  id: string;
  number: string;
  customer: string;
  type: OrderType;
  status: OrderStatus;
  total: number | null;
  appointmentStart: string | null;
  appointmentStatus: AppointmentStatus | null;
  /** 025: la hora de recogida (UTC) y el punto de una orden de tienda. */
  pickupStart?: string | null;
  pickupPoint?: string | null;
  /** 028.5 (BOR-09): de dónde nació la orden. Sin dato se toma como Web. */
  channel?: OrderChannel;
};

export type PanelAppointmentDto = {
  id: string;
  date: string;
  start: string;
  end: string;
  status: AppointmentStatus;
  reason: string | null;
  proposalExpiresAt: string | null;
  requestedDate: string | null;
  requestedStart: string | null;
};

export type NoteDto = { id: string; text: string; author: string; createdAt: string };

export type PaymentDto = { id: string; amount: number; method: PaymentMethod; createdAt: string };

export type OrderDetailDto = {
  id: string;
  number: string;
  status: OrderStatus;
  service: string;
  brand: string;
  model: string | null;
  symptoms: RepairSymptom[];
  description: string | null;
  propertyType: PropertyType;
  customer: { name: string; phone: string; email: string | null };
  address: string;
  city: string;
  reference: string | null;
  latitude: number;
  longitude: number;
  distanceKm: number | null;
  baseFee: number | null;
  distanceFee: number | null;
  total: number | null;
  paymentMethod: PaymentMethod;
  appointment: PanelAppointmentDto | null;
  photoUrls: string[];
  notes: NoteDto[];
  payments: PaymentDto[];
  createdAt: string;
  /** 016: cuándo se borraron los datos del cliente (null si no se han borrado). */
  dataErasedAt: string | null;
  /** 028.7: apartamentos del edificio; la fila sale solo si existe. */
  apartmentCount?: number | null;
  /** 021: en una orden de equipos `lines` trae los equipos y `baseFee` es 0. */
  type?: OrderType;
  lines?: OrderLineDto[] | null;
  /** 022: las cuentas de una compra de equipos; null en una reparación. */
  paymentSummary?: EquipmentPaymentDto | null;
  /** 025: el punto, la hora y cuándo se libera una orden de tienda. */
  pickup?: { pointId: string; pointName: string; pointAddress: string; date: string; start: string; end: string; releaseAt: string } | null;
  /** 026: el comprobante vigente de una transferencia; nulo si todavía no hay. */
  proof?: PanelProofDto | null;
  /** 028.5 (BOR-09): el canal de la orden. Sin dato se toma como Web. */
  channel?: OrderChannel;
};

/** 022: total, pagado y saldo de una compra de equipos; el pago inicial y la factura están vacíos hasta recibir el pago inicial. */
export type EquipmentPaymentDto = {
  total: number;
  paid: number;
  balance: number;
  initialAmount: number | null;
  invoiceId: string | null;
  invoiceNumber: string | null;
  invoiceStatus: InvoiceStatus | null;
};

/** 016: resultado de borrar los datos del cliente. */
export type EraseCustomerDataResultDto = { ordersErased: number; erasedAt: string };

// --- facturas y garantías (015) ---

export type InvoiceType = "Repair" | "NewEquipment" | "Electronics";
export type InvoiceStatus = "Draft" | "Issued" | "PartiallyPaid" | "Paid" | "Voided";

/** Con `productId` el servidor toma el nombre y el precio del catálogo (020). */
export type InvoiceLineRequest = { description: string | null; quantity: number | null; unitPrice: number | null; productId?: string };

export type CreateInvoiceRequest = {
  type: InvoiceType | null;
  orderId: string | null;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  lines: InvoiceLineRequest[];
  discount: number | null;
  travelFee: number | null;
  includeWarranty: boolean | null;
};

export type UpdateInvoiceRequest = Omit<CreateInvoiceRequest, "type" | "orderId">;

export type InvoiceLineDto = { id: string; productId: string | null; description: string; quantity: number; unitPrice: number; total: number };
export type InvoicePaymentDto = { id: string; amount: number; method: PaymentMethod; createdAt: string };
export type InvoiceWarrantyDto = { included: boolean; title: string; text: string | null; isConfigured: boolean };

export type InvoiceDto = {
  id: string;
  /** «0001»; vacío mientras es borrador. */
  number: string | null;
  type: InvoiceType;
  status: InvoiceStatus;
  orderId: string | null;
  orderNumber: string | null;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  lines: InvoiceLineDto[];
  subtotal: number;
  travelFee: number;
  discount: number;
  evaluationDiscount: number;
  total: number;
  paid: number;
  balance: number;
  warranty: InvoiceWarrantyDto;
  payments: InvoicePaymentDto[];
  voidReason: string | null;
  createdAt: string;
  issuedAt: string | null;
  voidedAt: string | null;
};

export type InvoiceListItemDto = {
  id: string;
  number: string | null;
  date: string;
  customerName: string | null;
  type: InvoiceType;
  total: number;
  balance: number;
  status: InvoiceStatus;
};

export type InvoiceSummaryDto = { month: string; billed: number; collected: number; pending: number };
export type InvoiceListDto = { items: InvoiceListItemDto[]; summary: InvoiceSummaryDto };

export type WarrantyDto = {
  type: InvoiceType;
  title: string;
  days: number | null;
  usedDays: number | null;
  coverage: string | null;
  exclusions: string | null;
  isConfigured: boolean;
};

export type UpdateWarrantyRequest = { type: InvoiceType; days: number | null; usedDays: number | null; coverage: string | null; exclusions: string | null };

// --- sitio público (017) ---

/** Datos públicos del negocio: lo que el administrador no escribió llega vacío. Nunca la dirección completa. */
export type PublicBusinessDto = { name: string; phone: string; whatsApp: string; email: string; city: string };

// --- catálogo de equipos (019) ---

/** `SparePart` (020) solo se ve en el panel: el catálogo público nunca la muestra. */
export type ProductCategory = "VideoIntercom" | "AudioIntercom" | "AccessControl" | "SparePart" | ElectronicsCategory;

// --- catálogo de electrónicos (023) ---

export type ElectronicsCategory = "Mobile" | "Laptop" | "Console" | "Accessory";

/** Nuevo o Usado: solo en electrónicos. La condición solo sale en usados. */
export type ProductUsage = "New" | "Used";

export type ProductSummaryDto = {
  id: string;
  name: string;
  model: string | null;
  category: ProductCategory | null;
  categoryName: string | null;
  brandId: string | null;
  brandName: string | null;
  price: number;
  installationIncluded: boolean;
  available: boolean;
  propertyTypes: PropertyType[];
  imageUrl: string | null;
  /** Solo electrónicos; en equipos viene null. */
  usage?: ProductUsage | null;
  /** Descripción corta, solo en electrónicos. */
  description?: string | null;
  /** 028.7: apartamentos que soporta una central; no viene si el producto no la tiene. */
  apartmentCapacity?: number | null;
};

export type ProductImageDto = { id: string; url: string };

export type ProductDetailDto = {
  id: string;
  name: string;
  model: string | null;
  category: ProductCategory | null;
  categoryName: string | null;
  brandId: string | null;
  brandName: string | null;
  price: number;
  installationIncluded: boolean;
  /** 0 = sin definir: no se muestra «0 min». */
  installMinutes: number;
  available: boolean;
  propertyTypes: PropertyType[];
  description: string | null;
  includes: string | null;
  warranty: string | null;
  /** «Garantía» o «Condiciones» (usado sin días); null si no hay texto. */
  warrantyLabel?: string | null;
  images: ProductImageDto[];
  usage?: ProductUsage | null;
  /** Solo en electrónicos usados. */
  condition?: string | null;
  /** 028.7: solo en centrales. */
  apartmentCapacity?: number | null;
};

export type ProductAdminDto = {
  id: string;
  area: "Intercom" | "Electronics";
  name: string;
  model: string | null;
  category: ProductCategory | null;
  categoryName: string | null;
  brandId: string | null;
  brandName: string | null;
  price: number;
  stock: number;
  installMinutes: number;
  isActive: boolean;
  description: string | null;
  includes: string | null;
  propertyTypes: PropertyType[];
  usage: ProductUsage | null;
  condition: string | null;
  photos: ProductImageDto[];
  /** 028.7: apartamentos que soporta (solo centrales de intercomunicación). */
  apartmentCapacity?: number | null;
};

export type SaveProductRequest = {
  area: "Intercom" | "Electronics";
  name: string;
  model: string | null;
  category: ProductCategory | null;
  /** Solo intercomunicación y repuestos; un electrónico no lo manda. */
  brandId?: string | null;
  /** Solo electrónicos (023, TIE-10): marca escrita, hasta 50 letras; intercomunicación no lo manda. */
  brandName?: string | null;
  price: number | null;
  stock: number | null;
  installMinutes: number | null;
  isActive: boolean;
  description: string | null;
  includes: string | null;
  propertyTypes: PropertyType[];
  usage: ProductUsage | null;
  condition: string | null;
  photoIds: string[];
  /** 028.7: entero de 1 a 999; se omite si no es una central. */
  apartmentCapacity?: number | null;
};

export type ProductFilters = {
  /** Por omisión, Intercom. */
  area?: "Intercom" | "Electronics";
  /** Una o varias separadas por coma (electrónicos). */
  usage?: string;
  category?: string;
  brandId?: string;
  minPrice?: number;
  maxPrice?: number;
  propertyType?: PropertyType;
  q?: string;
};

// --- clave del chatbot (027, solo administrador) ---

/** Una clave en la lista (GET /v1/panel/api-keys). Nunca trae la clave completa: solo su inicio. */
export type ApiKeyDto = {
  id: string;
  name: string;
  /** Las primeras letras, para reconocerla (por ejemplo «flt_bot_k3F2»). */
  prefix: string;
  isActive: boolean;
  createdAtUtc: string;
  lastUsedAtUtc: string | null;
  revokedAtUtc: string | null;
};

export type CreateApiKeyRequest = { name: string };

/** La respuesta de crear (POST /v1/panel/api-keys): la única vez que llega la clave completa. */
export type ApiKeyCreatedDto = ApiKeyDto & { secret: string };

// --- borradores de orden del chatbot (028.5, enlace privado /completar/<código>) ---

export type DraftType = "Repair" | "Installation" | "Electronics";

export type DraftRepairDto = { brandName: string; model: string | null; symptoms: string[]; description: string | null; photoCount: number; apartmentCount?: number | null };

/** Una línea del borrador con el precio de hoy. Si el producto ya no se vende, `available` es false y no trae precio. */
export type DraftLineDto = { productId: string; name: string; quantity: number; unitPrice: number | null; available: boolean };

export type DraftPickupPointDto = { id: string; name: string; address: string };

/** GET /v1/drafts/{code}: el resumen preparado en el chat. Sin datos personales y sin el precio de la visita (se calcula con la dirección). */
export type PublicDraftDto = {
  type: DraftType;
  expiresAt: string;
  /** El día que el cliente prefirió en el chat, «2026-03-11». Nunca una hora. */
  requestedDate: string | null;
  repair: DraftRepairDto | null;
  lines: DraftLineDto[] | null;
  pickupPoint: DraftPickupPointDto | null;
  /** 028.8: el tipo de inmueble que dijo el cliente en el chat (reparación e instalación); null si no lo dijo y en electrónicos. */
  propertyType?: PropertyType | null;
};

/** POST /v1/drafts/{code}/complete: reparación e instalación llevan dirección y `holdId`; electrónicos, `date` y `start`. */
export type CompleteDraftRequest = {
  name: string;
  phone: string;
  email?: string;
  paymentMethod: PaymentMethod;
  acceptedTerms: boolean;
  propertyType?: PropertyType;
  address?: string;
  city?: string;
  reference?: string | null;
  latitude?: number;
  longitude?: number;
  holdId?: string | null;
  date?: string;
  start?: string;
  /** 028.7: con inmueble Edificio, siempre el valor (null si está vacío); en otro caso se omite. */
  apartmentCount?: number | null;
};

export type DraftCompletedDto = { orderId: string; number: string; status: string; trackingCode: string; total: number | null };

/** BOR-12: una fila de «Borradores del chatbot» en Ajustes (GET /v1/panel/drafts). Sin datos personales ni el código del enlace. */
export type DraftStatus = "Open" | "Expired" | "Revoked";

export type AdminDraftDto = {
  id: string;
  type: DraftType;
  /** «Reparación: portero no abre», «Intercomunicador, 2 equipos»… */
  summary: string;
  /** La conversación abreviada («wa-…4f2a»). */
  conversation: string;
  createdAt: string;
  expiresAt: string;
  status: DraftStatus;
  requestedDate: string | null;
};
