import {
  changePassword,
  checkDatabase,
  checkHealth,
  confirmReservation,
  createReservation,
  getCurrentUser,
  getAdminAccounts,
  getCustomers,
  getMachineTypes,
  getRental,
  getRentalLocations,
  getRentals,
  getReservation,
  getReservations,
  login,
  logout,
  resetAdminAccountPassword,
  searchMachines,
  updateAdminAccount,
  type AdminAccount,
  type Customer,
  type Machine,
  type MachineSearchFilters,
  type MachineType,
  type RentalLocation,
  type Rental,
  type Reservation,
  type UserSession,
} from "./api";
import "./style.css";

interface StaffRecordBase {
  id: number;
  customerId: number;
  machineTypeName: string;
  serialNumber: string;
  startAt: string;
  endAt: string;
  orderNumber: string | null;
  reservationId: number | null;
  createdAt: string;
}

type StaffRecord =
  | (StaffRecordBase & {
      kind: "RESERVATION";
      status: Reservation["status"];
      relatedRentalStatus: Rental["status"] | null;
    })
  | (StaffRecordBase & {
      kind: "RENTAL";
      status: Rental["status"];
      relatedRentalStatus: null;
    });

const apiStatus = document.querySelector<HTMLParagraphElement>("#api-status");
const catalogStatus = document.querySelector<HTMLParagraphElement>("#catalog-status");
const machineList = document.querySelector<HTMLUListElement>("#machine-list");
const machineSearch = document.querySelector<HTMLInputElement>("#machine-search");
const machineFilterForm = document.querySelector<HTMLFormElement>("#machine-filter-form");
const machineTypeFilter = document.querySelector<HTMLSelectElement>("#machine-type-filter");
const locationFilter = document.querySelector<HTMLSelectElement>("#location-filter");
const availabilityFrom = document.querySelector<HTMLInputElement>("#availability-from");
const availabilityUntil = document.querySelector<HTMLInputElement>("#availability-until");
const machineFilterReset = document.querySelector<HTMLButtonElement>("#machine-filter-reset");
const machinePortal = document.querySelector<HTMLDialogElement>("#machine-portal");
const machinePortalClose = document.querySelector<HTMLButtonElement>("#machine-portal-close");
const machinePortalType = document.querySelector<HTMLParagraphElement>("#machine-portal-type");
const machinePortalName = document.querySelector<HTMLHeadingElement>("#machine-portal-name");
const machinePortalDescription = document.querySelector<HTMLParagraphElement>("#machine-portal-description");
const machinePortalPrice = document.querySelector<HTMLParagraphElement>("#machine-portal-price");
const machinePortalSerial = document.querySelector<HTMLElement>("#machine-portal-serial");
const machinePortalLocation = document.querySelector<HTMLElement>("#machine-portal-location");
const machinePortalYear = document.querySelector<HTMLElement>("#machine-portal-year");
const machinePortalHours = document.querySelector<HTMLElement>("#machine-portal-hours");
const bookingAccessStatus = document.querySelector<HTMLParagraphElement>("#booking-access-status");
const bookingLoginLink = document.querySelector<HTMLButtonElement>("#booking-login-link");
const bookingForm = document.querySelector<HTMLFormElement>("#booking-form");
const bookingFields = document.querySelector<HTMLFieldSetElement>("#booking-fields");
const bookingFrom = document.querySelector<HTMLInputElement>("#booking-from");
const bookingUntil = document.querySelector<HTMLInputElement>("#booking-until");
const bookingSubmit = document.querySelector<HTMLButtonElement>("#booking-submit");
const bookingStatus = document.querySelector<HTMLParagraphElement>("#booking-status");
const loginSection = document.querySelector<HTMLElement>("#login-section");
const loginForm = document.querySelector<HTMLFormElement>("#login-form");
const loginEmail = document.querySelector<HTMLInputElement>("#login-email");
const loginPassword = document.querySelector<HTMLInputElement>("#login-password");
const loginStatus = document.querySelector<HTMLParagraphElement>("#login-status");
const passwordSection = document.querySelector<HTMLElement>("#password-section");
const passwordForm = document.querySelector<HTMLFormElement>("#password-form");
const currentPassword = document.querySelector<HTMLInputElement>("#current-password");
const newPassword = document.querySelector<HTMLInputElement>("#new-password");
const passwordStatus = document.querySelector<HTMLParagraphElement>("#password-status");
const logoutButton = document.querySelector<HTMLButtonElement>("#logout-button");
const accountNav = document.querySelector<HTMLButtonElement>("#account-nav");
const accountDialog = document.querySelector<HTMLDialogElement>("#account-center");
const accountClose = document.querySelector<HTMLButtonElement>("#account-close");
const accountLogoutButton = document.querySelector<HTMLButtonElement>("#account-logout-button");
const accountDialogStatus = document.querySelector<HTMLParagraphElement>("#account-dialog-status");
const accountSection = document.querySelector<HTMLElement>("#account-section");
const staffAccountSection = document.querySelector<HTMLElement>("#staff-account-section");
const staffAccountOpen = document.querySelector<HTMLButtonElement>("#staff-account-open");
const adminAccountOpen = document.querySelector<HTMLButtonElement>("#admin-account-open");
const reservationList = document.querySelector<HTMLUListElement>("#reservation-list");
const rentalList = document.querySelector<HTMLUListElement>("#rental-list");
const accountStatus = document.querySelector<HTMLParagraphElement>("#account-status");
const adminNav = document.querySelector<HTMLButtonElement>("#admin-nav");
const adminSection = document.querySelector<HTMLDialogElement>("#admin-center");
const adminClose = document.querySelector<HTMLButtonElement>("#admin-close");
const adminRefresh = document.querySelector<HTMLButtonElement>("#admin-refresh");
const adminStatus = document.querySelector<HTMLParagraphElement>("#admin-status");
const adminAccountList = document.querySelector<HTMLUListElement>("#admin-account-list");
const staffNav = document.querySelector<HTMLButtonElement>("#staff-nav");
const staffSection = document.querySelector<HTMLDialogElement>("#staff-center");
const staffClose = document.querySelector<HTMLButtonElement>("#staff-close");
const staffRefresh = document.querySelector<HTMLButtonElement>("#staff-refresh");
const staffFilterForm = document.querySelector<HTMLFormElement>("#staff-filter-form");
const staffStatusFilter = document.querySelector<HTMLSelectElement>("#staff-status-filter");
const staffCustomerFilter = document.querySelector<HTMLSelectElement>("#staff-customer-filter");
const staffPeriodFrom = document.querySelector<HTMLInputElement>("#staff-period-from");
const staffPeriodUntil = document.querySelector<HTMLInputElement>("#staff-period-until");
const staffFilterReset = document.querySelector<HTMLButtonElement>("#staff-filter-reset");
const staffStatus = document.querySelector<HTMLParagraphElement>("#staff-status");
const staffListView = document.querySelector<HTMLElement>("#staff-list-view");
const staffRecordList = document.querySelector<HTMLTableSectionElement>("#staff-record-list");
const staffCount = document.querySelector<HTMLParagraphElement>("#staff-count");
const staffEmpty = document.querySelector<HTMLParagraphElement>("#staff-empty");
const staffPagePrevious = document.querySelector<HTMLButtonElement>("#staff-page-previous");
const staffPageNext = document.querySelector<HTMLButtonElement>("#staff-page-next");
const staffPageLabel = document.querySelector<HTMLSpanElement>("#staff-page-label");
const staffDetailView = document.querySelector<HTMLElement>("#staff-detail-view");
const staffDetailBack = document.querySelector<HTMLButtonElement>("#staff-detail-back");
const staffDetailHeading = document.querySelector<HTMLHeadingElement>("#staff-detail-heading");
const staffDetailFacts = document.querySelector<HTMLDListElement>("#staff-detail-facts");
const staffReservationConfirm = document.querySelector<HTMLButtonElement>("#staff-reservation-confirm");

