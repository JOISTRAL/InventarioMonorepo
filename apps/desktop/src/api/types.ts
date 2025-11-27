export type Role = 'ADMIN' | 'OPERADOR';

export type Location = {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

// Referencia ligera a un usuario (para encargados, etc.)
export type UserLite = {
  id: string;
  username: string;
  role?: Role;       // opcional: por si luego lo incluyes en el include
  isActive?: boolean;
};

export type StatusType = 'LIBRE' | 'EN_USO' | 'REPARACION' | 'BAJA';

export type Item = {
  id: string;
  name: string;
  barcode: string;
  hasStock: boolean;
  quantity: number;
  inUse: boolean | null;
  status: StatusType;
  locationId: string;
  location?: Location;
  createdAt: string;
  updatedAt: string;

  encargadoId?: string | null;
  encargado?: UserLite | null;
};

export type MovementType = 'IN' | 'OUT' | 'ADJUST' | 'DELETE_ITEM';

export type Movement = {
  id: string;
  itemId: string | null;
  itemName: string | null;
  itemBarcode: string | null;
  type: MovementType;
  qty: number;
  note?: string | null;
  userId?: string | null;
  createdAt: string;
};

export type DeletionRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type DeletionRequest = {
  id: string;
  itemId: string;
  requestedBy: string;
  reason?: string | null;
  status: DeletionRequestStatus;
  decidedBy?: string | null;
  decidedAt?: string | null;
  createdAt: string;
  item?: Item;
};