if (
  !apiStatus || !catalogStatus || !machineList || !machineSearch || !machineFilterForm || !machineTypeFilter || !locationFilter
  || !availabilityFrom || !availabilityUntil || !machineFilterReset || !machinePortal || !machinePortalClose
  || !machinePortalType || !machinePortalName || !machinePortalDescription || !machinePortalPrice
  || !machinePortalSerial || !machinePortalLocation || !machinePortalYear || !machinePortalHours
  || !bookingAccessStatus || !bookingLoginLink || !bookingForm || !bookingFields || !bookingFrom || !bookingUntil
  || !bookingSubmit || !bookingStatus || !loginSection || !loginForm || !loginEmail || !loginPassword
  || !loginStatus || !passwordSection || !passwordForm || !currentPassword || !newPassword || !passwordStatus
  || !logoutButton || !accountNav || !accountDialog || !accountClose || !accountLogoutButton || !accountDialogStatus
  || !accountSection || !staffAccountSection || !staffAccountOpen || !adminAccountOpen
  || !reservationList || !rentalList || !accountStatus
  || !adminNav || !adminSection || !adminClose || !adminRefresh || !adminStatus || !adminAccountList
  || !staffNav || !staffSection || !staffClose || !staffRefresh || !staffFilterForm
  || !staffStatusFilter || !staffCustomerFilter || !staffPeriodFrom || !staffPeriodUntil
  || !staffFilterReset || !staffStatus || !staffListView || !staffRecordList || !staffCount || !staffEmpty
  || !staffPagePrevious || !staffPageNext || !staffPageLabel || !staffDetailView || !staffDetailBack
  || !staffDetailHeading || !staffDetailFacts || !staffReservationConfirm
) {
  throw new Error("Die benötigten Elemente der Seite wurden nicht gefunden.");
}

const elements = {
  apiStatus,
  catalogStatus,
  machineList,
  machineSearch,
  machineFilterForm,
  machineTypeFilter,
  locationFilter,
  availabilityFrom,
  availabilityUntil,
  machineFilterReset,
  machinePortal,
  machinePortalClose,
  machinePortalType,
  machinePortalName,
  machinePortalDescription,
  machinePortalPrice,
  machinePortalSerial,
  machinePortalLocation,
  machinePortalYear,
  machinePortalHours,
  bookingAccessStatus,
  bookingLoginLink,
  bookingForm,
  bookingFields,
  bookingFrom,
  bookingUntil,
  bookingSubmit,
  bookingStatus,
  loginSection,
  loginForm,
  loginEmail,
  loginPassword,
  loginStatus,
  passwordSection,
  passwordForm,
  currentPassword,
  newPassword,
  passwordStatus,
  logoutButton,
  accountNav,
  accountDialog,
  accountClose,
  accountLogoutButton,
  accountDialogStatus,
  accountSection,
  staffAccountSection,
  staffAccountOpen,
  adminAccountOpen,
  reservationList,
  rentalList,
  accountStatus,
  adminNav,
  adminSection,
  adminClose,
  adminRefresh,
  adminStatus,
  adminAccountList,
  staffNav,
  staffSection,
  staffClose,
  staffRefresh,
  staffFilterForm,
  staffStatusFilter,
  staffCustomerFilter,
  staffPeriodFrom,
  staffPeriodUntil,
  staffFilterReset,
  staffStatus,
  staffListView,
  staffRecordList,
  staffCount,
  staffEmpty,
  staffPagePrevious,
  staffPageNext,
  staffPageLabel,
  staffDetailView,
  staffDetailBack,
  staffDetailHeading,
  staffDetailFacts,
  staffReservationConfirm,
};

const reservationLabels: Record<Reservation["status"], string> = {
  REQUESTED: "Angefragt",
  CONFIRMED: "Bestätigt",
  CANCELLED: "Storniert",
  REJECTED: "Abgelehnt",
  CLOSED: "Abgeschlossen",
};

const rentalLabels: Record<Rental["status"], string> = {
  OPEN: "Offen",
  ACTIVE: "Aktiv",
  COMPLETED: "Abgeschlossen",
  CANCELLED: "Storniert",
};

let catalogMachines: Machine[] = [];
let appliedMachineFilters: MachineSearchFilters = {};
let currentSession: UserSession | null = null;
let selectedMachine: Machine | null = null;
let staffRecords: StaffRecord[] = [];
let staffCustomers: Customer[] = [];
let staffCurrentPage = 0;
let selectedStaffReservationId: number | null = null;

const staffPageSize = 10;

function formatDate(value: string): string {
  return new Date(value).toLocaleString("de-DE");
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 }).format(value);
}

function toLocalDateTimeInput(value: Date): string {
  const local = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function earliestStartDateTime(): Date {
  const earliest = new Date();
  earliest.setSeconds(0, 0);
  earliest.setMinutes(earliest.getMinutes() + 1);
  return earliest;
}

function toApiDateTime(value: string): string {
  return new Date(value).toISOString();
}

function createTextElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function replaceWithEmptyMessage(list: HTMLUListElement, message: string): void {
  const item = document.createElement("li");
  item.className = "empty-state";
  item.textContent = message;
  list.replaceChildren(item);
}

function renderMachines(machines: Machine[]): void {
  if (machines.length === 0) {
    replaceWithEmptyMessage(
      elements.machineList,
      catalogMachines.length === 0
        ? "Für diese Filter sind zurzeit keine mietbaren Maschinen verfügbar."
        : "Keine Treffer. Passe deinen Suchbegriff an.",
    );
    return;
  }

  const items = machines.map((machine, index) => {
    const item = document.createElement("li");
    item.className = `machine-card machine-card--${index % 5}`;

    const art = document.createElement("div");
    art.className = "machine-card__art";
    art.setAttribute("aria-hidden", "true");
    const artLabel = createTextElement("span", "machine-card__art-label", "GRUPPE 8 · MIETPARK");
    const artSerial = createTextElement("span", "machine-card__art-serial", machine.serialNumber);
    const illustration = document.createElement("span");
    illustration.className = "machine-illustration";
    for (const className of [
      "machine-illustration__arm",
      "machine-illustration__cab",
      "machine-illustration__body",
      "machine-illustration__track",
      "machine-illustration__wheel machine-illustration__wheel--left",
      "machine-illustration__wheel machine-illustration__wheel--right",
    ]) {
      const part = document.createElement("span");
      part.className = className;
      illustration.append(part);
    }
    art.append(artLabel, illustration, artSerial);

    const body = document.createElement("div");
    body.className = "machine-card__body";
    const eyebrow = createTextElement("p", "machine-card__eyebrow", "Mietmaschine");
    const title = createTextElement(
      "h3",
      "machine-card__title",
      machine.machineTypeName.replace(/^DEMO\s+/i, ""),
    );
    const description = createTextElement(
      "p",
      "machine-card__description",
      machine.description || "Ein zuverlässiger Helfer für dein nächstes Vorhaben.",
    );

    const facts = document.createElement("dl");
    facts.className = "machine-facts";
    const addFact = (label: string, value: string) => {
      const fact = document.createElement("div");
      fact.className = "machine-fact";
      fact.append(
        createTextElement("dt", "", label),
        createTextElement("dd", "", value),
      );
      facts.append(fact);
    };
    addFact("Standort", machine.locationCity);
    addFact("Baujahr", String(machine.manufactureYear));
    addFact("Betriebsstunden", `${formatNumber(machine.operatingHours)} h`);

    const price = new Intl.NumberFormat("de-DE", {
      style: "currency",
      currency: machine.currencyCode,
    }).format(machine.dailyRentalRate);
    const footer = document.createElement("div");
    footer.className = "machine-card__footer";
    const priceBlock = document.createElement("p");
    priceBlock.className = "machine-price";
    priceBlock.append(
      createTextElement("strong", "", price),
      createTextElement("span", "", " / Tag"),
    );
    const availability = createTextElement("span", "availability-badge", "Mietbar");
    const isDemoMachine = machine.machineTypeName.startsWith("DEMO ");
    const demoBadge = createTextElement("span", "demo-badge", "DEMO");
    footer.append(priceBlock, availability);
    body.append(eyebrow, title, description, facts, footer);
    item.append(art, body);
    if (isDemoMachine) item.append(demoBadge);
    const openButton = document.createElement("button");
    openButton.className = "machine-card__trigger";
    openButton.type = "button";
    openButton.setAttribute("aria-haspopup", "dialog");
    openButton.setAttribute(
      "aria-label",
      `${machine.machineTypeName.replace(/^DEMO\s+/i, "")} ansehen und buchen`,
    );
    openButton.append(createTextElement("span", "sr-only", "Details ansehen und buchen"));
    openButton.addEventListener("click", () => openMachinePortal(machine));
    item.append(openButton);
    return item;
  });
  elements.machineList.replaceChildren(...items);
}

function updateBookingAccess(): void {
  const session = currentSession;
  const hasCustomerRole = session?.roles.includes("CUSTOMER") ?? false;
  const isCustomer = session !== null
    && hasCustomerRole
    && session.customerId !== null
    && !session.passwordChangeRequired;
  elements.bookingFields.disabled = !isCustomer;
  elements.bookingLoginLink.hidden = session !== null;

  if (!session) {
    elements.bookingAccessStatus.textContent = "Melde dich mit einem Kundenkonto an, um eine Reservierung anzufragen.";
  } else if (isCustomer) {
    elements.bookingAccessStatus.textContent = "Wähle den gewünschten Zeitraum für deine Reservierungsanfrage.";
  } else if (hasCustomerRole) {
    elements.bookingAccessStatus.textContent = session.passwordChangeRequired
      ? "Ändere zuerst dein temporäres Passwort, bevor du eine Reservierung anfragst."
      : "Dein Kundenkonto ist keinem Kundendatensatz zugeordnet. Bitte wende dich an das Verleihteam.";
  } else {
    elements.bookingAccessStatus.textContent =
      "Du bist als Mitarbeiter oder Admin angemeldet. Kundenreservierungen benötigen ein Kundenkonto. Bei parallelen Tests mit verschiedenen Rollen nutze getrennte Browserprofile.";
  }
}

function openMachinePortal(machine: Machine): void {
  selectedMachine = machine;
  elements.machinePortalType.textContent = `Maschine · ${machine.serialNumber}`;
  elements.machinePortalName.textContent = machine.machineTypeName.replace(/^DEMO\s+/i, "");
  elements.machinePortalDescription.textContent =
    machine.description || "Ein zuverlässiger Helfer für dein nächstes Vorhaben.";
  elements.machinePortalPrice.textContent = new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: machine.currencyCode,
  }).format(machine.dailyRentalRate) + " / Tag";
  elements.machinePortalSerial.textContent = machine.serialNumber;
  elements.machinePortalLocation.textContent = `${machine.locationName}, ${machine.locationCity}`;
  elements.machinePortalYear.textContent = String(machine.manufactureYear);
  elements.machinePortalHours.textContent = `${formatNumber(machine.operatingHours)} h`;
  elements.bookingStatus.textContent = "";
  elements.bookingFrom.min = toLocalDateTimeInput(earliestStartDateTime());
  elements.bookingFrom.value = elements.availabilityFrom.value;
  elements.bookingUntil.value = elements.availabilityUntil.value;
  elements.bookingUntil.min = elements.bookingFrom.value || elements.bookingFrom.min;

  updateBookingAccess();
  if (!elements.machinePortal.open) elements.machinePortal.showModal();
}

function renderReservations(reservations: Reservation[]): void {
  if (reservations.length === 0) {
    replaceWithEmptyMessage(elements.reservationList, "Du hast noch keine Reservierungen.");
    return;
  }

  const items = reservations.map((reservation) => {
    const item = document.createElement("li");
    item.className = "record-card";
    const copy = document.createElement("div");
    copy.className = "record-card__copy";
    copy.append(
      createTextElement("strong", "", reservation.machineTypeName),
      createTextElement(
        "span",
        "",
        `${reservation.serialNumber} · ${formatDate(reservation.startAt)} bis ${formatDate(reservation.endAt)}`,
      ),
    );
    const status = createTextElement(
      "span",
      `status-badge status-badge--${reservation.status.toLowerCase()}`,
      reservationLabels[reservation.status],
    );
    if (reservation.orderNumber && reservation.rentalStatus) {
      copy.append(
        createTextElement(
          "span",
          "record-card__related",
          `Auftrag ${reservation.orderNumber} · ${rentalLabels[reservation.rentalStatus]}`,
        ),
      );
    }
    item.append(copy, status);
    return item;
  });
  elements.reservationList.replaceChildren(...items);
}

function renderRentals(rentals: Rental[]): void {
  if (rentals.length === 0) {
    replaceWithEmptyMessage(elements.rentalList, "Es gibt noch keine Aufträge zu deinem Konto.");
    return;
  }

  const items = rentals.map((rental) => {
    const item = document.createElement("li");
    item.className = "record-card";
    const copy = document.createElement("div");
    copy.className = "record-card__copy";
    copy.append(
      createTextElement("strong", "", rental.machineTypeName),
      createTextElement("span", "", `${rental.orderNumber} · ${rental.serialNumber}`),
    );
    const status = createTextElement(
      "span",
      `status-badge status-badge--${rental.status.toLowerCase()}`,
      rentalLabels[rental.status],
    );
    item.append(copy, status);
    return item;
  });
  elements.rentalList.replaceChildren(...items);
}

function hasStaffAccess(session: UserSession | null): boolean {
  return session !== null
    && (session.roles.includes("EMPLOYEE") || session.roles.includes("ADMIN"))
    && !session.passwordChangeRequired;
}

function toStaffReservation(reservation: Reservation): StaffRecord {
  return {
    kind: "RESERVATION",
    id: reservation.id,
    customerId: reservation.customerId,
    machineTypeName: reservation.machineTypeName,
    serialNumber: reservation.serialNumber,
    startAt: reservation.startAt,
    endAt: reservation.endAt,
    status: reservation.status,
    orderNumber: reservation.orderNumber,
    reservationId: reservation.id,
    relatedRentalStatus: reservation.rentalStatus,
    createdAt: reservation.createdAt,
  };
}

function toStaffRental(rental: Rental): StaffRecord {
  return {
    kind: "RENTAL",
    id: rental.id,
    customerId: rental.customerId,
    machineTypeName: rental.machineTypeName,
    serialNumber: rental.serialNumber,
    startAt: rental.startAt,
    endAt: rental.endAt,
    status: rental.status,
    orderNumber: rental.orderNumber,
    reservationId: rental.reservationId,
    relatedRentalStatus: null,
    createdAt: rental.createdAt,
  };
}

function staffStatusLabel(record: StaffRecord): string {
  return record.kind === "RESERVATION"
    ? reservationLabels[record.status]
    : rentalLabels[record.status];
}

function staffCustomerName(customerId: number): string {
  const customer = staffCustomers.find((item) => item.id === customerId);
  if (!customer) return `Kunde #${customerId}`;
  const personName = `${customer.firstName} ${customer.lastName}`.trim();
  return customer.companyName ? `${customer.companyName} · ${personName}` : personName;
}

function filteredStaffRecords(): StaffRecord[] {
  const statusValue = elements.staffStatusFilter.value;
  const customerValue = elements.staffCustomerFilter.value;
  const fromValue = elements.staffPeriodFrom.value;
  const untilValue = elements.staffPeriodUntil.value;
  if (fromValue && untilValue && fromValue > untilValue) {
    throw new Error("Das Ende des Zeitraums muss am selben oder nach dem Beginn liegen.");
  }

  const from = fromValue ? new Date(`${fromValue}T00:00:00`) : null;
  const until = untilValue ? new Date(`${untilValue}T00:00:00`) : null;
  if (until) until.setDate(until.getDate() + 1);
  const customerId = customerValue ? Number(customerValue) : null;

  return staffRecords.filter((record) => {
    if (statusValue && `${record.kind}:${record.status}` !== statusValue) return false;
    if (customerId !== null && record.customerId !== customerId) return false;
    const recordStart = new Date(record.startAt);
    const recordEnd = new Date(record.endAt);
    if (from && recordEnd <= from) return false;
    if (until && recordStart >= until) return false;
    return true;
  });
}

function renderStaffRecords(): void {
  let matches: StaffRecord[];
  try {
    matches = filteredStaffRecords();
  } catch (error) {
    elements.staffStatus.textContent = error instanceof Error
      ? error.message
      : "Die Filter konnten nicht angewendet werden.";
    return;
  }

  elements.staffStatus.textContent = "";
  const pageCount = Math.max(1, Math.ceil(matches.length / staffPageSize));
  staffCurrentPage = Math.min(staffCurrentPage, pageCount - 1);
  const pageRecords = matches.slice(
    staffCurrentPage * staffPageSize,
    (staffCurrentPage + 1) * staffPageSize,
  );
  const rows = pageRecords.map((record) => {
    const row = document.createElement("tr");
    const typeCell = createTextElement(
      "td",
      "",
      record.kind === "RESERVATION" ? "Reservierung" : "Auftrag",
    );
    const statusCell = document.createElement("td");
    statusCell.append(
      createTextElement(
        "span",
        `status-badge status-badge--${record.status.toLowerCase()}`,
        staffStatusLabel(record),
      ),
    );
    const customerCell = createTextElement("td", "", staffCustomerName(record.customerId));
    const machineCell = document.createElement("td");
    machineCell.append(
      createTextElement("strong", "staff-table__machine-name", record.machineTypeName),
      createTextElement("span", "staff-table__machine-serial", record.serialNumber),
    );
    const periodCell = createTextElement(
      "td",
      "",
      `${formatDate(record.startAt)} bis ${formatDate(record.endAt)}`,
    );
    const actionCell = document.createElement("td");
    const openButton = createTextElement("button", "button button--quiet staff-open-record", "Öffnen");
    openButton.type = "button";
    openButton.addEventListener("click", () => void openStaffRecord(record));
    actionCell.append(openButton);
    row.append(typeCell, statusCell, customerCell, machineCell, periodCell, actionCell);
    return row;
  });
  elements.staffRecordList.replaceChildren(...rows);
  elements.staffCount.textContent = `${matches.length} Vorgang${matches.length === 1 ? "" : "e"} gefunden`;
  elements.staffEmpty.hidden = matches.length > 0;
  elements.staffPageLabel.textContent = `Seite ${staffCurrentPage + 1} von ${pageCount}`;
  elements.staffPagePrevious.disabled = staffCurrentPage === 0;
  elements.staffPageNext.disabled = staffCurrentPage >= pageCount - 1;
}

function populateStaffCustomerFilter(): void {
  const selectedCustomer = elements.staffCustomerFilter.value;
  const options = [new Option("Alle Kunden", "")];
  for (const customer of [...staffCustomers].sort((a, b) =>
    staffCustomerName(a.id).localeCompare(staffCustomerName(b.id), "de"),
  )) {
    options.push(new Option(staffCustomerName(customer.id), String(customer.id)));
  }
  elements.staffCustomerFilter.replaceChildren(...options);
  if (staffCustomers.some((customer) => String(customer.id) === selectedCustomer)) {
    elements.staffCustomerFilter.value = selectedCustomer;
  }
}

function addStaffDetail(label: string, value: string): void {
  const fact = document.createElement("div");
  fact.append(
    createTextElement("dt", "", label),
    createTextElement("dd", "", value || "—"),
  );
  elements.staffDetailFacts.append(fact);
}

async function openStaffRecord(record: StaffRecord): Promise<void> {
  if (!hasStaffAccess(currentSession)) return;
  selectedStaffReservationId = null;
  elements.staffReservationConfirm.hidden = true;
  elements.staffListView.hidden = true;
  elements.staffDetailView.hidden = false;
  elements.staffStatus.textContent = "Details werden geladen …";
  elements.staffDetailHeading.textContent =
    record.kind === "RESERVATION" ? `Reservierung #${record.id}` : `Auftrag ${record.orderNumber ?? `#${record.id}`}`;
  elements.staffDetailFacts.replaceChildren();

  try {
    const latestRecord = record.kind === "RESERVATION"
      ? toStaffReservation(await getReservation(record.id))
      : toStaffRental(await getRental(record.id));
    const customer = staffCustomers.find((item) => item.id === latestRecord.customerId);
    addStaffDetail("Art", latestRecord.kind === "RESERVATION" ? "Reservierung" : "Auftrag");
    addStaffDetail("Status", staffStatusLabel(latestRecord));
    addStaffDetail("Kunde", staffCustomerName(latestRecord.customerId));
    if (customer) {
      addStaffDetail("Kundennummer", customer.customerNumber);
      if (customer.email) addStaffDetail("E-Mail", customer.email);
      if (customer.phone) addStaffDetail("Telefon", customer.phone);
    }
    addStaffDetail("Maschine", latestRecord.machineTypeName);
    addStaffDetail("Inventarnummer", latestRecord.serialNumber);
    addStaffDetail("Mietbeginn", formatDate(latestRecord.startAt));
    addStaffDetail("Mietende", formatDate(latestRecord.endAt));
    if (latestRecord.kind === "RESERVATION") {
      addStaffDetail("Auftrag", latestRecord.orderNumber
        ? `${latestRecord.orderNumber} · ${latestRecord.relatedRentalStatus
          ? rentalLabels[latestRecord.relatedRentalStatus]
          : "Status unbekannt"}`
        : "Noch kein Auftrag angelegt");
      if (latestRecord.status === "REQUESTED") {
        selectedStaffReservationId = latestRecord.id;
        elements.staffReservationConfirm.hidden = false;
      }
    } else {
      addStaffDetail("Reservierung", `#${latestRecord.reservationId}`);
      addStaffDetail("Auftragsnummer", latestRecord.orderNumber ?? "—");
    }
    addStaffDetail("Erstellt am", formatDate(latestRecord.createdAt));
    elements.staffStatus.textContent = "";
  } catch (error) {
    elements.staffStatus.textContent = error instanceof Error
      ? error.message
      : "Der Vorgang konnte nicht geladen werden.";
  }
}

async function refreshStaffCenter(): Promise<void> {
  if (!hasStaffAccess(currentSession)) {
    elements.staffStatus.textContent = "Der Mitarbeiterbereich ist nur für angemeldete Mitarbeitende verfügbar.";
    return;
  }

  selectedStaffReservationId = null;
  elements.staffReservationConfirm.hidden = true;
  elements.staffStatus.textContent = "Vorgänge werden geladen …";
  try {
    const [reservations, rentals, customers] = await Promise.all([
      getReservations(),
      getRentals(),
      getCustomers(),
    ]);
    staffCustomers = customers;
    staffRecords = [
      ...reservations.map(toStaffReservation),
      ...rentals.map(toStaffRental),
    ].sort((a, b) => a.startAt.localeCompare(b.startAt));
    populateStaffCustomerFilter();
    staffCurrentPage = 0;
    elements.staffListView.hidden = false;
    elements.staffDetailView.hidden = true;
    renderStaffRecords();
    elements.staffStatus.textContent = "";
  } catch (error) {
    elements.staffStatus.textContent = error instanceof Error
      ? error.message
      : "Reservierungen und Aufträge konnten nicht geladen werden.";
  }
}

function renderAdminAccounts(accounts: AdminAccount[], currentUserId: number): void {
  if (accounts.length === 0) {
    replaceWithEmptyMessage(elements.adminAccountList, "Es wurden noch keine Konten angelegt.");
    return;
  }

  const items = accounts.map((account) => {
    const item = document.createElement("li");
    item.className = "admin-account-card";

    const heading = document.createElement("div");
    heading.className = "admin-account-card__heading";
    heading.append(
      createTextElement("strong", "", account.email),
      createTextElement(
        "span",
        "status-badge",
        account.active ? "Aktiv" : "Gesperrt",
      ),
    );

    const customer = createTextElement(
      "p",
      "admin-account-card__meta",
      `Konto #${account.userId} · ${account.customerId === null ? "Kein Kundenprofil" : `Kunde #${account.customerId}`}`
        + (account.passwordChangeRequired ? " · Passwortwechsel erforderlich" : ""),
    );

    const editForm = document.createElement("form");
    editForm.className = "admin-account-card__edit";
    const emailLabel = createTextElement("label", "", "E-Mail-Adresse");
    const emailInput = document.createElement("input");
    emailInput.type = "email";
    emailInput.required = true;
    emailInput.maxLength = 254;
    emailInput.autocomplete = "off";
    emailInput.value = account.email;
    emailLabel.append(emailInput);

    const roleLabel = createTextElement("label", "", "Rolle");
    const roleSelect = document.createElement("select");
    for (const [value, label] of [
      ["CUSTOMER", "Kunde"],
      ["EMPLOYEE", "Mitarbeiter"],
      ["ADMIN", "Administrator"],
    ]) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      roleSelect.append(option);
    }
    roleSelect.value = account.roles.includes("ADMIN")
      ? "ADMIN"
      : account.roles.includes("EMPLOYEE")
        ? "EMPLOYEE"
        : "CUSTOMER";
    if (account.userId === currentUserId) roleSelect.disabled = true;
    roleLabel.append(roleSelect);

    const activeLabel = document.createElement("label");
    activeLabel.className = "admin-account-card__checkbox";
    const activeInput = document.createElement("input");
    activeInput.type = "checkbox";
    activeInput.checked = account.active;
    activeInput.disabled = account.userId === currentUserId;
    activeLabel.append(activeInput, createTextElement("span", "", "Konto aktiv"));

    const saveButton = document.createElement("button");
    saveButton.className = "button button--primary";
    saveButton.type = "submit";
    saveButton.textContent = "Änderungen speichern";
    editForm.append(emailLabel, roleLabel, activeLabel, saveButton);

    const resetForm = document.createElement("form");
    resetForm.className = "admin-account-card__reset";
    const passwordLabel = createTextElement("label", "", "Neues temporäres Passwort");
    const passwordInput = document.createElement("input");
    passwordInput.type = "password";
    passwordInput.minLength = 12;
    passwordInput.maxLength = 200;
    passwordInput.autocomplete = "new-password";
    passwordInput.required = true;
    passwordLabel.append(passwordInput);
    const resetButton = document.createElement("button");
    resetButton.className = "button button--quiet";
    resetButton.type = "submit";
    resetButton.textContent = "Passwort zurücksetzen";
    resetForm.append(passwordLabel, resetButton);

    editForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      elements.adminStatus.textContent = "";
      try {
        await updateAdminAccount(account.userId, {
          email: emailInput.value.trim(),
          role: roleSelect.value,
          active: activeInput.checked,
        });
        if (account.userId === currentUserId) {
          showLoggedOut("Kontoeinstellungen gespeichert. Bitte melde dich erneut an.");
        } else {
          elements.adminStatus.textContent = "Kontoeinstellungen wurden gespeichert. Die bestehende Sitzung des Kontos ist ungültig.";
          await refreshAdminAccounts(currentUserId);
        }
      } catch (error) {
        elements.adminStatus.textContent = error instanceof Error ? error.message : "Konto konnte nicht aktualisiert werden.";
      }
    });

    resetForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      elements.adminStatus.textContent = "";
      try {
        await resetAdminAccountPassword(account.userId, passwordInput.value);
        passwordInput.value = "";
        elements.adminStatus.textContent = account.userId === currentUserId
          ? "Passwort zurückgesetzt. Melde dich mit dem temporären Passwort erneut an."
          : "Passwort zurückgesetzt. Das Konto muss beim nächsten Login ein neues Passwort festlegen.";
        if (account.userId === currentUserId) showLoggedOut(elements.adminStatus.textContent);
        else await refreshAdminAccounts(currentUserId);
      } catch (error) {
        elements.adminStatus.textContent = error instanceof Error ? error.message : "Passwort konnte nicht zurückgesetzt werden.";
      }
    });

    item.append(heading, customer, editForm, resetForm);
    return item;
  });
  elements.adminAccountList.replaceChildren(...items);
}

async function refreshAdminAccounts(currentUserId: number): Promise<void> {
  try {
    renderAdminAccounts(await getAdminAccounts(), currentUserId);
  } catch (error) {
    elements.adminStatus.textContent =
      error instanceof Error ? error.message : "Konten konnten nicht geladen werden.";
  }
}

function filterMachines(): void {
  const query = elements.machineSearch.value.trim().toLocaleLowerCase("de-DE");
  const filtered = catalogMachines.filter((machine) => {
    const searchable = [
      machine.machineTypeName,
      machine.description ?? "",
      machine.serialNumber,
      machine.locationName,
      machine.locationCity,
    ].join(" ").toLocaleLowerCase("de-DE");
    return searchable.includes(query);
  });
  renderMachines(filtered);
  elements.catalogStatus.textContent = query
    ? `${filtered.length} von ${catalogMachines.length} Maschinen gefunden.`
    : `${catalogMachines.length} mietbare Maschinen gefunden.`;
}

function populateSelect(
  select: HTMLSelectElement,
  defaultLabel: string,
  options: Array<{ value: string; label: string }>,
): void {
  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = defaultLabel;
  select.replaceChildren(defaultOption);
  for (const { value, label } of options) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    select.append(option);
  }
}

async function loadMachineFilterOptions(): Promise<void> {
  try {
    const [types, locations] = await Promise.all([getMachineTypes(), getRentalLocations()]);
    populateSelect(
      elements.machineTypeFilter,
      "Alle Kategorien",
      types.map((type: MachineType) => ({
        value: String(type.id),
        label: type.name.replace(/^DEMO\s+/i, ""),
      })),
    );
    populateSelect(
      elements.locationFilter,
      "Alle Standorte",
      locations.map((location: RentalLocation) => ({
        value: String(location.id),
        label: `${location.name} · ${location.city}`,
      })),
    );
  } catch (error) {
    elements.catalogStatus.textContent = error instanceof Error
      ? `Filteroptionen konnten nicht geladen werden: ${error.message}`
      : "Filteroptionen konnten nicht geladen werden.";
  }
}

function readMachineFilters(): MachineSearchFilters {
  const fromValue = elements.availabilityFrom.value;
  const untilValue = elements.availabilityUntil.value;
  if (Boolean(fromValue) !== Boolean(untilValue)) {
    throw new Error("Bitte gib sowohl Mietbeginn als auch Mietende an.");
  }

  const filters: MachineSearchFilters = {};
  const machineTypeId = Number(elements.machineTypeFilter.value);
  const locationId = Number(elements.locationFilter.value);
  if (elements.machineTypeFilter.value) filters.machineTypeId = machineTypeId;
  if (elements.locationFilter.value) filters.locationId = locationId;

  if (fromValue && untilValue) {
    const from = new Date(fromValue);
    const until = new Date(untilValue);
    if (Number.isNaN(from.getTime()) || Number.isNaN(until.getTime())) {
      throw new Error("Bitte gib einen gültigen Mietzeitraum an.");
    }
    if (from < earliestStartDateTime()) {
      throw new Error("Der Mietbeginn darf nicht in der Vergangenheit liegen.");
    }
    if (until <= from) {
      throw new Error("Das Mietende muss nach dem Mietbeginn liegen.");
    }
    filters.availableFrom = from.toISOString();
    filters.availableUntil = until.toISOString();
  }
  return filters;
}

async function refreshCatalog(filters: MachineSearchFilters = appliedMachineFilters): Promise<void> {
  try {
    catalogMachines = await searchMachines(filters);
    appliedMachineFilters = filters;
    filterMachines();
  } catch (error) {
    catalogMachines = [];
    replaceWithEmptyMessage(elements.machineList, "Der Maschinenkatalog ist derzeit nicht verfügbar.");
    elements.catalogStatus.textContent = error instanceof Error
      ? `Der Maschinenkatalog konnte nicht geladen werden: ${error.message}`
      : "Der Maschinenkatalog konnte nicht geladen werden.";
  }
}

async function refreshAccount(): Promise<void> {
  try {
    const [reservations, rentals] = await Promise.all([getReservations(), getRentals()]);
    renderReservations(reservations);
    renderRentals(rentals);
    elements.accountStatus.textContent = "";
  } catch (error) {
    elements.accountStatus.textContent =
      error instanceof Error ? error.message : "Kontodaten konnten nicht geladen werden.";
  }
}

function openAccountCenter(): void {
  elements.accountDialogStatus.textContent = "";
  if (!elements.accountDialog.open) elements.accountDialog.showModal();
  if (currentSession?.roles.includes("CUSTOMER") && !currentSession.passwordChangeRequired) {
    void refreshAccount();
  }
}

async function showSession(session: UserSession): Promise<void> {
  currentSession = session;
  if (selectedMachine) updateBookingAccess();
  elements.accountDialogStatus.textContent = "";
  elements.loginSection.hidden = true;
  elements.logoutButton.hidden = false;
  elements.accountLogoutButton.hidden = false;
  const isAdmin = session.roles.includes("ADMIN");
  elements.adminNav.hidden = !isAdmin || session.passwordChangeRequired;
  elements.staffNav.hidden = !hasStaffAccess(session);
  elements.apiStatus.textContent = `Angemeldet: ${session.email}`;
  elements.apiStatus.dataset.state = "connected";

  if (session.passwordChangeRequired) {
    elements.passwordSection.hidden = false;
    elements.accountSection.hidden = true;
    elements.staffAccountSection.hidden = true;
    return;
  }

  elements.passwordSection.hidden = true;
  const isCustomer = session.roles.includes("CUSTOMER");
  elements.accountSection.hidden = !isCustomer;
  elements.staffAccountSection.hidden = !hasStaffAccess(session);
  elements.adminAccountOpen.hidden = !isAdmin;
  if (isCustomer) await refreshAccount();
}

function showLoggedOut(message = ""): void {
  currentSession = null;
  selectedMachine = null;
  if (elements.machinePortal.open) elements.machinePortal.close();
  if (elements.adminSection.open) elements.adminSection.close();
  if (elements.staffSection.open) elements.staffSection.close();
  elements.loginSection.hidden = false;
  elements.passwordSection.hidden = true;
  elements.accountSection.hidden = true;
  elements.staffAccountSection.hidden = true;
  elements.adminAccountOpen.hidden = true;
  elements.adminNav.hidden = true;
  elements.staffNav.hidden = true;
  elements.logoutButton.hidden = true;
  elements.accountLogoutButton.hidden = true;
  elements.accountDialogStatus.textContent = message;
  elements.apiStatus.textContent = message || "Backend und Datenbank verbunden";
  elements.apiStatus.dataset.state = "connected";
}

async function initialize(): Promise<void> {
  try {
    await checkHealth();
    await checkDatabase();
  } catch {
    elements.apiStatus.textContent =
      "Backend oder PostgreSQL ist nicht erreichbar. Prüfe Verbindung und Startanleitung.";
    elements.apiStatus.dataset.state = "error";
    elements.catalogStatus.textContent = "Der Maschinenkatalog ist derzeit nicht verfügbar.";
    return;
  }

  elements.apiStatus.textContent = "Backend und PostgreSQL sind erreichbar.";
  elements.apiStatus.dataset.state = "connected";
  elements.availabilityFrom.min = toLocalDateTimeInput(earliestStartDateTime());
  elements.availabilityUntil.min = elements.availabilityFrom.min;
  await refreshCatalog();
  await loadMachineFilterOptions();

  try {
    await showSession(await getCurrentUser());
  } catch {
    showLoggedOut();
  }
}

elements.loginForm.addEventListener("submit", async (event: SubmitEvent) => {
  event.preventDefault();
  elements.loginStatus.textContent = "";
  try {
    await showSession(await login(elements.loginEmail.value.trim(), elements.loginPassword.value));
    elements.loginPassword.value = "";
  } catch (error) {
    elements.loginStatus.textContent = error instanceof Error ? error.message : "Anmeldung fehlgeschlagen.";
  }
});

elements.machineSearch.addEventListener("input", filterMachines);
elements.machineFilterForm.addEventListener("submit", async (event: SubmitEvent) => {
  event.preventDefault();
  try {
    await refreshCatalog(readMachineFilters());
  } catch (error) {
    elements.catalogStatus.textContent = error instanceof Error
      ? error.message
      : "Die Suchfilter konnten nicht angewendet werden.";
  }
});
elements.machineFilterReset.addEventListener("click", async () => {
  elements.machineSearch.value = "";
  elements.machineTypeFilter.value = "";
  elements.locationFilter.value = "";
  elements.availabilityFrom.value = "";
  elements.availabilityUntil.value = "";
  await refreshCatalog({});
});
elements.availabilityFrom.addEventListener("change", () => {
  elements.availabilityUntil.min = elements.availabilityFrom.value || elements.availabilityFrom.min;
});
elements.bookingFrom.addEventListener("change", () => {
  elements.bookingUntil.min = elements.bookingFrom.value || elements.bookingFrom.min;
});
elements.machinePortalClose.addEventListener("click", () => elements.machinePortal.close());
elements.machinePortal.addEventListener("click", (event: MouseEvent) => {
  if (event.target === elements.machinePortal) elements.machinePortal.close();
});
elements.accountNav.addEventListener("click", openAccountCenter);
elements.accountClose.addEventListener("click", () => elements.accountDialog.close());
elements.accountDialog.addEventListener("click", (event: MouseEvent) => {
  if (event.target === elements.accountDialog) elements.accountDialog.close();
});
async function openAdminCenter(): Promise<void> {
  const session = currentSession;
  if (!session?.roles.includes("ADMIN")) return;
  if (!elements.adminSection.open) elements.adminSection.showModal();
  elements.adminStatus.textContent = "";
  await refreshAdminAccounts(session.userId);
}

async function openStaffCenter(): Promise<void> {
  if (!hasStaffAccess(currentSession)) return;
  if (!elements.staffSection.open) elements.staffSection.showModal();
  elements.staffStatus.textContent = "";
  elements.staffListView.hidden = false;
  elements.staffDetailView.hidden = true;
  await refreshStaffCenter();
}

elements.staffAccountOpen.addEventListener("click", () => {
  elements.accountDialog.close();
  void openStaffCenter();
});
elements.adminAccountOpen.addEventListener("click", () => {
  elements.accountDialog.close();
  void openAdminCenter();
});
elements.bookingLoginLink.addEventListener("click", () => {
  elements.machinePortal.close();
  openAccountCenter();
});
elements.bookingForm.addEventListener("submit", async (event: SubmitEvent) => {
  event.preventDefault();
  const session = currentSession;
  const machine = selectedMachine;
  if (
    !session?.roles.includes("CUSTOMER")
    || session.customerId === null
    || session.passwordChangeRequired
    || !machine
  ) {
    elements.bookingStatus.textContent = "Melde dich mit einem verknüpften Kundenkonto an, um fortzufahren.";
    return;
  }

  const start = new Date(elements.bookingFrom.value);
  const end = new Date(elements.bookingUntil.value);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    elements.bookingStatus.textContent = "Bitte gib einen gültigen Mietzeitraum an.";
    return;
  }
  if (start < earliestStartDateTime()) {
    elements.bookingStatus.textContent = "Der Mietbeginn darf nicht in der Vergangenheit liegen.";
    return;
  }
  if (end <= start) {
    elements.bookingStatus.textContent = "Das Mietende muss nach dem Mietbeginn liegen.";
    return;
  }

  elements.bookingStatus.textContent = "";
  elements.bookingSubmit.disabled = true;
  try {
    const activeSession = await getCurrentUser();
    if (
      activeSession.userId !== session.userId
      || activeSession.customerId !== session.customerId
      || !activeSession.roles.includes("CUSTOMER")
      || activeSession.passwordChangeRequired
    ) {
      await showSession(activeSession);
      updateBookingAccess();
      elements.bookingStatus.textContent = activeSession.userId !== session.userId
        ? "Die Anmeldung wurde in einem anderen Browser-Tab gewechselt. Die Anfrage wurde nicht gesendet. Melde dich hier erneut als Kunde an oder verwende für parallele Rollen getrennte Browserprofile."
        : "Der Server erkennt die aktive Anmeldung nicht als Kundenkonto. Die Anfrage wurde nicht gesendet; melde dich mit dem verknüpften Kundenkonto an.";
      return;
    }
    currentSession = activeSession;
    updateBookingAccess();
    const reservation = await createReservation({
      machineId: machine.id,
      startAt: toApiDateTime(elements.bookingFrom.value),
      endAt: toApiDateTime(elements.bookingUntil.value),
    });
    elements.bookingStatus.textContent =
      `Reservierungsanfrage für ${reservation.machineTypeName} vom ${formatDate(reservation.startAt)} `
      + `bis ${formatDate(reservation.endAt)} wurde übermittelt. Ein Mitarbeitender bestätigt die Anfrage.`;
    await Promise.all([refreshAccount(), refreshCatalog(appliedMachineFilters)]);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Die Reservierung konnte nicht angefragt werden.";
    elements.bookingStatus.textContent = message.includes("Kunden-ID")
      ? "Der Server erkennt diese Anmeldung als Mitarbeiterkonto. Prüfe, ob du in diesem Browser-Tab mit dem Kundenkonto angemeldet bist; nutze für parallele Rollen getrennte Browserprofile."
      : message;
  } finally {
    elements.bookingSubmit.disabled = false;
  }
});
elements.adminNav.addEventListener("click", () => void openAdminCenter());
elements.staffNav.addEventListener("click", () => void openStaffCenter());
elements.staffClose.addEventListener("click", () => elements.staffSection.close());
elements.staffSection.addEventListener("click", (event: MouseEvent) => {
  if (event.target === elements.staffSection) elements.staffSection.close();
});
elements.staffRefresh.addEventListener("click", () => void refreshStaffCenter());
elements.staffFilterForm.addEventListener("submit", (event: SubmitEvent) => {
  event.preventDefault();
  staffCurrentPage = 0;
  renderStaffRecords();
});
elements.staffFilterReset.addEventListener("click", () => {
  elements.staffStatusFilter.value = "";
  elements.staffCustomerFilter.value = "";
  elements.staffPeriodFrom.value = "";
  elements.staffPeriodUntil.value = "";
  staffCurrentPage = 0;
  renderStaffRecords();
});
elements.staffPagePrevious.addEventListener("click", () => {
  if (staffCurrentPage > 0) {
    staffCurrentPage -= 1;
    renderStaffRecords();
  }
});
elements.staffPageNext.addEventListener("click", () => {
  staffCurrentPage += 1;
  renderStaffRecords();
});
elements.staffDetailBack.addEventListener("click", () => {
  selectedStaffReservationId = null;
  elements.staffReservationConfirm.hidden = true;
  elements.staffDetailView.hidden = true;
  elements.staffListView.hidden = false;
});
elements.staffReservationConfirm.addEventListener("click", async () => {
  const reservationId = selectedStaffReservationId;
  if (reservationId === null || !hasStaffAccess(currentSession)) return;

  elements.staffReservationConfirm.disabled = true;
  elements.staffStatus.textContent = "Reservierung wird bestätigt …";
  try {
    await confirmReservation(reservationId);
    selectedStaffReservationId = null;
    await refreshStaffCenter();
    if (!elements.staffStatus.textContent) {
      elements.staffStatus.textContent = "Reservierung bestätigt. Der zugehörige Auftrag wurde angelegt.";
    }
  } catch (error) {
    elements.staffStatus.textContent = error instanceof Error
      ? error.message
      : "Die Reservierung konnte nicht bestätigt werden.";
  } finally {
    elements.staffReservationConfirm.disabled = false;
  }
});
elements.adminClose.addEventListener("click", () => elements.adminSection.close());
elements.adminSection.addEventListener("click", (event: MouseEvent) => {
  if (event.target === elements.adminSection) elements.adminSection.close();
});
elements.adminRefresh.addEventListener("click", async () => {
  try {
    const session = await getCurrentUser();
    if (session.roles.includes("ADMIN")) await refreshAdminAccounts(session.userId);
  } catch (error) {
    elements.adminStatus.textContent =
      error instanceof Error ? error.message : "Sitzung ist abgelaufen. Bitte melde dich erneut an.";
  }
});

elements.passwordForm.addEventListener("submit", async (event: SubmitEvent) => {
  event.preventDefault();
  elements.passwordStatus.textContent = "";
  try {
    await changePassword(elements.currentPassword.value, elements.newPassword.value);
    elements.currentPassword.value = "";
    elements.newPassword.value = "";
    showLoggedOut("Passwort geändert. Bitte melde dich mit dem neuen Passwort erneut an.");
  } catch (error) {
    elements.passwordStatus.textContent =
      error instanceof Error ? error.message : "Das Passwort konnte nicht geändert werden.";
  }
});

async function signOut(): Promise<void> {
  try {
    await logout();
    showLoggedOut("Du wurdest abgemeldet.");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Abmelden fehlgeschlagen.";
    elements.apiStatus.textContent = message;
    elements.accountDialogStatus.textContent = message;
  }
}

elements.logoutButton.addEventListener("click", () => void signOut());
elements.accountLogoutButton.addEventListener("click", () => void signOut());

void initialize();
